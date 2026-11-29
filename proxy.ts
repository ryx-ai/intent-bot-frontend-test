import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Runs before every page:
 * 1. Security policy (CSP) with a fresh random nonce per request. Only scripts that carry the nonce
 *    (Next.js adds it to its own scripts) or that those scripts load ('strict-dynamic') may run, so an
 *    injected <script> or onclick= is blocked. No 'unsafe-inline' or 'unsafe-eval' for scripts.
 * 2. Sign-in check: /workspace pages need the httponly `auth_token` cookie set by the backend.
 */

const IS_DEV = process.env.NODE_ENV !== "production";

function backendOrigins(): string {
  return [process.env.BACKEND_URL || "", process.env.NEXT_PUBLIC_API_URL || ""]
    .map((u) => {
      try {
        return new URL(u).origin;
      } catch {
        return "";
      }
    })
    .filter((o, i, all) => o && all.indexOf(o) === i)
    .join(" ");
}

function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    // Host names are kept for older browsers that don't understand 'strict-dynamic'.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://accounts.google.com https://checkout.razorpay.com https://*.razorpay.com${IS_DEV ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used throughout the UI (React style={...}); styles can't run code.
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    // Product photos come from each shop's own image host, so any https image is allowed.
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${backendOrigins()} https://accounts.google.com https://*.razorpay.com https://api.cal.com${IS_DEV ? " ws: http://127.0.0.1:8000 http://localhost:8000 http://127.0.0.1:8010" : ""}`,
    "frame-src https://accounts.google.com https://*.razorpay.com https://app.cal.com https://cal.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self'",
    "form-action 'self' https://*.razorpay.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    ...(IS_DEV ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Signed-out visitors can't open the workspace.
  if (pathname.startsWith("/workspace") && !request.cookies.get("auth_token")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  // Next.js reads the nonce from the request's CSP header and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not the API, the backend's widget files, images or Next.js static files.
      source: "/((?!api|static|kb-images|health|_next/static|_next/image|ferry|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml)$).*)",
    },
  ],
};
