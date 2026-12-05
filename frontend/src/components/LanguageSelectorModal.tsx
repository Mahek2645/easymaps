"use client";

import React, { useMemo, useState } from "react";
import { Check, Globe, Mic, MicOff, Search, Volume2, X } from "lucide-react";
import { LanguageCode, SUPPORTED_LANGUAGES } from "@/i18n";
import { probeSpeechCapabilities } from "@/lib/speech";
import { useEasyMaps } from "@/context/EasyMapsContext";

interface LanguageSelectorModalProps {
  open: boolean;
  onClose: () => void;
  mode?: "ui" | "voice";
}

export function LanguageSelectorModal({
  open,
  onClose,
  mode = "ui",
}: LanguageSelectorModalProps) {
  const { prefs, updatePrefs, t, trackEvent } = useEasyMaps();
  const [query, setQuery] = useState("");

  const activeCode = mode === "voice" ? prefs.voice_language_code : prefs.language_code;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (l) =>
        l.englishName.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.script.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  const handleSelect = async (code: LanguageCode) => {
    const prev = prefs.language_code;
    if (mode === "voice") {
      await updatePrefs({ voice_language_code: code });
    } else {
      await updatePrefs({ language_code: code, voice_language_code: code });
      trackEvent("language_changed", { from_lang: prev, to_lang: code });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("nav.language")}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-xl"
        style={{
          backgroundColor: "var(--em-surface)",
          borderColor: "var(--em-border)",
          color: "var(--em-ink)",
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5" style={{ color: "var(--em-primary)" }} />
            <h2 className="text-lg font-semibold">
              {mode === "voice" ? t("settings.voiceLanguage") : t("settings.uiLanguage")} (23)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3"
            style={{ borderColor: "var(--em-border)" }}
            aria-label={t("navigation.exit")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4">
          <div className="relative mb-4">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--em-ink-muted)" }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("languages.searchPlaceholder")}
              autoFocus
              className="em-focus-ring w-full rounded-xl border py-3 ps-10 pe-4 text-sm"
              style={{
                backgroundColor: "var(--em-bg-subtle)",
                borderColor: "var(--em-border-strong)",
                color: "var(--em-ink)",
              }}
            />
          </div>

          <div className="grid max-h-[58vh] grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2">
            {filtered.map((lang) => {
              const cap = probeSpeechCapabilities(lang.code);
              const selected = activeCode === lang.code;

              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleSelect(lang.code)}
                  className="em-touch-target em-focus-ring flex flex-col justify-between rounded-xl border p-3.5 text-start transition"
                  style={{
                    borderColor: selected ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: selected ? "var(--em-sky)" : "var(--em-bg-subtle)",
                    color: selected ? "var(--em-sky-ink)" : "var(--em-ink)",
                  }}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-semibold">{lang.nativeName}</div>
                      <div className="text-xs opacity-80">
                        {lang.englishName} • {lang.script}
                      </div>
                    </div>
                    {selected && <Check className="h-5 w-5 shrink-0" />}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
                    <span
                      className="rounded-md px-2 py-0.5"
                      style={{
                        backgroundColor: "var(--em-surface)",
                        border: "1px solid var(--em-border)",
                      }}
                    >
                      {t("languages.uiSupported")}
                    </span>

                    {lang.direction === "rtl" && (
                      <span
                        className="rounded-md px-2 py-0.5 font-semibold"
                        style={{
                          backgroundColor: "var(--em-primary)",
                          color: "#ffffff",
                        }}
                      >
                        {t("languages.rtlBadge")}
                      </span>
                    )}

                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5"
                      style={{
                        backgroundColor: cap.sttLikelyAvailableForLanguage
                          ? "var(--em-success-bg)"
                          : "var(--em-bg-muted)",
                        color: cap.sttLikelyAvailableForLanguage
                          ? "var(--em-success)"
                          : "var(--em-ink-muted)",
                      }}
                      title={lang.voiceFallbackNote}
                    >
                      {cap.sttLikelyAvailableForLanguage ? (
                        <>
                          <Mic className="h-3 w-3" /> {t("languages.sttAvailable")}
                        </>
                      ) : (
                        <>
                          <MicOff className="h-3 w-3" /> {t("languages.sttUnavailable")}
                        </>
                      )}
                    </span>

                    {cap.ttsVoiceAvailableForLanguage && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5"
                        style={{
                          backgroundColor: "var(--em-success-bg)",
                          color: "var(--em-success)",
                        }}
                      >
                        <Volume2 className="h-3 w-3" /> {t("languages.ttsAvailable")}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
