from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SupportedLanguage
from app.schemas import LanguageOut

router = APIRouter(prefix="/languages", tags=["Languages"])


@router.get("", response_model=list[LanguageOut])
def list_languages(db: Session = Depends(get_db)):
    return db.query(SupportedLanguage).order_by(SupportedLanguage.eighth_schedule.asc(), SupportedLanguage.english_name.asc()).all()
