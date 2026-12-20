"""
Document analysis service.

Billing safety: this module never calls a paid API.

* Default engine ("local"): a pure-Python analyser (extractive summary,
  lexicon sentiment, rule-based recommendations). No network, no cost.
* Optional engine ("groq"): used only when GROQ_API_KEY is set. Groq's free
  tier rejects requests over its limits instead of charging, and every call
  is also capped by AI_DAILY_LIMIT. Any error, timeout or cap falls back to
  the local engine, so the user always gets a result.

OpenAI is intentionally not supported, so a leftover OPENAI_API_KEY in the
environment has no effect.
"""
from __future__ import annotations

import json
import logging
import re
from collections import Counter
from collections.abc import AsyncGenerator
from datetime import date

from app.config import settings

logger = logging.getLogger(__name__)

# ── Optional free-tier LLM (Groq, OpenAI-compatible API) ─────────────────────
_GROQ_BASE_URL = "https://api.groq.com/openai/v1"

_SYSTEM_PROMPT = """You are DocuMind, an expert document analyst.
Analyse the provided document text and respond with ONLY a valid JSON object:
{
  "analysis": "<2-4 paragraph narrative summary>",
  "sentiment": "<positive|neutral|negative>",
  "key_points": ["<point>", "<point>", "<point>"],
  "recommendations": ["<action>", "<action>", "<action>"]
}
Return ONLY valid JSON. No markdown fences. No extra text."""

# Per-process daily counter. Serverless instances each keep their own count,
# so this is a ceiling per instance on top of Groq's own free-tier limits.
_usage = {"day": date.today(), "count": 0}


def _llm_budget_available() -> bool:
    today = date.today()
    if _usage["day"] != today:
        _usage["day"], _usage["count"] = today, 0
    return _usage["count"] < settings.AI_DAILY_LIMIT


# ── Local engine ──────────────────────────────────────────────────────────────
_STOPWORDS_TEXT = """
a about above after again against all also am an and any are as at be because been
before being below between both but by can could did do does doing down during each
few for from further had has have having he her here hers herself him himself his how
i if in into is it its itself just let me more most my myself no nor not now of off on
once only or other our ours ourselves out over own per same she should so some such than
that the their theirs them themselves then there these they this those through to too
under until up upon us very was we were what when where which while who whom why will
with within without would you your yours yourself yourselves may might must shall also
one two three new use used using via etc page pkr usd gbp eur inr rs
"""
_STOPWORDS = set(_STOPWORDS_TEXT.split())

_POSITIVE_TEXT = """
achieve achieved achievement advantage beneficial benefit benefits best better boost
clear confident effective efficient excellent exceed exceeded exceeds favourable
favorable gain gains good great growth happy improve improved improvement improvements
increase increased innovative opportunity opportunities optimistic outstanding pleased
positive profit profitable progress record reliable resolved robust secure stable
strong strength strengths success successful support thank thanks valuable win
"""
_POSITIVE = set(_POSITIVE_TEXT.split())

_NEGATIVE_TEXT = """
bad breach concern concerns critical damage decline declined decrease deficit delay
delayed difficult difficulty error errors fail failed failure fraud harm issue issues
late liability loss losses negative overdue penalty poor problem problems risk risks
shortfall threat unable unfortunately urgent violation weak weakness worse worst
"""
_NEGATIVE = set(_NEGATIVE_TEXT.split())

_NEGATIONS = {"not", "no", "never", "without", "hardly", "neither", "nor"}

_WORD_RE = re.compile(r"[A-Za-z][A-Za-z'\-]+")
_URL_RE = re.compile(r"(https?://|www\.)\S+|\S+@\S+\.\w+", re.IGNORECASE)
_DATE_RE = re.compile(
    r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|"
    r"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(,\s*\d{4})?|"
    r"\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(\s+\d{4})?)\b",
    re.IGNORECASE,
)
# A currency sign or code, a number, and an optional scale word. The \b after the
# scale word keeps "PKR 500 more" from being read as "PKR 500 m".
_MONEY_RE = re.compile(
    r"(?:[$£€₹]|\b(?:usd|gbp|eur|pkr|rs\.?)\s?)\s?\d[\d,]*(?:\.\d+)?"
    r"(?:\s?(?:thousand|million|billion|trillion|lakhs?|lacs?|crores?|bn|k|m)\b)?",
    re.IGNORECASE,
)
_PERCENT_RE = re.compile(r"\d+(\.\d+)?\s?%")
_OBLIGATION_RE = re.compile(r"\b(must|shall|required|requirement|deadline|due|no later than|obligat\w*)\b", re.IGNORECASE)


