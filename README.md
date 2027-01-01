# IncluDO

**IncluDO** is a prototype bilingual (Italian & English) RAG-based orientation chatbot built for a master's project. It demonstrates how an AI assistant can match users with **free** training pathways in Italian village crafts (*artigianato dei borghi*), sustainable tourism, and digital skills.

It guides users through a structured 5-step orientation flow, recommends matching items from a curated sample catalog as interactive cards, and lets users export their recommended paths as a downloadable PNG summary.

> **Disclaimer:** IncluDO is an educational prototype using a **simulated dataset**. The courses, schedules, and details shown are for demonstration purposes only and do not represent live, enrollable programs.

## Live Demo

- **Web App**: https://includo-chatbot-frontend.vercel.app
- **Backend API**: https://includo-chatbot-backend.vercel.app

---

## Features

- **Bilingual Onboarding & Auto-Detection**: Seamless Italian (`IT`) and English (`EN`) experience with explicit language switching and automatic detection.
- **5-Step Guided Orientation**: Tracks progress across *Interest*, *Time*, *Format (Remote/In-person)*, *Goal*, and *Level*, including prose-first discovery prompts and open post-recommendation follow-up Q&A.
- **RAG Course Recommendations**: Uses MongoDB Atlas vector search and the Gemini API to match user profiles against a curated sample catalog of 12 courses and display 1–2 structured recommendation cards.
- **Responsive Chat UX**: Optimistic message rendering and immediate input clearing with automatic error rollback and focus restoration.
- **PNG Export**: Users can download a formatted PNG summary card of their recommended courses directly from the browser.
- **Persistent Sessions**: Conversation history is stored in MongoDB and tied to a browser session ID, with one-click reset (`DELETE /api/chat/:sessionId`).
- **Serverless-Ready**: Configured for deployment on Vercel with MongoDB connection pooling, Vite dev proxying, production API rewrites, and a daily keep-alive cron job.

---

## Security & Guardrails

- **Shared Serverless Rate Limiting**: `POST /api/chat` enforces **20 requests/minute per IP** across parallel Vercel instances using an atomic `findOneAndUpdate` counter in MongoDB (`rate_limits`). Client IPs are SHA-256 hashed before storage—no raw IPs are persisted.
- **Automatic Cleanup (TTL Index)**: `ensureRateLimitIndex()` programmatically creates and maintains a MongoDB TTL index (`expiresAt_1`, `expireAfterSeconds: 0`) on cold start so expired rate-limit buckets are automatically purged.
- **Input Validation & Fail-Closed Secrets**: Enforces a 1 MB JSON body limit (`413`), malformed JSON handling (`400`), 4,000-character message cap (`400`), and strict string validation against NoSQL operator injection. Protected endpoints (`/api/cron/keepalive`, `/api/courses/ingest`) fail closed when `CRON_SECRET` or `INGEST_API_KEY` are missing.
- **Least-Privilege Database Access**: MongoDB Atlas credentials are scoped strictly to `readWrite` on `includo_db`.
- **Client-Side Privacy**: Browser `localStorage` stores only `includo_language` and an anonymous `includo_session_id` UUID—no API keys, credentials, or PII.
- **AI Safety & Grounding**: Resists prompt-injection attempts without leaking system instructions or internal `[STEP:...]` tags, enforces modality constraints (e.g., no in-person-only craft courses when online-only is requested), and declines out-of-scope queries without fabricating courses or contact details.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS v4, `react-markdown`
- **Backend**: Node.js, Express, MongoDB (Atlas), Gemini API, `@vercel/functions`
- **CI & Deployment**: GitHub Actions (`ci.yml`), Vercel (two separate projects: `backend/` and `frontend/`)

---

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml         # CI quality checks (lint, format, test, build)
├── backend/
│   ├── data/              # Sample course data files for RAG ingestion
│   ├── server.js          # Express app (serverless-compatible via process.env.VERCEL)
│   ├── package.json
│   ├── .env.example
│   └── vercel.json        # File bundling & keep-alive cron configuration
├── frontend/
│   ├── src/
│   │   ├── components/    # ChatMessage, CourseCard, IncludoAvatar, Modal, ProgressBar
│   │   ├── hooks/         # useChat, useSession
│   │   ├── i18n/          # IT/EN translations
│   │   ├── utils/         # messageParser, canvasExport
│   │   ├── App.jsx        # Root layout shell & composer
│   │   ├── index.css      # Tailwind v4 imports & custom wallpaper styling
│   │   └── main.jsx       # React entry point
│   ├── index.html
│   ├── vite.config.js     # Dev server with /api proxy to localhost:5001
│   ├── package.json
│   ├── .env.example
│   └── vercel.json        # Production /api rewrites to backend Vercel URL
├── .gitignore
└── README.md
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/chat` | Public (20 req/min/IP) | Processes user messages, updates the 5-step flow, and returns RAG course recommendations |
| `DELETE` | `/api/chat/:sessionId` | Public | Clears stored conversation history for the given session ID |
| `POST` | `/api/courses/ingest` | `x-ingest-key` header | Seeds/re-embeds the sample course catalog into MongoDB Atlas |
| `GET` | `/api/cron/keepalive` | `CRON_SECRET` | Scheduled keep-alive check invoked by Vercel Cron |

---

## Local Development

### Prerequisites

- **Node.js** (v18+ recommended; CI runs on Node.js 22)
- **MongoDB** (local instance or MongoDB Atlas cluster)
- **Gemini API Key**

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `backend/.env` with your real values (`INGEST_API_KEY` is optional locally; `CRON_SECRET` is only needed on Vercel Production). Start the backend:

```bash
npm run dev
```

By default, the Express server runs on `http://localhost:5001`.

