import type { Metadata } from "next";
import { Suspense } from "react";
import { AskScreen } from "@/screens/Ask";

export const metadata: Metadata = {
  title: "Ask ProcWing · ProcWing",
};

export default function AskPage() {
  return (
    <Suspense fallback={<p className="pw-meta">Loading Ask ProcWing…</p>}>
      <AskScreen />
    </Suspense>
  );
}
