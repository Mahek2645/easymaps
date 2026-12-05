import React from "react";
import { describe, expect, it, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  LOCALE_BUNDLES,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
  translate,
} from "@/i18n";
import { localizeManeuverInstruction } from "@/i18n/maneuvers";
import { extractDestinationFromSpeech, probeSpeechCapabilities } from "@/lib/speech";
import { distanceToPolylineMeters, haversineDistanceMeters } from "@/lib/geo";
import { EasyMapsProvider, useEasyMaps } from "@/context/EasyMapsContext";
import { LanguageSelectorModal } from "@/components/LanguageSelectorModal";

describe("EasyMaps i18n (All 22 Eighth Schedule Languages + English)", () => {
  it("provides separate translation bundles for all 23 languages", () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(23);
    for (const meta of SUPPORTED_LANGUAGES) {
      const bundle = LOCALE_BUNDLES[meta.code];
      expect(bundle).toBeDefined();
      expect(bundle.app.name.length).toBeGreaterThan(0);
      expect(bundle.landing.heroTitle.length).toBeGreaterThan(0);
      expect(translate(meta.code, "route.startNavigation")).not.toBe("route.startNavigation");
      expect(translate(meta.code, "route.modes.bus")).not.toBe("route.modes.bus");
      expect(translate(meta.code, "route.modes.train")).not.toBe("route.modes.train");
    }
  });

  it("configures RTL direction only for Urdu, Kashmiri, and Sindhi", () => {
    const rtl = SUPPORTED_LANGUAGES.filter((l) => l.direction === "rtl").map((l) => l.code);
    expect(rtl.sort()).toEqual(["ks", "sd", "ur"]);
    expect(getLanguageMeta("mr").direction).toBe("ltr");
  });

  it("localizes turn-by-turn maneuver instructions into all 23 supported languages", () => {
    const step = {
      instruction: "Turn left onto MG Road",
      distance_meters: 250,
      duration_seconds: 30,
      maneuver_type: "turn",
      maneuver_modifier: "left",
      location: [72.84, 19.01] as [number, number],
      street_name: "MG Road",
    };

    expect(localizeManeuverInstruction(step, "en")).toBe("Turn left onto MG Road");
    expect(localizeManeuverInstruction(step, "hi")).toContain("बाएँ मुड़ें");
    expect(localizeManeuverInstruction(step, "mr")).toContain("डावीकडे वळा");
    expect(localizeManeuverInstruction(step, "ta")).toContain("இடதுபுறம் திரும்பவும்");
    expect(localizeManeuverInstruction(step, "ur")).toContain("بائیں مڑیں");

    for (const lang of SUPPORTED_LANGUAGES) {
      const out = localizeManeuverInstruction(step, lang.code);
      expect(out.length).toBeGreaterThan(0);
    }
  });
});

describe("Voice Speech Extraction & Honest Capability Detection", () => {
  it("extracts destinations from Marathi, Hindi, Tamil, and English utterances", () => {
    expect(extractDestinationFromSpeech("Mala Mumbai Central la jaycha aahe.")).toBe(
      "Mumbai Central"
    );
    expect(extractDestinationFromSpeech("Mujhe railway station jaana hai.")).toBe(
      "railway station"
    );
    expect(
      extractDestinationFromSpeech("எனக்கு அருகிலுள்ள மருத்துவமனைக்குச் செல்ல வேண்டும்.")
    ).toBe("மருத்துவமனை");
    expect(extractDestinationFromSpeech("Take me to Dadar Station")).toBe("Dadar Station");
  });

  it("reports STT unavailable honestly when browser lacks SpeechRecognition", () => {
    const cap = probeSpeechCapabilities("hi");
    expect(cap.sttSupportedByBrowser).toBe(false);
    expect(cap.sttLikelyAvailableForLanguage).toBe(false);
  });
});

describe("Geospatial Off-Route & Haversine Distance Calculations", () => {
  it("computes accurate distance and detects off-route deviation", () => {
    const d = haversineDistanceMeters(19.0178, 72.8478, 18.969, 72.8194);
    expect(d).toBeGreaterThan(5500);
    expect(d).toBeLessThan(6500);

    const routeLine: [number, number][] = [
      [72.8478, 19.0178],
      [72.8478, 19.0278],
    ];
    const onRoute = distanceToPolylineMeters({ lat: 19.022, lng: 72.8478 }, routeLine);
    expect(onRoute).toBeLessThan(5);

    const offRoute = distanceToPolylineMeters({ lat: 19.022, lng: 72.849 }, routeLine);
    expect(offRoute).toBeGreaterThan(100);
  });
});

function LanguageSwitchHarness() {
  const { prefs, direction, t, updatePrefs } = useEasyMaps();
  const [open, setOpen] = React.useState(true);
  return (
    <div>
      <div data-testid="dir">{direction}</div>
      <div data-testid="cta">{t("landing.ctaStart")}</div>
      <button
        type="button"
        onClick={() => updatePrefs({ high_contrast: true, text_size: "xl" })}
      >
        Enable A11y
      </button>
      <div data-testid="contrast">{String(prefs.high_contrast)}</div>
      <LanguageSelectorModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

describe("Language Switching, RTL & Accessibility Context", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("updates document dir to rtl when Urdu is selected and toggles accessibility mode", () => {
    render(
      <EasyMapsProvider>
        <LanguageSwitchHarness />
      </EasyMapsProvider>
    );

    expect(screen.getByTestId("dir")).toHaveTextContent("ltr");

    const search = screen.getByPlaceholderText("Search any of the 23 languages...");
    fireEvent.change(search, { target: { value: "Urdu" } });
    fireEvent.click(screen.getByText("اردو"));

    expect(screen.getByTestId("dir")).toHaveTextContent("rtl");
    expect(document.documentElement.dir).toBe("rtl");

    fireEvent.click(screen.getByText("Enable A11y"));
    expect(screen.getByTestId("contrast")).toHaveTextContent("true");
    expect(document.documentElement.getAttribute("data-contrast")).toBe("high");
    expect(document.documentElement.getAttribute("data-text-size")).toBe("xl");
  });
});
