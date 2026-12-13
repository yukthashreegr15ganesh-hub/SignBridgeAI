"""Extract and normalize MediaPipe 2-hand landmarks across the ISL manifest and benchmark a Landmark MLP."""

import collections
import json
from pathlib import Path
from typing import List, Optional, Tuple

import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from PIL import Image
from sklearn.metrics import accuracy_score, f1_score
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = PROJECT_ROOT / "data" / "processed" / "manifest.json"
MODEL_PATH = PROJECT_ROOT / "ml" / "assets" / "hand_landmarker.task"
OUT_PATH = PROJECT_ROOT / "data" / "processed" / "mediapipe_landmark_benchmark.json"


def normalize_hand_landmarks(landmarks) -> np.ndarray:
    """Normalize 21 (x, y, z) landmarks relative to wrist (0) and palm scale (0 -> 9)."""
    pts = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)
    wrist = pts[0].copy()
    pts -= wrist
    scale = float(np.linalg.norm(pts[9, :2]))
    if scale < 1e-4:
        scale = float(np.max(np.linalg.norm(pts[:, :2], axis=1)))
    scale = max(scale, 1e-4)
    pts /= scale
    return pts.flatten()


def build_two_hand_feature_vector(hand_landmarks_list) -> Optional[np.ndarray]:
    """Convert 1 or 2 MediaPipe hand landmark sets into a fixed 131-dim feature vector."""
    if not hand_landmarks_list:
        return None

    # Order hands consistently left-to-right by wrist x coordinate
    ordered = sorted(hand_landmarks_list, key=lambda h: h[0].x)[:2]
    h1 = normalize_hand_landmarks(ordered[0])
    if len(ordered) > 1:
        h2 = normalize_hand_landmarks(ordered[1])
        w1 = np.array([ordered[0][0].x, ordered[0][0].y], dtype=np.float32)
        w2 = np.array([ordered[1][0].x, ordered[1][0].y], dtype=np.float32)
        dx, dy = float(w2[0] - w1[0]), float(w2[1] - w1[1])
        dist = float(np.hypot(dx, dy))
        flags = np.array([1.0, 1.0, dx, dy, dist], dtype=np.float32)
    else:
        h2 = np.zeros(63, dtype=np.float32)
        flags = np.array([1.0, 0.0, 0.0, 0.0, 0.0], dtype=np.float32)

    return np.concatenate([h1, h2, flags], axis=0)


def upscale_for_mediapipe(img_path: Path, size: int = 256, pad: int = 24) -> np.ndarray:
    with Image.open(img_path) as im:
        rgb = im.convert("RGB").resize((size, size), Image.Resampling.BICUBIC)
    canvas = Image.new("RGB", (size + 2 * pad, size + 2 * pad), (128, 128, 128))
    canvas.paste(rgb, (pad, pad))
    return np.asarray(canvas, dtype=np.uint8)


def main():
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    items = manifest["items"]

    base_options = mp_python.BaseOptions(model_asset_path=str(MODEL_PATH))
    options = mp_vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=mp_vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.35,
        min_hand_presence_confidence=0.35,
    )
    landmarker = mp_vision.HandLandmarker.create_from_options(options)

    X_train, y_train = [], []
    X_test, y_test = [], []
    per_class_total = collections.Counter()
    per_class_detected = collections.Counter()

    for idx, item in enumerate(items):
        per_class_total[item["label"]] += 1
        arr = upscale_for_mediapipe(PROJECT_ROOT / item["path"])
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=arr)
        res = landmarker.detect(mp_img)
        feat = build_two_hand_feature_vector(res.hand_landmarks)
        if feat is not None:
            per_class_detected[item["label"]] += 1
            if item["split"] in ("train", "val"):
                X_train.append(feat)
                y_train.append(item["label_idx"])
            elif item["split"] == "test":
                X_test.append(feat)
                y_test.append(item["label_idx"])
        if (idx + 1) % 2000 == 0:
            print(f"Processed {idx + 1}/{len(items)} images...")

    landmarker.close()

    total_detected = sum(per_class_detected.values())
    total_images = sum(per_class_total.values())
    print(f"Total MediaPipe hand detection rate: {total_detected}/{total_images} ({total_detected/total_images*100:.1f}%)")

    scaler = StandardScaler()
    X_tr = scaler.fit_transform(np.stack(X_train))
    X_te = scaler.transform(np.stack(X_test))

    mlp = MLPClassifier(hidden_layer_sizes=(128, 64), max_iter=300, early_stopping=True, random_state=42)
    mlp.fit(X_tr, np.array(y_train))
    preds = mlp.predict(X_te)

    acc = float(accuracy_score(y_test, preds))
    macro_f1 = float(f1_score(y_test, preds, average="macro", zero_division=0))

    benchmark = {
        "total_images": total_images,
        "total_detected": total_detected,
        "detection_rate": round(total_detected / total_images, 4),
        "detected_train_samples": len(X_train),
        "detected_test_samples": len(X_test),
        "landmark_mlp_test_accuracy_on_detected_subset": round(acc, 4),
        "landmark_mlp_macro_f1_on_detected_subset": round(macro_f1, 4),
        "per_class_detection": {
            lbl: {
                "total": per_class_total[lbl],
                "detected": per_class_detected[lbl],
                "rate": round(per_class_detected[lbl] / per_class_total[lbl], 4),
            }
            for lbl in manifest["classes"]
        },
    }
    OUT_PATH.write_text(json.dumps(benchmark, indent=2), encoding="utf-8")
    print(f"MediaPipe Landmark MLP (on {len(X_test)} detected test samples): acc={acc*100:.2f}%, macro_f1={macro_f1*100:.2f}%")


if __name__ == "__main__":
    main()