def _sentences(text: str) -> list[str]:
    text = re.sub(r"\s+", " ", text).strip()
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])", text)
    return [p.strip() for p in parts if 25 <= len(p.strip()) <= 600]


def _words(text: str) -> list[str]:
    return [w.lower().strip("'-") for w in _WORD_RE.findall(_URL_RE.sub(" ", text))]


def _sentiment(words: list[str]) -> str:
    pos = neg = 0
    for i, w in enumerate(words):
        negated = any(p in _NEGATIONS for p in words[max(0, i - 3):i])
        if w in _POSITIVE:
            neg, pos = (neg + 1, pos) if negated else (neg, pos + 1)
        elif w in _NEGATIVE:
            pos, neg = (pos + 1, neg) if negated else (pos, neg + 1)
    total = pos + neg
    if total < 3:
        return "neutral"
    score = (pos - neg) / total
    if score > 0.2:
        return "positive"
    if score < -0.2:
        return "negative"
    return "neutral"


def _shorten(sentence: str, limit: int = 220) -> str:
    if len(sentence) <= limit:
        return sentence
    cut = sentence[:limit].rsplit(" ", 1)[0]
    return cut.rstrip(",;:") + "…"


def _unique(items: list[str], limit: int = 6) -> list[str]:
    seen: list[str] = []
    for item in items:
        item = re.sub(r"\s+", " ", item).strip(" .,;")
        if item and item.lower() not in {s.lower() for s in seen}:
            seen.append(item)
        if len(seen) >= limit:
            break
    return seen


def document_facts(text: str) -> dict:
    """Counts, top keywords and the dates, amounts and percentages in the text."""
    clean = (text or "").strip()
    words = _words(clean)
    content = [w for w in words if w not in _STOPWORDS and len(w) > 2]
    keywords = [w for w, _ in Counter(content).most_common(8)]
    obligations = [
        _shorten(s, 200) for s in _sentences(clean) if _OBLIGATION_RE.search(s)
    ]
    return {
        "stats": {
            "words": len(words),
            "sentences": len(_sentences(clean)),
            "reading_minutes": max(1, round(len(words) / 220)) if words else 0,
        },
        "keywords": keywords,
        "facts": {
            "dates": _unique([m.group(0) for m in _DATE_RE.finditer(clean)]),
            "amounts": _unique([m.group(0) for m in _MONEY_RE.finditer(clean)]),
            "percentages": _unique([m.group(0) for m in _PERCENT_RE.finditer(clean)]),
            "obligations": obligations[:4],
        },
    }


