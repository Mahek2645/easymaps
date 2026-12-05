# EasyMaps — System Architecture & Provider Coverage

## 1. High-Level Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Frontend (Next.js App Router)                   │
│  TypeScript • Tailwind CSS • Framer Motion • MapLibre GL JS • Lucide    │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │ 23-Locale    │ │ Speech Layer │ │ Geolocation  │ │ Accessibility  │  │
│  │ i18n + RTL   │ │ (Web Speech  │ │ & Off-Route  │ │ Engine (WCAG   │  │
│  │ Engine       │ │  + Fallback) │ │ Monitor      │ │  AA + HighCon) │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └────────────────┘  │
└─────────┼────────────────┼────────────────┼─────────────────────────────┘
          │ REST / JSON (HTTPS, Bearer JWT or Firebase ID Token)
┌─────────▼────────────────▼────────────────▼─────────────────────────────┐
│                        Backend (Python FastAPI)                         │
│  Pydantic v2 • SQLAlchemy 2.0 • Rate Limiter • Structured Logging       │
│  ┌──────────────────────┐  ┌──────────────────────────────────────────┐ │
│  │ Auth & User Service  │  │ Geospatial Provider Abstraction          │ │
│  │ • Local JWT + PBKDF2 │  │ • PlacesProvider: Google Places / OSM    │ │
│  │ • Firebase Admin     │  │   Nominatim + Overpass API               │ │
│  │   Token Verification │  │ • RoutingProvider: Google Routes / OSRM  │ │
│  └──────────┬───────────┘  └───────────────────┬──────────────────────┘ │
│             │                                  │                        │
│  ┌──────────▼───────────┐           ┌──────────▼──────────────────────┐ │
│  │ PostgreSQL + PostGIS │           │ External Geospatial Providers   │ │
│  │ (SQLite dev fallback)│           │ (No fabricated results on fail) │ │
│  └──────────────────────┘           └─────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Database Schema (PostgreSQL + PostGIS / SQLAlchemy)

- `users`: `id`, `email`, `firebase_uid`, `password_hash`, `display_name`, `created_at`
- `user_preferences`: `user_id`, `language_code`, `voice_language_code`, `voice_enabled`, `speech_rate`, `text_size`, `theme`, `high_contrast`, `reduced_motion`, `simplified_mode`, `analytics_consent`, `location_history_consent`
- `supported_languages`: Seeded catalog of all 22 Eighth Schedule Indian languages + English (`code`, `english_name`, `native_name`, `script`, `direction`, `bcp47_tag`, `notes`)
- `saved_places`: `id`, `user_id`, `label`, `category` (`home` | `work` | `favourite`), `place_name`, `address`, `latitude`, `longitude`, `geom` (PostGIS `POINT` when on Postgres), `provider_place_id`, `created_at`, `updated_at`
- `recent_searches`: `id`, `user_id`, `query`, `language_code`, `place_name`, `latitude`, `longitude`, `searched_at`
- `navigation_sessions` & `navigation_history`: `id`, `user_id`, `origin_name`, `origin_lat`, `origin_lng`, `destination_name`, `destination_lat`, `destination_lng`, `travel_mode`, `distance_meters`, `duration_seconds`, `status` (`active` | `completed` | `cancelled`), `reroute_count`, `started_at`, `ended_at`
- `analytics_events`: `id`, `user_id` (nullable), `session_id`, `event_name`, `properties` (JSON), `created_at`

---

## 3. Honest Speech & Geospatial Provider Coverage

### A. UI Translation vs. Speech Capabilities (23 Languages)
EasyMaps **never claims** a language is supported by Speech-to-Text (STT) or Text-to-Speech (TTS) unless the runtime browser/OS or configured cloud speech provider actually exposes support:

