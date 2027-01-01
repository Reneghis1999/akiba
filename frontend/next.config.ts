import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  // Ignored by browsers over plain HTTP, so local use is not affected.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Only for folders whose changes are not signalled to the container (Docker on Windows drives).
  watchOptions: process.env.AKIBA_WATCH_POLL_MS ? { pollIntervalMs: Number(process.env.AKIBA_WATCH_POLL_MS) } : undefined,
  // Addresses of the previous version, kept for bookmarks.
  async redirects() {
    return [
      { source: "/dashboard/receipts", destination: "/dashboard/documents", permanent: false },
      { source: "/dashboard/receipts/:id", destination: "/dashboard/documents/receipts/:id", permanent: false },
      { source: "/dashboard/wallets", destination: "/dashboard/clients?ordering=-balance", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Data and files, never pages. The policy of the pages is set in src/proxy.ts.
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" }] },
    ];
  },
};

export default nextConfig;
