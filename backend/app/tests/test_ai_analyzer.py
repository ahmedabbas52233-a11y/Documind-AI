"""Tests for the free local analysis engine (no network, no API key)."""
import json

import pytest

from app.services.ai_analyzer import document_facts, local_analysis, stream_analysis

REPORT = (
    "Quarterly Report. Revenue increased by 18% to $2.4 million, driven by strong growth "
    "in the subscription business. Customer retention improved and the support team "
    "resolved most issues within one day. The board must approve the new budget by "
    "15 March 2027. Marketing spend rose slightly, but overall profit reached a record "
    "level. The company expects continued growth and plans to hire five engineers. "
    "Leadership thanked the team for an excellent quarter and a successful product launch."
)


def test_local_analysis_shape():
    r = local_analysis(REPORT)
    assert {"analysis", "sentiment", "key_points", "recommendations"} <= r.keys()
    assert r["engine"] == "local"
    assert r["sentiment"] in {"positive", "neutral", "negative"}
    assert r["key_points"] and r["recommendations"]


def test_local_analysis_detects_positive_report_and_signals():
    r = local_analysis(REPORT)
    assert r["sentiment"] == "positive"
    recs = " ".join(r["recommendations"]).lower()
    assert "date" in recs          # 15 March 2027
    assert "figures" in recs       # $2.4 million / 18%
    assert "obligations" in recs   # "must approve"


def test_local_analysis_negative():
    text = ("The project failed to meet its deadline. Several critical errors caused "
            "losses and delays, and the audit found a serious breach. Customers reported "
            "poor service and the risk of further problems is high.")
    assert local_analysis(text)["sentiment"] == "negative"


def test_local_analysis_handles_empty_text():
    r = local_analysis("")
    assert r["sentiment"] == "neutral"
    assert "text" in r["analysis"].lower()


@pytest.mark.parametrize("amount", [
    "PKR 42 million", "PKR 3.4 million", "Rs. 3,400,000",
    "$5 thousand", "USD 7 THOUSANDS", "£2 Millions", "€1 billion", "$3 billions",
    "₹1 lakh", "Rs. 2 Lakhs", "PKR 1 crore", "₹4 CRORES", "$5k", "£1.2m", "USD 8 BN",
])
def test_money_amount_keeps_scale_and_original_case(amount):
    assert document_facts(f"Revenue reached {amount}.")["facts"]["amounts"] == [amount]


def test_money_scale_does_not_consume_the_start_of_another_word():
    text = "PKR 500 more, $42 millionaires and £3 kilograms."
    assert document_facts(text)["facts"]["amounts"] == ["PKR 500", "$42", "£3"]


async def test_stream_protocol_without_api_key():
    events = [chunk async for chunk in stream_analysis(REPORT)]
    assert events[0].startswith("event: start")
    assert events[-1].startswith("event: done")
    payload = json.loads(events[1].split("data: ", 1)[1])
    assert payload["engine"] == "local"


async def test_health_alias(client):
    r = await client.get("/api/health")
    assert r.status_code == 200


def test_database_url_normalisation():
    from app.database import _normalise_url

    neon = "postgresql://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require"
    assert _normalise_url(neon) == "postgresql+asyncpg://u:p@ep-x.neon.tech/db?ssl=require"
    assert _normalise_url("postgres://u:p@h/db").startswith("postgresql+asyncpg://")
    sqlite = "sqlite+aiosqlite:///./x.db"
    assert _normalise_url(sqlite) == sqlite


async def test_routes_work_without_trailing_slash(client):
    """Vercel's /api rewrite doesn't forward trailing-slash paths, so the
    frontend calls these without one; they must not redirect."""
    r = await client.get("/api/v1/history")
    assert r.status_code == 401  # reached the handler (auth required), no 307
    r = await client.post("/api/v1/upload")
    assert r.status_code == 422  # reached the handler (file missing), no 307


async def test_init_db_falls_back_when_database_unreachable(monkeypatch, tmp_path):
    from app import database

    bad = database._make_engine("postgresql+asyncpg://u:p@127.0.0.1:1/none")
    monkeypatch.setattr(database, "engine", bad)
    monkeypatch.setattr(database, "FALLBACK_URL", f"sqlite+aiosqlite:///{tmp_path}/fb.db")
    monkeypatch.setattr(database, "using_fallback", False)
    monkeypatch.setattr(database, "async_session", database.async_session)
    monkeypatch.setattr(database, "_initialised", database._initialised)
    await database.init_db()
    assert database.using_fallback is True
    assert str(database.engine.url).startswith("sqlite")


def test_local_analysis_reports_facts():
    from app.services.ai_analyzer import local_analysis

    text = (
        "Revenue grew 18% this quarter to PKR 42 million across the region. "
        "The finance team must finish the upgrade by 15 January 2027 at the latest. "
        "Customer satisfaction improved to 92% and the support team resolved most tickets. "
        "The budget of $12,000 was approved for the new delivery vans this year."
    )
    result = local_analysis(text)
    facts = result["facts"]
    assert "18%" in facts["percentages"] and "92%" in facts["percentages"]
    assert any("42 million" in a for a in facts["amounts"])
    assert any("15 January 2027" in d for d in facts["dates"])
    assert facts["obligations"], "the 'must' sentence should be listed"
    assert result["stats"]["words"] > 40
    assert result["keywords"]
