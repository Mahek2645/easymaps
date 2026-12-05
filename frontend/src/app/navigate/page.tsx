"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import maplibregl from "maplibre-gl";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Bot,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Footprints,
  Hospital,
  LocateFixed,
  MapPin,
  Mic,
  Minus,
  Navigation,
  Pill,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Train,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  Bus,
  Fuel,
  X,
} from "lucide-react";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { MapCanvas } from "@/components/MapCanvas";
import { VoiceSearchOverlay } from "@/components/VoiceSearchOverlay";
import { AiAssistantDrawer } from "@/components/AiAssistantDrawer";
import { api, ApiError } from "@/lib/api";
import {
  distanceToPolylineMeters,
  GeoCoordinate,
  getCurrentBrowserPosition,
  haversineDistanceMeters,
} from "@/lib/geo";
import { speakInstruction, stopSpeaking } from "@/lib/speech";
import { localizeManeuverInstruction } from "@/i18n/maneuvers";
import { formatArrivalClock, formatDistance, formatDuration } from "@/lib/formatters";
import { PlaceResult, RouteOption, TravelMode } from "@/lib/types";

const NEARBY_CATEGORIES = [
  { id: "hospital", icon: Hospital },
  { id: "railway", icon: Train },
  { id: "bus", icon: Bus },
  { id: "airport", icon: Plane },
  { id: "restaurant", icon: Utensils },
  { id: "atm", icon: Wallet },
  { id: "petrol", icon: Fuel },
  { id: "pharmacy", icon: Pill },
] as const;

