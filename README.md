# IncluDO

**IncluDO** is a bilingual (Italian & English) RAG-based orientation chatbot designed to help users discover **100% free** training courses in Italian village crafts (*artigianato dei borghi*), sustainable tourism, and digital skills.

It guides users through a structured 5-step orientation flow, recommends tailored courses rendered as interactive cards, and lets users export their recommended paths as a downloadable PNG summary.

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

Fill in your `backend/.env` with your real values (MongoDB URI, Gemini API key, and optional `INGEST_API_KEY` / `CRON_SECRET`). Start the backend:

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

| Variable | Required | Description |
| --- | --- | --- |
| *(MongoDB URI)* | Yes | Your MongoDB Atlas connection string (use the exact variable name from `backend/.env.example`) |
| *(Gemini API Key)* | Yes | Your Google Gemini API key (use the exact variable name from `backend/.env.example`) |
| `INGEST_API_KEY` | Yes (Vercel) | Secret key required in the `x-ingest-key` header for `POST /api/courses/ingest` |
| `CRON_SECRET` | Yes (Vercel) | Secret token used to authorize `GET /api/cron/keepalive` |
| `FRONTEND_URL` | Recommended | Live frontend URL (no trailing slash) for CORS configuration |

> Do **not** set `PORT` on Vercel—it is managed automatically.

### Frontend (`frontend/.env` & Vercel Frontend Project)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | Leave unset to use relative `/api/...` routes via Vite proxy (local) and `frontend/vercel.json` rewrites (production). Only set if calling a separate backend origin directly (no trailing slash). |

---

## Deploying to Vercel

This repository is structured as two independent Vercel projects: **`backend/`** and **`frontend/`**.

### 1. Pre-Deployment Check

Verify that no `.env` files are tracked by Git:

```bash
git ls-files | grep -E '(^|/)\.env($|\.)'
```

Only `.env.example` files should appear. Push your changes to GitHub.

### 2. Deploy the Backend

1. In **MongoDB Atlas → Network Access**, allow `0.0.0.0/0` so Vercel serverless functions can connect.
2. Generate two random secrets (one for `INGEST_API_KEY`, one for `CRON_SECRET`):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. In Vercel, import the repository with:
   - **Root Directory**: `backend`
   - **Framework Preset**: Express (or Other)
4. Add your environment variables (MongoDB URI, Gemini API key, `INGEST_API_KEY`, `CRON_SECRET`). Leave `FRONTEND_URL` blank until the frontend is deployed.
5. Deploy and copy your live backend URL (e.g., `https://includo-backend.vercel.app`).
6. Verify the health endpoint: `https://<your-backend-url>/api/health`.
7. If your database is empty, seed the courses once:
   ```bash
   curl -X POST https://<your-backend-url>/api/courses/ingest \
     -H "x-ingest-key: YOUR_INGEST_API_KEY"
   ```

### 3. Deploy the Frontend

1. Open `frontend/vercel.json` and replace `YOUR-BACKEND-URL.vercel.app` with your real backend hostname (no trailing slash).
2. Commit and push the change to GitHub.
3. In Vercel, import the same repository again with:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
4. Leave `VITE_API_URL` unset and click **Deploy**.
5. Once live, copy the frontend URL and set `FRONTEND_URL` in the **backend** Vercel project's Environment Variables (no trailing slash).

---

## License

All rights reserved.