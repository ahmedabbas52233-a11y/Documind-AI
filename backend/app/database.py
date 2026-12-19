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

# SQLite uses NullPool (no connection pooling); Postgres uses conservative
# pool settings suitable for serverless (Vercel / Railway).
_is_sqlite = _url.startswith("sqlite")
_engine_kwargs = (
    {"poolclass": NullPool}
    if _is_sqlite
    else {"pool_pre_ping": True, "pool_size": 2, "max_overflow": 2}
)

engine = create_async_engine(_url, echo=False, **_engine_kwargs)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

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
    """Create tables on startup — idempotent, safe for serverless cold starts."""
    __import__("app.models.user")
    __import__("app.models.document")
    global _initialised
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    _initialised = True