function NavigateWorkspaceInner() {
  const searchParams = useSearchParams();
  const {
    prefs,
    t,
    token,
    savedPlaces,
    savePlace,
    recentSearches,
    addRecentSearch,
    trackEvent,
  } = useEasyMaps();

  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const offRouteStrikesRef = useRef(0);
  const lastSpokenStepRef = useRef<number>(-1);
  const lastRouteKeyRef = useRef<string>("");
  const focusedQueryRef = useRef<string>("");

  // Location & GPS state
  const [userLocation, setUserLocation] = useState<GeoCoordinate | null>(null);
  const [originPlace, setOriginPlace] = useState<PlaceResult | null>(null);
  const [originText, setOriginText] = useState("");
  const [gpsBanner, setGpsBanner] = useState<string | null>(null);

  // Search & Discovery state
  const [query, setQuery] = useState("");
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [nearbyResults, setNearbyResults] = useState<PlaceResult[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  // Route & Navigation state
  const [focusedPlace, setFocusedPlace] = useState<PlaceResult | null>(null);
  const [selectedDestination, setSelectedDestination] = useState<PlaceResult | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>("driving");
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [navActive, setNavActive] = useState(false);
  const [navSessionId, setNavSessionId] = useState<number | null>(null);
  const [rerouteCount, setRerouteCount] = useState(0);
  const [rerouting, setRerouting] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [remainingMeters, setRemainingMeters] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(!prefs.voice_enabled);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);

  // Sync voiceMuted with user preference and pre-warm browser TTS voices
  useEffect(() => {
    setVoiceMuted(!prefs.voice_enabled);
  }, [prefs.voice_enabled]);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Monitor online/offline & tab visibility
  useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  // Request current GPS location on load (non-blocking)
  const locateUser = useCallback(async () => {
    setGpsBanner(null);
    try {
      const pos = await getCurrentBrowserPosition();
      setUserLocation(pos);
      if (pos.accuracy && pos.accuracy > 500) {
        setGpsBanner(t("errors.poorGps", { meters: Math.round(pos.accuracy) }));
      }
      mapInstanceRef.current?.flyTo({
        center: [pos.lng, pos.lat],
        zoom: 14,
        duration: 700,
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 1) {
        setGpsBanner(t("errors.locationDenied"));
      } else {
        setGpsBanner(t("errors.gpsUnavailable"));
      }
    }
  }, [t]);

  useEffect(() => {
    locateUser();
  }, [locateUser]);

  const executeSearch = useCallback(
    async (searchQuery: string) => {
      const trimmed = searchQuery.trim();
      if (trimmed.length < 2) return;
      setSearching(true);
      setErrorBanner(null);
      setActiveCategory(null);
      setNearbyResults([]);
      trackEvent("search_submitted", { query_len: trimmed.length, lang: prefs.language_code });

      try {
        const res = await api.searchPlaces(
          trimmed,
          userLocation?.lat,
          userLocation?.lng
        );
        setSearchResults(res.results);
        setFocusedPlace(res.results[0] ?? null);
        focusedQueryRef.current = trimmed.toLowerCase();
        if (res.results[0]) {
          mapInstanceRef.current?.flyTo({
            center: [res.results[0].longitude, res.results[0].latitude],
            zoom: 13.5,
            duration: 700,
          });
        }
        if (res.results.length === 0) {
          trackEvent("search_zero_results", { lang: prefs.language_code });
        } else {
          trackEvent("search_succeeded", { count: res.results.length });
        }
      } catch (err) {
        if (err instanceof ApiError && err.isOffline) {
          setErrorBanner(t("errors.offline"));
        } else {
          setErrorBanner(err instanceof Error ? err.message : t("errors.apiUnavailable"));
        }
      } finally {
        setSearching(false);
      }
    },
    [prefs.language_code, t, trackEvent, userLocation?.lat, userLocation?.lng]
  );

  // Trigger initial search if ?q=... passed from landing page
  useEffect(() => {
    const initialQ = searchParams.get("q");
    if (initialQ && initialQ.trim()) {
      setQuery(initialQ);
      executeSearch(initialQ);
    }
  }, [searchParams, executeSearch]);

  // Trigger destination if ?destLat & ?destLng passed from Saved Places or History
  useEffect(() => {
    const dLat = searchParams.get("destLat");
    const dLng = searchParams.get("destLng");
    const dName = searchParams.get("destName");
    if (dLat && dLng && dName) {
      setSelectedDestination({
        place_id: `param:${dLat},${dLng}`,
        name: dName,
        display_name: dName,
        category: "saved",
        latitude: Number(dLat),
        longitude: Number(dLng),
        provider: "saved",
      });
    }
  }, [searchParams]);

  const nearbyAnchor = useMemo(() => {
    if (selectedDestination) {
      return {
        lat: selectedDestination.latitude,
        lng: selectedDestination.longitude,
        name: selectedDestination.name,
      };
    }
    if (focusedPlace) {
      return {
        lat: focusedPlace.latitude,
        lng: focusedPlace.longitude,
        name: focusedPlace.name,
      };
    }
    if (originPlace) {
      return {
        lat: originPlace.latitude,
        lng: originPlace.longitude,
        name: originPlace.name,
      };
    }
    if (userLocation) {
      return {
        lat: userLocation.lat,
        lng: userLocation.lng,
        name: "Current Location",
      };
    }
    return null;
  }, [selectedDestination, focusedPlace, originPlace, userLocation]);

  const fetchNearby = async (category: string) => {
    setActiveCategory(category);
    setSearching(true);
    setErrorBanner(null);

    let resolvedAnchor = nearbyAnchor;

    // If user typed a location in the search box without pressing Enter yet, resolve it first
    const trimmedQuery = query.trim();
    if (
      !selectedDestination &&
      trimmedQuery.length >= 2 &&
      (!focusedPlace || focusedQueryRef.current !== trimmedQuery.toLowerCase())
    ) {
      try {
        const searchRes = await api.searchPlaces(trimmedQuery, userLocation?.lat, userLocation?.lng);
        if (searchRes.results[0]) {
          const best = searchRes.results[0];
          setFocusedPlace(best);
          focusedQueryRef.current = trimmedQuery.toLowerCase();
          resolvedAnchor = {
            lat: best.latitude,
            lng: best.longitude,
            name: best.name,
          };
        }
      } catch {
        // Fall back to existing anchor if search lookup fails
      }
    }

    const mapCenter = mapInstanceRef.current?.getCenter();
    const refLat = resolvedAnchor?.lat ?? mapCenter?.lat;
    const refLng = resolvedAnchor?.lng ?? mapCenter?.lng;
    if (refLat === undefined || refLng === undefined) {
      setSearching(false);
      setErrorBanner(t("errors.locationDenied"));
      return;
    }

    try {
      const res = await api.nearbyPlaces(refLat, refLng, category);
      setNearbyResults(res.results);
      setSearchResults(res.results);
      mapInstanceRef.current?.flyTo({
        center: [refLng, refLat],
        zoom: category === "airport" ? 10.5 : 13.5,
        duration: 700,
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t("errors.apiUnavailable"));
    } finally {
      setSearching(false);
    }
  };

  const calculateRoute = useCallback(
    async (
      origin: { lat: number; lng: number },
      destination: PlaceResult,
      mode: TravelMode
    ) => {
      setCalculatingRoute(true);
      setErrorBanner(null);
      try {
        const res = await api.calculateRoute({
          origin_lat: origin.lat,
          origin_lng: origin.lng,
          destination_lat: destination.latitude,
          destination_lng: destination.longitude,
          travel_mode: mode,
          alternatives: true,
          language: prefs.language_code,
        });
        setRoutes(res.routes);
        setSelectedRouteIndex(0);
        if (res.routes[0]) {
          setRemainingMeters(res.routes[0].distance_meters);
          setRemainingSeconds(res.routes[0].duration_seconds);
        }
        trackEvent("route_calculated", { mode, count: res.routes.length });
      } catch (err) {
        setRoutes([]);
        setErrorBanner(err instanceof Error ? err.message : t("errors.routeFailed"));
        trackEvent("route_failed", { mode });
      } finally {
        setCalculatingRoute(false);
      }
    },
    [prefs.language_code, t, trackEvent]
  );

  // Recalculate route when destination, mode, or origin changes
  const activeOrigin = useMemo(() => {
    if (originPlace) {
      return { lat: originPlace.latitude, lng: originPlace.longitude, name: originPlace.name };
    }
    if (userLocation) {
      return { lat: userLocation.lat, lng: userLocation.lng, name: "Current Location" };
    }
    return null;
  }, [originPlace, userLocation]);

  useEffect(() => {
    if (navActive || !selectedDestination || !activeOrigin) return;
    // Deduplicate route preview calculations across minor GPS jitter
    const routeKey = `${activeOrigin.lat.toFixed(3)},${activeOrigin.lng.toFixed(3)}->${selectedDestination.latitude.toFixed(5)},${selectedDestination.longitude.toFixed(5)}:${travelMode}`;
    if (lastRouteKeyRef.current === routeKey) return;
    lastRouteKeyRef.current = routeKey;
    calculateRoute(activeOrigin, selectedDestination, travelMode);
  }, [navActive, selectedDestination, activeOrigin, travelMode, calculateRoute]);

  const handleSelectPlace = async (place: PlaceResult) => {
    setSelectedDestination(place);
    setActiveCategory(null);
    setArrived(false);
    setCurrentStepIdx(0);
    await addRecentSearch(query || place.name, place);
    trackEvent("destination_selected", { category: place.category });
  };

  const setCustomOriginFromQuery = async () => {
    if (originText.trim().length < 2) {
      setOriginPlace(null);
      return;
    }
    try {
      const res = await api.searchPlaces(originText.trim());
      if (res.results[0]) {
        setOriginPlace(res.results[0]);
      } else {
        setErrorBanner(t("map.noResults"));
      }
    } catch {
      setErrorBanner(t("errors.apiUnavailable"));
    }
  };

  const activeRoute = routes[selectedRouteIndex] || null;
  const isPlaceSaved = Boolean(
    selectedDestination &&
      savedPlaces.some(
        (sp) =>
          Math.abs(sp.latitude - selectedDestination.latitude) < 0.0005 &&
          Math.abs(sp.longitude - selectedDestination.longitude) < 0.0005
      )
  );

  // Start live GPS turn-by-turn navigation
  const startLiveNavigation = async () => {
    if (!activeRoute || !selectedDestination || !activeOrigin) return;

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setErrorBanner(t("errors.gpsUnavailable"));
      return;
    }

    setNavActive(true);
    setArrived(false);
    setCurrentStepIdx(0);
    setRerouteCount(0);
    offRouteStrikesRef.current = 0;
    lastSpokenStepRef.current = -1;

    setRemainingMeters(activeRoute.distance_meters);
    setRemainingSeconds(activeRoute.duration_seconds);

    if (!voiceMuted && activeRoute.steps[0]) {
      const voiceLang = prefs.voice_language_code || prefs.language_code;
      const localizedFirst = localizeManeuverInstruction(activeRoute.steps[0], voiceLang);
      speakInstruction(localizedFirst, voiceLang, prefs.speech_rate);
      lastSpokenStepRef.current = 0;
    }

    trackEvent("navigation_started", { mode: travelMode });

    if (token && prefs.location_history_consent) {
      try {
        const session = await api.startNavigationSession(token, {
          origin_name: activeOrigin.name,
          origin_lat: activeOrigin.lat,
          origin_lng: activeOrigin.lng,
          destination_name: selectedDestination.name,
          destination_lat: selectedDestination.latitude,
          destination_lng: selectedDestination.longitude,
          travel_mode: travelMode,
          distance_meters: activeRoute.distance_meters,
          duration_seconds: activeRoute.duration_seconds,
        });
        setNavSessionId(session.id);
      } catch {
        // non-blocking if session creation fails
      }
    }
  };

  // Live GPS watchPosition loop during active navigation
  useEffect(() => {
    if (!navActive || !activeRoute || !selectedDestination) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;

    const handleVisibility = () => {
      if (document.hidden) {
        setGpsBanner(t("errors.tabHidden"));
      } else {
        setGpsBanner(null);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const coord: GeoCoordinate = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          timestamp: pos.timestamp,
        };
        setUserLocation(coord);
        mapInstanceRef.current?.easeTo({
          center: [coord.lng, coord.lat],
          duration: 500,
        });

        if (coord.accuracy && coord.accuracy > 150) {
          setGpsBanner(t("errors.poorGps", { meters: Math.round(coord.accuracy) }));
        } else {
          setGpsBanner(null);
        }

        // Check arrival (< 35m from destination)
        const distToDest = haversineDistanceMeters(
          coord.lat,
          coord.lng,
          selectedDestination.latitude,
          selectedDestination.longitude
        );
        setRemainingMeters(distToDest);
        const avgSpeed =
          travelMode === "walking"
            ? 1.35
            : travelMode === "bus"
            ? 6.0
            : travelMode === "train"
            ? 12.5
            : 8.5;
        setRemainingSeconds(distToDest / avgSpeed);

        if (distToDest < 35) {
          setArrived(true);
          if (!voiceMuted) {
            speakInstruction(
              t("navigation.arrivedDesc", { destination: selectedDestination.name }),
              prefs.voice_language_code || prefs.language_code,
              prefs.speech_rate
            );
          }
          trackEvent("navigation_completed", { reroutes: rerouteCount });
          if (token && navSessionId) {
            api.updateNavigationSession(token, navSessionId, {
              status: "completed",
              reroute_count: rerouteCount,
            }).catch(() => {});
          }
          return;
        }

        // Advance current maneuver step by proximity
        if (activeRoute.steps.length > 0) {
          let bestIdx = currentStepIdx;
          let bestDist = Infinity;
          for (let i = currentStepIdx; i < activeRoute.steps.length; i += 1) {
            const [sLng, sLat] = activeRoute.steps[i].location;
            const d = haversineDistanceMeters(coord.lat, coord.lng, sLat, sLng);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          const nextIdx = Math.min(bestIdx + 1, activeRoute.steps.length - 1);
          if (bestDist < 40 && nextIdx !== currentStepIdx) {
            setCurrentStepIdx(nextIdx);
            if (!voiceMuted && lastSpokenStepRef.current !== nextIdx) {
              const voiceLang = prefs.voice_language_code || prefs.language_code;
              const localizedNext = localizeManeuverInstruction(
                activeRoute.steps[nextIdx],
                voiceLang
              );
              speakInstruction(localizedNext, voiceLang, prefs.speech_rate);
              lastSpokenStepRef.current = nextIdx;
            }
          }
        }

        // Off-route detection (> 65 m from polyline for 2 consecutive fixes)
        const offDist = distanceToPolylineMeters(coord, activeRoute.geometry);
        if (offDist > 65 && !rerouting) {
          offRouteStrikesRef.current += 1;
          if (offRouteStrikesRef.current >= 2) {
            offRouteStrikesRef.current = 0;
            setRerouting(true);
            try {
              const res = await api.calculateRoute({
                origin_lat: coord.lat,
                origin_lng: coord.lng,
                destination_lat: selectedDestination.latitude,
                destination_lng: selectedDestination.longitude,
                travel_mode: travelMode,
                alternatives: false,
                language: prefs.language_code,
              });
              if (res.routes[0]) {
                setRoutes(res.routes);
                setSelectedRouteIndex(0);
                setCurrentStepIdx(0);
                setRerouteCount((c) => {
                  const next = c + 1;
                  if (token && navSessionId) {
                    api.updateNavigationSession(token, navSessionId, { reroute_count: next }).catch(() => {});
                  }
                  return next;
                });
                trackEvent("navigation_rerouted", {});
              }
            } catch {
              setErrorBanner(t("errors.routeFailed"));
            } finally {
              setRerouting(false);
            }
          }
        } else {
          offRouteStrikesRef.current = 0;
        }
      },
      (err) => {
        if (err.code === 1) {
          setGpsBanner(t("errors.locationDenied"));
        } else {
          setGpsBanner(t("errors.gpsUnavailable"));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 }
    );

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [
    navActive,
    activeRoute,
    selectedDestination,
    travelMode,
    currentStepIdx,
    voiceMuted,
    prefs.voice_language_code,
    prefs.language_code,
    prefs.speech_rate,
    rerouting,
    rerouteCount,
    token,
    navSessionId,
    t,
    trackEvent,
  ]);

  const stopLiveNavigation = (completed: boolean) => {
    stopSpeaking();
    setNavActive(false);
    setExitConfirmOpen(false);
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (token && navSessionId && !completed) {
      api.updateNavigationSession(token, navSessionId, { status: "cancelled" }).catch(() => {});
      trackEvent("navigation_exited_early", {});
    }
    setNavSessionId(null);
  };

  const currentStep = activeRoute?.steps[currentStepIdx] || null;
  const activeVoiceLang = prefs.voice_language_code || prefs.language_code;
  const localizedCurrentInstruction = currentStep
    ? localizeManeuverInstruction(currentStep, prefs.language_code)
    : selectedDestination?.name || "";

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <Navbar />

      <main id="main-content" className="relative flex-1 overflow-hidden">
        {/* Full-screen Map */}
        <MapCanvas
          userLocation={userLocation}
          selectedDestination={selectedDestination}
          nearbyMarkers={nearbyResults}
          routes={routes}
          selectedRouteIndex={selectedRouteIndex}
          onSelectMarker={handleSelectPlace}
          onMapReady={(map) => {
            mapInstanceRef.current = map;
          }}
        />

        {/* Non-overlapping Status Banners during Live Navigation only */}
        {navActive && (isOffline || gpsBanner || errorBanner) && (
          <div className="pointer-events-none fixed inset-x-4 top-40 z-30 mx-auto flex max-w-xl flex-col items-center gap-2">
            {isOffline && (
              <div
                role="alert"
                className="pointer-events-auto flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium shadow-md"
                style={{
                  backgroundColor: "var(--em-error-bg)",
                  borderColor: "var(--em-error)",
                  color: "var(--em-error)",
                }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{t("errors.offline")}</span>
              </div>
            )}
            {gpsBanner && (
              <div
                role="status"
                className="pointer-events-auto flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium shadow-md"
                style={{
                  backgroundColor: "var(--em-warning-bg)",
                  borderColor: "var(--em-border)",
                  color: "var(--em-warning)",
                }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{gpsBanner}</span>
              </div>
            )}
            {errorBanner && (
              <div
                role="alert"
                className="pointer-events-auto flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium shadow-md"
                style={{
                  backgroundColor: "var(--em-error-bg)",
                  borderColor: "var(--em-error)",
                  color: "var(--em-error)",
                }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="ms-1"
                  aria-label="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Map Controls (Zoom + Recenter) — shift below live turn banner on mobile */}
        <div
          className={`absolute end-3 z-20 flex flex-col gap-2 sm:end-4 ${
            navActive ? "top-40 md:top-4" : "top-3 sm:top-4"
          }`}
        >
          <button
            type="button"
            onClick={locateUser}
            className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border shadow-md"
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
            }}
            aria-label={t("map.recenter")}
            title={t("map.recenter")}
          >
            <LocateFixed className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
          </button>

          <div
            className="flex flex-col overflow-hidden rounded-xl border shadow-md"
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
            }}
          >
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()}
              className="em-touch-target em-focus-ring flex items-center justify-center border-b"
              style={{ borderColor: "var(--em-border)" }}
              aria-label={t("map.zoomIn")}
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()}
              className="em-touch-target em-focus-ring flex items-center justify-center"
              aria-label={t("map.zoomOut")}
            >
              <Minus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Left / Bottom Panel: Search & Route Preview (hidden when Live Nav active) */}
        {!navActive && (
          <aside
            className={`
              absolute bottom-0 start-0 end-0 z-20 overflow-y-auto rounded-t-3xl border-t px-4 pb-4 pt-2 shadow-xl transition-all
              ${mobileSheetExpanded ? "max-h-[62dvh]" : "max-h-[84px] overflow-hidden"}
              md:bottom-4 md:start-4 md:end-auto md:top-4 md:max-h-[calc(100dvh-6rem)] md:w-[360px] lg:w-[420px] md:rounded-2xl md:border md:pt-4
            `}
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
            }}
          >
            {/* Mobile Bottom Sheet Handle / Collapse Toggle */}
            <div className="mb-2 flex items-center justify-center md:hidden">
              <button
                type="button"
                onClick={() => setMobileSheetExpanded((v) => !v)}
                className="em-focus-ring flex w-full items-center justify-center gap-1.5 rounded-xl py-1 text-xs font-semibold"
                style={{ color: "var(--em-ink-muted)" }}
                aria-expanded={mobileSheetExpanded}
              >
                <span className="h-1 w-10 rounded-full bg-slate-300" />
                {mobileSheetExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Inline Status / Error Banners inside Panel (never overlap search bar or zoom buttons) */}
            {(isOffline || gpsBanner || errorBanner) && (
              <div className="mb-3 space-y-2">
                {isOffline && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--em-error-bg)",
                      borderColor: "var(--em-error)",
                      color: "var(--em-error)",
                    }}
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="break-words">{t("errors.offline")}</span>
                  </div>
                )}
                {gpsBanner && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--em-warning-bg)",
                      borderColor: "var(--em-border)",
                      color: "var(--em-warning)",
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span className="break-words">{gpsBanner}</span>
                    </div>
                    <button
                      type="button"
                      onClick={locateUser}
                      className="underline font-semibold shrink-0"
                    >
                      {t("errors.retry")}
                    </button>
                  </div>
                )}
                {errorBanner && (
                  <div
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--em-error-bg)",
                      borderColor: "var(--em-error)",
                      color: "var(--em-error)",
                    }}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="break-words">{errorBanner}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorBanner(null)}
                      className="shrink-0"
                      aria-label="Dismiss"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
            {/* Search Form + Voice Button */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeSearch(query);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--em-ink-muted)" }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (!val.trim()) {
                      setFocusedPlace(null);
                      setActiveCategory(null);
                      setSearchResults([]);
                      setNearbyResults([]);
                    }
                  }}
                  placeholder={t("map.searchPlaceholder")}
                  aria-label={t("map.searchPlaceholder")}
                  className="em-touch-target em-focus-ring w-full rounded-xl border py-2.5 ps-10 pe-3 text-sm font-medium"
                  style={{
                    backgroundColor: "var(--em-bg-subtle)",
                    borderColor: "var(--em-border-strong)",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={query.trim().length < 2 || searching}
                className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3 disabled:opacity-50"
                style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
                aria-label={t("map.confirmSearch")}
                title={t("map.confirmSearch")}
              >
                <Search className="h-4 w-4" style={{ color: "var(--em-primary)" }} />
              </button>

              <button
                type="button"
                onClick={() => setVoiceOpen(true)}
                className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl px-3.5 text-white shadow-sm"
                style={{ backgroundColor: "var(--em-primary)" }}
                aria-label={t("map.voiceSearch")}
                title={t("map.voiceSearch")}
              >
                <Mic className="h-5 w-5" />
              </button>
            </form>

            {/* Optional Starting Point Override */}
            {!prefs.simplified_mode && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  value={originText}
                  onChange={(e) => setOriginText(e.target.value)}
                  onBlur={setCustomOriginFromQuery}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setCustomOriginFromQuery();
                    }
                  }}
                  placeholder={
                    originPlace ? originPlace.name : t("map.originPlaceholder")
                  }
                  className="em-focus-ring flex-1 rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--em-bg-subtle)",
                    borderColor: "var(--em-border)",
                  }}
                />
                {originPlace && (
                  <button
                    type="button"
                    onClick={() => {
                      setOriginPlace(null);
                      setOriginText("");
                    }}
                    className="rounded-lg border px-2.5 py-1.5 text-xs"
                    style={{ borderColor: "var(--em-border)" }}
                  >
                    GPS
                  </button>
                )}
              </div>
            )}

            {/* Nearby Category Pills */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--em-ink-muted)" }}>
                  {t("map.nearbyTitle")}
                </span>
                {nearbyAnchor && (
                  <span
                    className="max-w-[190px] truncate rounded-md px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--em-sky)",
                      color: "var(--em-sky-ink)",
                    }}
                    title={nearbyAnchor.name}
                  >
                    {nearbyAnchor.name}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {NEARBY_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => fetchNearby(cat.id)}
                      className="em-focus-ring inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition"
                      style={{
                        borderColor: active ? "var(--em-primary)" : "var(--em-border)",
                        backgroundColor: active ? "var(--em-sky)" : "var(--em-bg-subtle)",
                        color: active ? "var(--em-sky-ink)" : "var(--em-ink)",
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t(`map.categories.${cat.id}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search & Nearby Results (shown immediately under pills when searching or browsing a category) */}
            {searching && (
              <div className="mt-4 space-y-2">
                <div className="h-14 animate-pulse rounded-xl" style={{ backgroundColor: "var(--em-bg-muted)" }} />
                <div className="h-14 animate-pulse rounded-xl" style={{ backgroundColor: "var(--em-bg-muted)" }} />
                <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>{t("map.searching")}</div>
              </div>
            )}

            {!searching && searchResults.length > 0 && (activeCategory !== null || !selectedDestination) && (
              <div className="mt-4 space-y-2">
                {activeCategory && (
                  <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--em-ink-secondary)" }}>
                    <span>
                      {t(`map.categories.${activeCategory}`)} {nearbyAnchor ? `• ${nearbyAnchor.name}` : ""} ({searchResults.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(null);
                        setSearchResults([]);
                        setNearbyResults([]);
                      }}
                      className="rounded px-1.5 py-0.5 text-[11px] underline"
                    >
                      {t("navigation.exit")}
                    </button>
                  </div>
                )}
                {searchResults.map((place) => (
                  <button
                    key={place.place_id}
                    type="button"
                    onClick={() => handleSelectPlace(place)}
                    className="em-touch-target em-focus-ring flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-start transition"
                    style={{
                      borderColor:
                        selectedDestination?.place_id === place.place_id
                          ? "var(--em-primary)"
                          : "var(--em-border)",
                      backgroundColor: "var(--em-bg-subtle)",
                    }}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--em-primary)" }} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{place.name}</div>
                        <div className="text-xs line-clamp-2" style={{ color: "var(--em-ink-muted)" }}>
                          {place.display_name}
                        </div>
                      </div>
                    </div>
                    {place.distance_meters != null && (
                      <span className="shrink-0 text-xs font-semibold" style={{ color: "var(--em-ink-secondary)" }}>
                        {formatDistance(place.distance_meters, prefs.language_code)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {!searching && (query.trim().length >= 2 || activeCategory !== null) && searchResults.length === 0 && !errorBanner && (
              <div className="mt-4 rounded-xl border p-4 text-center text-sm" style={{ borderColor: "var(--em-border)", color: "var(--em-ink-muted)" }}>
                {t("map.noResults")}
              </div>
            )}

            {/* Route Preview Panel when Destination is Selected */}
            {selectedDestination && (
              <div
                className="mt-4 rounded-2xl border p-4 space-y-3"
                style={{
                  borderColor: "var(--em-border-strong)",
                  backgroundColor: "var(--em-bg-subtle)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-base font-bold truncate">{selectedDestination.name}</div>
                    <div className="text-xs line-clamp-2" style={{ color: "var(--em-ink-muted)" }}>
                      {selectedDestination.display_name}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => savePlace(selectedDestination, selectedDestination.name, "favourite")}
                      className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-2.5"
                      style={{ borderColor: "var(--em-border)" }}
                      aria-label={t("route.savePlace")}
                    >
                      {isPlaceSaved ? (
                        <BookmarkCheck className="h-4 w-4" style={{ color: "var(--em-success)" }} />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        lastRouteKeyRef.current = "";
                        setSelectedDestination(null);
                        setRoutes([]);
                      }}
                      className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-2.5"
                      style={{ borderColor: "var(--em-border)" }}
                      aria-label={t("route.changeDestination")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Travel Modes */}
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: "driving", icon: Car },
                      { id: "walking", icon: Footprints },
                      { id: "bus", icon: Bus },
                      { id: "train", icon: Train },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = travelMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setTravelMode(m.id)}
                        className="em-touch-target em-focus-ring flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold"
                        style={{
                          borderColor: active ? "var(--em-primary)" : "var(--em-border)",
                          backgroundColor: active ? "var(--em-sky)" : "var(--em-surface)",
                          color: active ? "var(--em-sky-ink)" : "var(--em-ink)",
                        }}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{t(`route.modes.${m.id}`)}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Route calculation state / alternatives */}
                {calculatingRoute && (
                  <div className="space-y-2 py-2">
                    <div className="h-12 w-full animate-pulse rounded-xl" style={{ backgroundColor: "var(--em-bg-muted)" }} />
                    <div className="text-xs text-center" style={{ color: "var(--em-ink-muted)" }}>
                      {t("route.calculating")}
                    </div>
                  </div>
                )}

                {!calculatingRoute && routes.length > 0 && (
                  <div className="space-y-2">
                    {routes.map((r, idx) => {
                      const active = idx === selectedRouteIndex;
                      return (
                        <button
                          key={r.index}
                          type="button"
                          onClick={() => setSelectedRouteIndex(idx)}
                          className="em-focus-ring flex w-full items-center justify-between rounded-xl border p-3 text-start"
                          style={{
                            borderColor: active ? "var(--em-primary)" : "var(--em-border)",
                            backgroundColor: active ? "var(--em-surface)" : "transparent",
                          }}
                        >
                          <div>
                            <div className="text-sm font-bold">
                              {formatDuration(r.duration_seconds, prefs.language_code)}
                              {idx === 0 && (
                                <span
                                  className="ms-2 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                  style={{ backgroundColor: "var(--em-success-bg)", color: "var(--em-success)" }}
                                >
                                  {t("route.fastest")}
                                </span>
                              )}
                            </div>
                            <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
                              {r.summary} • {formatDistance(r.distance_meters, prefs.language_code)}
                            </div>
                          </div>
                          <div className="text-xs font-medium" style={{ color: "var(--em-ink-secondary)" }}>
                            {formatArrivalClock(r.duration_seconds, prefs.language_code)}
                          </div>
                        </button>
                      );
                    })}

                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={startLiveNavigation}
                        className="em-touch-target em-focus-ring flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-base font-semibold text-white shadow-sm"
                        style={{ backgroundColor: "var(--em-primary)" }}
                      >
                        <Navigation className="h-5 w-5" />
                        <span>{t("route.startNavigation")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const firstStep = routes[selectedRouteIndex]?.steps[0];
                          const text = firstStep
                            ? localizeManeuverInstruction(firstStep, activeVoiceLang)
                            : selectedDestination.name;
                          speakInstruction(text, activeVoiceLang, prefs.speech_rate);
                        }}
                        className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3.5 py-3.5"
                        style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-surface)" }}
                        aria-label={t("navigation.repeatInstruction")}
                        title={t("navigation.repeatInstruction")}
                      >
                        <Volume2 className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
                      </button>
                    </div>
                  </div>
                )}

                {!calculatingRoute && !activeOrigin && (
                  <div className="text-xs" style={{ color: "var(--em-warning)" }}>
                    {t("errors.locationDenied")}
                  </div>
                )}
              </div>
            )}

            {/* Quick Saved & Recent Searches */}
            {!selectedDestination && searchResults.length === 0 && (savedPlaces.length > 0 || recentSearches.length > 0) && (
              <div className="mt-5 space-y-4">
                {savedPlaces.length > 0 && (
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--em-ink-muted)" }}>
                      {t("map.savedQuick")}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {savedPlaces.slice(0, 5).map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() =>
                            handleSelectPlace({
                              place_id: sp.provider_place_id || `saved:${sp.id}`,
                              name: sp.label,
                              display_name: sp.address || sp.place_name,
                              category: sp.category,
                              latitude: sp.latitude,
                              longitude: sp.longitude,
                              provider: "saved",
                            })
                          }
                          className="em-focus-ring inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                          style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-bg-subtle)" }}
                        >
                          <Bookmark className="h-3.5 w-3.5" style={{ color: "var(--em-primary)" }} />
                          <span>{sp.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {recentSearches.length > 0 && (
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--em-ink-muted)" }}>
                      {t("map.recentTitle")}
                    </div>
                    <div className="space-y-1.5">
                      {recentSearches.slice(0, 4).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            handleSelectPlace({
                              place_id: `recent:${r.id}`,
                              name: r.place_name,
                              display_name: r.address || r.place_name,
                              category: "recent",
                              latitude: r.latitude,
                              longitude: r.longitude,
                              provider: "recent",
                            })
                          }
                          className="em-focus-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-xs hover:opacity-80"
                          style={{ backgroundColor: "var(--em-bg-subtle)" }}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--em-ink-muted)" }} />
                          <span className="truncate font-medium">{r.place_name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        )}

        {/* Live Navigation HUD */}
        {navActive && selectedDestination && (
          <>
            {/* Top Turn Banner */}
            <div
              className="fixed inset-x-4 top-20 z-30 mx-auto max-w-2xl rounded-2xl border p-4 shadow-xl"
              role="region"
              aria-live="polite"
              aria-label={t("navigation.liveStatus")}
              style={{
                backgroundColor: "var(--em-primary)",
                borderColor: "var(--em-border)",
                color: "#ffffff",
              }}
            >
              {rerouting ? (
                <div className="flex items-center gap-3">
                  <RefreshCw className="h-6 w-6 animate-spin shrink-0" />
                  <span className="text-base font-bold">{t("navigation.rerouting")}</span>
                </div>
              ) : arrived ? (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-300" />
                    <div>
                      <div className="text-lg font-bold">{t("navigation.arrivedTitle")}</div>
                      <div className="text-sm opacity-90">
                        {t("navigation.arrivedDesc", { destination: selectedDestination.name })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => stopLiveNavigation(true)}
                    className="em-touch-target rounded-xl bg-white px-4 py-2 text-sm font-bold text-indigo-950"
                  >
                    {t("navigation.done")}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Compass className="mt-1 h-7 w-7 shrink-0" />
                    <div>
                      <div className="text-xs uppercase tracking-wider opacity-80">
                        {t("navigation.nextTurn")} •{" "}
                        {currentStep ? formatDistance(currentStep.distance_meters, prefs.language_code) : ""}
                      </div>
                      <div className="text-lg font-bold sm:text-xl">
                        {localizedCurrentInstruction}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (currentStep) {
                        const voiceText = localizeManeuverInstruction(currentStep, activeVoiceLang);
                        speakInstruction(voiceText, activeVoiceLang, prefs.speech_rate);
                      } else if (selectedDestination) {
                        speakInstruction(selectedDestination.name, activeVoiceLang, prefs.speech_rate);
                      }
                    }}
                    className="em-touch-target rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold"
                    aria-label={t("navigation.repeatInstruction")}
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Live Navigation Telemetry Bar */}
            <div
              className="fixed bottom-4 inset-x-4 z-30 mx-auto flex max-w-2xl items-center justify-between gap-4 rounded-2xl border p-4 shadow-xl"
              style={{
                backgroundColor: "var(--em-surface)",
                borderColor: "var(--em-border)",
              }}
            >
              <div>
                <div className="text-lg font-bold" style={{ color: "var(--em-success)" }}>
                  {formatDuration(remainingSeconds, prefs.language_code)}
                </div>
                <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
                  {formatDistance(remainingMeters, prefs.language_code)} {t("navigation.remaining")} •{" "}
                  {t("route.arrivalAt")} {formatArrivalClock(remainingSeconds, prefs.language_code)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!voiceMuted) stopSpeaking();
                    setVoiceMuted((v) => !v);
                  }}
                  className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3"
                  style={{ borderColor: "var(--em-border)" }}
                  aria-label={voiceMuted ? t("navigation.unmuteVoice") : t("navigation.muteVoice")}
                >
                  {voiceMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(true)}
                  className="em-touch-target em-focus-ring rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--em-error)" }}
                >
                  {t("navigation.exit")}
                </button>
              </div>
            </div>
          </>
        )}

        {/* Exit Navigation Confirmation Dialog */}
        {exitConfirmOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-sm rounded-2xl border p-6 shadow-xl space-y-4"
              style={{
                backgroundColor: "var(--em-surface)",
                borderColor: "var(--em-border)",
              }}
            >
              <h2 className="text-lg font-bold">{t("navigation.exitConfirmTitle")}</h2>
              <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                {t("navigation.exitConfirmDesc")}
              </p>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(false)}
                  className="em-touch-target flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold"
                  style={{ borderColor: "var(--em-border-strong)" }}
                >
                  {t("navigation.exitConfirmNo")}
                </button>
                <button
                  type="button"
                  onClick={() => stopLiveNavigation(false)}
                  className="em-touch-target flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--em-error)" }}
                >
                  {t("navigation.exitConfirmYes")}
                </button>
              </div>
            </div>
          </div>
        )}

        {!navActive && (
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="em-touch-target em-focus-ring absolute start-3 top-3 z-20 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold text-white shadow-lg md:bottom-6 md:end-4 md:start-auto md:top-auto"
            style={{
              backgroundColor: "var(--em-primary)",
              borderColor: "var(--em-border)",
            }}
            aria-label="Ask EasyMaps AI"
          >
            <Bot className="h-5 w-5" />
            <span>Ask AI</span>
          </button>
        )}

        <VoiceSearchOverlay
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          onConfirmQuery={(voiceQuery) => {
            setQuery(voiceQuery);
            executeSearch(voiceQuery);
          }}
        />

        <AiAssistantDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          userLat={userLocation?.lat}
          userLng={userLocation?.lng}
          destination={selectedDestination}
          onSelectPlaceAction={(place, mode) => {
            if (mode) setTravelMode(mode);
            handleSelectPlace(place);
          }}
        />
      </main>
    </div>
  );
}

export default function NavigatePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading EasyMaps...</div>}>
      <NavigateWorkspaceInner />
    </Suspense>
  );
}
