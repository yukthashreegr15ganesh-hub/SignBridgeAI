from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.schemas import SessionCreate, SessionListResponse, SessionResponse
from app.services import session_service

router = APIRouter(tags=["Sessions & History"])


@router.get("/api/v1/sessions", response_model=SessionListResponse, summary="List recognition sessions")
@router.get("/api/v1/history", response_model=SessionListResponse, summary="Get recognition history")
def get_sessions(
    search: Optional[str] = Query(default=None, max_length=100),
    source: Optional[str] = Query(default=None, max_length=32),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> SessionListResponse:
    items, total = session_service.list_sessions(db=db, search=search, source=source, limit=limit, offset=offset)
    return SessionListResponse(
        items=[SessionResponse.model_validate(item) for item in items],
        total=total,
    )


@router.post(
    "/api/v1/sessions",
    response_model=SessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save recognition session",
)
def create_session(payload: SessionCreate, db: Session = Depends(get_db)) -> SessionResponse:
    created = session_service.create_session(db=db, payload=payload)
    return SessionResponse.model_validate(created)


@router.get("/api/v1/sessions/{session_id}", response_model=SessionResponse, summary="Get session details")
def get_session(session_id: str, db: Session = Depends(get_db)) -> SessionResponse:
    record = session_service.get_session_by_id(db=db, session_id=session_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recognition session '{session_id}' not found.",
        )
    return SessionResponse.model_validate(record)


@router.delete(
    "/api/v1/sessions/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete recognition session",
)
def delete_session(session_id: str, db: Session = Depends(get_db)) -> Response:
    deleted = session_service.delete_session(db=db, session_id=session_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recognition session '{session_id}' not found.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
