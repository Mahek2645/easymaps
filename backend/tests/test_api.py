import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Isolate test database before importing app
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.main import app  # noqa: E402
from app.schemas import PlaceResult, RouteOption, RouteStep  # noqa: E402
from app.services.geospatial import GeospatialProviderError, get_geospatial_provider  # noqa: E402


class MockGeospatialProvider:
    name = "osm"

    async def search_places(self, query, lat=None, lng=None, limit=8):
        if query == "FAIL_UPSTREAM":
            raise GeospatialProviderError("Upstream provider unreachable")
        return [
            PlaceResult(
                place_id="osm:n:12345",
                name="Mumbai Central Railway Station",
                display_name="Mumbai Central Railway Station, Mumbai, Maharashtra, India",
                category="railway",
                latitude=18.9690,
                longitude=72.8194,
                distance_meters=420.0,
                provider="osm",
            )
        ]

    async def reverse_geocode(self, lat, lng):
        return PlaceResult(
            place_id="osm:n:999",
            name="Dadar West",
            display_name="Dadar West, Mumbai, Maharashtra, India",
            category="suburb",
            latitude=lat,
            longitude=lng,
            distance_meters=0.0,
            provider="osm",
        )

    async def nearby_places(self, lat, lng, category, radius_m=5000, limit=12):
        return [
            PlaceResult(
                place_id="osm:n:777",
                name=f"Nearest {category.title()}",
                display_name=f"Nearest {category.title()}, Mumbai, India",
                category=category,
                latitude=lat + 0.005,
                longitude=lng + 0.005,
                distance_meters=780.0,
                provider="osm",
            )
        ]

    async def calculate_routes(self, origin_lat, origin_lng, destination_lat, destination_lng, travel_mode="driving", alternatives=True):
        return [
            RouteOption(
                index=0,
                summary="Dr Annie Besant Rd",
                distance_meters=4250.0,
                duration_seconds=780.0,
                geometry=[(origin_lng, origin_lat), (destination_lng, destination_lat)],
                steps=[
                    RouteStep(
                        instruction="Start on Dr Annie Besant Rd",
                        distance_meters=4250.0,
                        duration_seconds=780.0,
                        maneuver_type="depart",
                        location=(origin_lng, origin_lat),
                        street_name="Dr Annie Besant Rd",
                    )
                ],
            )
        ]


