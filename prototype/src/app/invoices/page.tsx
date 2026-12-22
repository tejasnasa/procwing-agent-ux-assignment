import type { Metadata } from "next";
import { Suspense } from "react";
import { Invoices } from "@/screens/Invoices";

export const metadata: Metadata = {
  title: "Invoices · ProcWing",
};

export default function InvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="pw-page" aria-busy="true" aria-label="Loading ledger">
          <span className="pw-skeleton pw-skeleton--title" />
          <span className="pw-skeleton pw-skeleton--line pw-skeleton--medium" />
          <span className="pw-skeleton pw-skeleton--line" />
        </div>
      }
    >
      <Invoices />
    </Suspense>
  );
}
