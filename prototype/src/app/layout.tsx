import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { fraunces, ibmPlexMono, inter } from "@/styles/fonts";
import "../styles/globals.css";
import "../styles/components.css";
import "../styles/app.css";

export const metadata: Metadata = {
  title: "ProcWing — Accounts receivable workspace",
  description:
    "ProcWing accounts-receivable agent workspace: clickable prototype for Meera, scripted day Tuesday 22 December 2026, 09:30 IST.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF8F4",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${ibmPlexMono.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