def local_analysis(text: str) -> dict:
    """Analyse text without any external service."""
    clean = (text or "").strip()
    words = _words(clean)

    if len(words) < 15:
        return {
            "analysis": (
                "Very little readable text could be extracted from this document, so there "
                "is not enough content to summarise. If it is a scan or photo, a sharper, "
                "well-lit image or a text-based PDF will give much better results."
            ),
            "sentiment": "neutral",
            "key_points": ["Little or no machine-readable text was found"],
            "recommendations": [
                "Upload a text-based PDF instead of a scan if one is available",
                "For photos, use good lighting and keep the page flat and in focus",
            ],
            "engine": "local",
            **document_facts(clean),
        }

    content = [w for w in words if w not in _STOPWORDS and len(w) > 2]
    freq = Counter(content)
    top_freq = freq.most_common(1)[0][1] if freq else 1
    keywords = [w for w, _ in freq.most_common(8)]

    sents = _sentences(clean)
    scored: list[tuple[float, int, str]] = []
    for idx, s in enumerate(sents):
        sw = [w for w in _words(s) if w in freq]
        if not sw:
            continue
        score = sum(freq[w] / top_freq for w in sw) / (len(sw) ** 0.6)
        if idx < 3:
            score *= 1.15  # opening sentences usually frame the document
        scored.append((score, idx, s))

    best = sorted(scored, reverse=True)
    summary_sents = [s for _, _, s in sorted(best[:4], key=lambda t: t[1])]
    point_sents = [s for _, _, s in best[:5]]

    n_words = len(words)
    minutes = max(1, round(n_words / 220))
    overview = (
        f"This document contains about {n_words:,} words (roughly a {minutes}-minute read). "
        f"Its most frequent themes are {', '.join(keywords[:5])}."
    )
    body = " ".join(_shorten(s, 400) for s in summary_sents) if summary_sents else ""
    analysis = overview + ("\n\n" + body if body else "")

    sentiment = _sentiment(words)

    key_points = [_shorten(s) for s in point_sents] or [
        f"Frequently mentioned terms: {', '.join(keywords[:6])}"
    ]

    recs: list[str] = []
    dates = _DATE_RE.findall(clean)
    if dates:
        recs.append(f"Note the {len(dates)} date(s) mentioned and add any deadlines to your calendar")
    if _OBLIGATION_RE.search(clean):
        recs.append("Review the obligations and requirements (\"must\", \"shall\", \"due\") before acting")
    if _MONEY_RE.search(clean) or _PERCENT_RE.search(clean):
        recs.append("Double-check the figures and amounts against your own records")
    if sentiment == "negative":
        recs.append("Address the concerns and risks the document raises with the people responsible")
    elif sentiment == "positive":
        recs.append("Highlight the positive outcomes when sharing this document with others")
    if n_words > 1500:
        recs.append("Share the key points above as a short brief rather than the full document")
    recs.append(f"Search the document for \"{keywords[0]}\" to find the most relevant sections")

    return {
        "analysis": analysis,
        "sentiment": sentiment,
        "key_points": key_points,
        "recommendations": recs[:5],
        "engine": "local",
        **document_facts(clean),
    }


# ── Optional Groq engine ──────────────────────────────────────────────────────
async def _groq_analysis(text: str) -> dict | None:
    if not settings.GROQ_API_KEY or not _llm_budget_available():
        return None
    try:
        from openai import AsyncOpenAI  # OpenAI-compatible client, pointed at Groq

        client = AsyncOpenAI(
            api_key=settings.GROQ_API_KEY,
            base_url=_GROQ_BASE_URL,
            timeout=20.0,
            max_retries=0,
        )
        _usage["count"] += 1
        response = await client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": f"Document text:\n\n{text[:12_000]}"},
            ],
            max_tokens=900,
            temperature=0.3,
            response_format={"type": "json_object"},
        )
        data = json.loads(response.choices[0].message.content or "")
        if not isinstance(data, dict) or "analysis" not in data:
            return None
        if data.get("sentiment") not in {"positive", "neutral", "negative"}:
            data["sentiment"] = "neutral"
        data.setdefault("key_points", [])
        data.setdefault("recommendations", [])
        data["engine"] = "groq"
        return data
    except Exception as exc:  # noqa: BLE001 — any failure falls back to the free local engine
        logger.warning("Groq analysis unavailable, using local engine: %s", exc)
        return None


async def analyse(text: str) -> dict:
    llm = await _groq_analysis(text)
    if llm is None:
        return local_analysis(text)
    return {**document_facts(text), **llm}


async def stream_analysis(text: str) -> AsyncGenerator[str, None]:
    """
    Yields SSE-formatted strings.
    Protocol: event:start → event:result (JSON) → event:done (always last)
    """
    def _sse(event: str, data: str) -> str:
        return f"event: {event}\ndata: {data}\n\n"

    yield _sse("start", "")
    try:
        payload = await analyse(text)
    except Exception:  # the client must always receive a result
        logger.exception("Analysis failed")
        payload = local_analysis("")
    yield _sse("result", json.dumps(payload))
    yield _sse("done", "")
