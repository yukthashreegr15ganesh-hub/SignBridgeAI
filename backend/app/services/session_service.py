from collections import defaultdict
from typing import Dict, List, Optional, Tuple

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.recognition_session import RecognitionSession
from app.schemas.schemas import (
    AnalyticsResponse,
    DailyActivityItem,
    LetterFrequencyItem,
    SessionCreate,
    SessionResponse,
)


def create_session(db: Session, payload: SessionCreate) -> RecognitionSession:
    record = RecognitionSession(
        source=payload.source,
        duration_seconds=round(payload.duration_seconds, 2),
        total_attempts=payload.total_attempts,
        confirmed_predictions=payload.confirmed_predictions,
        uncertain_predictions=payload.uncertain_predictions,
        letter_counts=payload.letter_counts,
        built_text=payload.built_text,
        avg_model_confidence=(
            round(payload.avg_model_confidence, 4)
            if payload.avg_model_confidence is not None
            else None
        ),
        avg_stability_score=(
            round(payload.avg_stability_score, 4)
            if payload.avg_stability_score is not None
            else None
        ),
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_sessions(
    db: Session,
    search: Optional[str] = None,
    source: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Tuple[List[RecognitionSession], int]:
    rows = list(db.scalars(select(RecognitionSession).order_by(desc(RecognitionSession.created_at))).all())
    filtered: List[RecognitionSession] = []
    search_q = search.strip().lower() if search else None
    source_q = source.strip().lower() if source else None

    for row in rows:
        if source_q and row.source.lower() != source_q:
            continue
        if search_q:
            haystack = " ".join(
                [
                    row.id.lower(),
                    row.source.lower(),
                    (row.built_text or "").lower(),
                    (row.notes or "").lower(),
                    " ".join((row.letter_counts or {}).keys()).lower(),
                ]
            )
            if search_q not in haystack:
                continue
        filtered.append(row)

    return filtered[offset : offset + limit], len(filtered)


def get_session_by_id(db: Session, session_id: str) -> Optional[RecognitionSession]:
    return db.get(RecognitionSession, session_id)


def delete_session(db: Session, session_id: str) -> bool:
    row = db.get(RecognitionSession, session_id)
    if row is None:
        return False
    db.delete(row)
    db.commit()
    return True


def compute_analytics(db: Session) -> AnalyticsResponse:
    rows = list(db.scalars(select(RecognitionSession).order_by(desc(RecognitionSession.created_at))).all())

    total_attempts = 0
    confirmed_predictions = 0
    uncertain_predictions = 0
    letter_totals: Dict[str, int] = defaultdict(int)
    daily_map: Dict[str, Dict[str, int]] = defaultdict(
        lambda: {"sessions": 0, "total_attempts": 0, "confirmed_predictions": 0}
    )
    conf_vals: List[float] = []
    stab_vals: List[float] = []

    for row in rows:
        total_attempts += row.total_attempts
        confirmed_predictions += row.confirmed_predictions
        uncertain_predictions += row.uncertain_predictions
        if row.avg_model_confidence is not None:
            conf_vals.append(row.avg_model_confidence)
        if row.avg_stability_score is not None:
            stab_vals.append(row.avg_stability_score)

        for letter, count in (row.letter_counts or {}).items():
            letter_totals[letter] += int(count)

        day_key = row.created_at.strftime("%Y-%m-%d")
        daily_map[day_key]["sessions"] += 1
        daily_map[day_key]["total_attempts"] += row.total_attempts
        daily_map[day_key]["confirmed_predictions"] += row.confirmed_predictions

    sorted_letters = sorted(letter_totals.items(), key=lambda item: (-item[1], item[0]))
    most_frequent = [LetterFrequencyItem(letter=k, count=v) for k, v in sorted_letters]
    daily_activity = [
        DailyActivityItem(
            date=day,
            sessions=vals["sessions"],
            total_attempts=vals["total_attempts"],
            confirmed_predictions=vals["confirmed_predictions"],
        )
        for day, vals in sorted(daily_map.items())
    ]

    return AnalyticsResponse(
        total_sessions=len(rows),
        total_attempts=total_attempts,
        confirmed_predictions=confirmed_predictions,
        uncertain_predictions=uncertain_predictions,
        most_frequent_letters=most_frequent,
        daily_activity=daily_activity,
        avg_model_confidence=round(sum(conf_vals) / len(conf_vals), 4) if conf_vals else None,
        avg_stability_score=round(sum(stab_vals) / len(stab_vals), 4) if stab_vals else None,
        recent_sessions=[SessionResponse.model_validate(r) for r in rows[:5]],
    )
