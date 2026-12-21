# IncluDO

**IncluDO** is a bilingual (Italian & English) RAG-based orientation chatbot designed to help users discover **100% free** training courses in Italian village crafts (*artigianato dei borghi*), sustainable tourism, and digital skills.

It guides users through a structured 5-step orientation flow, recommends tailored courses rendered as interactive cards, and lets users export their recommended paths as a downloadable PNG summary.

## Live Demo

- **Web App**: https://includo-chatbot-frontend.vercel.app
- **API Health Check**: https://includo-chatbot-backend.vercel.app/api/health

---

## Features

- **Bilingual Onboarding & Auto-Detection**: Seamless Italian (`IT`) and English (`EN`) experience with explicit language switching and automatic detection.
- **5-Step Guided Orientation**: Tracks progress across *Interest*, *Time*, *Format (Remote/In-person)*, *Goal*, and *Level*.
- **RAG Course Recommendations**: Uses MongoDB and the Gemini API to match user profiles against available courses and display structured recommendation cards.
- **PNG Export**: Users can download a formatted PNG card of their recommended courses directly from the browser.
- **Persistent Sessions**: Conversation history is stored in MongoDB and tied to a browser session ID.
- **Serverless-Ready**: Configured for deployment on Vercel with MongoDB connection pooling, Vite dev proxying, production API rewrites, and a daily keep-alive cron job.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS v4, `react-markdown`
- **Backend**: Node.js, Express, MongoDB (Atlas), Gemini API, `@vercel/functions`
- **Deployment**: Vercel (two separate projects: `backend/` and `frontend/`)

---

## Project Structure

```text
.
├── backend/
│   ├── data/              # Course data files for RAG ingestion
│   ├── server.js          # Express app (serverless-compatible via process.env.VERCEL)
│   ├── package.json
│   ├── .env.example
│   └── vercel.json        # File bundling & keep-alive cron configuration
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # Main chat UI, 5-step tracker, & PNG generator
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

## Local Development

### Prerequisites

- **Node.js** (v18+ recommended)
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

All rights reserved. See MIT License.