@pytest.fixture(scope="module")
def client():
    app.dependency_overrides[get_geospatial_provider] = lambda: MockGeospatialProvider()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_health_and_23_languages(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    langs = client.get("/api/v1/languages")
    assert langs.status_code == 200
    data = langs.json()
    assert len(data) == 23
    codes = {item["code"] for item in data}
    assert {"en", "hi", "mr", "ta", "te", "bn", "gu", "kn", "ml", "pa", "ur", "ks", "sd", "sat", "mni"}.issubset(codes)
    rtl_codes = {item["code"] for item in data if item["direction"] == "rtl"}
    assert rtl_codes == {"ur", "ks", "sd"}


def test_auth_preferences_saved_places_and_navigation_history(client: TestClient):
    # Register user
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "ramesh@easymaps.in", "password": "StrongPassword123!", "display_name": "Ramesh"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Update preferences
    pref_res = client.put(
        "/api/v1/preferences",
        headers=headers,
        json={"language_code": "mr", "high_contrast": True, "text_size": "large"},
    )
    assert pref_res.status_code == 200
    assert pref_res.json()["language_code"] == "mr"
    assert pref_res.json()["high_contrast"] is True

    # Invalid language rejected
    bad_pref = client.put("/api/v1/preferences", headers=headers, json={"language_code": "xx"})
    assert bad_pref.status_code == 400

    # Save place
    saved = client.post(
        "/api/v1/saved-places",
        headers=headers,
        json={
            "label": "Home",
            "category": "home",
            "place_name": "Dadar West",
            "address": "Mumbai",
            "latitude": 19.0178,
            "longitude": 72.8478,
        },
    )
    assert saved.status_code == 201
    place_id = saved.json()["id"]

    # Rename saved place
    renamed = client.patch(f"/api/v1/saved-places/{place_id}", headers=headers, json={"label": "My Home"})
    assert renamed.status_code == 200
    assert renamed.json()["label"] == "My Home"

    # Start and complete navigation session
    nav = client.post(
        "/api/v1/navigation/sessions",
        headers=headers,
        json={
            "origin_name": "Dadar",
            "origin_lat": 19.0178,
            "origin_lng": 72.8478,
            "destination_name": "Mumbai Central",
            "destination_lat": 18.9690,
            "destination_lng": 72.8194,
            "travel_mode": "driving",
            "distance_meters": 6200,
            "duration_seconds": 1100,
        },
    )
    assert nav.status_code == 201
    session_id = nav.json()["id"]

    done = client.patch(
        f"/api/v1/navigation/sessions/{session_id}",
        headers=headers,
        json={"status": "completed", "reroute_count": 1},
    )
    assert done.status_code == 200
    assert done.json()["status"] == "completed"
    assert done.json()["reroute_count"] == 1

    history = client.get("/api/v1/navigation/history", headers=headers)
    assert history.status_code == 200
    assert len(history.json()) == 1

    # Clear history & delete saved place
    assert client.delete("/api/v1/navigation/history", headers=headers).status_code == 204
    assert client.delete(f"/api/v1/saved-places/{place_id}", headers=headers).status_code == 204


def test_places_and_routes_validation_and_errors(client: TestClient):
    res = client.get("/api/v1/places/search", params={"q": "Mumbai Central", "lat": 19.01, "lng": 72.84})
    assert res.status_code == 200
    assert len(res.json()["results"]) == 1

    # Upstream failure returns 503 rather than fake data
    fail = client.get("/api/v1/places/search", params={"q": "FAIL_UPSTREAM"})
    assert fail.status_code == 503

    nearby = client.get("/api/v1/places/nearby", params={"lat": 19.01, "lng": 72.84, "category": "hospital"})
    assert nearby.status_code == 200
    assert nearby.json()["results"][0]["category"] == "hospital"

    route = client.post(
        "/api/v1/routes/calculate",
        json={
            "origin_lat": 19.0178,
            "origin_lng": 72.8478,
            "destination_lat": 18.9690,
            "destination_lng": 72.8194,
            "travel_mode": "walking",
        },
    )
    assert route.status_code == 200
    assert route.json()["routes"][0]["distance_meters"] == 4250.0
    assert len(route.json()["routes"][0]["steps"]) == 1

    for mode in ("bus", "train"):
        transit = client.post(
            "/api/v1/routes/calculate",
            json={
                "origin_lat": 19.0178,
                "origin_lng": 72.8478,
                "destination_lat": 18.9690,
                "destination_lng": 72.8194,
                "travel_mode": mode,
            },
        )
        assert transit.status_code == 200
        assert transit.json()["travel_mode"] == mode


def test_analytics_records_real_events_only(client: TestClient):
    ev = client.post(
        "/api/v1/analytics/events",
        json={"session_id": "sess-1234", "event_name": "onboarding_completed", "properties": {"lang": "hi"}},
    )
    assert ev.status_code == 202
    summary = client.get("/api/v1/analytics/summary")
    assert summary.status_code == 200
    assert summary.json()["total_events"] >= 1
    assert summary.json()["event_counts"]["onboarding_completed"] >= 1


def test_assistant_math_and_navigation_tools(client: TestClient):
    math_res = client.post(
        "/api/v1/assistant/chat",
        json={"message": "25 * 48 + 120", "language_code": "en"},
    )
    assert math_res.status_code == 200
    assert "1320" in math_res.json()["reply"]

    nav_res = client.post(
        "/api/v1/assistant/chat",
        json={
            "message": "nearest hospital",
            "language_code": "en",
            "user_lat": 19.0178,
            "user_lng": 72.8478,
        },
    )
    assert nav_res.status_code == 200
    assert "Hospital" in nav_res.json()["reply"]
    assert len(nav_res.json()["actions"]) >= 1

    conv_res = client.post(
        "/api/v1/assistant/chat",
        json={"message": "Convert 10 km to miles", "language_code": "en"},
    )
    assert conv_res.status_code == 200
    assert "6.214" in conv_res.json()["reply"]

    time_res = client.post(
        "/api/v1/assistant/chat",
        json={"message": "What is the time?", "language_code": "en"},
    )
    assert time_res.status_code == 200
    assert "IST" in time_res.json()["reply"]

    where_res = client.post(
        "/api/v1/assistant/chat",
        json={"message": "Where am I?", "language_code": "en", "user_lat": 19.0178, "user_lng": 72.8478},
    )
    assert where_res.status_code == 200
    assert "Dadar" in where_res.json()["reply"]
