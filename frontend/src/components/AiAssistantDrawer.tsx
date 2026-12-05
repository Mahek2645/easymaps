"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  ExternalLink,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useEasyMaps } from "@/context/EasyMapsContext";
import { api } from "@/lib/api";
import {
  probeSpeechCapabilities,
  speakInstruction,
  SpeechSessionHandle,
  startBrowserSpeechRecognition,
} from "@/lib/speech";
import {
  AssistantAction,
  AssistantMessage,
  AssistantSource,
  PlaceResult,
  TravelMode,
} from "@/lib/types";

interface ChatBubble extends AssistantMessage {
  id: string;
  provider?: string;
  sources?: AssistantSource[];
  actions?: AssistantAction[];
}

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  userLat?: number;
  userLng?: number;
  destination?: PlaceResult | null;
  onSelectPlaceAction?: (place: PlaceResult, mode?: TravelMode | null) => void;
}

const STARTER_PROMPTS = [
  "Nearest hospital",
  "Train from Kalyan to Dadar",
  "Weather right now",
  "Who is Dr. A. P. J. Abdul Kalam?",
  "25 * 48 + 120",
];

export function AiAssistantDrawer({
  open,
  onClose,
  userLat,
  userLng,
  destination,
  onSelectPlaceAction,
}: AiAssistantDrawerProps) {
  const router = useRouter();
  const { prefs } = useEasyMaps();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Ask me anything! Routes (Car, Walk, Bus, Train), nearby hospitals/ATMs/stations, weather, calculations, or any general knowledge question.",
      provider: "easymaps",
    },
  ]);

  const speechRef = useRef<SpeechSessionHandle | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voiceLang = prefs.voice_language_code || prefs.language_code;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) {
      speechRef.current?.stop();
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const sendQuestion = async (rawText: string, fromVoice = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setVoiceError(null);
    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const historyPayload: AssistantMessage[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userBubble]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.askAssistant({
        message: trimmed,
        history: historyPayload,
        language_code: prefs.language_code,
        user_lat: userLat,
        user_lng: userLng,
        destination_name: destination?.name,
        destination_lat: destination?.latitude,
        destination_lng: destination?.longitude,
      });

      const assistantBubble: ChatBubble = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: res.reply,
        provider: res.provider,
        sources: res.sources,
        actions: res.actions,
      };
      setMessages((prev) => [...prev, assistantBubble]);

      if (fromVoice && prefs.voice_enabled) {
        speakInstruction(res.reply.replaceAll("**", ""), voiceLang, prefs.speech_rate);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Assistant is temporarily unreachable. Please try again.",
          provider: "error",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      return;
    }

    const cap = probeSpeechCapabilities(voiceLang);
    if (!cap.sttSupportedByBrowser || !cap.sttLikelyAvailableForLanguage) {
      setVoiceError(`Voice input for ${voiceLang.toUpperCase()} is unavailable in this browser. Please type your question.`);
      return;
    }

    setVoiceError(null);
    setListening(true);
    speechRef.current = startBrowserSpeechRecognition({
      lang: voiceLang,
      onInterim: (txt) => setInput(txt),
      onFinal: (txt) => {
        setListening(false);
        sendQuestion(txt, true);
      },
      onError: (_, msg) => {
        setListening(false);
        setVoiceError(msg);
      },
      onEnd: () => setListening(false),
    });
  };

  const handleActionClick = (action: AssistantAction) => {
    if (action.place) {
      if (onSelectPlaceAction) {
        onSelectPlaceAction(action.place, action.travel_mode as TravelMode | null);
        onClose();
      } else {
        router.push(
          `/navigate?destLat=${action.place.latitude}&destLng=${action.place.longitude}&destName=${encodeURIComponent(action.place.name)}`
        );
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="EasyMaps AI Assistant"
    >
      <div
        className="flex h-[82dvh] w-full flex-col rounded-t-3xl border shadow-2xl sm:h-[600px] sm:max-h-[85dvh] sm:w-[420px] sm:rounded-2xl"
        style={{
          backgroundColor: "var(--em-surface)",
          borderColor: "var(--em-border)",
          color: "var(--em-ink)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: "var(--em-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: "var(--em-primary)" }}
            >
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <span>EasyMaps AI</span>
                <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--em-accent)" }} />
              </div>
              <div className="text-[11px]" style={{ color: "var(--em-ink-muted)" }}>
                Ask any question • Maps, Facts, Weather & Math
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-2.5"
            style={{ borderColor: "var(--em-border)" }}
            aria-label="Close AI Assistant"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line break-words"
                style={{
                  backgroundColor:
                    m.role === "user" ? "var(--em-primary)" : "var(--em-bg-subtle)",
                  color: m.role === "user" ? "#ffffff" : "var(--em-ink)",
                  border: m.role === "user" ? "none" : "1px solid var(--em-border)",
                }}
              >
                {m.content.replaceAll("**", "")}
              </div>

              {m.role === "assistant" && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      speakInstruction(
                        m.content.replaceAll("**", ""),
                        voiceLang,
                        prefs.speech_rate
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: "var(--em-border)",
                      color: "var(--em-ink-secondary)",
                    }}
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>Speak</span>
                  </button>

                  {m.actions?.map((act, idx) => (
                    <button
                      key={`${m.id}-act-${idx}`}
                      type="button"
                      onClick={() => handleActionClick(act)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                      style={{ backgroundColor: "var(--em-accent)" }}
                    >
                      <MapPin className="h-3 w-3" />
                      <span>{act.label}</span>
                    </button>
                  ))}

                  {m.sources?.map((src, idx) => (
                    <a
                      key={`${m.id}-src-${idx}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]"
                      style={{
                        borderColor: "var(--em-border)",
                        color: "var(--em-accent)",
                      }}
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs" style={{ color: "var(--em-ink-muted)" }}>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Thinking...</span>
            </div>
          )}

          {messages.length === 1 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="rounded-xl border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-80"
                  style={{
                    borderColor: "var(--em-border-strong)",
                    backgroundColor: "var(--em-bg-subtle)",
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Voice error if any */}
        {voiceError && (
          <div
            className="mx-4 mb-2 rounded-xl border px-3 py-1.5 text-xs"
            style={{
              backgroundColor: "var(--em-warning-bg)",
              borderColor: "var(--em-border)",
              color: "var(--em-warning)",
            }}
          >
            {voiceError}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex items-center gap-2 border-t p-3"
          style={{ borderColor: "var(--em-border)" }}
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl border px-3"
            style={{
              borderColor: listening ? "var(--em-error)" : "var(--em-border-strong)",
              backgroundColor: listening ? "var(--em-error-bg)" : "var(--em-bg-subtle)",
              color: listening ? "var(--em-error)" : "var(--em-primary)",
            }}
            aria-label="Speak question"
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything..."
            className="em-touch-target em-focus-ring flex-1 rounded-xl border px-3.5 py-2.5 text-sm"
            style={{
              backgroundColor: "var(--em-bg-subtle)",
              borderColor: "var(--em-border-strong)",
            }}
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="em-touch-target em-focus-ring flex items-center justify-center rounded-xl px-3.5 text-white disabled:opacity-50"
            style={{ backgroundColor: "var(--em-primary)" }}
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
