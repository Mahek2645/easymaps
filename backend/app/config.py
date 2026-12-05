from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "EasyMaps API"
    APP_ENV: str = "development"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    DATABASE_URL: str = "sqlite:///./easymaps.db"

    JWT_SECRET_KEY: str = "dev-only-secret-change-in-production-easymaps-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 10080

    MAPS_PROVIDER: str = "osm"  # "osm" or "google"
    GOOGLE_MAPS_API_KEY: str = ""
    ORS_API_KEY: str = ""
    OSM_USER_AGENT: str = "EasyMaps/1.0 (https://easymaps.in; contact@easymaps.in)"

    FIREBASE_CREDENTIALS_PATH: str = ""
    FIREBASE_PROJECT_ID: str = ""

    AI_GATEWAY_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GOOGLE_GENERATIVE_AI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    RATE_LIMIT_PER_MINUTE: int = 120

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_postgres(self) -> bool:
        return self.DATABASE_URL.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
