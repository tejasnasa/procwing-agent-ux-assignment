/**
 * ProcWing font configuration — Phase 3 (consumed by Phase 5).
 *
 * next/font/google self-hosts Fraunces, Inter and IBM Plex Mono at build time
 * and exposes them as CSS variables on the root element:
 *   --font-display  Fraunces   (variable serif) → fallback Georgia, serif
 *   --font-sans     Inter      (variable sans)  → fallback system-ui, sans-serif
 *   --font-mono     IBM Plex Mono (fixed weights) → fallback Consolas, monospace
 *
 * Phase 5's app/layout.tsx imports these three exports and puts their
 * `.variable` classNames on the <html> element (see fontVariables below):
 *
 *   import { inter, fraunces, ibmPlexMono } from "@/styles/fonts";
 *   <html lang="en" className={`${fraunces.variable} ${inter.variable} ${ibmPlexMono.variable}`}>
 *
 * There is then no runtime request to Google, no layout shift and the app
 * works offline. The fallback stacks in tokens.css still apply until the
 * variables exist or if a font file fails to load.
 *
 * This module cannot be executed until Phase 5 installs `next`; it is
 * syntax-checked with `node --check prototype/src/styles/fonts.ts`.
 */

import { Fraunces, Inter, IBM_Plex_Mono } from "next/font/google";

export const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

// IBM Plex Mono is not a variable font, so its weights are listed explicitly.
export const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

/** Convenience string for the root element's className in app/layout.tsx. */
export const fontVariables = [fraunces.variable, inter.variable, ibmPlexMono.variable].join(" ");
