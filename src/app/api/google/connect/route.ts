import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getUserId } from "@/lib/auth";
import { GOOGLE_SCOPES } from "@/lib/google/client";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  if (!(await getUserId())) return NextResponse.redirect(`${origin}/login`);
  if (!process.env.GOOGLE_CLIENT_ID) return NextResponse.redirect(`${origin}/settings?google=not_configured`);

  const state = randomBytes(16).toString("hex");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}/api/google/callback`,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline", // we need a refresh token
    prompt: "consent",
    state,
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set("g_state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), maxAge: 600, path: "/api/google" });
  return res;
}
