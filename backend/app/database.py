import logging
import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import declarative_base
from sqlalchemy.pool import NullPool

from app.config import settings


def _normalise_url(url: str) -> str:
    """
    Make provider connection strings work with the asyncpg driver.

    Neon/Heroku-style URLs use postgres:// or postgresql:// and libpq options
    such as ?sslmode=require&channel_binding=require, which asyncpg rejects
    at connect time. Convert them to postgresql+asyncpg:// with ?ssl=...
    """
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+asyncpg://" + url[len(prefix):]
            break
    if not url.startswith("postgresql+asyncpg://"):
        return url
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    sslmode = query.pop("sslmode", None)
    query.pop("channel_binding", None)
    if sslmode and "ssl" not in query and sslmode != "disable":
        query["ssl"] = "require"
    return urlunsplit(parts._replace(query=urlencode(query)))


_url = _normalise_url(settings.DATABASE_URL)

# Used when the configured database can't be reached, so the app keeps working
# (data then lives only for the life of the server instance).
FALLBACK_URL = (
    "sqlite+aiosqlite:////tmp/documind.db"
    if os.environ.get("VERCEL")
    else "sqlite+aiosqlite:///./documind.db"
)


def _make_engine(url: str):
    # SQLite uses NullPool (no connection pooling); Postgres uses conservative
    # pool settings suitable for serverless (Vercel / Railway) and a short
    # connect timeout so a bad DATABASE_URL fails fast.
    if url.startswith("sqlite"):
        return create_async_engine(url, echo=False, poolclass=NullPool)
    return create_async_engine(
        url,
        echo=False,
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=2,
        connect_args={"timeout": 5},
    )


engine = _make_engine(_url)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
using_fallback = False

Base = declarative_base()


_initialised = False


async def get_db():
    # Serverless runtimes don't always run the ASGI lifespan, so make sure the
    # tables exist before the first query (create_all is idempotent).
    if not _initialised:
        await init_db()
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Create tables on startup. Idempotent, safe for serverless cold starts.

    If the configured database is unreachable, switch to a local SQLite file
    instead of failing every request.
    """
    __import__("app.models.user")
    __import__("app.models.document")
    global _initialised, engine, async_session, using_fallback
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    except Exception as exc:
        if str(engine.url).startswith("sqlite"):
            raise
        logging.getLogger("documind").warning(
            "DATABASE_URL unreachable (%s); using temporary SQLite instead", type(exc).__name__
        )
        await engine.dispose()
        engine = _make_engine(FALLBACK_URL)
        async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
        using_fallback = True
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    _initialised = True
