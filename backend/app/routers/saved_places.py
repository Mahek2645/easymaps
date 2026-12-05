from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import RecentSearch, SavedPlace, User
from app.schemas import (
    RecentSearchCreate,
    RecentSearchOut,
    SavedPlaceCreate,
    SavedPlaceOut,
    SavedPlaceUpdate,
)
from app.security import get_current_user

router = APIRouter(tags=["Saved Places & Recents"])


@router.get("/saved-places", response_model=list[SavedPlaceOut])
def list_saved_places(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(SavedPlace)
        .filter(SavedPlace.user_id == user.id)
        .order_by(SavedPlace.created_at.desc())
        .all()
    )


@router.post("/saved-places", response_model=SavedPlaceOut, status_code=status.HTTP_201_CREATED)
def create_saved_place(
    payload: SavedPlaceCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.category in ("home", "work"):
        existing_slot = (
            db.query(SavedPlace)
            .filter(SavedPlace.user_id == user.id, SavedPlace.category == payload.category)
            .first()
        )
        if existing_slot:
            existing_slot.label = payload.label
            existing_slot.place_name = payload.place_name
            existing_slot.address = payload.address
            existing_slot.latitude = payload.latitude
            existing_slot.longitude = payload.longitude
            existing_slot.provider_place_id = payload.provider_place_id
            db.commit()
            db.refresh(existing_slot)
            return existing_slot

    place = SavedPlace(
        user_id=user.id,
        label=payload.label.strip(),
        category=payload.category,
        place_name=payload.place_name.strip(),
        address=payload.address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        provider_place_id=payload.provider_place_id,
    )
    db.add(place)
    db.commit()
    db.refresh(place)
    return place


@router.patch("/saved-places/{place_id}", response_model=SavedPlaceOut)
def update_saved_place(
    place_id: int,
    payload: SavedPlaceUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    place = (
        db.query(SavedPlace)
        .filter(SavedPlace.id == place_id, SavedPlace.user_id == user.id)
        .first()
    )
    if not place:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved place not found.")
    if payload.label is not None:
        place.label = payload.label.strip()
    if payload.category is not None:
        place.category = payload.category
    db.commit()
    db.refresh(place)
    return place


@router.delete("/saved-places/{place_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_place(
    place_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    place = (
        db.query(SavedPlace)
        .filter(SavedPlace.id == place_id, SavedPlace.user_id == user.id)
        .first()
    )
    if not place:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved place not found.")
    db.delete(place)
    db.commit()


@router.get("/recent-searches", response_model=list[RecentSearchOut])
def list_recent_searches(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(RecentSearch)
        .filter(RecentSearch.user_id == user.id)
        .order_by(RecentSearch.searched_at.desc())
        .limit(20)
        .all()
    )


@router.post("/recent-searches", response_model=RecentSearchOut, status_code=status.HTTP_201_CREATED)
def record_recent_search(
    payload: RecentSearchCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = RecentSearch(
        user_id=user.id,
        query=payload.query.strip(),
        language_code=payload.language_code,
        place_name=payload.place_name.strip(),
        address=payload.address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/recent-searches", status_code=status.HTTP_204_NO_CONTENT)
def clear_recent_searches(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(RecentSearch).filter(RecentSearch.user_id == user.id).delete()
    db.commit()
