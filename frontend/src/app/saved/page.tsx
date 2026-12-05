"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Briefcase,
  Check,
  Edit3,
  Home,
  Navigation,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import { PlaceResult } from "@/lib/types";

export default function SavedPlacesPage() {
  const {
    t,
    user,
    savedPlaces,
    savePlace,
    renameSavedPlace,
    removeSavedPlace,
  } = useEasyMaps();

  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<"home" | "work" | "favourite">("home");
  const [label, setLabel] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [candidates, setCandidates] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingLabel, setEditingLabel] = useState("");

  const searchPlaces = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await api.searchPlaces(searchQuery.trim());
      setCandidates(res.results);
      if (res.results.length === 0) setSearchError(t("map.noResults"));
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : t("errors.apiUnavailable"));
    } finally {
      setSearching(false);
    }
  };

  const pickCandidate = async (place: PlaceResult) => {
    const finalLabel =
      label.trim() ||
      (category === "home"
        ? t("saved.home")
        : category === "work"
        ? t("saved.work")
        : place.name);
    await savePlace(place, finalLabel, category);
    setAdding(false);
    setLabel("");
    setSearchQuery("");
    setCandidates([]);
  };

  const categoryIcon = (cat: string) => {
    if (cat === "home") return Home;
    if (cat === "work") return Briefcase;
    return Bookmark;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t("saved.title")}</h1>
            <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
              {t("saved.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="em-touch-target em-focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--em-primary)" }}
          >
            <Plus className="h-4 w-4" />
            <span>{t("saved.addPlace")}</span>
          </button>
        </div>

        {!user && (
          <div
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
            style={{
              backgroundColor: "var(--em-sky)",
              borderColor: "var(--em-border)",
              color: "var(--em-sky-ink)",
            }}
          >
            <span>{t("saved.signInPrompt")}</span>
            <Link
              href="/auth"
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-white"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              {t("nav.signIn")}
            </Link>
          </div>
        )}

        {adding && (
          <div
            className="mb-6 rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
            }}
          >
            <div className="flex flex-wrap gap-2">
              {(["home", "work", "favourite"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="em-touch-target rounded-xl border px-4 py-2 text-sm font-semibold"
                  style={{
                    borderColor: category === cat ? "var(--em-primary)" : "var(--em-border)",
                    backgroundColor: category === cat ? "var(--em-sky)" : "transparent",
                  }}
                >
                  {t(`saved.${cat}`)}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`${t(`saved.${category}`)} label (optional)`}
              className="em-focus-ring w-full rounded-xl border px-3.5 py-2.5 text-sm"
              style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
            />

            <form onSubmit={searchPlaces} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("map.searchPlaceholder")}
                  className="em-focus-ring w-full rounded-xl border py-2.5 ps-9 pe-3 text-sm"
                  style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="em-touch-target rounded-xl px-4 py-2 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--em-accent)" }}
              >
                {searching ? "..." : t("map.confirmSearch")}
              </button>
            </form>

            {searchError && (
              <p className="text-sm" style={{ color: "var(--em-error)" }}>
                {searchError}
              </p>
            )}

            {candidates.length > 0 && (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {candidates.map((c) => (
                  <button
                    key={c.place_id}
                    type="button"
                    onClick={() => pickCandidate(c)}
                    className="em-touch-target flex w-full items-center justify-between rounded-xl border p-3 text-start"
                    style={{ borderColor: "var(--em-border)", backgroundColor: "var(--em-bg-subtle)" }}
                  >
                    <div>
                      <div className="text-sm font-semibold">{c.name}</div>
                      <div className="text-xs" style={{ color: "var(--em-ink-muted)" }}>
                        {c.display_name}
                      </div>
                    </div>
                    <Check className="h-4 w-4 shrink-0" style={{ color: "var(--em-primary)" }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {savedPlaces.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center text-sm"
            style={{
              backgroundColor: "var(--em-surface)",
              borderColor: "var(--em-border)",
              color: "var(--em-ink-muted)",
            }}
          >
            {t("saved.empty")}
          </div>
        ) : (
          <div className="space-y-3">
            {savedPlaces.map((sp) => {
              const Icon = categoryIcon(sp.category);
              const isEditing = editingId === sp.id;
              return (
                <div
                  key={sp.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4"
                  style={{
                    backgroundColor: "var(--em-surface)",
                    borderColor: "var(--em-border)",
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: "var(--em-sky)", color: "var(--em-sky-ink)" }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingLabel}
                            onChange={(e) => setEditingLabel(e.target.value)}
                            className="rounded-lg border px-2.5 py-1 text-sm font-semibold"
                            style={{ borderColor: "var(--em-border-strong)" }}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (editingLabel.trim()) {
                                await renameSavedPlace(sp.id, editingLabel.trim());
                              }
                              setEditingId(null);
                            }}
                            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
                            style={{ backgroundColor: "var(--em-success)" }}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="text-base font-semibold truncate">{sp.label}</div>
                      )}
                      <div className="text-xs truncate" style={{ color: "var(--em-ink-muted)" }}>
                        {sp.address || sp.place_name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/navigate?destLat=${sp.latitude}&destLng=${sp.longitude}&destName=${encodeURIComponent(sp.label)}`}
                      className="em-touch-target em-focus-ring inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: "var(--em-primary)" }}
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>{t("saved.navigateTo")}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(sp.id);
                        setEditingLabel(sp.label);
                      }}
                      className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3"
                      style={{ borderColor: "var(--em-border)" }}
                      aria-label={t("saved.rename")}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeSavedPlace(sp.id)}
                      className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3"
                      style={{ borderColor: "var(--em-border)", color: "var(--em-error)" }}
                      aria-label={t("saved.delete")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
