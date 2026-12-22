import Link from "next/link";
import type { ReactNode } from "react";

export type EvidenceIconKind = "bank" | "reply" | "amount" | "doc";

function EvidenceIcon({ kind }: { kind: EvidenceIconKind }) {
  const path =
    kind === "bank"
      ? "M2 5h12M2 8h12M2 11h8"
      : kind === "reply"
        ? "M3 3h10v8H6l-3 2z"
        : kind === "amount"
          ? "M2 8h12M8 3v10"
          : "M4 2h6l2 2v10H4z";
  return (
    <svg className="pw-icon pw-evidence-chip__icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export interface EvidenceChipProps {
  fact: ReactNode;
  href?: string;
  icon?: EvidenceIconKind;
  onClick?: () => void;
}

/** A single fact backing the agent's reading. Links to its source when one is available. */
export function EvidenceChip({ fact, href, icon = "doc", onClick }: EvidenceChipProps) {
  if (href) {
    return (
      <Link className="pw-evidence-chip" href={href}>
        <EvidenceIcon kind={icon} />
        <span className="pw-evidence-chip__fact">{fact}</span>
      </Link>
    );
  }
  return (
    <button type="button" className="pw-evidence-chip" onClick={onClick}>
      <EvidenceIcon kind={icon} />
      <span className="pw-evidence-chip__fact">{fact}</span>
    </button>
  );
}
