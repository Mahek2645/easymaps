import { LanguageCode } from "@/i18n";

export type TravelMode = "driving" | "walking" | "bus" | "train" | "cycling";
export type TextSize = "normal" | "large" | "xl";
export type ThemeMode = "light" | "dark";

export interface UserProfile {
  id: number;
  email: string;
  display_name: string;
  created_at: string;
}

export interface UserPreferences {
  language_code: LanguageCode;
  voice_language_code: LanguageCode;
  voice_enabled: boolean;
  speech_rate: number;
  text_size: TextSize;
  theme: ThemeMode;
  high_contrast: boolean;
  reduced_motion: boolean;
  simplified_mode: boolean;
  location_history_consent: boolean;
  analytics_consent: boolean;
}

export interface PlaceResult {
  place_id: string;
  name: string;
  display_name: string;
  category: string;
  latitude: number;
  longitude: number;
  distance_meters?: number | null;
  provider: string;
}

export interface RouteStep {
  instruction: string;
  distance_meters: number;
  duration_seconds: number;
  maneuver_type: string;
  maneuver_modifier?: string | null;
  location: [number, number]; // [lng, lat]
  street_name: string;
}

export interface RouteOption {
  index: number;
  summary: string;
  distance_meters: number;
  duration_seconds: number;
  geometry: [number, number][]; // [[lng, lat], ...]
  steps: RouteStep[];
}

export interface RouteResponse {
  provider: string;
  travel_mode: TravelMode;
  routes: RouteOption[];
}

export interface SavedPlace {
  id: number;
  label: string;
  category: "home" | "work" | "favourite";
  place_name: string;
  address: string;
  latitude: number;
  longitude: number;
  provider_place_id?: string | null;
  is_favourite: boolean;
  created_at: string;
}

export interface RecentSearch {
  id: number;
  query: string;
  language_code: string;
  place_name: string;
  address: string;
  latitude: number;
  longitude: number;
  searched_at: string;
}

export interface NavigationSession {
  id: number;
  origin_name: string;
  origin_lat: number;
  origin_lng: number;
  destination_name: string;
  destination_lat: number;
  destination_lng: number;
  travel_mode: TravelMode;
  distance_meters: number;
  duration_seconds: number;
  status: "active" | "completed" | "cancelled";
  reroute_count: number;
  started_at: string;
  ended_at?: string | null;
}

export interface AnalyticsSummary {
  total_events: number;
  event_counts: Record<string, number>;
}

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantAction {
  type: "select_place" | "set_mode" | "open_nearby";
  label: string;
  place?: PlaceResult | null;
  travel_mode?: TravelMode | null;
  category?: string | null;
}

export interface AssistantSource {
  title: string;
  url: string;
}

export interface AssistantResponse {
  reply: string;
  mode: "llm" | "knowledge_tools";
  provider: string;
  sources: AssistantSource[];
  actions: AssistantAction[];
}
