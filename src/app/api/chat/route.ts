import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { handleMessage } from "@/lib/brain";

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ error: "empty" }, { status: 400 });

  const { reply } = await handleMessage(userId, text, "pwa");
  return NextResponse.json({ reply });
}

// Vercel Hobby defaults to 10s; allow up to 30s (LLM / Whisper / batch work).
export const maxDuration = 30;
