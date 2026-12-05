"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Edit3, Mic, MicOff, Square, X } from "lucide-react";
import { getLanguageMeta } from "@/i18n";
import { useEasyMaps } from "@/context/EasyMapsContext";
import {
  extractDestinationFromSpeech,
  probeSpeechCapabilities,
  SpeechSessionHandle,
  startBrowserSpeechRecognition,
} from "@/lib/speech";

interface VoiceSearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onConfirmQuery: (query: string) => void;
}

export function VoiceSearchOverlay({
  open,
  onClose,
  onConfirmQuery,
}: VoiceSearchOverlayProps) {
  const { prefs, t, trackEvent } = useEasyMaps();
  const [status, setStatus] = useState<"idle" | "listening" | "review" | "error">("idle");
  const [rawTranscript, setRawTranscript] = useState("");
  const [editableQuery, setEditableQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const sessionRef = useRef<SpeechSessionHandle | null>(null);

  const voiceLang = prefs.voice_language_code || prefs.language_code;
  const langMeta = getLanguageMeta(voiceLang);
  const cap = probeSpeechCapabilities(voiceLang);

  const stopListening = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
  };

  const beginListening = () => {
    setErrorMsg("");
    setRawTranscript("");
    setEditableQuery("");

    if (!cap.sttSupportedByBrowser || !cap.sttLikelyAvailableForLanguage) {
      setStatus("error");
      setErrorMsg(t("errors.speechUnsupported", { language: langMeta.nativeName }));
      trackEvent("voice_search_unsupported", { language: voiceLang });
      return;
    }

    setStatus("listening");
    trackEvent("voice_search_started", { language: voiceLang });

    sessionRef.current = startBrowserSpeechRecognition({
      lang: voiceLang,
      onInterim: (text) => {
        setRawTranscript(text);
      },
      onFinal: (text) => {
        setRawTranscript(text);
        const extracted = extractDestinationFromSpeech(text);
        setEditableQuery(extracted || text);
        setStatus("review");
        trackEvent("voice_search_completed", { language: voiceLang });
      },
      onError: (code, msg) => {
        setStatus("error");
        if (code === "not-allowed") {
          setErrorMsg(t("errors.micDenied"));
        } else if (code === "unsupported") {
          setErrorMsg(t("errors.speechUnsupported", { language: langMeta.nativeName }));
        } else {
          setErrorMsg(msg);
        }
        trackEvent("voice_search_error", { code, language: voiceLang });
      },
      onEnd: () => {
        setStatus((prev) => (prev === "listening" ? "review" : prev));
      },
    });
  };

  useEffect(() => {
    if (open) {
      beginListening();
    } else {
      stopListening();
      setStatus("idle");
    }
    return () => stopListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={t("map.voiceSearch")}
    >
      <div
        className="w-full max-w-lg rounded-3xl border p-6 shadow-xl"
        style={{
          backgroundColor: "var(--em-surface)",
          borderColor: "var(--em-border)",
          color: "var(--em-ink)",
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">{t("map.voiceSearch")}</h2>
            <p className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
              {langMeta.nativeName} ({langMeta.bcp47})
            </p>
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

        {status === "listening" && (
          <div className="flex flex-col items-center py-6 text-center space-y-4">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full text-white animate-pulse"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              <Mic className="h-9 w-9" />
            </div>
            <p className="text-base font-semibold">{t("map.listening")}</p>
            {rawTranscript && (
              <p className="rounded-xl border px-4 py-2 text-sm" style={{ borderColor: "var(--em-border)" }}>
                {rawTranscript}
              </p>
            )}
            <button
              type="button"
              onClick={stopListening}
              className="em-touch-target inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--em-border-strong)" }}
            >
              <Square className="h-4 w-4" />
              <span>Stop</span>
            </button>
          </div>
        )}

        {status === "review" && (
          <div className="space-y-4">
            <div className="text-sm font-medium" style={{ color: "var(--em-ink-secondary)" }}>
              {t("map.recognisedPrompt")}
            </div>
            {rawTranscript && (
              <div className="rounded-xl p-3 text-xs" style={{ backgroundColor: "var(--em-bg-subtle)" }}>
                &ldquo;{rawTranscript}&rdquo;
              </div>
            )}
            <div className="relative">
              <Edit3 className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
              <input
                type="text"
                value={editableQuery}
                onChange={(e) => setEditableQuery(e.target.value)}
                className="em-focus-ring w-full rounded-xl border py-3 ps-9 pe-3 text-base font-medium"
                style={{
                  borderColor: "var(--em-border-strong)",
                  backgroundColor: "var(--em-bg-subtle)",
                }}
                placeholder={t("map.searchPlaceholder")}
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={!editableQuery.trim()}
                onClick={() => {
                  onConfirmQuery(editableQuery.trim());
                  onClose();
                }}
                className="em-touch-target em-focus-ring flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <Check className="h-4 w-4" />
                <span>{t("map.confirmSearch")}</span>
              </button>

              <button
                type="button"
                onClick={beginListening}
                className="em-touch-target em-focus-ring inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
                style={{ borderColor: "var(--em-border-strong)" }}
              >
                <Mic className="h-4 w-4" />
                <span>{t("errors.retry")}</span>
              </button>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <div
              className="flex items-start gap-3 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--em-warning-bg)",
                borderColor: "var(--em-border)",
                color: "var(--em-warning)",
              }}
            >
              <MicOff className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="text-sm font-medium">{errorMsg}</div>
            </div>

            <p className="text-xs flex items-center gap-1.5" style={{ color: "var(--em-ink-muted)" }}>
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{langMeta.voiceFallbackNote}</span>
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="em-touch-target em-focus-ring flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                {t("map.useManualInput")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
