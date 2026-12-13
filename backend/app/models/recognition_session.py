import uuid
from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.database.session import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class RecognitionSession(Base):
    """Persisted ISL recognition session summary and letter history."""

    __tablename__ = "recognition_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="webcam")
    duration_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    confirmed_predictions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    uncertain_predictions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    letter_counts: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    built_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    avg_model_confidence: Mapped[float | None] = mapped_column(Float, nullable=True, default=None)
    avg_stability_score: Mapped[float | None] = mapped_column(Float, nullable=True, default=None)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
