"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Navigation, Trash2 } from "lucide-react";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import { formatDistance, formatDuration, formatLocalizedDate } from "@/lib/formatters";
import { NavigationSession } from "@/lib/types";

export default function HistoryPage() {
  const { t, prefs, token, user } = useEasyMaps();
  const [sessions, setSessions] = useState<NavigationSession[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    api
      .getNavigationHistory(token)
      .then((res) => {
        if (active) setSessions(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleClear = async () => {
    if (!token) return;
    if (!window.confirm(t("history.confirmClear"))) return;
    await api.clearNavigationHistory(token);
    setSessions([]);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t("history.title")}</h1>
            <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
              {t("history.subtitle")}
            </p>
          </div>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--em-error)", color: "var(--em-error)" }}
            >
              <Trash2 className="h-4 w-4" />
              <span>{t("history.clearAll")}</span>
            </button>
          )}
        </div>

        {!user ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-3"
            style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
          >
            <Clock className="mx-auto h-8 w-8" style={{ color: "var(--em-ink-muted)" }} />
            <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
              {t("saved.signInPrompt")}
            </p>
            <Link
              href="/auth"
              className="inline-flex rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              {t("nav.signIn")}
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--em-bg-muted)" }} />
            <div className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--em-bg-muted)" }} />
          </div>
        ) : sessions.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center text-sm"
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
              color: "var(--em-ink-muted)",
            }}
          >
            {t("history.empty")}
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4"
                style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
              >
                <div className="space-y-1">
                  <div className="text-base font-bold">
                    {item.origin_name} → {item.destination_name}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs" style={{ color: "var(--em-ink-muted)" }}>
                    <span>{formatLocalizedDate(item.started_at, prefs.language_code)}</span>
                    <span>• {formatDistance(item.distance_meters, prefs.language_code)}</span>
                    <span>• {formatDuration(item.duration_seconds, prefs.language_code)}</span>
                    <span>• {t(`route.modes.${item.travel_mode}`)}</span>
                  </div>
                </div>

                <Link
                  href={`/navigate?destLat=${item.destination_lat}&destLng=${item.destination_lng}&destName=${encodeURIComponent(item.destination_name)}`}
                  className="em-touch-target em-focus-ring inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: "var(--em-primary)" }}
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>{t("history.replay")}</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
