from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.schemas.schemas import HealthResponse
from app.services.inference_service import get_process_memory_mb, inference_service

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Service health check")
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    settings = get_settings()
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database check failed: {exc}",
        ) from exc

    return HealthResponse(
        status="healthy",
        service=settings.app_name,
        version=settings.app_version,
        database="connected",
        model_loaded=inference_service.is_loaded,
        memory_rss_mb=get_process_memory_mb(),
    )
