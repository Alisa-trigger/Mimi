"use client";

import { useRef, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";

/** Records audio, sends it to /api/transcribe, hands the text to `onText`. */
export function VoiceButton({
  onText,
  onError,
}: {
  onText: (text: string) => void;
  onError: (msg: string) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "busy">("idle");
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
        setState("busy");
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice." + (blob.type.includes("mp4") ? "mp4" : "webm"));
          const res = await fetch("/api/transcribe", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok || !data.ok) onError("I couldn't hear that clearly. Could you say it once more?");
          else onText(data.text);
        } catch {
          onError("I couldn't hear that clearly. Could you say it once more?");
        } finally {
          setState("idle");
        }
      };
      mr.start();
      rec.current = mr;
      setState("recording");
    } catch {
      onError("I need microphone permission to hear you.");
    }
  }

  function toggle() {
    if (state === "idle") void start();
    else if (state === "recording") rec.current?.stop();
  }

  return (
    <IconButton
      type="button"
      label={state === "recording" ? "Stop recording" : "Record a voice note"}
      onClick={toggle}
      disabled={state === "busy"}
      className={state === "recording" ? "!bg-danger !text-primary-fg" : ""}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </IconButton>
  );
}
