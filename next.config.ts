import type { NextConfig } from "next";

// Local dev: http://127.0.0.1:8000
// Production: set NEXT_PUBLIC_API_URL (or BACKEND_URL) env var on Vercel
const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

// Static/media files backend (may be same as BACKEND_URL or a separate service)
// Set STATIC_BACKEND_URL on Vercel if your static files are served from a different origin
const STATIC_BACKEND_URL = process.env.STATIC_BACKEND_URL || BACKEND_URL;

// The Content-Security-Policy is set per request in proxy.ts (it needs a fresh nonce each time).

// The dashboard's own public address. Vercel's cache otherwise adds "Access-Control-Allow-Origin: *"
// to pages and files (flagged by the Nov 2026 security scan); naming our own origin replaces it.
const SITE_ORIGIN = (() => {
  const u = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  try {
    return u ? new URL(u).origin : "";
  } catch {
    return "";
  }
})();

const securityHeaders = [
  ...(SITE_ORIGIN ? [{ key: "Access-Control-Allow-Origin", value: SITE_ORIGIN }, { key: "Vary", value: "Origin" }] : []),
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  // Proxy API calls to FastAPI backend
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
      {
        source: "/static/:path*",
        destination: `${STATIC_BACKEND_URL}/static/:path*`,
      },
      {
        source: "/kb-images/:path*",
        destination: `${STATIC_BACKEND_URL}/kb-images/:path*`,
      },
      {
        source: "/health",
        destination: `${BACKEND_URL}/health`,
      },
    ];
  },
};

export default nextConfig;
