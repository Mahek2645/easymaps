"use client";

import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PlaceResult, RouteOption } from "@/lib/types";
import { GeoCoordinate } from "@/lib/geo";

interface MapCanvasProps {
  center?: [number, number]; // [lng, lat]
  zoom?: number;
  userLocation?: GeoCoordinate | null;
  selectedDestination?: PlaceResult | null;
  nearbyMarkers?: PlaceResult[];
  routes?: RouteOption[];
  selectedRouteIndex?: number;
  onSelectMarker?: (place: PlaceResult) => void;
  onMapReady?: (map: maplibregl.Map) => void;
  interactive?: boolean;
  className?: string;
}

const DEFAULT_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

export function MapCanvas({
  center = [78.9629, 20.5937], // Geographic center of India
  zoom = 4.6,
  userLocation,
  selectedDestination,
  nearbyMarkers = [],
  routes = [],
  selectedRouteIndex = 0,
  onSelectMarker,
  onMapReady,
  interactive = true,
  className = "h-full w-full",
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const destMarkerRef = useRef<maplibregl.Marker | null>(null);
  const poiMarkersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DEFAULT_STYLE_URL,
      center,
      zoom,
      interactive,
      attributionControl: { compact: true },
    });

    map.on("load", () => {
      if (!map.getSource("easymaps-routes")) {
        map.addSource("easymaps-routes", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "easymaps-route-alt",
          type: "line",
          source: "easymaps-routes",
          filter: ["==", ["get", "selected"], false],
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": "#94A3B8", "line-width": 5, "line-opacity": 0.7 },
        });
        map.addLayer({
          id: "easymaps-route-active",
          type: "line",
          source: "easymaps-routes",
          filter: ["==", ["get", "selected"], true],
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": "#2563EB", "line-width": 6.5, "line-opacity": 0.95 },
        });
      }
      onMapReady?.(map);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update user GPS marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    if (!userMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "easymaps-user-dot";
      el.style.width = "18px";
      el.style.height = "18px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "#2563EB";
      el.style.border = "3px solid #FFFFFF";
      el.style.boxShadow = "0 0 0 6px rgba(37, 99, 235, 0.25)";
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat]);
    }
  }, [userLocation]);

  // Update destination marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedDestination) {
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
      return;
    }

    if (!destMarkerRef.current) {
      destMarkerRef.current = new maplibregl.Marker({ color: "#DC2626" })
        .setLngLat([selectedDestination.longitude, selectedDestination.latitude])
        .addTo(map);
    } else {
      destMarkerRef.current.setLngLat([
        selectedDestination.longitude,
        selectedDestination.latitude,
      ]);
    }

    if (routes.length === 0) {
      map.flyTo({
        center: [selectedDestination.longitude, selectedDestination.latitude],
        zoom: 14.5,
        duration: 800,
      });
    }
  }, [selectedDestination, routes.length]);

  // Update nearby POI markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    poiMarkersRef.current.forEach((m) => m.remove());
    poiMarkersRef.current = [];

    nearbyMarkers.forEach((place) => {
      const el = document.createElement("button");
      el.type = "button";
      el.title = place.name;
      el.style.width = "26px";
      el.style.height = "26px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "#3730A3";
      el.style.border = "2.5px solid #FFFFFF";
      el.style.boxShadow = "0 2px 6px rgba(15, 23, 42, 0.35)";
      el.style.cursor = "pointer";
      el.onclick = () => onSelectMarker?.(place);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([place.longitude, place.latitude])
        .addTo(map);
      poiMarkersRef.current.push(marker);
    });
  }, [nearbyMarkers, onSelectMarker]);

  // Update route polylines & fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource("easymaps-routes") as maplibregl.GeoJSONSource | undefined;
    if (!source) return;

    if (routes.length === 0) {
      source.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    const features = routes.map((r, idx) => ({
      type: "Feature" as const,
      properties: { selected: idx === selectedRouteIndex },
      geometry: {
        type: "LineString" as const,
        coordinates: r.geometry,
      },
    }));

    source.setData({ type: "FeatureCollection", features });

    const active = routes[selectedRouteIndex] || routes[0];
    if (active && active.geometry.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      active.geometry.forEach((coord) => bounds.extend(coord));
      map.fitBounds(bounds, { padding: 72, duration: 700, maxZoom: 15.5 });
    }
  }, [routes, selectedRouteIndex]);

  return <div ref={containerRef} className={className} aria-label="Interactive Map" />;
}
