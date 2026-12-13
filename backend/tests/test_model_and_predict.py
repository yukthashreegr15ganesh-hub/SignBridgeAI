import io
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def test_model_info_endpoint(client):
    resp = client.get("/api/v1/model-info")
    assert resp.status_code == 200
    data = resp.json()
    assert data["num_classes"] == 26
    assert data["dataset_license"] == "Apache-2.0"
    assert data["onnx_file_size_bytes"] > 0
    assert data["memory_rss_mb"] < 512.0


def test_predict_real_isl_reference_image(client):
    ref_img = PROJECT_ROOT / "frontend" / "public" / "isl_references" / "A.jpg"
    assert ref_img.exists()

    with open(ref_img, "rb") as f:
        resp = client.post(
            "/api/v1/predict",
            files={"file": ("A.jpg", f, "image/jpeg")},
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] in ("predicted", "uncertain")
    assert len(data["top_predictions"]) == 3
    assert 0.0 <= data["confidence"] <= 1.0


def test_predict_missing_hand_blank_image(client):
    blank = Image.new("RGB", (128, 128), (240, 240, 240))
    buf = io.BytesIO()
    blank.save(buf, format="JPEG")
    buf.seek(0)

    resp = client.post(
        "/api/v1/predict",
        files={"file": ("blank.jpg", buf, "image/jpeg")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "no_usable_hand"
    assert data["is_uncertain"] is True
    assert data["predicted_label"] is None


def test_predict_uncertain_with_strict_threshold(client):
    ref_img = PROJECT_ROOT / "frontend" / "public" / "isl_references" / "C.jpg"
    with open(ref_img, "rb") as f:
        resp = client.post(
            "/api/v1/predict?threshold=0.99",
            files={"file": ("C.jpg", f, "image/jpeg")},
        )
    assert resp.status_code == 200
    data = resp.json()
    if data["confidence"] < 0.99:
        assert data["status"] == "uncertain"
        assert data["is_uncertain"] is True
        assert data["predicted_label"] is None


def test_predict_invalid_image_and_format(client):
    resp_bad_type = client.post(
        "/api/v1/predict",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert resp_bad_type.status_code == 415

    resp_corrupt = client.post(
        "/api/v1/predict",
        files={"file": ("broken.jpg", b"corrupted-bytes", "image/jpeg")},
    )
    assert resp_corrupt.status_code == 422
