<div align="center">

# Documind

**Read any report in a minute, at no cost per document**

[![CI](https://github.com/ahmedabbas52233-a11y/Documind-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmedabbas52233-a11y/Documind-AI/actions)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/ahmedabbas52233-a11y/Documind-AI)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776ab)](https://python.org)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://react.dev)

Upload a PDF or a photo of a page. Documind summarises it, highlights the sentences that matter and lists every date, amount, percentage and deadline it finds.

**[Live demo](https://documind-ai-ruby.vercel.app)** · [Report Bug](../../issues) · [Request Feature](../../issues)

</div>

---

## Try it

Open the [live demo](https://documind-ai-ruby.vercel.app) and press **Try the sample report**. It analyses a short operations report, so you can see the highlighted summary and the margin of dates, amounts and deadlines without uploading anything.

---

## Features

| Feature | Description |
|---|---|
| 📄 **PDF Extraction** | Selectable text via `pdfplumber` |
| 🖼️ **Image OCR** | Tesseract with Windows auto-detect + graceful fallback |
| 🤖 **Zero-cost Analysis** | Summary, sentiment, key points and recommendations from a built-in Python NLP engine; optional free-tier LLM (Groq) |
| 🗓️ **Facts in the margin** | Dates, amounts, percentages and obligations ("must", "required", "due") pulled out with regular expressions |
| 📄 **Sample report** | One click loads a built-in document, so visitors can try it without a file |
| 🖨️ **Print or save as PDF** | A print stylesheet turns any analysis into a clean report |
| 🌊 **SSE Streaming** | Real-time delivery over Server-Sent Events |
| 🔐 **JWT Auth** | Access + refresh token rotation, bcrypt hashing |
| 📜 **History** | Full paginated document history per user |
| 👤 **Guest Mode** | Upload and analyse without an account |
| 🛡️ **Rate Limiting** | Per-IP throttling via `slowapi` |
| ♿ **Accessible** | WCAG 2.1 AA: skip nav, ARIA landmarks, live regions |
| 🐳 **Docker** | `docker-compose up` starts everything |

---

## Project Structure

```
documind/
├── api/
│   └── index.py             # Vercel serverless entry point
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app factory + rate limiting
│   │   ├── config.py        # Pydantic settings
│   │   ├── database.py      # Async SQLAlchemy engine
│   │   ├── models/          # SQLAlchemy ORM models
│   │   ├── schemas/         # Pydantic request/response schemas
│   │   ├── routers/         # auth · upload · analyze · history
│   │   └── services/        # extractor · security · limiter
│   ├── app/tests/           # pytest suite (22 tests)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── index.css        # Paper, ink and highlighter styles (Tailwind)
│   │   ├── api/             # Axios client, sample report and SSE streaming
│   │   ├── components/      # Navbar · Footer · Logo · FileDropZone · ErrorBoundary
│   │   └── pages/           # Landing · Auth · Upload · Analysis · History · 404
│   └── package.json
├── .github/workflows/ci.yml # CI: build + test on every push
├── vercel.json              # Full-stack Vercel deployment
└── docker-compose.yml
```

---

## Quick Start

### Prerequisites

| Tool | Version |
|---|---|
| Python | **3.11 or 3.12** (not 3.13/3.14: pydantic-core wheels missing) |
| Node.js | 18 LTS+ |
| PostgreSQL | 14+ (or use SQLite for local dev) |

### 1 · Clone

```bash
git clone https://github.com/ahmedabbas52233-a11y/Documind-AI.git
cd Documind-AI
```

### 2 · Docker (easiest)

```bash
docker-compose up --build
# Frontend → http://localhost:5173
# Backend  → http://localhost:8000
# Swagger  → http://localhost:8000/api/docs
```

### 3 · Manual setup

**Backend**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # fill in DATABASE_URL + SECRET_KEY
uvicorn app.main:app --reload --port 8000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

**Run tests**
```bash
cd backend && pytest app/tests/ -v
```

---

## Deploy to Vercel (full-stack)

### One-click

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/ahmedabbas52233-a11y/Documind-AI)

### Manual

1. Push to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → import this repo
3. Leave **Root Directory** as `/` (the `vercel.json` handles routing)
4. Set these **Environment Variables** in Vercel Dashboard → Settings:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://user:pass@host/db?ssl=require` (get from [Neon](https://neon.tech)) |
| `SECRET_KEY` | Any random 32+ char string |
| `GROQ_API_KEY` | Optional. Free key from [console.groq.com](https://console.groq.com) for LLM analysis; the built-in engine is used if blank |
| `CORS_ORIGINS` | `https://your-app.vercel.app` |

5. Click **Deploy**

> **Database**: Use [Neon](https://neon.tech), free serverless PostgreSQL, works perfectly with Vercel.  
> **File limit**: Vercel free tier caps requests at 4.5 MB. Set `MAX_FILE_SIZE=4194304` in env vars.

---

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`    | `/health` | - | Health check |
| `POST`   | `/api/v1/auth/register` | - | Create account |
| `POST`   | `/api/v1/auth/login` | - | Login → tokens |
| `GET`    | `/api/v1/auth/me` | Bearer | Current user |
| `POST`   | `/api/v1/upload/` | Optional | Upload + extract |
| `POST`   | `/api/v1/analyze/stream/{id}` | Optional | SSE analysis |
| `GET`    | `/api/v1/history/` | Required | Paginated history |
| `DELETE` | `/api/v1/history/{id}` | Required | Delete document |

**SSE protocol**
```
event: start   → analysis beginning
event: result  → {"analysis":"…","sentiment":"…","key_points":[…],"recommendations":[…]}
event: done    → always the final event
```

## How analysis stays free

Documind never calls a paid AI API, so running the live demo can't create a bill.

- **Built-in engine (default):** pure Python, no network. It scores sentences by keyword frequency for an extractive summary and key points, uses a word lexicon with negation handling for sentiment, and generates recommendations from signals it finds (dates, amounts, obligations such as "must" or "due").
- **Optional LLM:** set `GROQ_API_KEY` to a free [Groq](https://console.groq.com) key to use `llama-3.1-8b-instant`. The free tier rejects requests over its limits instead of charging. Each server instance also stops after `AI_DAILY_LIMIT` LLM calls a day, and any error, timeout or limit falls back to the built-in engine.
- **Rate limits:** 10 analyses per minute and 100 per day per IP.
- `OPENAI_API_KEY` is deliberately ignored, so a leftover key can't be used.

---

## Environment Variables

| Variable | Default | Required |
|---|---|---|
| `DATABASE_URL` | `sqlite+aiosqlite:///./documind.db` (`/tmp/documind.db` on Vercel) | ✅ for persistent data |
| `SECRET_KEY` | `change-me` | ✅ |
| `GROQ_API_KEY` | `""` | None (built-in engine if blank) |
| `GROQ_MODEL` | `llama-3.1-8b-instant` | - |
| `AI_DAILY_LIMIT` | `50` | None (max LLM calls per server instance per day) |
| `CORS_ORIGINS` | `http://localhost:5173` | ✅ in prod |
| `MAX_FILE_SIZE` | `5242880` | - |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `15` | - |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | - |

---

## Tech Stack

**Backend**: FastAPI · SQLAlchemy 2 async · asyncpg · pdfplumber · pytesseract · python-jose · passlib · slowapi

**Frontend**: React 18 · Vite 5 · Tailwind CSS 3 · React Router 6 · Axios · Lucide React · Inter font

## Contributing

Issues and pull requests are welcome. To get started:

1. Fork the repo and create a branch from `main`.
2. Follow the setup steps above and make sure the tests pass.
3. Open a pull request that explains what you changed and why.

Not sure where to start? Open an issue describing what you would like to work on and I will help you scope it.

---

## License

MIT © 2025 Ahmad Abbas Hussain
