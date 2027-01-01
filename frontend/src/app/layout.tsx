import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";

import "./globals.css";

const plex = localFont({
  src: "./fonts/IBMPlexSans-Variable.woff2",
  variable: "--font-plex",
  display: "swap",
  weight: "100 700",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});
const plexMono = localFont({
  src: [
    { path: "./fonts/IBMPlexMono-Regular.woff2", weight: "400" },
    { path: "./fonts/IBMPlexMono-Medium.woff2", weight: "500" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "AKIBA", template: "%s · AKIBA" },
  description: "Application interne AKIBA : clients, wallets, dépôts, retraits et transferts. Accès réservé au personnel.",
  applicationName: "AKIBA",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1E3A8A" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page is rendered per request: its scripts carry the nonce of the Content Security Policy (src/proxy.ts).
  await connection();
  return (
    <html lang="fr" className={`${plex.variable} ${plexMono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
