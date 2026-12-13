from typing import Optional
from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status

from app.schemas.schemas import PredictionResponse
from app.services.inference_service import inference_service

router = APIRouter(prefix="/api/v1/predict", tags=["Prediction"])

ALLOWED_MIME = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB


@router.post("", response_model=PredictionResponse, summary="Predict ISL alphabet sign from image")
async def predict_sign(
    file: UploadFile = File(...),
    threshold: Optional[float] = Query(default=None, ge=0.1, le=0.99),
) -> PredictionResponse:
    content_type = (file.content_type or "").lower()
    filename = (file.filename or "").lower()
    valid_ext = filename.endswith((".jpg", ".jpeg", ".png", ".webp"))
    if content_type and content_type not in ALLOWED_MIME and not valid_ext:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file type. Upload a JPG, JPEG, PNG, or WEBP image.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded image exceeds the 10 MB size limit.",
        )

    try:
        return inference_service.predict_image_bytes(raw_bytes, threshold=threshold)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
