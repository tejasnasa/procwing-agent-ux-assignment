import type { Metadata } from "next";
import { Suspense } from "react";
import { RepliesScreen } from "@/screens/Replies";

export const metadata: Metadata = {
  title: "Replies · ProcWing",
};

export default function RepliesPage() {
  return (
    <Suspense fallback={<p className="pw-meta">Loading replies…</p>}>
      <RepliesScreen />
    </Suspense>
  );
}
