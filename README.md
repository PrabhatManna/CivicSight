# CivicSight — AI-Powered Civic Intelligence Platform

CivicSight enables citizens to report civic infrastructure issues using photos, optional videos, and voice descriptions. **Google Gemini** (`google-genai` Interactions API) verifies authenticity, classifies the issue, and assesses severity with structured JSON before submission. Reports persist to **Firebase Firestore & Storage** (with automatic local fallback when unconfigured) and are visualized on an interactive **Google Maps** authority dashboard (with interactive Leaflet/OpenStreetMap fallback when no Google Maps key is set).

## Architecture

```
CivicSight/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entrypoint, CORS, /api/health, SPA serving
│   │   ├── config.py                # Pydantic settings (.env / environment)
│   │   ├── models/issue.py          # Validated Gemini JSON schema & API models
│   │   ├── routes/
│   │   │   ├── analyze.py           # POST /api/analyze (Gemini image inspection)
│   │   │   └── issues.py            # POST/GET/PATCH /api/issues & /api/dashboard/stats
│   │   └── services/
│   │       ├── gemini_service.py    # Official google-genai Interactions API integration
│   │       ├── storage_service.py   # Firebase Firestore/Storage + local JSON/file fallback
│   │       └── analytics_service.py # Live dashboard stats from persisted records
│   ├── tests/
│   │   ├── test_workflow.py         # End-to-end backend & live Gemini test suite
│   │   └── fixtures/                # Realistic pothole photo & non-civic rejection fixture
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/client.ts            # Typed API client
│   │   ├── types/issue.ts           # Shared TS types & constants
│   │   ├── components/
│   │   │   ├── Layout.tsx           # Navy smart-city shell & live health indicators
│   │   │   ├── Badges.tsx           # Category, severity, and status pills
│   │   │   ├── VoiceInput.tsx       # Web Speech API dictation + fallback editor
│   │   │   ├── LocationPicker.tsx   # GPS geolocation + manual coordinates + map picker
│   │   │   ├── IssuesMap.tsx        # Google Maps JS API v2 + Leaflet/OSM fallback
│   │   │   └── Toast.tsx            # Notification toasts
│   │   └── pages/
│   │       ├── ReportPage.tsx       # /report — Citizen reporting & AI review
│   │       ├── DashboardPage.tsx    # /dashboard — Authority intelligence dashboard
│   │       └── IssueDetailPage.tsx  # /issues/:id — Full complaint evidence view
│   └── package.json
├── firestore.rules                  # Firestore security rules (backend-only writes)
├── storage.rules                    # Firebase Storage rules (backend-only uploads)
├── firebase.json                    # Firebase rules deployment manifest
└── Dockerfile                       # Multi-stage Cloud Run container (Frontend + Backend)
```

## Quick Start (Local Development)

### 1. Backend (FastAPI)

```powershell
# Ensure GEMINI_API_KEY is set in your environment or backend/.env
cd d:\CivicSight\backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (React + Vite + Tailwind CSS)

```powershell
cd d:\CivicSight\frontend
npm run dev
```

Open `http://localhost:5173` (redirects to `/report`).

## Environment Variables

### Backend (`backend/.env` or Cloud Run environment)
- `GEMINI_API_KEY` *(required for AI analysis)* — Server-side only, never exposed to frontend.
- `GEMINI_MODEL` *(default: `gemini-3.5-flash-lite`)* — Current Gemini model for fast structured vision analysis.
- `FIREBASE_PROJECT_ID` *(optional locally)* — Enables Firestore `civic_issues` persistence.
- `FIREBASE_STORAGE_BUCKET` *(optional locally)* — Enables Firebase Storage media uploads.
- `GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase Admin credentials (uses Application Default Credentials automatically on Cloud Run when omitted).
- `DUPLICATE_RADIUS_METERS` *(default: `75`)* — Radius for automatic duplicate issue flagging.

### Frontend (`frontend/.env`)
- `VITE_GOOGLE_MAPS_API_KEY` *(optional)* — Browser-restricted Google Maps JavaScript API key. When unset, CivicSight renders an interactive Leaflet/OpenStreetMap fallback with identical color-coded severity markers and click-to-pick location mode.

## Firebase Security Rules Deployment

```powershell
firebase deploy --only firestore:rules,storage
```

Writes and media uploads occur exclusively through the FastAPI backend via the Firebase Admin SDK so Gemini authenticity checks and coordinate validation cannot be bypassed from client browsers.

## Running Automated End-to-End Backend Tests

```powershell
cd d:\CivicSight
.\backend\.venv\Scripts\python.exe backend\tests\test_workflow.py
```

## Deploying to Google Cloud Run

```powershell
gcloud run deploy civicsight `
  --source . `
  --region us-central1 `
  --allow-unauthenticated `
  --set-env-vars "GEMINI_MODEL=gemini-3.5-flash-lite,FIREBASE_PROJECT_ID=YOUR_PROJECT_ID,FIREBASE_STORAGE_BUCKET=YOUR_BUCKET.appspot.com" `
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

If you want Google Maps baked into the frontend bundle at build time, pass `--build-env-vars VITE_GOOGLE_MAPS_API_KEY=YOUR_MAPS_KEY` or build via Cloud Build with `--build-arg VITE_GOOGLE_MAPS_API_KEY=...`.
