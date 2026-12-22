"use client";

import { useEffect, useId, useState } from "react";
import type { Deduction, DeductionType } from "@/data/types";
import { cx, dateShort, inr } from "@/lib/format";
import { DEDUCTION_TYPES, deductionStatusLabel, deductionTypeLabel } from "@/lib/proposals";

export interface DeductionLineProps {
  invoiceNo: string;
  deduction: Deduction;
  /** Most this deduction may take without pushing cash + deductions past the outstanding. */
  maxAmount: number;
  /** Outstanding on the invoice and the cash applied to it in this payment. */
  outstanding: number;
  cash: number;
  /** Sum of the other deductions on this invoice. */
  otherDeductions: number;
  onChange: (next: Deduction) => void;
  onRemove: () => void;
  /** Optional context for the amber "no credit note on record" callout. */
  txnContext?: { txnId: string; date: string; amount: number };
  /** Due date for the task created by a pending document (default Tue 29 Dec). */
  taskDueOn?: string;
}

/** A non-cash deduction recorded against an invoice inside the split allocator. */
export function DeductionLine({
  invoiceNo,
  deduction,
  maxAmount,
  outstanding,
  cash,
  otherDeductions,
  onChange,
  onRemove,
  txnContext,
  taskDueOn = "2026-12-29",
}: DeductionLineProps) {
  const uid = useId();
  const titleId = `ded-title-${uid}`;
  const [amountText, setAmountText] = useState(deduction.amount ? String(deduction.amount) : "");
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) setAmountText(deduction.amount ? String(deduction.amount) : "");
  }, [deduction.amount, editing]);

  const status = deduction.status;
  const modClass = status === "approved_now" ? "pw-deduction-line--approved-now" : "pw-deduction-line--pending-document";
  const settled = cash + otherDeductions + deduction.amount;
  const remaining = Math.max(0, outstanding - settled);
  const closes = settled >= outstanding && outstanding > 0;
  const typeLabel = deductionTypeLabel(deduction.type);

  const resultText =
    deduction.amount <= 0
      ? null
      : closes
        ? `${status === "pending_document" ? "Closes when raised" : "Closes in full"}: ${inr(cash)} cash + ${inr(deduction.amount)} ${typeLabel} = ${inr(outstanding)} on ${invoiceNo}`
        : `Part-paid: ${inr(cash)} cash + ${inr(deduction.amount)} ${typeLabel} = ${inr(settled)} of ${inr(outstanding)} on ${invoiceNo} · ${inr(remaining)} stays open`;

  const pendingCallout =
    status === "pending_document" && deduction.amount > 0 ? (
      <p className="pw-deduction-line__note">
        {txnContext ? (
          <>
            {txnContext.txnId} paid {inr(txnContext.amount)} on {dateShort(txnContext.date)}.{" "}
          </>
        ) : null}
        There is no {deduction.type === "credit_note" ? "credit note" : "document"} for {inr(deduction.amount)} on record. If
        you record this deduction, I&apos;ll create a task to raise it by {dateShort(taskDueOn)} and show {inr(deduction.amount)}{" "}
        as &lsquo;deduction pending credit note&rsquo; until it exists.
      </p>
    ) : null;

  return (
    <div
      className={cx("pw-deduction-line", modClass, notice && "pw-deduction-line--error")}
      role="group"
      aria-labelledby={titleId}
    >
      <div className="pw-deduction-line__head">
        <p className="pw-deduction-line__title" id={titleId}>
          Deduction on {invoiceNo}
        </p>
        <span className="pw-deduction-line__status">{deductionStatusLabel(deduction)}</span>
      </div>
      <div className="pw-deduction-line__row">
        <label className="pw-deduction-line__field">
          Type
          <select
            className="pw-input"
            aria-label={`Deduction type on ${invoiceNo}`}
            value={deduction.type}
            onChange={(e) => {
              const type = e.target.value as DeductionType;
              const info = DEDUCTION_TYPES.find((d) => d.value === type);
              onChange({
                ...deduction,
                type,
                label: info ? (type === "credit_note" && info.status === "pending_document" ? "Credit note (pending)" : info.label) : deduction.label,
                status: info?.status ?? deduction.status,
              });
            }}
          >
            {DEDUCTION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="pw-deduction-line__field">
          Amount (₹)
          <input
            className={cx("pw-input pw-money-input__control pw-amount pw-amount--right", notice && "pw-input--error")}
            type="text"
            inputMode="numeric"
            aria-label={`Deduction amount on ${invoiceNo}`}
            aria-invalid={notice ? true : undefined}
            value={editing ? amountText : deduction.amount ? deduction.amount.toLocaleString("en-IN") : ""}
            placeholder="0"
            onFocus={(e) => {
              setEditing(true);
              setAmountText(deduction.amount ? String(deduction.amount) : "");
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^0-9]/g, "");
              setAmountText(digits);
              const n = digits ? Math.round(Number(digits)) : 0;
              if (n > maxAmount) {
                setNotice(`${invoiceNo} has only ${inr(maxAmount)} left after cash for deductions.`);
                onChange({ ...deduction, amount: maxAmount });
              } else {
                setNotice(null);
                onChange({ ...deduction, amount: n });
              }
            }}
            onBlur={() => {
              setEditing(false);
              setNotice(null);
            }}
          />
        </label>
        <label className="pw-deduction-line__field">
          Note or reference
          <input
            className="pw-input"
            type="text"
            aria-label={`Deduction note on ${invoiceNo}`}
            value={deduction.note}
            placeholder={DEDUCTION_TYPES.find((d) => d.value === deduction.type)?.defaultNote ?? ""}
            onChange={(e) => onChange({ ...deduction, note: e.target.value })}
          />
        </label>
        <label className="pw-deduction-line__field">
          Status
          <select
            className="pw-input"
            aria-label={`Deduction status on ${invoiceNo}`}
            value={deduction.status}
            onChange={(e) => {
              const next = e.target.value as Deduction["status"];
              onChange({
                ...deduction,
                status: next,
                label: deduction.type === "credit_note" && next === "pending_document" ? "Credit note (pending)" : typeLabel,
              });
            }}
          >
            <option value="approved_now">Approved now</option>
            <option value="pending_document">Pending document</option>
          </select>
        </label>
        <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={onRemove}>
          Remove
        </button>
      </div>
      {notice ? (
        <p className="pw-deduction-line__error" role="alert">
          {notice}
        </p>
      ) : null}
      {pendingCallout}
      {resultText ? <p className="pw-deduction-line__result">{resultText}</p> : null}
    </div>
  );
}
