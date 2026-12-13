from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.schemas import AnalyticsResponse
from app.services import session_service

router = APIRouter(tags=["Analytics"])


@router.get("/api/v1/analytics", response_model=AnalyticsResponse, summary="Get recognition analytics")
@router.get("/api/v1/stats", response_model=AnalyticsResponse, summary="Get recognition stats alias")
def get_analytics(db: Session = Depends(get_db)) -> AnalyticsResponse:
    return session_service.compute_analytics(db=db)
