import os

from pydantic_settings import BaseSettings, SettingsConfigDict

# Vercel's filesystem is read-only except /tmp, so the default SQLite file
# must live there (data is ephemeral; set DATABASE_URL to Postgres to persist).
_DEFAULT_DB = (
    "sqlite+aiosqlite:////tmp/documind.db"
    if os.environ.get("VERCEL")
    else "sqlite+aiosqlite:///./documind.db"
)


class Settings(BaseSettings):
    """
    Primary field names are UPPERCASE to match env var keys and all existing
    router / service code. Lowercase property aliases are provided for the
    small number of files that reference them in lowercase.
    """

    # ── Database ──────────────────────────────────────────────────────────────
    DATABASE_URL: str = _DEFAULT_DB

    # ── JWT / Auth ────────────────────────────────────────────────────────────
    SECRET_KEY:                  str = "change-me-to-a-random-string-at-least-32-chars"
    ALGORITHM:                   str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS:   int = 7

    # ── Analysis engine ───────────────────────────────────────────────────────
    # No paid API is ever called. By default a free local analyser runs.
    # Optionally set GROQ_API_KEY (free tier, no card) for LLM analysis;
    # AI_DAILY_LIMIT caps LLM calls per server instance per day.
    GROQ_API_KEY:   str = ""
    GROQ_MODEL:     str = "llama-3.1-8b-instant"
    AI_DAILY_LIMIT: int = 50

    # ── Upload ────────────────────────────────────────────────────────────────
    MAX_FILE_SIZE: int = 5 * 1024 * 1024   # 5 MB (set 4194304 on Vercel free tier)

    # ── CORS ──────────────────────────────────────────────────────────────────
    CORS_ORIGINS: str = "http://localhost:5173"

    # ── Lowercase property aliases ─────────────────────────────────────────────
    @property
    def database_url(self) -> str:          # used by database.py + alembic/env.py
        return self.DATABASE_URL

    def model_post_init(self, __context) -> None:
        # Vercel's Neon integration sets POSTGRES_URL (and DATABASE_URL when no
        # prefix is chosen). Use POSTGRES_URL when DATABASE_URL was not given.
        if "DATABASE_URL" not in os.environ and os.environ.get("POSTGRES_URL"):
            self.DATABASE_URL = os.environ["POSTGRES_URL"]

    @property
    def cors_origins_list(self) -> list[str]:   # used by main.py CORS middleware
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    # SettingsConfigDict (from pydantic_settings) — not pydantic.ConfigDict
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
