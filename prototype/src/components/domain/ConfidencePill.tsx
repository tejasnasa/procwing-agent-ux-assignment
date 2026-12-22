import type { Band } from "@/data/types";
import { cx } from "@/lib/format";

const LABELS: Record<Band, string> = {
  clear: "Looks clear",
  call: "Needs your call",
  unsure: "Not sure",
};

export interface ConfidencePillProps {
  band: Band;
  conflict?: boolean;
  label?: string;
  title?: string;
}

/** Sureness in plain words, with a colour dot — never a bare percentage. */
export function ConfidencePill({ band, conflict = false, label, title }: ConfidencePillProps) {
  const mod = conflict && band === "call" ? "conflict" : band;
  return (
    <span
      className={cx("pw-confidence-pill", `pw-confidence-pill--${mod}`)}
      role="status"
      title={title ?? `${LABELS[band]}: ${band === "clear" ? "I'm confident this is right." : band === "call" ? "I think this is right. It's your call because it changes money or is not obvious." : "I'm not sure what this means. Here's what I think it could be."}`}
    >
      <span className="pw-confidence-pill__dot" aria-hidden="true" />
      <span className="pw-confidence-pill__label">{label ?? LABELS[band]}</span>
    </span>
  );
}
