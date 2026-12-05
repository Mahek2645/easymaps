"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Accessibility,
  Bookmark,
  Bot,
  Clock,
  Compass,
  Globe,
  Menu,
  Settings,
  User,
  X,
} from "lucide-react";
import { getLanguageMeta } from "@/i18n";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { EasyMapsLogo } from "./Logo";
import { LanguageSelectorModal } from "./LanguageSelectorModal";
import { AiAssistantDrawer } from "./AiAssistantDrawer";

export function Navbar() {
  const pathname = usePathname();
  const { prefs, updatePrefs, t, user } = useEasyMaps();
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const langMeta = getLanguageMeta(prefs.language_code);

  const navLinks = [
    { href: "/navigate", label: t("nav.navigate"), icon: Compass },
    { href: "/saved", label: t("nav.saved"), icon: Bookmark },
    { href: "/history", label: t("nav.history"), icon: Clock },
    { href: "/settings", label: t("nav.settings"), icon: Settings },
  ];

  const toggleQuickAccessibility = () => {
    const nextHigh = !prefs.high_contrast;
    updatePrefs({
      high_contrast: nextHigh,
      text_size: nextHigh ? "large" : "normal",
    });
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-indigo-800 focus:px-4 focus:py-2 focus:text-white"
      >
        {t("app.skipToContent")}
      </a>

      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: "var(--em-surface)",
          borderColor: "var(--em-border)",
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="em-focus-ring flex items-center gap-2.5 rounded-xl py-1"
            >
              <EasyMapsLogo size={34} />
              <div className="leading-tight">
                <div className="text-base font-bold tracking-tight">{t("app.name")}</div>
                <div className="hidden text-[11px] sm:block" style={{ color: "var(--em-ink-muted)" }}>
                  {t("app.tagline")}
                </div>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition"
                    style={{
                      backgroundColor: active ? "var(--em-sky)" : "transparent",
                      color: active ? "var(--em-sky-ink)" : "var(--em-ink-secondary)",
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="em-touch-target em-focus-ring inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm"
              style={{
                borderColor: "var(--em-primary)",
                backgroundColor: "var(--em-sky)",
                color: "var(--em-sky-ink)",
              }}
              aria-label="Ask AI"
            >
              <Bot className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Ask AI</span>
            </button>

            <button
              type="button"
              onClick={toggleQuickAccessibility}
              className="em-touch-target em-focus-ring hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:inline-flex"
              style={{
                borderColor: prefs.high_contrast ? "var(--em-primary)" : "var(--em-border)",
                backgroundColor: prefs.high_contrast ? "var(--em-sky)" : "var(--em-bg-subtle)",
                color: prefs.high_contrast ? "var(--em-sky-ink)" : "var(--em-ink)",
              }}
              aria-pressed={prefs.high_contrast}
              title={t("settings.a11ySection")}
            >
              <Accessibility className="h-4 w-4" />
              <span className="hidden lg:inline">{t("settings.highContrast")}</span>
            </button>

            <button
              type="button"
              onClick={() => setLangModalOpen(true)}
              className="em-touch-target em-focus-ring inline-flex max-w-[140px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium sm:max-w-none sm:gap-2 sm:px-3.5 sm:text-sm"
              style={{
                borderColor: "var(--em-border-strong)",
                backgroundColor: "var(--em-bg-subtle)",
              }}
              aria-label={t("nav.language")}
            >
              <Globe className="h-4 w-4 shrink-0" style={{ color: "var(--em-primary)" }} />
              <span className="truncate">{langMeta.nativeName}</span>
            </button>

            <Link
              href={user ? "/settings" : "/auth"}
              className="em-touch-target em-focus-ring hidden items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-white sm:inline-flex"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              <User className="h-4 w-4" />
              <span>{user ? user.display_name : t("nav.signIn")}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="em-touch-target em-focus-ring inline-flex items-center justify-center rounded-xl border px-3 md:hidden"
              style={{ borderColor: "var(--em-border)" }}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            className="border-t px-4 py-3 md:hidden"
            style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-surface)" }}
          >
            <div className="flex flex-col gap-1.5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="em-touch-target flex items-center gap-3 rounded-xl px-4 py-2.5 text-base font-medium"
                    style={{
                      backgroundColor: active ? "var(--em-sky)" : "transparent",
                      color: active ? "var(--em-sky-ink)" : "var(--em-ink)",
                    }}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href={user ? "/settings" : "/auth"}
                onClick={() => setMobileMenuOpen(false)}
                className="em-touch-target mt-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-base font-semibold text-white"
                style={{ backgroundColor: "var(--em-primary)" }}
              >
                <User className="h-5 w-5" />
                <span>{user ? user.display_name : t("nav.signIn")}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <LanguageSelectorModal
        open={langModalOpen}
        onClose={() => setLangModalOpen(false)}
        mode="ui"
      />

      <AiAssistantDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
    </>
  );
}
