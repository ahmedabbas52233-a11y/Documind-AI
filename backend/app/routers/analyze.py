import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.document import Document
from app.models.user import User
from app.routers.auth import get_current_active_user
from app.services.ai_analyzer import stream_analysis
from app.services.limiter import limiter

router = APIRouter(prefix="/analyze", tags=["Analyze"])
logger = logging.getLogger(__name__)


@router.post("/stream/{document_id}")
@limiter.limit("10/minute;100/day")
async def analyze_stream(
    request: Request,
    document_id: int,
    db: AsyncSession = Depends(get_db),  # noqa: B008 — FastAPI dependency injection
    current_user: User | None = Depends(get_current_active_user),  # noqa: B008
):
    result = await db.execute(select(Document).where(Document.id == document_id))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    if doc.user_id is not None and (not current_user or doc.user_id != current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    # SSE protocol: start → result (always sent) → done (always last).
    # The analyser never calls a paid API; see app/services/ai_analyzer.py.
    return StreamingResponse(
        stream_analysis(doc.extracted_text or ""),
        media_type="text/event-stream",
        headers={
            "Cache-Control":     "no-cache",
            "X-Accel-Buffering": "no",
            "Connection":        "keep-alive",
        },
    )