### 2. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
```

> **Note:** Leave `VITE_API_URL` unset in `frontend/.env` so Vite proxies `/api` requests directly to `http://localhost:5001` (matching production behavior).

Start the Vite dev server:

```bash
npm run dev
```

Open the local URL shown in the terminal (typically `http://localhost:5173`).

### 3. Scripts & Testing

Run these checks locally inside `backend/` or `frontend/` before opening a Pull Request:

```bash
npm run typecheck      # Run JSDoc static type checking
npm run lint           # Run linter
npm run format:check   # Verify code formatting
npm test               # Run test suite
npm run build          # Frontend only: build production Vite bundle
```

---

## CI & Quality Checks

GitHub Actions (`.github/workflows/ci.yml`) runs two parallel jobs on every `push` and `pull_request` targeting `main` using Node.js 22:

- **Backend (`lint`, `format:check`, `test`)**
- **Frontend (`lint`, `format:check`, `test`, `build`)**

---

## Environment Variables

### Backend (`backend/.env` & Vercel Backend Project)

| Variable | Required | Vercel Type | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Secret (Prod) | Google AI Studio API key |
| `GEMINI_CHAT_MODEL` | Yes | Config (Prod) | Gemini chat model ID (e.g., `gemini-3.5-flash-lite`) |
| `GEMINI_EMBEDDING_MODEL` | Yes | Config (Prod) | Gemini embedding model ID (e.g., `gemini-embedding-001`) |
| `MONGODB_URI` | Yes | Secret (Prod) | MongoDB Atlas connection string |
| `MONGODB_DB_NAME` | Yes | Config (Prod) | Target MongoDB database name (e.g., `includo_db`) |
| `INGEST_API_KEY` | Yes (Vercel) | Secret (Prod) | Random key required in `x-ingest-key` header for `POST /api/courses/ingest` |
| `CRON_SECRET` | Yes (Vercel) | Secret (Prod) | Random token (16+ chars) used to authorize `GET /api/cron/keepalive` |
| `FRONTEND_URL` | Recommended | Config (Prod) | Live frontend URL (no trailing slash) for CORS; use `http://localhost:5173` locally |

> Do **not** set `PORT` on Vercel—`server.js` skips `app.listen()` in serverless mode (keep `PORT=5001` only in local `backend/.env`). Save a copy of each **Secret** in a password manager before saving in Vercel, as Secret values cannot be viewed afterward.

### Frontend (`frontend/.env` & Vercel Frontend Project)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | Leave unset to use relative `/api/...` routes via Vite proxy (local) and `frontend/vercel.json` rewrites (production). Only set if calling a separate backend origin directly (no trailing slash; requires `FRONTEND_URL` on the backend). Never put secrets in `VITE_*` variables. |

---

## Deployment (Vercel)

This monorepo deploys as two separate Vercel projects:

- **Backend** (`Root Directory`: `backend`, Framework: Express/Other): Set the backend environment variables in Production (Secrets: `GEMINI_API_KEY`, `MONGODB_URI`, `INGEST_API_KEY`, `CRON_SECRET`; Config: `GEMINI_CHAT_MODEL`, `GEMINI_EMBEDDING_MODEL`, `MONGODB_DB_NAME`, and `FRONTEND_URL` once the frontend is live). Skip `PORT` and allow `0.0.0.0/0` in MongoDB Atlas Network Access. If the database is empty, seed once via `POST /api/courses/ingest` with the `x-ingest-key` header.
- **Frontend** (`Root Directory`: `frontend`, Framework: Vite): Point `/api/:path*` in `frontend/vercel.json` to the backend's production domain (not a hashed deployment URL), leave `VITE_API_URL` unset, and deploy. After adding `FRONTEND_URL` to the backend, redeploy the backend once.

---

## License

MIT License.
