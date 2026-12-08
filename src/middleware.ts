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
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export async function middleware(request: NextRequest) {
  const configuredPassword = process.env.REPWISE_ACCESS_PASSWORD;
  const path = request.nextUrl.pathname;

  if (path === "/belepes" || path === "/api/auth/login") {
    if (!configuredPassword) {
      return new NextResponse("A Repwise hozzáférési jelszava nincs beállítva a Vercelben.", {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return NextResponse.next();
  }

  if (!configuredPassword) {
    return new NextResponse("A Repwise hozzáférési jelszava nincs beállítva a Vercelben.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const suppliedToken = request.cookies.get(COOKIE_NAME)?.value;
  if (suppliedToken) {
    const expectedToken = await createSessionToken(configuredPassword);
    if (safeEqual(suppliedToken, expectedToken)) return NextResponse.next();
  }

  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: "A munkamenet lejárt. Jelentkezz be újra." }, { status: 401 });
  }

  const loginUrl = new URL("/belepes", request.url);
  loginUrl.searchParams.set("next", `${path}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
