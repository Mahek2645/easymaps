"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, User } from "lucide-react";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import { isFirebaseConfigured, signInWithGooglePopup } from "@/lib/firebase";

export default function AuthPage() {
  const router = useRouter();
  const { setSession, t } = useEasyMaps();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firebaseAvailable = isFirebaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, password, displayName || email.split("@")[0]);
      setSession(res.access_token, res.user);
      router.push("/navigate");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirebaseGoogle = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const idToken = await signInWithGooglePopup();
      const res = await api.firebaseLogin(idToken);
      setSession(res.access_token, res.user);
      router.push("/navigate");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Firebase login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div
          className="rounded-3xl border p-6 shadow-sm space-y-5"
          style={{ backgroundColor: "var(--em-surface)", borderColor: "var(--em-border)" }}
        >
          <div>
            <h1 className="text-2xl font-bold">{mode === "login" ? t("nav.signIn") : "Create Account"}</h1>
            <p className="text-sm" style={{ color: "var(--em-ink-secondary)" }}>
              {t("saved.signInPrompt")}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-sm"
              style={{
                backgroundColor: "var(--em-error-bg)",
                borderColor: "var(--em-error)",
                color: "var(--em-error)",
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div className="relative">
                <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Full name"
                  className="em-focus-ring w-full rounded-xl border py-3 ps-10 pe-3 text-sm"
                  style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
                />
              </div>
            )}

            <div className="relative">
              <Mail className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="em-focus-ring w-full rounded-xl border py-3 ps-10 pe-3 text-sm"
                style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--em-ink-muted)" }} />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 8 chars)"
                className="em-focus-ring w-full rounded-xl border py-3 ps-10 pe-3 text-sm"
                style={{ borderColor: "var(--em-border-strong)", backgroundColor: "var(--em-bg-subtle)" }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="em-touch-target em-focus-ring w-full rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              {submitting ? "..." : mode === "login" ? t("nav.signIn") : "Create Account"}
            </button>
          </form>

          {firebaseAvailable && (
            <button
              type="button"
              onClick={handleFirebaseGoogle}
              disabled={submitting}
              className="em-touch-target em-focus-ring w-full rounded-xl border px-4 py-3 text-sm font-semibold"
              style={{ borderColor: "var(--em-border-strong)" }}
            >
              Continue with Google (Firebase)
            </button>
          )}

          <div className="text-center text-xs" style={{ color: "var(--em-ink-muted)" }}>
            <button
              type="button"
              onClick={() => setMode((m) => (m === "login" ? "register" : "login"))}
              className="font-semibold underline"
              style={{ color: "var(--em-accent)" }}
            >
              {mode === "login" ? "Need an account? Create one" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
