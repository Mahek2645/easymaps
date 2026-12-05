import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, EmailStr, Field


class LanguageOut(BaseModel):
    code: str
    english_name: str
    native_name: str
    script: str
    direction: Literal["ltr", "rtl"]
    bcp47: str
    eighth_schedule: bool
    typical_web_speech_stt: str
    voice_fallback_note: str

    model_config = {"from_attributes": True}


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class FirebaseLoginRequest(BaseModel):
    id_token: str = Field(min_length=10)


class UserOut(BaseModel):
    id: int
    email: str
    display_name: str
    created_at: datetime.datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PreferenceUpdate(BaseModel):
    language_code: Optional[str] = Field(default=None, max_length=16)
    voice_language_code: Optional[str] = Field(default=None, max_length=16)
    voice_enabled: Optional[bool] = None
    speech_rate: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    text_size: Optional[Literal["normal", "large", "xl"]] = None
    theme: Optional[Literal["light", "dark"]] = None
    high_contrast: Optional[bool] = None
    reduced_motion: Optional[bool] = None
    simplified_mode: Optional[bool] = None
    location_history_consent: Optional[bool] = None
    analytics_consent: Optional[bool] = None


class PreferenceOut(BaseModel):
    language_code: str
    voice_language_code: str
    voice_enabled: bool
    speech_rate: float
    text_size: str
    theme: str
    high_contrast: bool
    reduced_motion: bool
    simplified_mode: bool
    location_history_consent: bool
    analytics_consent: bool

    model_config = {"from_attributes": True}


class PlaceResult(BaseModel):
    place_id: str
    name: str
    display_name: str
    category: str = "place"
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    distance_meters: Optional[float] = None
    provider: str


class PlaceSearchResponse(BaseModel):
    query: str
    provider: str
    results: list[PlaceResult]


class RouteRequest(BaseModel):
    origin_lat: float = Field(ge=-90, le=90)
    origin_lng: float = Field(ge=-180, le=180)
    destination_lat: float = Field(ge=-90, le=90)
    destination_lng: float = Field(ge=-180, le=180)
    travel_mode: Literal["driving", "walking", "bus", "train", "cycling"] = "driving"
    alternatives: bool = True
    language: str = "en"


class RouteStep(BaseModel):
    instruction: str
    distance_meters: float
    duration_seconds: float
    maneuver_type: str
    maneuver_modifier: Optional[str] = None
    location: tuple[float, float]  # [lng, lat]
    street_name: str = ""


class RouteOption(BaseModel):
    index: int
    summary: str
    distance_meters: float
    duration_seconds: float
    geometry: list[tuple[float, float]]  # GeoJSON LineString coordinates [[lng, lat], ...]
    steps: list[RouteStep]


class RouteResponse(BaseModel):
    provider: str
    travel_mode: str
    routes: list[RouteOption]


class SavedPlaceCreate(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    category: Literal["home", "work", "favourite"] = "favourite"
    place_name: str = Field(min_length=1, max_length=255)
    address: str = Field(default="", max_length=500)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    provider_place_id: Optional[str] = None


class SavedPlaceUpdate(BaseModel):
    label: Optional[str] = Field(default=None, min_length=1, max_length=120)
    category: Optional[Literal["home", "work", "favourite"]] = None


class SavedPlaceOut(BaseModel):
    id: int
    label: str
    category: str
    place_name: str
    address: str
    latitude: float
    longitude: float
    provider_place_id: Optional[str]
    is_favourite: bool
    created_at: datetime.datetime

    model_config = {"from_attributes": True}


class RecentSearchCreate(BaseModel):
    query: str = Field(min_length=1, max_length=255)
    language_code: str = Field(default="en", max_length=16)
    place_name: str = Field(min_length=1, max_length=255)
    address: str = Field(default="", max_length=500)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class RecentSearchOut(BaseModel):
    id: int
    query: str
    language_code: str
    place_name: str
    address: str
    latitude: float
    longitude: float
    searched_at: datetime.datetime

    model_config = {"from_attributes": True}


class NavigationSessionCreate(BaseModel):
    origin_name: str = Field(default="Current Location", max_length=255)
    origin_lat: float = Field(ge=-90, le=90)
    origin_lng: float = Field(ge=-180, le=180)
    destination_name: str = Field(min_length=1, max_length=255)
    destination_lat: float = Field(ge=-90, le=90)
    destination_lng: float = Field(ge=-180, le=180)
    travel_mode: Literal["driving", "walking", "bus", "train", "cycling"] = "driving"
    distance_meters: float = Field(ge=0)
    duration_seconds: float = Field(ge=0)


class NavigationSessionUpdate(BaseModel):
    status: Optional[Literal["active", "completed", "cancelled"]] = None
    reroute_count: Optional[int] = Field(default=None, ge=0)


class NavigationSessionOut(BaseModel):
    id: int
    origin_name: str
    origin_lat: float
    origin_lng: float
    destination_name: str
    destination_lat: float
    destination_lng: float
    travel_mode: str
    distance_meters: float
    duration_seconds: float
    status: str
    reroute_count: int
    started_at: datetime.datetime
    ended_at: Optional[datetime.datetime]

    model_config = {"from_attributes": True}


class AnalyticsEventCreate(BaseModel):
    session_id: str = Field(min_length=4, max_length=64)
    event_name: str = Field(min_length=2, max_length=64)
    properties: dict[str, Any] = Field(default_factory=dict)


class AnalyticsSummaryOut(BaseModel):
    total_events: int
    event_counts: dict[str, int]


class AssistantMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[AssistantMessage] = Field(default_factory=list)
    language_code: str = Field(default="en", max_length=16)
    user_lat: Optional[float] = Field(default=None, ge=-90, le=90)
    user_lng: Optional[float] = Field(default=None, ge=-180, le=180)
    destination_name: Optional[str] = Field(default=None, max_length=255)
    destination_lat: Optional[float] = Field(default=None, ge=-90, le=90)
    destination_lng: Optional[float] = Field(default=None, ge=-180, le=180)


class AssistantAction(BaseModel):
    type: Literal["select_place", "set_mode", "open_nearby"]
    label: str
    place: Optional[PlaceResult] = None
    travel_mode: Optional[str] = None
    category: Optional[str] = None


class AssistantSource(BaseModel):
    title: str
    url: str = ""


class AssistantResponse(BaseModel):
    reply: str
    mode: Literal["llm", "knowledge_tools"]
    provider: str
    sources: list[AssistantSource] = Field(default_factory=list)
    actions: list[AssistantAction] = Field(default_factory=list)
