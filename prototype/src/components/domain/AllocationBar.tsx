import { useId } from "react";
import { cx, inr } from "@/lib/format";
import type { DeductionLineModel } from "@/lib/proposals";

export interface AllocationBarProps {
  total: number;
  allocated: number;
  advance?: number;
  unallocated: number;
  /** Deductions settle invoices on top of cash; shown as amber line(s). */
  deductionLines?: DeductionLineModel[];
  /** Optional note appended after the equation, e.g. "INV-133 ₹35,950 + INV-134 ₹1,31,660". */
  breakdown?: string;
  className?: string;
  /** Hide the equation (used in compact contexts). */
  compact?: boolean;
}

/**
 * Stacked bar showing how a payment splits between allocated cash and
 * unallocated cash. Turns green with a tick when unallocated is zero; shows a
 * red overflow sliver when more than the payment is allocated; deductions are
 * a separate amber line because they settle invoices on top of cash.
 */
export function AllocationBar({
  total,
  allocated,
  advance = 0,
  unallocated,
  deductionLines = [],
  breakdown,
  className,
  compact = false,
}: AllocationBarProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const overBy = Math.max(0, -unallocated);
  const parked = allocated + advance;
  const balanced = unallocated === 0 && overBy === 0;
  const safeTotal = Math.max(1, total);

  const allocPct = Math.min(100, (allocated / safeTotal) * 100);
  const advancePct = Math.min(100 - allocPct, (advance / safeTotal) * 100);
  const unallocPct = overBy > 0 ? 0 : Math.max(0, Math.min(100, (unallocated / safeTotal) * 100));
  const overPct = overBy > 0 ? Math.min(12, Math.max(3, (overBy / safeTotal) * 100)) : 0;
  const allocShown = overBy > 0 ? Math.min(allocPct, 100 - overPct) : allocPct;

  const modClass =
    overBy > 0
      ? "pw-allocation-bar--over-limit"
      : balanced && deductionLines.length > 0
        ? "pw-allocation-bar--with-deduction"
        : balanced
          ? "pw-allocation-bar--balanced"
          : allocated + advance === 0
            ? "pw-allocation-bar--unallocated"
            : undefined;

  const aria = balanced
    ? `${inr(allocated + advance)} allocated of ${inr(total)} payment; ${inr(0)} unallocated${deductionLines.length ? `; plus deductions settling invoices` : ""}`
    : overBy > 0
      ? `${inr(allocated)} allocated against a ${inr(total)} payment; ${inr(overBy)} over the payment`
      : `${inr(allocated + advance)} allocated of ${inr(total)} payment; ${inr(unallocated)} unallocated`;

  const unallocText = unallocated < 0 ? `${inr(-unallocated)} over` : inr(unallocated);

  return (
    <div className={cx("pw-allocation-bar", modClass, className)} role="img" aria-label={aria}>
      <svg width="0" height="0" className="pw-sr-only" aria-hidden="true" focusable="false">
        <defs>
          <pattern id={`pw-hatch-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" className="pw-hatch-bg" />
            <line x1="0" y1="0" x2="0" y2="6" className="pw-hatch-line" />
          </pattern>
        </defs>
      </svg>
      <div className="pw-allocation-bar__track" aria-hidden="true">
        {allocated > 0 ? <span className="pw-allocation-bar__allocated" style={{ width: `${allocShown}%` }} /> : null}
        {advance > 0 && overBy === 0 ? (
          <span
            className="pw-allocation-bar__allocated"
            style={{ width: `${advancePct}%`, opacity: 0.55 }}
            title="Held as advance on account"
          />
        ) : null}
        {unallocPct > 0 && overBy === 0 ? (
          <svg
            className="pw-allocation-bar__unallocated"
            style={{ width: `${unallocPct}%` }}
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
          >
            <rect width="100" height="10" fill={`url(#pw-hatch-${uid})`} />
          </svg>
        ) : null}
        {overBy > 0 ? <span className="pw-allocation-bar__overflow" style={{ width: `${overPct}%` }} /> : null}
      </div>
      <div className="pw-allocation-bar__labels">
        <span>
          Allocated <strong>{inr(allocated)}</strong>
        </span>
        {advance > 0 ? (
          <span>
            Advance <strong>{inr(advance)}</strong>
          </span>
        ) : null}
        <span>
          {overBy > 0 ? "Over payment" : "Unallocated"} <strong>{unallocText}</strong>
        </span>
      </div>
      {!compact ? (
        <p className="pw-allocation-bar__equation">
          {overBy > 0
            ? `${inr(allocated)} allocated is ${inr(overBy)} more than the ${inr(total)} payment`
            : `${inr(total)} = ${inr(allocated)} allocated${advance > 0 ? ` + ${inr(advance)} advance` : ""} + ${inr(unallocated)} unallocated${breakdown ? ` · ${breakdown}` : ""}`}
        </p>
      ) : null}
      {deductionLines.map((d) => (
        <p key={d.invoiceNo} className="pw-allocation-bar__deduction">
          + {inr(d.amount)} {d.label} → {inr(d.settled)} settled on {d.invoiceNo}
        </p>
      ))}
      {balanced ? (
        <p className="pw-allocation-bar__settled">
          <span className="pw-allocation-bar__check" aria-hidden="true">
            ✓
          </span>{" "}
          {advance > 0 ? `Fully allocated · ${inr(advance)} held as advance on account` : "Fully allocated"}
        </p>
      ) : null}
    </div>
  );
}
