import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import NavigationSession, User
from app.schemas import NavigationSessionCreate, NavigationSessionOut, NavigationSessionUpdate
from app.security import ensure_user_preferences, get_current_user

router = APIRouter(prefix="/navigation", tags=["Navigation & History"])


@router.post("/sessions", response_model=NavigationSessionOut, status_code=status.HTTP_201_CREATED)
def start_navigation_session(
    payload: NavigationSessionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = ensure_user_preferences(db, user)
    if not pref.location_history_consent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Location history saving is disabled in your privacy preferences.",
        )

    session = NavigationSession(
        user_id=user.id,
        origin_name=payload.origin_name,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        destination_name=payload.destination_name,
        destination_lat=payload.destination_lat,
        destination_lng=payload.destination_lng,
        travel_mode=payload.travel_mode,
        distance_meters=payload.distance_meters,
        duration_seconds=payload.duration_seconds,
        status="active",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.patch("/sessions/{session_id}", response_model=NavigationSessionOut)
def update_navigation_session(
    session_id: int,
    payload: NavigationSessionUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(NavigationSession)
        .filter(NavigationSession.id == session_id, NavigationSession.user_id == user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Navigation session not found.")

    if payload.reroute_count is not None:
        session.reroute_count = payload.reroute_count
    if payload.status is not None:
        session.status = payload.status
        if payload.status in ("completed", "cancelled"):
            session.ended_at = datetime.datetime.now(datetime.timezone.utc)

    db.commit()
    db.refresh(session)
    return session


@router.get("/history", response_model=list[NavigationSessionOut])
def get_navigation_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(NavigationSession)
        .filter(NavigationSession.user_id == user.id)
        .order_by(NavigationSession.started_at.desc())
        .limit(100)
        .all()
    )


@router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_navigation_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(NavigationSession).filter(NavigationSession.user_id == user.id).delete()
    db.commit()
