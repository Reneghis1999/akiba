import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
