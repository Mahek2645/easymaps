"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Globe,
  MapPin,
  Mic,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { getCurrentBrowserPosition } from "@/lib/geo";
import { probeSpeechCapabilities } from "@/lib/speech";

const TOTAL_STEPS = 7;

export default function OnboardingPage() {
  const router = useRouter();
  const { prefs, updatePrefs, t, trackEvent } = useEasyMaps();
  const [step, setStep] = useState(1);
  const [langFilter, setLangFilter] = useState("");
  const [locationStatus, setLocationStatus] = useState<"idle" | "granted" | "denied">("idle");
  const [micStatus, setMicStatus] = useState<"idle" | "granted" | "denied">("idle");

  const filteredLanguages = useMemo(() => {
    const q = langFilter.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (l) =>
        l.englishName.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.script.toLowerCase().includes(q)
    );
  }, [langFilter]);

  const requestLocation = async () => {
    try {
      await getCurrentBrowserPosition();
      setLocationStatus("granted");
    } catch {
      setLocationStatus("denied");
    }
  };

  const requestMic = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus("denied");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicStatus("granted");
    } catch {
      setMicStatus("denied");
    }
  };

  const finishOnboarding = () => {
    trackEvent("onboarding_completed", { language: prefs.language_code });
    router.push("/navigate");
  };

  const skipStep = () => {
    trackEvent("onboarding_skipped_step", { step });
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      finishOnboarding();
    }
  };

  const speechCap = probeSpeechCapabilities(prefs.language_code);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div
          className="rounded-3xl border p-6 shadow-sm sm:p-8"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          {/* Progress header */}
          <div className="mb-6 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--em-primary)" }}>
              {t("onboarding.stepOf", { current: step, total: TOTAL_STEPS })}
            </span>
            {step > 1 && step < TOTAL_STEPS && (
              <button
                type="button"
                onClick={skipStep}
                className="em-focus-ring rounded-lg px-2.5 py-1 text-xs font-semibold"
                style={{ color: "var(--em-ink-muted)" }}
              >
                {t("onboarding.skip")}
              </button>
            )}
          </div>

          <div className="mb-8 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--em-bg-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${(step / TOTAL_STEPS) * 100}%`,
                backgroundColor: "var(--em-primary)",
              }}
            />
          </div>

          {/* Step 1: Welcome */}
          {step === 1 && (
            <div className="space-y-4">
              <div
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "var(--em-sky)", color: "var(--em-sky-ink)" }}
              >
                <Compass className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">{t("onboarding.welcomeTitle")}</h1>
              <p className="text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.welcomeDesc")}
              </p>
            </div>
          )}

          {/* Step 2: Language selection */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Globe className="h-6 w-6" style={{ color: "var(--em-primary)" }} />
                <h1 className="text-2xl font-bold">{t("onboarding.langTitle")}</h1>
              </div>
              <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.langDesc")}
              </p>

              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
                <input
                  type="search"
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value)}
                  placeholder={t("languages.searchPlaceholder")}
                  className="em-focus-ring w-full rounded-xl border py-2.5 ps-9 pe-3 text-sm"
                  style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
                />
              </div>

              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {filteredLanguages.map((lang) => {
                  const selected = prefs.language_code === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => updatePrefs({ language_code: lang.code, voice_language_code: lang.code })}
                      className="em-touch-target em-focus-ring flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-start"
                      style={{
                        borderColor: selected ? "var(--em-primary)" : "var(--em-border)",
                        backgroundColor: selected ? "var(--em-sky)" : "var(--em-bg-subtle)",
                        color: selected ? "var(--em-sky-ink)" : "var(--em-ink)",
                      }}
                    >
                      <div>
                        <div className="font-semibold text-sm">{lang.nativeName}</div>
                        <div className="text-xs opacity-75">{lang.englishName}</div>
                      </div>
                      {selected && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Voice preference */}
          {step === 3 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">{t("onboarding.voiceTitle")}</h1>
              <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.voiceDesc")}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updatePrefs({ voice_enabled: true })}
                  className="em-touch-target em-focus-ring flex flex-col items-start gap-2 rounded-2xl border p-4 text-start"
                  style={{
                    borderColor: prefs.voice_enabled ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: prefs.voice_enabled ? "var(--em-sky)" : "var(--em-bg-subtle)",
                  }}
                >
                  <Volume2 className="h-6 w-6" style={{ color: "var(--em-primary)" }} />
                  <span className="font-semibold">{t("onboarding.voiceEnable")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => updatePrefs({ voice_enabled: false })}
                  className="em-touch-target em-focus-ring flex flex-col items-start gap-2 rounded-2xl border p-4 text-start"
                  style={{
                    borderColor: !prefs.voice_enabled ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: !prefs.voice_enabled ? "var(--em-sky)" : "var(--em-bg-subtle)",
                  }}
                >
                  <VolumeX className="h-6 w-6" />
                  <span className="font-semibold">{t("onboarding.voiceDisable")}</span>
                </button>
              </div>

              {!speechCap.sttLikelyAvailableForLanguage && (
                <div
                  className="rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--em-warning-bg)",
                    borderColor: "var(--em-border)",
                    color: "var(--em-warning)",
                  }}
                >
                  {t("errors.speechUnsupported", { language: prefs.language_code.toUpperCase() })}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Location permission explanation */}
          {step === 4 && (
            <div className="space-y-4">
              <div
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "var(--em-sky)", color: "var(--em-sky-ink)" }}
              >
                <MapPin className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-bold">{t("onboarding.locationTitle")}</h1>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.locationDesc")}
              </p>

              <button
                type="button"
                onClick={requestLocation}
                className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <MapPin className="h-4 w-4" />
                <span>{t("onboarding.locationGrant")}</span>
              </button>

              {locationStatus === "granted" && (
                <p className="text-sm font-medium" style={{ color: "var(--em-success)" }}>
                  ✓ {t("onboarding.locationGranted")}
                </p>
              )}
              {locationStatus === "denied" && (
                <p className="text-sm font-medium" style={{ color: "var(--em-error)" }}>
                  {t("onboarding.locationDenied")}
                </p>
              )}
            </div>
          )}

          {/* Step 5: Microphone permission explanation */}
          {step === 5 && (
            <div className="space-y-4">
              <div
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "var(--em-sky)", color: "var(--em-sky-ink)" }}
              >
                <Mic className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-bold">{t("onboarding.micTitle")}</h1>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.micDesc")}
              </p>

              <button
                type="button"
                onClick={requestMic}
                className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <Mic className="h-4 w-4" />
                <span>{t("onboarding.micGrant")}</span>
              </button>

              {micStatus === "granted" && (
                <p className="text-sm font-medium" style={{ color: "var(--em-success)" }}>
                  ✓ {t("onboarding.micGranted")}
                </p>
              )}
              {micStatus === "denied" && (
                <p className="text-sm font-medium" style={{ color: "var(--em-error)" }}>
                  {t("onboarding.micDenied")}
                </p>
              )}
            </div>
          )}

          {/* Step 6: Accessibility preferences */}
          {step === 6 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Accessibility className="h-6 w-6" style={{ color: "var(--em-primary)" }} />
                <h1 className="text-2xl font-bold">{t("onboarding.a11yTitle")}</h1>
              </div>
              <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.a11yDesc")}
              </p>

              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-xl border p-3.5" style={{ borderColor: "var(--em-border)" }}>
                  <span className="font-medium">{t("settings.highContrast")}</span>
                  <input
                    type="checkbox"
                    checked={prefs.high_contrast}
                    onChange={(e) => updatePrefs({ high_contrast: e.target.checked })}
                    className="h-5 w-5"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border p-3.5" style={{ borderColor: "var(--em-border)" }}>
                  <span className="font-medium">{t("settings.simplifiedMode")}</span>
                  <input
                    type="checkbox"
                    checked={prefs.simplified_mode}
                    onChange={(e) => updatePrefs({ simplified_mode: e.target.checked })}
                    className="h-5 w-5"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border p-3.5" style={{ borderColor: "var(--em-border)" }}>
                  <span className="font-medium">{t("settings.reducedMotion")}</span>
                  <input
                    type="checkbox"
                    checked={prefs.reduced_motion}
                    onChange={(e) => updatePrefs({ reduced_motion: e.target.checked })}
                    className="h-5 w-5"
                  />
                </label>

                <div className="rounded-xl border p-3.5" style={{ borderColor: "var(--em-border)" }}>
                  <div className="mb-2 text-sm font-medium">{t("settings.largeText")}</div>
                  <div className="flex gap-2">
                    {(["normal", "large", "xl"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updatePrefs({ text_size: sz })}
                        className="em-touch-target flex-1 rounded-lg border px-3 py-2 text-sm font-semibold"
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
              </div>
            </div>
          )}

          {/* Step 7: Ready */}
          {step === 7 && (
            <div className="space-y-4">
              <div
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "var(--em-success-bg)", color: "var(--em-success)" }}
              >
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">{t("onboarding.readyTitle")}</h1>
              <p className="text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("onboarding.readyDesc")}
              </p>
            </div>
          )}

          {/* Footer Controls */}
          <div
            className="mt-8 flex items-center justify-between border-t pt-5"
            style={{ borderColor: "var(--em-border)" }}
          >
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold"
                style={{ borderColor: "var(--em-border-strong)" }}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{t("onboarding.back")}</span>
              </button>
            ) : (
              <div />
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <span>{t("onboarding.next")}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finishOnboarding}
                className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-success)" }}
              >
                <span>{t("onboarding.finish")}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
