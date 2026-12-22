import type { Metadata } from "next";
import { Suspense } from "react";
import { MemoryScreen } from "@/screens/Memory";

export const metadata: Metadata = {
  title: "Memory · ProcWing",
};

export default function MemoryPage() {
  return (
    <Suspense fallback={<p className="pw-meta">Loading Memory…</p>}>
      <MemoryScreen />
    </Suspense>
  );
}
