import os
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

settings = get_settings()

effective_db_url = settings.DATABASE_URL
if os.environ.get("VERCEL") and effective_db_url == "sqlite:///./easymaps.db":
    # Serverless filesystem is read-only outside /tmp when no external DATABASE_URL is configured
    effective_db_url = "sqlite:////tmp/easymaps.db"

connect_args = {"check_same_thread": False} if effective_db_url.startswith("sqlite") else {}

engine = create_engine(
    effective_db_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    if settings.is_postgres:
        with engine.begin() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
