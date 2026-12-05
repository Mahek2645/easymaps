from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SupportedLanguage, User
from app.schemas import PreferenceOut, PreferenceUpdate
from app.security import ensure_user_preferences, get_current_user

router = APIRouter(prefix="/preferences", tags=["Preferences"])


@router.get("", response_model=PreferenceOut)
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ensure_user_preferences(db, user)


@router.put("", response_model=PreferenceOut)
def update_preferences(
    payload: PreferenceUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = ensure_user_preferences(db, user)
    data = payload.model_dump(exclude_unset=True)

    for key in ("language_code", "voice_language_code"):
        if key in data:
            exists = db.query(SupportedLanguage).filter(SupportedLanguage.code == data[key]).first()
            if not exists:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Unsupported language code: {data[key]}",
                )

    for key, value in data.items():
        setattr(pref, key, value)

    db.commit()
    db.refresh(pref)
    return pref
