import warnings
warnings.filterwarnings("ignore", ".*bcrypt.*", category=UserWarning)
warnings.filterwarnings("ignore", ".*crypt.*", category=DeprecationWarning)

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.database import init_db
from app.services.limiter import limiter
from app.routers.auth import router as auth_router
from app.routers.upload import router as upload_router
from app.routers.analyze import router as analyze_router
from app.routers.history import router as history_router  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    # A database problem must not take the whole API down (on serverless that
    # shows up as FUNCTION_INVOCATION_FAILED for every route). Log it and let
    # /health report it instead.
    app.state.db_error = None
    try:
        await init_db()
    except Exception as exc:  # noqa: BLE001
        logging.getLogger("documind").exception("Database initialisation failed")
        app.state.db_error = type(exc).__name__
    yield


app = FastAPI(
    title="DocuMind AI",
    version="2.0.0",
    description="Intelligent Document Analyzer API",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# ── Rate limiter ──────────────────────────────────────────────────────────────
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def _rate_limit(request: Request, exc: RateLimitExceeded):
    return JSONResponse(status_code=429, content={"detail": "Too many requests."})


# ── CORS — MUST be registered BEFORE routers ─────────────────────────────────
# Registering after routers causes preflight OPTIONS to return 405,
# silently blocking all browser API calls.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth_router,    prefix="/api/v1/auth")
app.include_router(upload_router,  prefix="/api/v1")
app.include_router(analyze_router, prefix="/api/v1")
app.include_router(history_router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
@app.get("/api/health", include_in_schema=False)
async def health(request: Request):
    from app import database

    db_error = getattr(request.app.state, "db_error", None)
    if db_error is not None:
        db_status = f"unavailable ({db_error})"
    elif database.using_fallback:
        db_status = "ok (temporary SQLite; DATABASE_URL unreachable)"
    else:
        db_status = "ok"
    return {"status": "healthy", "version": "2.0.0", "database": db_status}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
