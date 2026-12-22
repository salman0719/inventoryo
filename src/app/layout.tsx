import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

/**
 * The Ledger type baseline: Geist for UI text and JetBrains Mono for figures,
 * both the lab's latin-subset variable files at 400–700. `globals.css` consumes
 * the variables; a font that fails to load falls back to the platform stacks.
 */
const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-geist",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-jetbrains",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

export const metadata: Metadata = {
  title: "inventoryo — inventory",
  manifest: "/manifest.webmanifest",
};

/**
 * Document shell only. The application chrome lives in `(app)/layout.tsx`, so the
 * sign-in route can render without requiring a business or a session.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-surface text-ink">{children}</body>
    </html>
  );
}
