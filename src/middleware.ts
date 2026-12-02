import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const configuredPassword = process.env.REPWISE_ACCESS_PASSWORD;

  if (!configuredPassword) {
    return new NextResponse("A Repwise hozzáférési jelszava nincs beállítva.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Basic ")) {
    try {
      const decoded = atob(authorization.slice(6));
      const separator = decoded.indexOf(":");
      const username = decoded.slice(0, separator);
      const password = decoded.slice(separator + 1);

      if (separator > 0 && username === "repwise" && password === configuredPassword) {
        return NextResponse.next();
      }
    } catch {
      // Invalid Basic Auth header.
    }
  }

  return new NextResponse("A Repwise megnyitásához jelentkezz be.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Repwise", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
