import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.routers import analytics, assistant, auth, languages, navigation, places, preferences, routes, saved_places
from app.seed_languages import seed_supported_languages

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("easymaps.api")
settings = get_settings()

_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_supported_languages(db)
    finally:
        db.close()
    logger.info("EasyMaps API started (provider=%s)", settings.MAPS_PROVIDER)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Multilingual Voice-First Navigation API for India supporting all 22 Eighth Schedule languages + English.",
    lifespan=lifespan,
)


@app.middleware("http")
async def rate_limit_and_log(request: Request, call_next):
    if request.method != "OPTIONS":
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = _rate_buckets[client_ip]
        while bucket and now - bucket[0] > 60.0:
            bucket.popleft()
        if len(bucket) >= settings.RATE_LIMIT_PER_MINUTE:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded. Please wait a moment before retrying."},
            )
        bucket.append(now)

    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info("%s %s -> %s (%.1f ms)", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


# Added after rate_limit_and_log so CORS wraps all responses including 429/500
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "maps_provider": settings.MAPS_PROVIDER,
        "database": "postgres" if settings.is_postgres else "sqlite",
    }


API_PREFIX = "/api/v1"
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(languages.router, prefix=API_PREFIX)
app.include_router(preferences.router, prefix=API_PREFIX)
app.include_router(places.router, prefix=API_PREFIX)
app.include_router(routes.router, prefix=API_PREFIX)
app.include_router(saved_places.router, prefix=API_PREFIX)
app.include_router(navigation.router, prefix=API_PREFIX)
app.include_router(analytics.router, prefix=API_PREFIX)
app.include_router(assistant.router, prefix=API_PREFIX)
