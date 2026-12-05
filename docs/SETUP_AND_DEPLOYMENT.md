# EasyMaps — Setup & Deployment Guide

## 1. Prerequisites
- **Node.js** 20+ (tested on Node 24)
- **Python** 3.12+
- **PostgreSQL 16 + PostGIS** (optional for local development since SQLite works out of the box; required for production geospatial deployments)

---

## 2. Local Development Setup

### A. Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item ..\.env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs will be available at `http://localhost:8000/docs`.

### B. Frontend (Next.js)
```powershell
cd frontend
npm install
# Create frontend/.env.local with:
# NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
# NEXT_PUBLIC_MAP_STYLE_URL=https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json
npm run dev
```
Open `http://localhost:3000`.

---

## 3. Configuring Optional External API Keys

Out of the box, EasyMaps uses real **OpenStreetMap** services (`MAPS_PROVIDER=osm`):
- **Map Tiles**: MapLibre GL JS + Carto Voyager / OpenStreetMap
- **Place Search**: Nominatim (`countrycodes=in`)
- **Nearby Essentials**: Overpass API
- **Turn-by-Turn Routing**: OSRM

### Switching to Google Maps Platform (Optional)
1. Enable **Places API (New)**, **Routes API**, and **Geocoding API** in Google Cloud Console.
2. Restrict your server key by IP/API and set in `backend/.env`:
   ```env
   MAPS_PROVIDER=google
   GOOGLE_MAPS_API_KEY=your-server-side-google-maps-api-key
   ```
   > Never place private server API keys inside `NEXT_PUBLIC_*` frontend variables.

### Enabling Firebase Authentication (Optional)
EasyMaps includes built-in Email + Password JWT authentication out of the box. To also enable Google Sign-In via Firebase:
1. Create a Firebase project and enable Google Sign-In.
2. Add Web SDK credentials to `frontend/.env.local`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
3. Add your Firebase Service Account JSON path to `backend/.env`:
   - `FIREBASE_CREDENTIALS_PATH=/path/to/serviceAccount.json`

---

## 4. Production Deployment

### Frontend on Vercel
1. Import the repository into Vercel with Root Directory set to `frontend`.
2. Configure environment variables:
   - `NEXT_PUBLIC_API_BASE_URL=https://your-api-domain.onrender.com/api/v1`
   - `NEXT_PUBLIC_MAP_STYLE_URL=https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json`
3. Deploy.

### Backend + PostGIS on Render or Railway (or Docker Compose)
- **Docker Compose**: Run `docker compose up --build` at the project root to launch PostGIS 16 + FastAPI.
- **Render / Railway**:
  - Provision a Managed PostgreSQL database with the `postgis` extension enabled.
  - Deploy `backend/` using `backend/Dockerfile` or start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
  - Set `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS` (your Vercel URL), and `MAPS_PROVIDER`.
