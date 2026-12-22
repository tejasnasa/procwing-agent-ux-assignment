import type { Metadata } from "next";
import { Suspense } from "react";
import { FollowupsScreen } from "@/screens/Followups";

export const metadata: Metadata = {
  title: "Follow-ups · ProcWing",
};

export default function FollowupsPage() {
  return (
    <Suspense fallback={<p className="pw-meta">Loading Follow-ups…</p>}>
      <FollowupsScreen />
    </Suspense>
  );
}
