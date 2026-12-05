import { getLanguageMeta, LanguageCode } from "@/i18n";

export interface SpeechCapability {
  sttSupportedByBrowser: boolean;
  sttLikelyAvailableForLanguage: boolean;
  ttsSupportedByBrowser: boolean;
  ttsVoiceAvailableForLanguage: boolean;
  bcp47: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * Probes actual browser capabilities at runtime. Never assumes all 22 languages
 * have client-side STT or TTS support.
 */
export function probeSpeechCapabilities(lang: LanguageCode): SpeechCapability {
  const meta = getLanguageMeta(lang);
  const sttSupportedByBrowser = Boolean(getSpeechRecognitionCtor());
  const sttLikelyAvailableForLanguage =
    sttSupportedByBrowser && meta.typicalWebSpeechSttSupport !== "rare";

  const ttsSupportedByBrowser =
    typeof window !== "undefined" && "speechSynthesis" in window;

  let ttsVoiceAvailableForLanguage = false;
  if (ttsSupportedByBrowser) {
    const voices = window.speechSynthesis.getVoices();
    const baseTag = meta.bcp47.split("-")[0].toLowerCase();
    ttsVoiceAvailableForLanguage = voices.some(
      (v) =>
        v.lang.toLowerCase() === meta.bcp47.toLowerCase() ||
        v.lang.toLowerCase().startsWith(`${baseTag}-`) ||
        v.lang.toLowerCase() === baseTag
    );
  }

  return {
    sttSupportedByBrowser,
    sttLikelyAvailableForLanguage,
    ttsSupportedByBrowser,
    ttsVoiceAvailableForLanguage,
    bcp47: meta.bcp47,
  };
}

/**
 * Extracts likely destination phrase from conversational Indian multilingual speech
 * without fabricating place names.
 */
export function extractDestinationFromSpeech(rawTranscript: string): string {
  const cleaned = rawTranscript.trim();
  if (!cleaned) return "";

  const patterns: RegExp[] = [
    // Marathi: "Mala Mumbai Central la jaycha aahe"
    /^(?:mala|मला)\s+(.+?)\s+(?:la|ला|kade|कडे)\s+(?:jaycha|jayche|जायचं|जायचे)\s*(?:aahe|आहे)?[.!?]*$/i,
    // Hindi / Urdu transliterated or Devanagari: "Mujhe railway station jaana hai"
    /^(?:mujhe|मुझे|hamen|हमें|main|मैं)\s+(.+?)\s+(?:jaana|jana|जाना|پہنچنا|جانا)\s*(?:hai|है|ہے)?[.!?]*$/i,
    // Tamil: "எனக்கு அருகிலுள்ள மருத்துவமனைக்குச் செல்ல வேண்டும்"
    /^(?:எனக்கு\s+)?(?:அருகிலுள்ள\s+)?(.+?)(?:க்குச்?|க்கு|வுக்கு)\s+செல்ல\s+வேண்டும்[.!?]*$/i,
    // English: "Take me to Dadar station" / "Navigate to ..."
    /^(?:take\s+me\s+to|navigate\s+to|go\s+to|directions\s+to|find)\s+(.+?)[.!?]*$/i,
  ];

  for (const regex of patterns) {
    const match = cleaned.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return cleaned;
}

export interface SpeechSessionHandle {
  stop: () => void;
}

export function startBrowserSpeechRecognition(params: {
  lang: LanguageCode;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (code: "not-allowed" | "unsupported" | "no-speech" | "network" | "unknown", message: string) => void;
  onEnd: () => void;
}): SpeechSessionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    params.onError("unsupported", "Web Speech API is not supported in this browser.");
    return null;
  }

  const meta = getLanguageMeta(params.lang);
  const recognition = new Ctor();
  recognition.lang = meta.bcp47;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finalized = false;

  recognition.onresult = (event) => {
    let interim = "";
    let finalTranscript = "";
    for (let i = 0; i < event.results.length; i += 1) {
      const res = event.results[i];
      const text = res[0]?.transcript ?? "";
      if (res.isFinal) {
        finalTranscript += text;
      } else {
        interim += text;
      }
    }
    if (interim) params.onInterim(interim.trim());
    if (finalTranscript.trim()) {
      finalized = true;
      params.onFinal(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    const err = event.error;
    if (err === "not-allowed" || err === "service-not-allowed") {
      params.onError("not-allowed", "Microphone permission was denied.");
    } else if (err === "language-not-supported") {
      params.onError("unsupported", `Speech recognition for ${meta.englishName} is unavailable in this browser.`);
    } else if (err === "no-speech") {
      params.onError("no-speech", "No speech was detected. Please try again.");
    } else if (err === "network") {
      params.onError("network", "Speech service requires an active network connection.");
    } else {
      params.onError("unknown", `Speech error: ${err}`);
    }
  };

  recognition.onend = () => {
    if (!finalized) {
      params.onEnd();
    } else {
      params.onEnd();
    }
  };

  try {
    recognition.start();
  } catch (err) {
    params.onError("unknown", err instanceof Error ? err.message : "Could not start microphone.");
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore if already stopped
      }
    },
  };
}

export function findVoiceForLanguage(lang: LanguageCode): {
  voice: SpeechSynthesisVoice | null;
  exactOrBaseMatch: boolean;
} {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { voice: null, exactOrBaseMatch: false };
  }
  const meta = getLanguageMeta(lang);
  const voices = window.speechSynthesis.getVoices();
  const targetFull = meta.bcp47.toLowerCase();
  const targetBase = targetFull.split("-")[0];

  const exact = voices.find((v) => v.lang.toLowerCase() === targetFull);
  if (exact) return { voice: exact, exactOrBaseMatch: true };

  const baseMatch = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith(`${targetBase}-`) ||
      v.lang.toLowerCase() === targetBase
  );
  if (baseMatch) return { voice: baseMatch, exactOrBaseMatch: true };

  // Devanagari script fallback: if OS lacks a dedicated voice for e.g. Marathi/Konkani/Nepali/Sanskrit,
  // a Hindi (hi-IN) voice can pronounce Devanagari text naturally instead of staying silent or speaking in English.
  if (meta.script === "Devanagari" && lang !== "hi") {
    const devFallback = voices.find(
      (v) => v.lang.toLowerCase() === "hi-in" || v.lang.toLowerCase().startsWith("hi-") || v.lang.toLowerCase() === "hi"
    );
    if (devFallback) return { voice: devFallback, exactOrBaseMatch: false };
  }

  return { voice: null, exactOrBaseMatch: false };
}

export function speakInstruction(text: string, lang: LanguageCode, rate = 0.95): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const meta = getLanguageMeta(lang);
    utterance.rate = Math.min(2.0, Math.max(0.5, rate));

    const { voice } = findVoiceForLanguage(lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = meta.bcp47;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
