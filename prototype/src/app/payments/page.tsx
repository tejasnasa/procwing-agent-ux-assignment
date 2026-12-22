import type { Metadata } from "next";
import { Suspense } from "react";
import { Payments } from "@/screens/Payments";

export const metadata: Metadata = {
  title: "Payments · ProcWing",
};

export default function PaymentsPage() {
  return (
    <Suspense
      fallback={
        <div className="pw-page" aria-busy="true" aria-label="Loading payments">
          <span className="pw-skeleton pw-skeleton--title" />
          <span className="pw-skeleton pw-skeleton--line pw-skeleton--medium" />
          <span className="pw-skeleton pw-skeleton--line" />
        </div>
      }
    >
      <Payments />
    </Suspense>
  );
}
