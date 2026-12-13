import io
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, Optional

import numpy as np
import onnxruntime as ort
import psutil
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.schemas.schemas import PredictionResponse, TopPrediction


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exp_vals = np.exp(shifted)
    return exp_vals / np.sum(exp_vals)


def get_process_memory_mb() -> float:
    proc = psutil.Process(os.getpid())
    return round(proc.memory_info().rss / (1024 * 1024), 2)


def preprocess_image_bytes(image_bytes: bytes, input_size: int = 96) -> tuple[np.ndarray, dict]:
    """Decode and validate an image, compute quality diagnostics, and return normalized NCHW tensor."""
    if not image_bytes:
        raise ValueError("Uploaded file is empty.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as im:
            im.verify()
        with Image.open(io.BytesIO(image_bytes)) as im:
            rgb = im.convert("RGB")
            orig_w, orig_h = rgb.size
            resized = rgb.resize((input_size, input_size), Image.Resampling.BILINEAR)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError(f"Invalid or corrupted image file: {exc}") from exc

    arr_u8 = np.asarray(resized, dtype=np.float32)
    # Check image variance / edge content so blank solid images are rejected cleanly
    gray = 0.299 * arr_u8[:, :, 0] + 0.587 * arr_u8[:, :, 1] + 0.114 * arr_u8[:, :, 2]
    pixel_std = float(np.std(gray))
    gx = np.abs(gray[:, 1:] - gray[:, :-1])
    gy = np.abs(gray[1:, :] - gray[:-1, :])
    mean_edge = float((np.mean(gx) + np.mean(gy)) / 2.0)

    normalized = (arr_u8 / 255.0 - 0.5) / 0.5
    tensor = np.expand_dims(normalized.transpose(2, 0, 1), axis=0).astype(np.float32)
    stats = {
        "width": orig_w,
        "height": orig_h,
        "pixel_std": pixel_std,
        "mean_edge": mean_edge,
    }
    return tensor, stats


class ISLInferenceService:
    """Lightweight ONNX Runtime inference engine tuned for < 512 MB deployments."""

    def __init__(self, artifacts_dir: Optional[str] = None, confidence_threshold: Optional[float] = None):
        settings = get_settings()
        self.artifacts_dir = Path(artifacts_dir or settings.artifacts_dir)
        self.confidence_threshold = (
            confidence_threshold if confidence_threshold is not None else settings.confidence_threshold
        )
        self.session: Optional[ort.InferenceSession] = None
        self.label_mapping: Dict[str, Any] = {}
        self.evaluation_report: Dict[str, Any] = {}
        self.classes: list[str] = []
        self.input_size: int = 96

    def load(self) -> bool:
        onnx_path = self.artifacts_dir / "signbridge_cnn.onnx"
        mapping_path = self.artifacts_dir / "label_mapping.json"
        eval_path = self.artifacts_dir / "evaluation_report.json"

        if not onnx_path.exists() or not mapping_path.exists():
            return False

        self.label_mapping = json.loads(mapping_path.read_text(encoding="utf-8"))
        self.classes = self.label_mapping.get("classes", [])
        self.input_size = int(self.label_mapping.get("input_size", 96))

        if eval_path.exists():
            self.evaluation_report = json.loads(eval_path.read_text(encoding="utf-8"))

        sess_opts = ort.SessionOptions()
        sess_opts.intra_op_num_threads = 2
        sess_opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(onnx_path),
            sess_options=sess_opts,
            providers=["CPUExecutionProvider"],
        )
        return True

    @property
    def is_loaded(self) -> bool:
        return self.session is not None and len(self.classes) > 0

    def predict_image_bytes(
        self,
        image_bytes: bytes,
        threshold: Optional[float] = None,
    ) -> PredictionResponse:
        if not self.is_loaded and not self.load():
            raise RuntimeError("ONNX model artifacts are not loaded on the server.")

        effective_threshold = threshold if threshold is not None else self.confidence_threshold
        t0 = time.perf_counter()
        tensor, stats = preprocess_image_bytes(image_bytes, input_size=self.input_size)

        # Reject uniform/blank/empty frames with zero usable hand structure
        if stats["pixel_std"] < 6.0 or stats["mean_edge"] < 1.2:
            elapsed = (time.perf_counter() - t0) * 1000.0
            return PredictionResponse(
                status="no_usable_hand",
                predicted_label=None,
                confidence=0.0,
                is_uncertain=True,
                threshold=effective_threshold,
                top_predictions=[],
                message="No usable hand contrast detected in the image (image appears blank or nearly uniform).",
                inference_ms=round(elapsed, 2),
                model_name=self.evaluation_report.get("model_name", "SignBridgeCNN"),
                model_version=self.evaluation_report.get("model_version", "1.0.0"),
            )

        logits = self.session.run(None, {"input": tensor})[0][0]
        probs = softmax(logits)
        top_indices = np.argsort(probs)[::-1][:3]
        top_predictions = [
            TopPrediction(label=self.classes[int(idx)], confidence=round(float(probs[int(idx)]), 4))
            for idx in top_indices
        ]
        best = top_predictions[0]
        is_uncertain = best.confidence < effective_threshold
        elapsed = (time.perf_counter() - t0) * 1000.0

        return PredictionResponse(
            status="uncertain" if is_uncertain else "predicted",
            predicted_label=None if is_uncertain else best.label,
            confidence=best.confidence,
            is_uncertain=is_uncertain,
            threshold=effective_threshold,
            top_predictions=top_predictions,
            message=(
                f"Low confidence ({best.confidence*100:.1f}% < {effective_threshold*100:.0f}% threshold); "
                f"closest candidate is '{best.label}'."
                if is_uncertain
                else f"Recognized ISL alphabet sign '{best.label}' ({best.confidence*100:.1f}% confidence)."
            ),
            inference_ms=round(elapsed, 2),
            model_name=self.evaluation_report.get("model_name", "SignBridgeCNN"),
            model_version=self.evaluation_report.get("model_version", "1.0.0"),
        )


inference_service = ISLInferenceService()
