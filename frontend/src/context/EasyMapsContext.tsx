"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getLanguageMeta, LanguageCode, translate } from "@/i18n";
import { api } from "@/lib/api";
import {
  PlaceResult,
  RecentSearch,
  SavedPlace,
  ThemeMode,
  TextSize,
  UserPreferences,
  UserProfile,
} from "@/lib/types";

const STORAGE_PREFS_KEY = "easymaps_prefs_v1";
const STORAGE_TOKEN_KEY = "easymaps_token_v1";
const STORAGE_SAVED_KEY = "easymaps_guest_saved_v1";
const STORAGE_RECENTS_KEY = "easymaps_guest_recents_v1";
const STORAGE_SESSION_KEY = "easymaps_analytics_sid_v1";

const DEFAULT_PREFS: UserPreferences = {
  language_code: "en",
  voice_language_code: "en",
  voice_enabled: true,
  speech_rate: 0.95,
  text_size: "normal",
  theme: "light",
  high_contrast: false,
  reduced_motion: false,
  simplified_mode: false,
  location_history_consent: true,
  analytics_consent: false,
};

interface EasyMapsContextValue {
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => Promise<void>;
  t: (key: string, params?: Record<string, string | number>) => string;
  direction: "ltr" | "rtl";
  user: UserProfile | null;
  token: string | null;
  authLoading: boolean;
  setSession: (token: string, user: UserProfile) => void;
  signOut: () => void;
  savedPlaces: SavedPlace[];
  savePlace: (
    place: PlaceResult,
    label: string,
    category: "home" | "work" | "favourite"
  ) => Promise<void>;
  renameSavedPlace: (id: number, label: string) => Promise<void>;
  removeSavedPlace: (id: number) => Promise<void>;
  recentSearches: RecentSearch[];
  addRecentSearch: (query: string, place: PlaceResult) => Promise<void>;
  clearRecentSearches: () => Promise<void>;
  trackEvent: (eventName: string, properties?: Record<string, unknown>) => void;
}

const EasyMapsContext = createContext<EasyMapsContextValue | null>(null);

function getAnalyticsSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  let sid = window.localStorage.getItem(STORAGE_SESSION_KEY);
  if (!sid) {
    sid = `em-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(STORAGE_SESSION_KEY, sid);
  }
  return sid;
}

export function EasyMapsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFS);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const rawPrefs = window.localStorage.getItem(STORAGE_PREFS_KEY);
      if (rawPrefs) {
        setPrefs((prev) => ({ ...prev, ...JSON.parse(rawPrefs) }));
      }
      const rawSaved = window.localStorage.getItem(STORAGE_SAVED_KEY);
      if (rawSaved) {
        setSavedPlaces(JSON.parse(rawSaved));
      }
      const rawRecents = window.localStorage.getItem(STORAGE_RECENTS_KEY);
      if (rawRecents) {
        setRecentSearches(JSON.parse(rawRecents));
      }
      const savedToken = window.localStorage.getItem(STORAGE_TOKEN_KEY);
      if (savedToken) {
        setToken(savedToken);
      } else {
        setAuthLoading(false);
      }
    } catch {
      setAuthLoading(false);
    }
  }, []);

  // Load authenticated user profile, preferences, saved places, and recents when token is present
  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const [me, remotePrefs, remoteSaved, remoteRecents] = await Promise.all([
          api.getMe(token),
          api.getPreferences(token),
          api.listSavedPlaces(token),
          api.listRecentSearches(token),
        ]);
        if (!active) return;
        setUser(me);
        setPrefs(remotePrefs);
        setSavedPlaces(remoteSaved);
        setRecentSearches(remoteRecents);
        window.localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(remotePrefs));
      } catch {
        if (!active) return;
        window.localStorage.removeItem(STORAGE_TOKEN_KEY);
        setToken(null);
        setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const langMeta = useMemo(() => getLanguageMeta(prefs.language_code), [prefs.language_code]);

  // Apply document attributes for language, RTL/LTR, theme, contrast, text size, reduced motion
  useEffect(() => {
    const root = document.documentElement;
    root.lang = langMeta.bcp47;
    root.dir = langMeta.direction;
    root.setAttribute("data-theme", prefs.theme as ThemeMode);
    root.setAttribute("data-contrast", prefs.high_contrast ? "high" : "normal");
    root.setAttribute("data-text-size", prefs.text_size as TextSize);
    root.setAttribute("data-reduced-motion", prefs.reduced_motion ? "true" : "false");
    root.setAttribute(
      "data-accessibility",
      prefs.high_contrast || prefs.simplified_mode || prefs.text_size !== "normal" ? "true" : "false"
    );
  }, [langMeta, prefs]);

  const updatePrefs = useCallback(
    async (patch: Partial<UserPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        try {
          window.localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota
        }
        return next;
      });
      if (token) {
        try {
          await api.updatePreferences(token, patch);
        } catch {
          // local preference remains applied
        }
      }
    },
    [token]
  );

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(prefs.language_code as LanguageCode, key, params),
    [prefs.language_code]
  );

  const setSession = useCallback((newToken: string, newUser: UserProfile) => {
    window.localStorage.setItem(STORAGE_TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(STORAGE_TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const savePlace = useCallback(
    async (place: PlaceResult, label: string, category: "home" | "work" | "favourite") => {
      if (token) {
        const created = await api.createSavedPlace(token, {
          label,
          category,
          place_name: place.name,
          address: place.display_name,
          latitude: place.latitude,
          longitude: place.longitude,
          provider_place_id: place.place_id,
        });
        setSavedPlaces((prev) => [
          created,
          ...prev.filter((p) => p.id !== created.id && !(category !== "favourite" && p.category === category)),
        ]);
      } else {
        const localItem: SavedPlace = {
          id: Date.now(),
          label,
          category,
          place_name: place.name,
          address: place.display_name,
          latitude: place.latitude,
          longitude: place.longitude,
          provider_place_id: place.place_id,
          is_favourite: true,
          created_at: new Date().toISOString(),
        };
        setSavedPlaces((prev) => {
          const filtered =
            category === "favourite" ? prev : prev.filter((p) => p.category !== category);
          const next = [localItem, ...filtered];
          window.localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next));
          return next;
        });
      }
    },
    [token]
  );

  const renameSavedPlace = useCallback(
    async (id: number, label: string) => {
      if (token) {
        const updated = await api.renameSavedPlace(token, id, label);
        setSavedPlaces((prev) => prev.map((p) => (p.id === id ? updated : p)));
      } else {
        setSavedPlaces((prev) => {
          const next = prev.map((p) => (p.id === id ? { ...p, label } : p));
          window.localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next));
          return next;
        });
      }
    },
    [token]
  );

  const removeSavedPlace = useCallback(
    async (id: number) => {
      if (token) {
        await api.deleteSavedPlace(token, id);
        setSavedPlaces((prev) => prev.filter((p) => p.id !== id));
      } else {
        setSavedPlaces((prev) => {
          const next = prev.filter((p) => p.id !== id);
          window.localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next));
          return next;
        });
      }
    },
    [token]
  );

  const addRecentSearch = useCallback(
    async (query: string, place: PlaceResult) => {
      if (token) {
        try {
          const created = await api.recordRecentSearch(token, {
            query,
            language_code: prefs.language_code,
            place_name: place.name,
            address: place.display_name,
            latitude: place.latitude,
            longitude: place.longitude,
          });
          setRecentSearches((prev) => [created, ...prev].slice(0, 15));
        } catch {
          // non-blocking
        }
      } else {
        const item: RecentSearch = {
          id: Date.now(),
          query,
          language_code: prefs.language_code,
          place_name: place.name,
          address: place.display_name,
          latitude: place.latitude,
          longitude: place.longitude,
          searched_at: new Date().toISOString(),
        };
        setRecentSearches((prev) => {
          const next = [item, ...prev.filter((r) => r.place_name !== place.name)].slice(0, 15);
          window.localStorage.setItem(STORAGE_RECENTS_KEY, JSON.stringify(next));
          return next;
        });
      }
    },
    [token, prefs.language_code]
  );

  const clearRecentSearches = useCallback(async () => {
    if (token) {
      await api.clearRecentSearches(token);
    }
    setRecentSearches([]);
    window.localStorage.removeItem(STORAGE_RECENTS_KEY);
  }, [token]);

  const trackEvent = useCallback(
    (eventName: string, properties: Record<string, unknown> = {}) => {
      if (!prefs.analytics_consent) return;
      const sid = getAnalyticsSessionId();
      api.recordAnalyticsEvent(sid, eventName, properties, token).catch(() => {});
    },
    [prefs.analytics_consent, token]
  );

  return (
    <EasyMapsContext.Provider
      value={{
        prefs,
        updatePrefs,
        t,
        direction: langMeta.direction,
        user,
        token,
        authLoading,
        setSession,
        signOut,
        savedPlaces,
        savePlace,
        renameSavedPlace,
        removeSavedPlace,
        recentSearches,
        addRecentSearch,
        clearRecentSearches,
        trackEvent,
      }}
    >
      {children}
    </EasyMapsContext.Provider>
  );
}

export function useEasyMaps(): EasyMapsContextValue {
  const ctx = useContext(EasyMapsContext);
  if (!ctx) {
    throw new Error("useEasyMaps must be used inside EasyMapsProvider");
  }
  return ctx;
}
