import io
import json
from pathlib import Path
import numpy as np
from PIL import Image
import pytest

from app.services.inference_service import preprocess_image_bytes

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def test_label_mapping_and_dataset_artifacts():
    mapping_path = PROJECT_ROOT / "backend" / "artifacts" / "label_mapping.json"
    eval_path = PROJECT_ROOT / "backend" / "artifacts" / "evaluation_report.json"
    onnx_path = PROJECT_ROOT / "backend" / "artifacts" / "signbridge_cnn.onnx"

    assert mapping_path.exists()
    assert eval_path.exists()
    assert onnx_path.exists()

    mapping = json.loads(mapping_path.read_text(encoding="utf-8"))
    assert len(mapping["classes"]) == 26
    assert mapping["classes"][0] == "A"
    assert mapping["classes"][25] == "Z"
    assert mapping["input_size"] == 96

    summary_path = PROJECT_ROOT / "data" / "processed" / "dataset_summary.json"
    if summary_path.exists():
        summary = json.loads(summary_path.read_text(encoding="utf-8"))
        assert summary["license"] == "Apache-2.0"
        assert summary["total_unique_images"] > 12000
        assert sum(summary["split_counts"].values()) == summary["total_unique_images"]


def test_preprocessing_valid_and_invalid_bytes():
    im = Image.new("RGBA", (120, 120), (180, 120, 90, 255))
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    tensor, stats = preprocess_image_bytes(buf.getvalue(), input_size=96)
    assert tensor.shape == (1, 3, 96, 96)
    assert tensor.dtype == np.float32
    assert stats["width"] == 120

    with pytest.raises(ValueError, match="empty"):
        preprocess_image_bytes(b"")

    with pytest.raises(ValueError, match="Invalid"):
        preprocess_image_bytes(b"not-an-image")
