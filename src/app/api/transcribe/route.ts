import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { transcribe } from "@/lib/transcribe";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "no_audio" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });

  try {
    const { text, ok } = await transcribe(file);
    return NextResponse.json({ text, ok });
  } catch {
    return NextResponse.json({ error: "transcribe_failed" }, { status: 502 });
  }
}

// Vercel Hobby defaults to 10s; allow up to 30s (LLM / Whisper / batch work).
export const maxDuration = 30;
