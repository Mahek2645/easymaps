from typing import Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AnalyticsEvent, User
from app.schemas import AnalyticsEventCreate, AnalyticsSummaryOut
from app.security import get_current_user_optional

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.post("/events", status_code=status.HTTP_202_ACCEPTED)
def record_event(
    payload: AnalyticsEventCreate,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    event = AnalyticsEvent(
        user_id=user.id if user else None,
        session_id=payload.session_id,
        event_name=payload.event_name,
        properties=payload.properties,
    )
    db.add(event)
    db.commit()
    return {"recorded": True}


@router.get("/summary", response_model=AnalyticsSummaryOut)
def get_analytics_summary(db: Session = Depends(get_db)):
    rows = (
        db.query(AnalyticsEvent.event_name, func.count(AnalyticsEvent.id))
        .group_by(AnalyticsEvent.event_name)
        .all()
    )
    counts = {name: int(count) for name, count in rows}
    total = sum(counts.values())
    return AnalyticsSummaryOut(total_events=total, event_counts=counts)
