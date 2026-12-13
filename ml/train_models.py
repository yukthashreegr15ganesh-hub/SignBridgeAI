"""Train and evaluate Baseline (Gradient-Histogram + Linear) and Lightweight CNN (ONNX) on ISL A-Z."""

import json
import os
import random
import shutil
import time
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image, ImageEnhance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.preprocessing import StandardScaler
from torch.utils.data import DataLoader, Dataset

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = PROJECT_ROOT / "data" / "processed" / "manifest.json"
BACKEND_ARTIFACTS = PROJECT_ROOT / "backend" / "artifacts"
FRONTEND_MODELS = PROJECT_ROOT / "frontend" / "public" / "models"

IMG_SIZE = 96
SEED = 42


def set_seed(seed: int = SEED) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def compute_hog_like_baseline_feature(img_path: Path, size: int = 64, cells: int = 8) -> np.ndarray:
    """Extract spatial gradient orientation histogram + coarse RGB layout for classical baseline."""
    with Image.open(img_path) as im:
        rgb = im.convert("RGB").resize((size, size), Image.Resampling.BILINEAR)
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    gx = np.zeros_like(gray)
    gy = np.zeros_like(gray)
    gx[:, 1:-1] = gray[:, 2:] - gray[:, :-2]
    gy[1:-1, :] = gray[2:, :] - gray[:-2, :]
    mag = np.hypot(gx, gy)
    ang = (np.arctan2(gy, gx) + np.pi) * (8.0 / (2.0 * np.pi))
    bins = np.clip(ang.astype(np.int32), 0, 7)

    step = size // cells
    feats = []
    for r in range(cells):
        for c in range(cells):
            patch_mag = mag[r * step : (r + 1) * step, c * step : (c + 1) * step]
            patch_bin = bins[r * step : (r + 1) * step, c * step : (c + 1) * step]
            hist = np.bincount(patch_bin.ravel(), weights=patch_mag.ravel(), minlength=8)
            hist = hist / (np.linalg.norm(hist) + 1e-6)
            feats.append(hist)

    # Coarse 8x8 RGB summary
    coarse = arr.reshape(cells, step, cells, step, 3).mean(axis=(1, 3)).ravel()
    return np.concatenate(feats + [coarse], axis=0).astype(np.float32)


class ISLImageDataset(Dataset):
    """PyTorch Dataset with train-only geometric and color augmentation."""

    def __init__(self, items: List[dict], augment: bool = False):
        self.items = items
        self.augment = augment

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, int]:
        item = self.items[idx]
        with Image.open(PROJECT_ROOT / item["path"]) as im:
            rgb = im.convert("RGB")

        if self.augment:
            if random.random() < 0.5:
                rgb = rgb.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if random.random() < 0.7:
                angle = random.uniform(-12.0, 12.0)
                rgb = rgb.rotate(angle, resample=Image.Resampling.BILINEAR, fillcolor=(128, 128, 128))
            w, h = rgb.size
            if w >= 24 and h >= 24 and random.random() < 0.7:
                crop_frac = random.uniform(0.86, 1.0)
                cw, ch = int(w * crop_frac), int(h * crop_frac)
                x0 = random.randint(0, max(0, w - cw))
                y0 = random.randint(0, max(0, h - ch))
                rgb = rgb.crop((x0, y0, x0 + cw, y0 + ch))
            if random.random() < 0.7:
                rgb = ImageEnhance.Brightness(rgb).enhance(random.uniform(0.75, 1.25))
                rgb = ImageEnhance.Contrast(rgb).enhance(random.uniform(0.75, 1.25))
                rgb = ImageEnhance.Color(rgb).enhance(random.uniform(0.75, 1.25))

        rgb = rgb.resize((IMG_SIZE, IMG_SIZE), Image.Resampling.BILINEAR)
        arr = np.asarray(rgb, dtype=np.float32) / 255.0
        # Normalize to [-1, 1]
        arr = (arr - 0.5) / 0.5
        tensor = torch.from_numpy(arr.transpose(2, 0, 1))
        return tensor, int(item["label_idx"])


class DepthwiseSeparableBlock(nn.Module):
    def __init__(self, in_ch: int, out_ch: int, stride: int = 1, residual: bool = False):
        super().__init__()
        self.residual = residual and stride == 1 and in_ch == out_ch
        self.dw = nn.Conv2d(in_ch, in_ch, kernel_size=3, stride=stride, padding=1, groups=in_ch, bias=False)
        self.bn1 = nn.BatchNorm2d(in_ch)
        self.pw = nn.Conv2d(in_ch, out_ch, kernel_size=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_ch)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out = F.relu(self.bn1(self.dw(x)), inplace=True)
        out = self.bn2(self.pw(out))
        if self.residual:
            out = out + x
        return F.relu(out, inplace=True)


