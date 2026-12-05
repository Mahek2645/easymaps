# EasyMaps — Product Design Case Study & UX Discovery

> **Important Note on Research Integrity**: All personas, pain points, usability hypotheses, and benchmark metrics marked `[HYPOTHESIS / UNVALIDATED]` are grounded UX design assumptions for India's multilingual context and have **not** yet been validated with field usability studies. No fabricated testimonials, fake survey percentages, or invented analytics are included.

---

## 1. Product Vision & Problem Statement

### Vision
**"Navigate India in your own language, using your own voice."**
Tagline: **Find your way. In your language.**

### Problem Statement
Digital map applications in India predominantly assume high English/Hindi literacy, Latin-keyboard fluency, comfort with dense multi-layered map interfaces, and steady high-bandwidth mobile data. Hundreds of millions of Indians—first-time smartphone users, regional-language speakers, senior citizens, daily commuters, and travelers in unfamiliar cities—experience high cognitive load, typing friction in Indic scripts, and navigation anxiety when trying to find essential places (railway stations, hospitals, bus stands, ATMs) or follow turn-by-turn directions.

---

## 2. Target User Personas (Assumptions Marked Clearly)

1. **Ramesh (58, Retired Clerk, Pune — Marathi speaker)** `[HYPOTHESIS]`
   - *Context*: Uses WhatsApp and YouTube on an Android phone; struggles with small English labels and typing Latin transliterations.
   - *Need*: Large touch targets, high contrast, voice input in Marathi (*"Mala Mumbai Central la jaycha aahe"*), calm voice turn prompts.
   - *Pain Point*: Overwhelmed by crowded map overlays and accidental taps that move the map away from his current location.

2. **Lakshmi (34, Domestic Caregiver, Chennai — Tamil speaker)** `[HYPOTHESIS]`
   - *Context*: Travels across unfamiliar neighborhoods via bus and walking; needs nearby hospitals, bus stops, and pharmacies quickly.
   - *Need*: One-tap voice search in Tamil (*"எனக்கு அருகிலுள்ள மருத்துவமனைக்குச் செல்ல வேண்டும்"*) and clear confirmation before starting navigation.
   - *Pain Point*: English street names and tiny icons cause confusion at crowded junctions.

3. **Arjun (24, Delivery & Gig Worker / Intercity Traveler, Lucknow — Hindi & Urdu)** `[HYPOTHESIS]`
   - *Context*: Navigates crowded railway stations and narrow streets under patchy 4G connectivity.
   - *Need*: Fast rerouting when taking a wrong turn, clear distance-to-next-turn callouts, offline/poor-network resilience states.
   - *Pain Point*: Delayed GPS updates and losing the route when switching apps.

4. **Dr. Farooq (49, Physician, Srinagar — Kashmiri / Urdu RTL & English)** `[HYPOTHESIS]`
   - *Context*: Prefers right-to-left (RTL) script readability for family members using the same device.
   - *Need*: Instant language switching without losing the current destination or route state, plus authentic RTL layout alignment.

---

## 3. Competitor Landscape Analysis (Qualitative Observations)

| Dimension | Google Maps | Apple Maps | MapmyIndia / Mappls | **EasyMaps** |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Strength** | Deep POI coverage & traffic | Clean visual hierarchy | Local Indian address codes | Multilingual voice-first clarity & low cognitive load |
| **UI Density** | High (tabs, promos, reviews, layers) | Moderate | High | Minimal, task-focused, progressive disclosure |
| **22 Eighth Schedule Languages** | Partial UI/Voice coverage | Limited Indic support | Partial | Full 23-locale i18n architecture (22 Schedule VIII + English) + honest STT/TTS capability detection |
| **RTL Support (Urdu/Kashmiri/Sindhi)** | Partial | System-dependent | Limited | Dedicated `dir="rtl"` logical layout mirroring |
| **Accessibility Mode** | Relies on OS settings | Relies on OS settings | Minimal | Dedicated in-app Accessibility Mode (large text, high contrast, simplified nav, reduced motion) |

---

## 4. Information Architecture & Sitemap

```text
EasyMaps (/)
├── / .......................... Landing Page (5-second value prop, live map preview, voice demo, 23 languages, privacy)
├── /onboarding ................ 7-Step Guided Onboarding (Welcome, Language, Voice Pref, Location, Mic, Accessibility, Launch)
├── /navigate .................. Core Full-Screen Navigation Workspace
│   ├── Search & Voice Sheet ... Real place autocomplete, category pills (Hospital, Railway, Bus, Airport, ATM, Petrol, Pharmacy, Restaurant)
│   ├── Route Preview Sheet .... Multi-route comparison, Driving / Walking / Cycling, Distance & ETA
│   └── Live Turn-by-Turn HUD .. Real GPS watchPosition, next maneuver banner, off-route check & real reroute, exit confirmation
├── /saved ..................... Saved Places (Home, Work, Favourites, Recent Searches, Rename/Delete)
├── /history ................... Navigation History (Past trips, date, distance, duration, mode, clear history)
├── /settings .................. Language, Voice & Speed, Text Size, Theme, Accessibility Mode, Privacy, Auth/Account
└── /auth ...................... Sign In / Create Account (Email/Password JWT + optional Firebase Auth)
```

