"use client";

import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";

/* Minimal typing for the Web Speech API (not in lib.dom for all targets). */
type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechRecCtor = new () => SpeechRec;

const getSR = (): SpeechRecCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const LANGS = [
  { code: "en-IN", label: "EN", name: "English" },
  { code: "ur-PK", label: "اردو", name: "Urdu" },
] as const;

/**
 * Live dictation: words appear in the input bar as you speak (Web Speech API).
 * Falls back to record -> Whisper (Groq) where live speech isn't available.
 * Either way the text lands in the bar; the user reviews it and presses Send.
 */
export function VoiceButton({
  value,
  onChange,
  onError,
}: {
  value: string;
  onChange: (text: string) => void;
  onError: (msg: string) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "busy">("idle");
  const [live, setLive] = useState(false);
  const [langIdx, setLangIdx] = useState(0);
  const rec = useRef<SpeechRec | null>(null);
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const base = useRef("");

  useEffect(() => {
    setLive(!!getSR());
    try {
      const saved = localStorage.getItem("yaad:speech-lang");
      if (saved) setLangIdx(Math.min(Number(saved) || 0, LANGS.length - 1));
    } catch {}
  }, []);

  function cycleLang() {
    const next = (langIdx + 1) % LANGS.length;
    setLangIdx(next);
    try { localStorage.setItem("yaad:speech-lang", String(next)); } catch {}
  }

  const join = (a: string, b: string) => (a && b ? `${a.trimEnd()} ${b}` : a || b);

  // ── Live path ──
  function startLive() {
    const SR = getSR()!;
    const r = new SR();
    r.lang = LANGS[langIdx].code;
    r.continuous = true;
    r.interimResults = true;
    base.current = value;
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      onChange(join(base.current, t.trim()));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") onError("I need microphone permission to hear you.");
      else if (e.error === "network") onError("Voice needs an internet connection.");
      else if (e.error !== "no-speech" && e.error !== "aborted") onError("I couldn't hear that clearly. Could you try once more?");
    };
    r.onend = () => setState("idle");
    try {
      r.start();
      rec.current = r;
      setState("recording");
    } catch {
      setState("idle");
    }
  }

  // ── Fallback path: record, then Whisper ──
  async function startRecord() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const m = new MediaRecorder(stream);
      chunks.current = [];
      m.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      m.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: m.mimeType || "audio/webm" });
        setState("busy");
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice." + (blob.type.includes("mp4") ? "mp4" : "webm"));
          const res = await fetch("/api/transcribe", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok || !data.ok) onError("I couldn't hear that clearly. Could you say it once more?");
          else onChange(join(base.current, data.text));
        } catch {
          onError("I couldn't hear that clearly. Could you say it once more?");
        } finally {
          setState("idle");
        }
      };
      base.current = value;
      m.start();
      mr.current = m;
      setState("recording");
    } catch {
      onError("I need microphone permission to hear you.");
    }
  }

  function toggle() {
    if (state === "recording") {
      if (live) rec.current?.stop();
      else mr.current?.stop();
    } else if (state === "idle") {
      if (live) startLive();
      else void startRecord();
    }
  }

  return (
    <div className="flex items-center gap-1">
      {live && state === "idle" && (
        <button
          type="button"
          onClick={cycleLang}
          aria-label={`Speaking language: ${LANGS[langIdx].name}. Tap to change.`}
          className="min-h-12 min-w-12 rounded-full border border-border px-2 text-sm font-semibold text-muted"
        >
          {LANGS[langIdx].label}
        </button>
      )}
      <IconButton
        type="button"
        label={state === "recording" ? "Stop recording" : "Speak"}
        onClick={toggle}
        disabled={state === "busy"}
        className={state === "recording" ? "!bg-danger !text-primary-fg" : ""}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </IconButton>
    </div>
  );
}
