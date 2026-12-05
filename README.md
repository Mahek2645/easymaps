# EasyMaps — India's Multilingual Voice-First Navigation Platform

**"Find your way. In your language."**

EasyMaps is a full-stack, accessibility-first navigation platform built for India, supporting all **22 Eighth Schedule Indian languages + English (23 total)**, RTL script layouts (Urdu, Kashmiri, Sindhi), honest browser speech-recognition probing, real geospatial place search & turn-by-turn routing, live GPS navigation with off-route detection, saved places, navigation history, and a dedicated Accessibility Mode.

## Project Structure
- `frontend/` — Next.js 15, TypeScript, Tailwind CSS v4, MapLibre GL JS, Framer Motion, Lucide Icons, Vitest
- `backend/` — Python FastAPI, SQLAlchemy 2.0, Pydantic v2, PostgreSQL/PostGIS (with SQLite local dev fallback), Pytest
- `docs/` — [Product Design Case Study](docs/PRODUCT_DESIGN_CASE_STUDY.md), [Architecture & Provider Coverage](docs/ARCHITECTURE.md), [Setup & Deployment Guide](docs/SETUP_AND_DEPLOYMENT.md)
- `.env.example` — Sample configuration for backend and frontend

## Quick Verification Commands
```powershell
# Backend tests
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend unit tests & production build
cd frontend
npm test
npm run build
```