---

## 5. Key User Flows & Real Indian Edge Cases

### Flow A: Voice-First Destination Search
1. User taps large Microphone button -> App checks browser SpeechRecognition capability & explains mic permission if not yet granted.
2. User speaks (e.g., Marathi/Hindi/Tamil) -> Live interim transcript shown (never fabricated).
3. If browser STT is unavailable or language unsupported by browser STT -> Clear banner explains limitation and activates instant text search + quick category chips.
4. Recognised query is editable by user -> Queried against real Places API (`/api/v1/places/search`) -> User confirms real matching place -> Route preview.

### Flow B: Live Navigation & Off-Route Recovery
1. User taps "Start Navigation" -> Real `navigator.geolocation.watchPosition` begins tracking.
2. App renders current GPS marker, accuracy halo, route polyline, next turn instruction, localized distance & ETA.
3. **Off-route detection**: Uses Haversine point-to-segment distance from live GPS coordinate to active route polyline (> 60 m off route for consecutive fixes triggers real `/api/v1/routes/calculate` reroute).
4. **GPS / Network Failure**: Explicit non-blocking status banners (GPS unavailable, poor accuracy > 100 m, offline/API unavailable, tab lost focus) with one-tap retry or exit confirmation.

---

## 6. Wireframes & Design System Specification

### Color Tokens
- **Primary**: Deep Indigo `#3730A3` / Electric Blue `#2563EB`
- **Secondary**: Soft Sky Blue `#E0F2FE` / `#0284C7`
- **Surface**: Clean White `#FFFFFF` & Neutral Grey `#F8FAFC` / `#F1F5F9`
- **Ink**: Dark Charcoal `#0F172A` / Muted `#475569`
- **Semantic**: Accessible Green `#15803D`, Clear Red `#DC2626`, Amber `#B45309`
- **High-Contrast Accessibility Palette**: `#000000` ink on `#FFFFFF` / `#FEF08A` accents with `2px` solid borders.

### Typography & Spacing
- UI Font: `Inter` / `Plus Jakarta Sans` + `Noto Sans` regional fallbacks (`Noto Sans Devanagari`, `Noto Sans Tamil`, `Noto Sans Bengali`, `Noto Sans Gujarati`, `Noto Sans Gurmukhi`, `Noto Sans Kannada`, `Noto Sans Malayalam`, `Noto Sans Telugu`, `Noto Sans Oriya`, `Noto Nastaliq Urdu`, `Noto Sans Ol Chiki`, `Noto Sans Meetei Mayek`).
- Minimum touch target: `48px × 48px` (`56px × 56px` in Accessibility Mode).
- Scale factor: `1rem` default, `1.2x` Large, `1.35x` Extra Large.

---

## 7. Usability Testing Plan & Accessibility Checklist

### Usability Testing Plan `[UNVALIDATED — READY FOR FIELD TRIALS]`
- **Participants**: 12–15 participants across 4 language cohorts (Hindi, Marathi, Tamil, Urdu/RTL) including 4 adults aged 55+ and 4 first-time map users.
- **Tasks**:
  1. Complete onboarding and select native language.
  2. Find nearest railway station or hospital using voice or category chip.
  3. Start route preview, switch from driving to walking, and begin navigation.
  4. Recover from simulated off-route or denied microphone permission.
- **Success Criteria**: Task completion without researcher intervention, zero dead-end error states, clear comprehension of speech-capability notices.

### WCAG 2.1 AA Accessibility Checklist
- [x] `lang` and `dir` (`ltr` / `rtl`) dynamically updated on `<html>`.
- [x] Logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) for RTL mirroring.
- [x] Skip-to-content link and keyboard-accessible controls (`focus-visible` rings).
- [x] `aria-live="polite"` / `"assertive"` announcements for turn instructions, search results, and errors.
- [x] `prefers-reduced-motion` + explicit in-app Reduced Motion toggle.
- [x] Contrast ratio >= 4.5:1 (normal) and >= 7:1 in High Contrast Mode.

---

## 8. Product Analytics Framework (Event Schema Only — Zero Fabricated Metrics)

Events tracked via `/api/v1/analytics/events` (persisted in database when user consents; aggregate view renders real event counts only or empty state when 0 events exist):
- `onboarding_started`, `onboarding_completed`, `onboarding_skipped_step`
- `language_changed` (`from_lang`, `to_lang`)
- `search_submitted`, `search_succeeded`, `search_zero_results`, `search_abandoned`
- `voice_search_started`, `voice_search_completed`, `voice_search_unsupported`, `voice_search_error`
- `destination_selected`
- `route_calculated`, `route_failed`
- `navigation_started`, `navigation_rerouted`, `navigation_completed`, `navigation_exited_early`
- `satisfaction_feedback_submitted` (optional post-arrival 1–5 rating)
