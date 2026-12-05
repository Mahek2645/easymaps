import {
  AnalyticsSummary,
  AssistantMessage,
  AssistantResponse,
  NavigationSession,
  PlaceResult,
  RecentSearch,
  RouteResponse,
  SavedPlace,
  TravelMode,
  UserPreferences,
  UserProfile,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api/v1";

export class ApiError extends Error {
  status: number;
  isOffline: boolean;

  constructor(message: string, status = 500, isOffline = false) {
    super(message);
    this.status = status;
    this.isOffline = isOffline;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new ApiError("Offline", 0, true);
  }

  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError("Unable to reach EasyMaps backend service.", 503, false);
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.detail) detail = String(errData.detail);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status, false);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  register: (email: string, password: string, display_name: string) =>
    request<{ access_token: string; user: UserProfile }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, display_name }),
    }),

  login: (email: string, password: string) =>
    request<{ access_token: string; user: UserProfile }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  firebaseLogin: (id_token: string) =>
    request<{ access_token: string; user: UserProfile }>("/auth/firebase", {
      method: "POST",
      body: JSON.stringify({ id_token }),
    }),

  getMe: (token: string) => request<UserProfile>("/auth/me", {}, token),

  getPreferences: (token: string) => request<UserPreferences>("/preferences", {}, token),

  updatePreferences: (token: string, prefs: Partial<UserPreferences>) =>
    request<UserPreferences>(
      "/preferences",
      { method: "PUT", body: JSON.stringify(prefs) },
      token
    ),

  searchPlaces: (q: string, lat?: number, lng?: number) => {
    const params = new URLSearchParams({ q });
    if (lat !== undefined && lng !== undefined) {
      params.set("lat", String(lat));
      params.set("lng", String(lng));
    }
    return request<{ query: string; provider: string; results: PlaceResult[] }>(
      `/places/search?${params.toString()}`
    );
  },

  reverseGeocode: (lat: number, lng: number) =>
    request<PlaceResult>(`/places/reverse?lat=${lat}&lng=${lng}`),

  nearbyPlaces: (lat: number, lng: number, category: string, radius_m = 5000) =>
    request<{ query: string; provider: string; results: PlaceResult[] }>(
      `/places/nearby?lat=${lat}&lng=${lng}&category=${encodeURIComponent(category)}&radius_m=${radius_m}`
    ),

  calculateRoute: (params: {
    origin_lat: number;
    origin_lng: number;
    destination_lat: number;
    destination_lng: number;
    travel_mode: TravelMode;
    alternatives?: boolean;
    language?: string;
  }) =>
    request<RouteResponse>("/routes/calculate", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  listSavedPlaces: (token: string) => request<SavedPlace[]>("/saved-places", {}, token),

  createSavedPlace: (
    token: string,
    payload: {
      label: string;
      category: "home" | "work" | "favourite";
      place_name: string;
      address: string;
      latitude: number;
      longitude: number;
      provider_place_id?: string | null;
    }
  ) =>
    request<SavedPlace>(
      "/saved-places",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  renameSavedPlace: (token: string, id: number, label: string) =>
    request<SavedPlace>(
      `/saved-places/${id}`,
      { method: "PATCH", body: JSON.stringify({ label }) },
      token
    ),

  deleteSavedPlace: (token: string, id: number) =>
    request<void>(`/saved-places/${id}`, { method: "DELETE" }, token),

  listRecentSearches: (token: string) => request<RecentSearch[]>("/recent-searches", {}, token),

  recordRecentSearch: (
    token: string,
    payload: {
      query: string;
      language_code: string;
      place_name: string;
      address: string;
      latitude: number;
      longitude: number;
    }
  ) =>
    request<RecentSearch>(
      "/recent-searches",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  clearRecentSearches: (token: string) =>
    request<void>("/recent-searches", { method: "DELETE" }, token),

  startNavigationSession: (
    token: string,
    payload: {
      origin_name: string;
      origin_lat: number;
      origin_lng: number;
      destination_name: string;
      destination_lat: number;
      destination_lng: number;
      travel_mode: TravelMode;
      distance_meters: number;
      duration_seconds: number;
    }
  ) =>
    request<NavigationSession>(
      "/navigation/sessions",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  updateNavigationSession: (
    token: string,
    sessionId: number,
    payload: { status?: "active" | "completed" | "cancelled"; reroute_count?: number }
  ) =>
    request<NavigationSession>(
      `/navigation/sessions/${sessionId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token
    ),

  getNavigationHistory: (token: string) =>
    request<NavigationSession[]>("/navigation/history", {}, token),

  clearNavigationHistory: (token: string) =>
    request<void>("/navigation/history", { method: "DELETE" }, token),

  recordAnalyticsEvent: (
    session_id: string,
    event_name: string,
    properties: Record<string, unknown> = {},
    token?: string | null
  ) =>
    request<{ recorded: boolean }>(
      "/analytics/events",
      { method: "POST", body: JSON.stringify({ session_id, event_name, properties }) },
      token
    ),

  getAnalyticsSummary: () => request<AnalyticsSummary>("/analytics/summary"),

  askAssistant: (payload: {
    message: string;
    history: AssistantMessage[];
    language_code: string;
    user_lat?: number;
    user_lng?: number;
    destination_name?: string;
    destination_lat?: number;
    destination_lng?: number;
  }) =>
    request<AssistantResponse>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