class SignBridgeCNN(nn.Module):
    """Compact Depthwise-Separable Residual CNN (~115K params) for 96x96 RGB ISL A-Z."""

    def __init__(self, num_classes: int = 26):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
        )
        self.features = nn.Sequential(
            DepthwiseSeparableBlock(32, 64, stride=2),
            DepthwiseSeparableBlock(64, 64, stride=1, residual=True),
            DepthwiseSeparableBlock(64, 128, stride=2),
            DepthwiseSeparableBlock(128, 128, stride=1, residual=True),
            DepthwiseSeparableBlock(128, 192, stride=2),
            DepthwiseSeparableBlock(192, 192, stride=1, residual=True),
        )
        self.pool = nn.AdaptiveAvgPool2d(1)
        self.classifier = nn.Sequential(
            nn.Dropout(p=0.25),
            nn.Linear(192, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.stem(x)
        x = self.features(x)
        x = self.pool(x).flatten(1)
        return self.classifier(x)


def compute_metrics_bundle(y_true: np.ndarray, y_pred: np.ndarray, classes: List[str]) -> Dict:
    acc = float(accuracy_score(y_true, y_pred))
    macro_p, macro_r, macro_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, average="macro", zero_division=0
    )
    weighted_p, weighted_r, weighted_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, average="weighted", zero_division=0
    )
    cm = confusion_matrix(y_true, y_pred, labels=list(range(len(classes))))
    cls_report = classification_report(
        y_true, y_pred, target_names=classes, output_dict=True, zero_division=0
    )

    per_class = []
    for idx, label in enumerate(classes):
        row = cls_report[label]
        per_class.append(
            {
                "label": label,
                "precision": round(float(row["precision"]), 4),
                "recall": round(float(row["recall"]), 4),
                "f1_score": round(float(row["f1-score"]), 4),
                "support": int(row["support"]),
            }
        )

    return {
        "accuracy": round(acc, 4),
        "macro_precision": round(float(macro_p), 4),
        "macro_recall": round(float(macro_r), 4),
        "macro_f1": round(float(macro_f1), 4),
        "weighted_precision": round(float(weighted_p), 4),
        "weighted_recall": round(float(weighted_r), 4),
        "weighted_f1": round(float(weighted_f1), 4),
        "confusion_matrix": cm.tolist(),
        "per_class": per_class,
    }


