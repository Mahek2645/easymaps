"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  Compass,
  Globe,
  Lock,
  Mic,
  MicOff,
  Navigation,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { extractDestinationFromSpeech, probeSpeechCapabilities } from "@/lib/speech";
import { Navbar } from "@/components/Navbar";
import { MapCanvas } from "@/components/MapCanvas";
import { EasyMapsLogo } from "@/components/Logo";

const VOICE_EXAMPLES = [
  {
    langLabel: "Marathi",
    phrase: "Mala Mumbai Central la jaycha aahe.",
    center: [72.8194, 18.969] as [number, number],
  },
  {
    langLabel: "Hindi",
    phrase: "Mujhe railway station jaana hai.",
    center: [77.2219, 28.6429] as [number, number],
  },
  {
    langLabel: "Tamil",
    phrase: "எனக்கு அருகிலுள்ள மருத்துவமனைக்குச் செல்ல வேண்டும்.",
    center: [80.2707, 13.0827] as [number, number],
  },
];

export default function LandingPage() {
  const { t, prefs, updatePrefs } = useEasyMaps();
  const [selectedExample, setSelectedExample] = useState(0);
  const activeDemo = VOICE_EXAMPLES[selectedExample];
  const parsedQuery = extractDestinationFromSpeech(activeDemo.phrase);

  const motionProps = prefs.reduced_motion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.35 },
      };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div className="lg:col-span-6 space-y-6" {...motionProps}>
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--em-sky)",
                  borderColor: "var(--em-border)",
                  color: "var(--em-sky-ink)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t("landing.badge")}</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl leading-[1.15]">
                {t("landing.heroTitle")}
              </h1>

              <p
                className="text-base sm:text-lg max-w-xl"
                style={{ color: "var(--em-ink-secondary)" }}
              >
                {t("landing.heroSubtitle")}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/navigate"
                  className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-sm transition"
                  style={{ backgroundColor: "var(--em-primary)" }}
                >
                  <Navigation className="h-5 w-5" />
                  <span>{t("landing.ctaStart")}</span>
                </Link>

                <a
                  href="#features"
                  className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl border px-5 py-3.5 text-base font-semibold transition"
                  style={{
                    borderColor: "var(--em-border-strong)",
                    backgroundColor: "var(--em-surface)",
                  }}
                >
                  <span>{t("landing.ctaExplore")}</span>
                </a>

                <Link
                  href="/onboarding"
                  className="em-touch-target em-focus-ring inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold underline-offset-4 hover:underline"
                  style={{ color: "var(--em-accent)" }}
                >
                  <span>{t("landing.ctaOnboarding")}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            {/* Interactive Map Preview Card */}
            <div className="lg:col-span-6">
              <div
                className="overflow-hidden rounded-2xl border shadow-sm"
                style={{
                  borderColor: "var(--em-border)",
                  backgroundColor: "var(--em-surface)",
                }}
              >
                <div
                  className="flex items-center justify-between border-b px-4 py-3"
                  style={{ borderColor: "var(--em-border)" }}
                >
                  <div>
                    <div className="text-sm font-semibold">{t("landing.previewTitle")}</div>
                    <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
                      {t("landing.previewSubtitle")}
                    </div>
                  </div>
                  <Link
                    href="/navigate"
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--em-accent)" }}
                  >
                    {t("nav.navigate")}
                  </Link>
                </div>

                <div className="relative h-72 w-full sm:h-80">
                  <MapCanvas
                    center={activeDemo.center}
                    zoom={12.5}
                    interactive={true}
                  />
                  <div
                    className="absolute bottom-3 start-3 end-3 rounded-xl border p-3 shadow-md backdrop-blur-md"
                    style={{
                      backgroundColor: "var(--em-surface)",
                      borderColor: "var(--em-border)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: "var(--em-primary)" }}
                        >
                          <Mic className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            &ldquo;{activeDemo.phrase}&rdquo;
                          </div>
                          <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
                            Parsed destination query: <strong>{parsedQuery}</strong>
                          </div>
                        </div>
                      </div>
                      <Link
                        href={`/navigate?q=${encodeURIComponent(parsedQuery)}`}
                        className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-white"
                        style={{ backgroundColor: "var(--em-accent)" }}
                      >
                        {t("map.confirmSearch")}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Voice Search Demonstration */}
        <section
          id="features"
          className="border-y py-14"
          style={{
            borderColor: "var(--em-border)",
            backgroundColor: "var(--em-bg-subtle)",
          }}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2 mb-8">
              <h2 className="text-2xl font-bold sm:text-3xl">{t("landing.voiceDemoTitle")}</h2>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("landing.voiceDemoHint")}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {VOICE_EXAMPLES.map((ex, i) => {
                const active = selectedExample === i;
                return (
                  <button
                    key={ex.langLabel}
                    type="button"
                    onClick={() => setSelectedExample(i)}
                    className="em-touch-target em-focus-ring rounded-2xl border p-5 text-start transition"
                    style={{
                      backgroundColor: active ? "var(--em-sky)" : "var(--em-surface)",
                      borderColor: active ? "var(--em-primary)" : "var(--em-border)",
                      color: active ? "var(--em-sky-ink)" : "var(--em-ink)",
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide opacity-80">
                      <span>{ex.langLabel}</span>
                      <Mic className="h-4 w-4" />
                    </div>
                    <div className="text-base font-semibold leading-snug">
                      &ldquo;{ex.phrase}&rdquo;
                    </div>
                    <div className="mt-3 text-xs opacity-80">
                      → {extractDestinationFromSpeech(ex.phrase)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* How EasyMaps Works */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl mb-8">{t("landing.howItWorksTitle")}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: Globe, title: t("landing.step1Title"), desc: t("landing.step1Desc") },
              { icon: Mic, title: t("landing.step2Title"), desc: t("landing.step2Desc") },
              { icon: Compass, title: t("landing.step3Title"), desc: t("landing.step3Desc") },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border p-6"
                  style={{
                    borderColor: "var(--em-border)",
                    backgroundColor: "var(--em-surface)",
                  }}
                >
                  <div
                    className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: "var(--em-sky)", color: "var(--em-sky-ink)" }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{step.title}</h3>
                  <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Supported 23 Languages Showcase */}
        <section
          className="border-y py-14"
          style={{
            borderColor: "var(--em-border)",
            backgroundColor: "var(--em-bg-subtle)",
          }}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-3xl space-y-2 mb-8">
              <h2 className="text-2xl font-bold sm:text-3xl">{t("landing.languagesTitle")}</h2>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("landing.languagesSubtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const cap = probeSpeechCapabilities(lang.code);
                const selected = prefs.language_code === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => updatePrefs({ language_code: lang.code, voice_language_code: lang.code })}
                    className="em-focus-ring rounded-xl border p-3.5 text-start transition"
                    style={{
                      borderColor: selected ? "var(--em-primary)" : "var(--em-border)",
                      backgroundColor: selected ? "var(--em-sky)" : "var(--em-surface)",
                      color: selected ? "var(--em-sky-ink)" : "var(--em-ink)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{lang.nativeName}</span>
                      {lang.direction === "rtl" && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: "var(--em-primary)" }}
                        >
                          RTL
                        </span>
                      )}
                    </div>
                    <div className="text-xs opacity-75">
                      {lang.englishName} ({lang.script})
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                      {cap.sttLikelyAvailableForLanguage ? (
                        <span className="inline-flex items-center gap-1" style={{ color: "var(--em-success)" }}>
                          <Mic className="h-3 w-3" /> {t("languages.sttAvailable")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 opacity-70">
                          <MicOff className="h-3 w-3" /> {t("languages.uiSupported")}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Accessibility & Privacy */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div
              className="rounded-2xl border p-6 space-y-3"
              style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-surface)" }}
            >
              <div className="flex items-center gap-2.5">
                <Accessibility className="h-6 w-6" style={{ color: "var(--em-primary)" }} />
                <h2 className="text-xl font-bold">{t("landing.accessibilityTitle")}</h2>
              </div>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("landing.accessibilityDesc")}
              </p>
              <ul className="space-y-1.5 text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" style={{ color: "var(--em-success)" }} />
                  <span>{t("settings.largeText")} • {t("settings.highContrast")}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4" style={{ color: "var(--em-success)" }} />
                  <span>{t("settings.simplifiedMode")} • {t("settings.reducedMotion")}</span>
                </li>
              </ul>
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 text-sm font-semibold pt-2"
                style={{ color: "var(--em-accent)" }}
              >
                <span>{t("nav.settings")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div
              className="rounded-2xl border p-6 space-y-3"
              style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-surface)" }}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-6 w-6" style={{ color: "var(--em-success)" }} />
                <h2 className="text-xl font-bold">{t("landing.privacyTitle")}</h2>
              </div>
              <p className="text-sm sm:text-base" style={{ color: "var(--em-ink-secondary)" }}>
                {t("landing.privacyDesc")}
              </p>
              <ul className="space-y-1.5 text-sm" style={{ color: "var(--em-ink-secondary)" }}>
                <li className="flex items-center gap-2">
                  <Lock className="h-4 w-4" style={{ color: "var(--em-primary)" }} />
                  <span>Explicit GPS & Microphone consent before access</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" style={{ color: "var(--em-success)" }} />
                  <span>Real OpenStreetMap / Google Maps data — never fabricated</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer
        className="border-t py-8"
        style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-bg-subtle)" }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <EasyMapsLogo size={26} />
            <span className="text-sm font-semibold">{t("app.name")}</span>
            <span className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
              — {t("app.tagline")}
            </span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--em-ink-muted)" }}>
            <Link href="/navigate" className="hover:underline">{t("nav.navigate")}</Link>
            <Link href="/onboarding" className="hover:underline">{t("nav.onboarding")}</Link>
            <Link href="/saved" className="hover:underline">{t("nav.saved")}</Link>
            <Link href="/history" className="hover:underline">{t("nav.history")}</Link>
            <Link href="/settings" className="hover:underline">{t("nav.settings")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
