"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Accessibility, BarChart3, Globe, LogOut, Shield, Trash2, Volume2 } from "lucide-react";
import { getLanguageMeta } from "@/i18n";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { LanguageSelectorModal } from "@/components/LanguageSelectorModal";
import { api } from "@/lib/api";
import { findVoiceForLanguage, speakInstruction } from "@/lib/speech";
import { AnalyticsSummary } from "@/lib/types";

export default function SettingsPage() {
  const { prefs, updatePrefs, t, user, token, signOut, clearRecentSearches } = useEasyMaps();
  const [modalMode, setModalMode] = useState<"ui" | "voice" | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    api
      .getAnalyticsSummary()
      .then(setAnalytics)
      .catch(() => setAnalytics(null));
  }, []);

  const uiMeta = getLanguageMeta(prefs.language_code);
  const voiceMeta = getLanguageMeta(prefs.voice_language_code);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("settings.title")}</h1>

        {/* Language & Region */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2 font-bold">
            <Globe className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
            <h2>{t("settings.languageSection")}</h2>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span>{t("settings.uiLanguage")}</span>
            <button
              type="button"
              onClick={() => setModalMode("ui")}
              className="em-touch-target rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
            >
              {uiMeta.nativeName} ({uiMeta.englishName})
            </button>
          </div>
        </section>

        {/* Voice & Audio */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2 font-bold">
            <Volume2 className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
            <h2>{t("settings.voiceSection")}</h2>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span>{t("settings.voiceLanguage")}</span>
            <button
              type="button"
              onClick={() => setModalMode("voice")}
              className="em-touch-target rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
            >
              {voiceMeta.nativeName}
            </button>
          </div>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.voiceGuidance")}</span>
            <input
              type="checkbox"
              checked={prefs.voice_enabled}
              onChange={(e) => updatePrefs({ voice_enabled: e.target.checked })}
              className="h-5 w-5"
            />
          </label>

          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>{t("settings.speechSpeed")}</span>
              <span className="font-semibold">{prefs.speech_rate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.05}
              value={prefs.speech_rate}
              onChange={(e) => updatePrefs({ speech_rate: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
              {findVoiceForLanguage(prefs.voice_language_code).voice
                ? `${t("languages.ttsAvailable")}: ${findVoiceForLanguage(prefs.voice_language_code).voice?.name}`
                : t("languages.ttsUnavailable")}
            </span>
            <button
              type="button"
              onClick={() =>
                speakInstruction(
                  t("app.tagline"),
                  prefs.voice_language_code,
                  prefs.speech_rate
                )
              }
              className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
            >
              <Volume2 className="h-4 w-4" style={{ color: "var(--em-primary)" }} />
              <span>{t("navigation.repeatInstruction")}</span>
            </button>
          </div>
        </section>

        {/* Accessibility & Theme */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2 font-bold">
            <Accessibility className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
            <h2>{t("settings.a11ySection")}</h2>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">{t("settings.largeText")}</div>
            <div className="flex gap-2">
              {(["normal", "large", "xl"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updatePrefs({ text_size: sz })}
                  className="em-touch-target flex-1 rounded-xl border px-3 py-2 text-sm font-semibold"
                  style={{
                    borderColor: prefs.text_size === sz ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: prefs.text_size === sz ? "var(--em-sky)" : "transparent",
                  }}
                >
                  {sz === "normal"
                    ? t("settings.textNormal")
                    : sz === "large"
                    ? t("settings.textLarge")
                    : t("settings.textXl")}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">{t("settings.themeSection")}</div>
            <div className="flex gap-2">
              {(["light", "dark"] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => updatePrefs({ theme: th })}
                  className="em-touch-target flex-1 rounded-xl border px-3 py-2 text-sm font-semibold"
                  style={{
                    borderColor: prefs.theme === th ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: prefs.theme === th ? "var(--em-sky)" : "transparent",
                  }}
                >
                  {th === "light" ? t("settings.themeLight") : t("settings.themeDark")}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.highContrast")}</span>
            <input
              type="checkbox"
              checked={prefs.high_contrast}
              onChange={(e) => updatePrefs({ high_contrast: e.target.checked })}
              className="h-5 w-5"
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.reducedMotion")}</span>
            <input
              type="checkbox"
              checked={prefs.reduced_motion}
              onChange={(e) => updatePrefs({ reduced_motion: e.target.checked })}
              className="h-5 w-5"
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.simplifiedMode")}</span>
            <input
              type="checkbox"
              checked={prefs.simplified_mode}
              onChange={(e) => updatePrefs({ simplified_mode: e.target.checked })}
              className="h-5 w-5"
            />
          </label>
        </section>

        {/* Privacy & Account */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2 font-bold">
            <Shield className="h-5 w-5" style={{ color: "var(--em-success)" }} />
            <h2>{t("settings.privacySection")}</h2>
          </div>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.historyConsent")}</span>
            <input
              type="checkbox"
              checked={prefs.location_history_consent}
              onChange={(e) => updatePrefs({ location_history_consent: e.target.checked })}
              className="h-5 w-5"
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span>{t("settings.analyticsConsent")}</span>
            <input
              type="checkbox"
              checked={prefs.analytics_consent}
              onChange={(e) => updatePrefs({ analytics_consent: e.target.checked })}
              className="h-5 w-5"
            />
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                await clearRecentSearches();
                if (token) await api.clearNavigationHistory(token);
              }}
              className="em-touch-target inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--em-error)", color: "var(--em-error)" }}
            >
              <Trash2 className="h-4 w-4" />
              <span>{t("settings.clearHistory")}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="em-touch-target inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                style={{ borderColor: "var(--em-border-strong)" }}
              >
                <LogOut className="h-4 w-4" />
                <span>{t("settings.signOut")} ({user.email})</span>
              </button>
            ) : (
              <Link
                href="/auth"
                className="em-touch-target inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <span>{t("nav.signIn")}</span>
              </Link>
            )}
          </div>
        </section>

        {/* Real Product Analytics (only rendered when real event counts exist) */}
        {analytics && analytics.total_events > 0 && (
          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
          >
            <div className="flex items-center gap-2 font-bold">
              <BarChart3 className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
              <span>Real Recorded Product Events ({analytics.total_events})</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs">
              {Object.entries(analytics.event_counts).map(([eventName, count]) => (
                <div
                  key={eventName}
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-bg-subtle)" }}
                >
                  <div className="font-semibold">{eventName}</div>
                  <div style={{ color: "var(--em-ink-muted)" }}>{count}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <LanguageSelectorModal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        mode={modalMode ?? "ui"}
      />
    </div>
  );
}