def train_and_evaluate() -> None:
    set_seed(SEED)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    classes = manifest["classes"]
    items = manifest["items"]

    train_items = [it for it in items if it["split"] == "train"]
    val_items = [it for it in items if it["split"] == "val"]
    test_items = [it for it in items if it["split"] == "test"]

    print(f"Loaded manifest: train={len(train_items)}, val={len(val_items)}, test={len(test_items)}")

    # 1. Baseline: HOG-like Gradient + Color Grid + LogisticRegression
    print("\n--- Training Baseline (Gradient Histogram + RGB Grid + LogisticRegression) ---")
    t0 = time.perf_counter()
    X_tr_base = np.stack([compute_hog_like_baseline_feature(PROJECT_ROOT / it["path"]) for it in train_items])
    y_tr_base = np.array([it["label_idx"] for it in train_items])
    X_te_base = np.stack([compute_hog_like_baseline_feature(PROJECT_ROOT / it["path"]) for it in test_items])
    y_te_base = np.array([it["label_idx"] for it in test_items])

    scaler = StandardScaler()
    X_tr_scaled = scaler.fit_transform(X_tr_base)
    X_te_scaled = scaler.transform(X_te_base)

    baseline_clf = LogisticRegression(C=0.25, max_iter=300, tol=1e-3, random_state=SEED)
    baseline_clf.fit(X_tr_scaled, y_tr_base)
    base_preds = baseline_clf.predict(X_te_scaled)
    baseline_metrics = compute_metrics_bundle(y_te_base, base_preds, classes)
    print(
        f"Baseline Test Accuracy: {baseline_metrics['accuracy']*100:.2f}% | "
        f"Macro F1: {baseline_metrics['macro_f1']*100:.2f}% (elapsed {time.perf_counter() - t0:.1f}s)"
    )

    # 2. Lightweight Neural Network: SignBridgeCNN
    print("\n--- Training Lightweight Neural Network (SignBridgeCNN) ---")
    train_ds = ISLImageDataset(train_items, augment=True)
    val_ds = ISLImageDataset(val_items, augment=False)
    test_ds = ISLImageDataset(test_items, augment=False)

    train_loader = DataLoader(train_ds, batch_size=64, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=128, shuffle=False, num_workers=0)
    test_loader = DataLoader(test_ds, batch_size=128, shuffle=False, num_workers=0)

    model = SignBridgeCNN(num_classes=len(classes))
    param_count = sum(p.numel() for p in model.parameters())
    print(f"SignBridgeCNN parameters: {param_count:,}")

    epochs = 16
    optimizer = torch.optim.AdamW(model.parameters(), lr=1.8e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.05)

    best_val_acc = -1.0
    best_state = None
    history = []

    for epoch in range(1, epochs + 1):
        model.train()
        running_loss = 0.0
        correct_tr = 0
        total_tr = 0
        for xb, yb in train_loader:
            optimizer.zero_grad()
            logits = model(xb)
            loss = criterion(logits, yb)
            loss.backward()
            optimizer.step()
            running_loss += float(loss.item()) * xb.size(0)
            correct_tr += int((logits.argmax(dim=1) == yb).sum().item())
            total_tr += xb.size(0)
        scheduler.step()

        model.eval()
        val_preds, val_targets = [], []
        with torch.no_grad():
            for xb, yb in val_loader:
                val_preds.append(model(xb).argmax(dim=1).numpy())
                val_targets.append(yb.numpy())
        val_acc = float(accuracy_score(np.concatenate(val_targets), np.concatenate(val_preds)))
        tr_acc = correct_tr / total_tr
        tr_loss = running_loss / total_tr
        history.append(
            {
                "epoch": epoch,
                "train_loss": round(tr_loss, 4),
                "train_accuracy": round(tr_acc, 4),
                "val_accuracy": round(val_acc, 4),
            }
        )
        print(f"Epoch {epoch:02d}/{epochs} | loss={tr_loss:.4f} | train_acc={tr_acc*100:.2f}% | val_acc={val_acc*100:.2f}%")
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

    model.load_state_dict(best_state)
    model.eval()

    # Export ONNX artifact
    BACKEND_ARTIFACTS.mkdir(parents=True, exist_ok=True)
    FRONTEND_MODELS.mkdir(parents=True, exist_ok=True)
    onnx_path = BACKEND_ARTIFACTS / "signbridge_cnn.onnx"
    dummy_input = torch.randn(1, 3, IMG_SIZE, IMG_SIZE)
    torch.onnx.export(
        model,
        dummy_input,
        str(onnx_path),
        input_names=["input"],
        output_names=["logits"],
        dynamic_axes={"input": {0: "batch_size"}, "logits": {0: "batch_size"}},
        opset_version=14,
    )

    # Verify ONNX Runtime on held-out Test set (1,865 unseen groups)
    ort_session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    test_preds, test_targets = [], []
    t_inf_start = time.perf_counter()
    for xb, yb in test_loader:
        logits = ort_session.run(None, {"input": xb.numpy()})[0]
        test_preds.append(np.argmax(logits, axis=1))
        test_targets.append(yb.numpy())
    inf_ms_per_img = ((time.perf_counter() - t_inf_start) * 1000.0) / len(test_items)

    y_te_cnn = np.concatenate(test_targets)
    y_pred_cnn = np.concatenate(test_preds)
    cnn_metrics = compute_metrics_bundle(y_te_cnn, y_pred_cnn, classes)

    print(
        f"\nSignBridgeCNN ONNX Test Accuracy: {cnn_metrics['accuracy']*100:.2f}% | "
        f"Macro F1: {cnn_metrics['macro_f1']*100:.2f}% | "
        f"ONNX size: {onnx_path.stat().st_size / 1024:.1f} KB | "
        f"{inf_ms_per_img:.2f} ms/img"
    )

    label_mapping = {
        "classes": classes,
        "idx_to_label": {str(i): lbl for i, lbl in enumerate(classes)},
        "label_to_idx": manifest["label_to_idx"],
        "input_size": IMG_SIZE,
        "normalization": {"mean": [0.5, 0.5, 0.5], "std": [0.5, 0.5, 0.5]},
    }
    (BACKEND_ARTIFACTS / "label_mapping.json").write_text(
        json.dumps(label_mapping, indent=2), encoding="utf-8"
    )

    mp_benchmark_path = PROJECT_ROOT / "data" / "processed" / "mediapipe_landmark_benchmark.json"
    mp_benchmark = (
        json.loads(mp_benchmark_path.read_text(encoding="utf-8"))
        if mp_benchmark_path.exists()
        else None
    )

    report = {
        "model_name": "SignBridgeCNN (Depthwise-Separable Residual CNN)",
        "model_version": "1.0.0",
        "dataset_source": manifest["dataset_source"],
        "dataset_license": manifest["license"],
        "classes": classes,
        "num_classes": len(classes),
        "input_shape": [1, 3, IMG_SIZE, IMG_SIZE],
        "parameter_count": param_count,
        "onnx_file_size_bytes": onnx_path.stat().st_size,
        "avg_inference_ms_per_image": round(inf_ms_per_img, 3),
        "split_counts": manifest["split_counts"],
        "best_val_accuracy": round(best_val_acc, 4),
        "training_history": history,
        "primary_model_test_metrics": cnn_metrics,
        "baseline_model": {
            "name": "Spatial Gradient Histogram (HOG-8x8) + RGB Grid + LogisticRegression",
            "test_metrics": {k: v for k, v in baseline_metrics.items() if k != "confusion_matrix"},
        },
        "mediapipe_landmark_benchmark": mp_benchmark,
    }
    (BACKEND_ARTIFACTS / "evaluation_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )

    # Mirror lightweight artifacts into frontend/public/models for local browser inference
    for fname in ["signbridge_cnn.onnx", "label_mapping.json", "evaluation_report.json"]:
        shutil.copy2(BACKEND_ARTIFACTS / fname, FRONTEND_MODELS / fname)

    print("Saved model artifacts and evaluation report to backend/artifacts and frontend/public/models.")


if __name__ == "__main__":
    train_and_evaluate()