| Language | Code | UI Translated | Script / Direction | Browser Web Speech STT Availability | Browser TTS (`speechSynthesis`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| English (India) | `en` | Full | Latin (LTR) | Widely supported (`en-IN`) | Widely supported |
| Hindi | `hi` | Full | Devanagari (LTR) | Supported in Chrome/Android (`hi-IN`) | Widely supported |
| Bengali | `bn` | Full | Bengali (LTR) | Supported in Chrome (`bn-IN`) | OS-dependent |
| Marathi | `mr` | Full | Devanagari (LTR) | Supported in Chrome (`mr-IN`) | OS-dependent |
| Tamil | `ta` | Full | Tamil (LTR) | Supported in Chrome (`ta-IN`) | OS-dependent |
| Telugu | `te` | Full | Telugu (LTR) | Supported in Chrome (`te-IN`) | OS-dependent |
| Gujarati | `gu` | Full | Gujarati (LTR) | Supported in Chrome (`gu-IN`) | OS-dependent |
| Kannada | `kn` | Full | Kannada (LTR) | Supported in Chrome (`kn-IN`) | OS-dependent |
| Malayalam | `ml` | Full | Malayalam (LTR) | Supported in Chrome (`ml-IN`) | OS-dependent |
| Punjabi | `pa` | Full | Gurmukhi (LTR) | Partial (`pa-Guru-IN`) | OS-dependent |
| Urdu | `ur` | Full | Perso-Arabic (**RTL**) | Partial (`ur-IN` / `ur-PK`) | OS-dependent |
| Odia | `or` | Full | Odia (LTR) | Limited / often unavailable | Rare on client OS |
| Assamese | `as` | Full | Assamese (LTR) | Limited / often unavailable | Rare on client OS |
| Nepali | `ne` | Full | Devanagari (LTR) | Partial (`ne-NP`) | Rare on client OS |
| Konkani | `kok` | Full | Devanagari (LTR) | Usually unavailable in Web Speech | Usually unavailable |
| Maithili | `mai` | Full | Devanagari (LTR) | Usually unavailable in Web Speech | Usually unavailable |
| Dogri | `doi` | Full | Devanagari (LTR) | Usually unavailable in Web Speech | Usually unavailable |
| Bodo | `brx` | Full | Devanagari (LTR) | Usually unavailable in Web Speech | Usually unavailable |
| Sanskrit | `sa` | Full | Devanagari (LTR) | Usually unavailable in Web Speech | Usually unavailable |
| Manipuri (Meitei) | `mni` | Full | Meetei Mayek (LTR) | Unavailable in standard browsers | Unavailable |
| Santali | `sat` | Full | Ol Chiki (LTR) | Unavailable in standard browsers | Unavailable |
| Kashmiri | `ks` | Full | Perso-Arabic (**RTL**) | Unavailable in standard browsers | Unavailable |
| Sindhi | `sd` | Full | Arabic (**RTL**) | Unavailable in standard browsers | Unavailable |

**Runtime Truthfulness Rule**:
- On the client, `SpeechService.probeCapabilities(bcp47)` checks `window.SpeechRecognition || window.webkitSpeechRecognition` and enumerates `window.speechSynthesis.getVoices()` to show exact real-time availability badges (`UI Translated`, `Voice Input Available/Unavailable`, `Voice Output Available/Unavailable`).
- The extensible `SpeechRecognitionProvider` and `TextToSpeechProvider` interfaces allow plugging in cloud ASR/TTS (e.g., Bhashini / AI4Bharat / Google Cloud Speech) on the backend without modifying UI components.

### B. Geospatial & Navigation Providers
1. **Default Open Real-Data Provider (`MAPS_PROVIDER=osm`)**:
   - **Map Rendering**: MapLibre GL JS with OpenStreetMap / Carto Voyager vector/raster tiles.
   - **Place Search**: OpenStreetMap Nominatim (`nominatim.openstreetmap.org`, country-biased `countrycodes=in`) with proper `User-Agent` and rate-limiting.
   - **Nearby POIs**: Overpass API (`overpass-api.de`) querying real hospitals, railway stations, bus stops, airports, restaurants, ATMs, petrol pumps, and pharmacies around user coordinates.
   - **Routing & Turn-by-Turn Steps**: OSRM (`router.project-osrm.org`) returning real road geometry (`geojson`) and real maneuver steps (`steps=true`, `driving`, `walking`, `cycling`).
2. **Optional Commercial Provider (`MAPS_PROVIDER=google`)**:
   - **Places**: Google Places API (New) (`places:searchText`, `places:searchNearby`) via server-side proxy (key never exposed in frontend unless map tile rendering uses `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`).
   - **Routes**: Google Routes API (`directions/v2:computeRoutes`) with real distance, duration, polyline, and turn-by-turn navigation instructions.
