import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "repwise_session";

async function createSessionToken(secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("repwise-authenticated-session-v1"),
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
}

export async function POST(request: NextRequest) {
  const password = process.env.REPWISE_ACCESS_PASSWORD;
  if (!password) {
    return NextResponse.json({ error: "A belépés jelenleg nincs megfelelően beállítva." }, { status: 503 });
  }

  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Érvénytelen kérés." }, { status: 400 });
  }

  if (typeof body.password !== "string" || body.password !== password) {
    return NextResponse.json({ error: "A megadott jelszó nem megfelelő." }, { status: 401 });
  }

  const token = await createSessionToken(password);
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
