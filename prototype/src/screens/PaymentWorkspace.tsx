"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AgentNote } from "@/components/domain/AgentNote";
import { AllocationBar } from "@/components/domain/AllocationBar";
import { ConfidencePill } from "@/components/domain/ConfidencePill";
import { DeductionLine } from "@/components/domain/DeductionLine";
import { MoneyInput } from "@/components/domain/MoneyInput";
import { SourceLink } from "@/components/domain/SourceLink";
import { EvidenceTable, UnidentifiedPanel } from "@/components/domain/UnidentifiedPanel";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import type { AppliedRecord, Invoice, Payment } from "@/data/types";
import { NOW_ISO, cx, dateFull, dateShort, daysBetween, inr, plural, timeIst } from "@/lib/format";
import {
  DEDUCTION_TYPES,
  barDeductionLabel,
  draftCash,
  draftDeductionsOn,
  draftFromProposal,
  draftToInput,
  emptyDraft,
  maxCashFor,
  maxDeductionFor,
  outstandingMap,
  proposalChipTitle,
  recommendedProposal,
  validateDraft,
  type AllocationDraft,
  type DeductionLineModel,
} from "@/lib/proposals";
import {
  INVOICE_STATUS_LABEL,
  customerName,
  invoiceFlags,
  invoiceTotals,
  isExcluded,
  type InvoiceFlag,
  type InvoiceStatus,
  type WorkspaceData,
} from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";
import { NotFoundBlock } from "./Placeholder";

type Step = 1 | 2 | 3;

const TASK_DUE_ON = "2026-12-29";

function statusChipClass(status: InvoiceStatus): string {
  if (status === "paid" || status === "paid_with_deduction") return "pw-chip--brand";
  if (status === "part_paid") return "pw-chip--attention";
  return "";
}

function flagChipClass(flag: InvoiceFlag): string {
  switch (flag.id) {
    case "disputed":
    case "promise_broken":
      return "pw-chip--conflict";
    case "likely_settled_dispute":
    case "payment_in_review":
    case "payment_claimed":
    case "stop_requested":
    case "do_not_email":
    case "promised":
      return "pw-chip--attention";
    default:
      return "";
  }
}

function promiseForInvoice(state: WorkspaceData, invoiceNo: string) {
  return state.promises.find(
    (p) =>
      p.firmness === "firm" &&
      p.status === "active" &&
      p.promisedFor !== null &&
      p.promisedFor > "2026-12-22" &&
      p.invoiceNos.includes(invoiceNo),
  );
}

function deductionLinesFromApplied(applied: AppliedRecord): DeductionLineModel[] {
  const byInv = new Map<string, DeductionLineModel>();
  const out: DeductionLineModel[] = [];
  for (const d of applied.deductions) {
    const cash = applied.allocations.filter((a) => a.invoiceNo === d.invoiceNo).reduce((a, b) => a + b.amount, 0);
    const existing = byInv.get(d.invoiceNo);
    if (existing) {
      existing.amount += d.amount;
      existing.settled += d.amount;
      existing.label = "deductions";
    } else {
      const line: DeductionLineModel = {
        invoiceNo: d.invoiceNo,
        label: barDeductionLabel(d.label, d.type),
        amount: d.amount,
        cash,
        settled: cash + d.amount,
      };
      byInv.set(d.invoiceNo, line);
      out.push(line);
    }
  }
  return out;
}

/** Route entry: resolves the transaction, then mounts the workspace keyed by id. */
export function PaymentWorkspace({ txnId }: { txnId: string }) {
  const exists = useWorkspace((s) => s.payments.some((p) => p.txnId === txnId));
  if (!exists) return <NotFoundBlock />;
  return <WorkspaceInner key={txnId} txnId={txnId} />;
}

function WorkspaceInner({ txnId }: { txnId: string }) {
  const state = useWorkspace();
  const recordPayment = useWorkspace((s) => s.recordPayment);
  const reversePayment = useWorkspace((s) => s.reversePayment);
  const markNotCustomerPayment = useWorkspace((s) => s.markNotCustomerPayment);
  const assignPaymentToCustomer = useWorkspace((s) => s.assignPaymentToCustomer);

  const payment = state.payments.find((p) => p.txnId === txnId);
  const [step, setStep] = useState<Step>(1);
  const [draft, setDraft] = useState<AllocationDraft>(() => {
    const rec = payment ? recommendedProposal(payment) : undefined;
    return rec ? draftFromProposal(rec) : emptyDraft();
  });
  const [clampMsg, setClampMsg] = useState<Record<string, string>>({});
  const [disputeAck, setDisputeAck] = useState(false);
  const [confirmReverse, setConfirmReverse] = useState(false);
  const [showFeed, setShowFeed] = useState(false);
  const [notThisOpen, setNotThisOpen] = useState(false);
  const [custQuery, setCustQuery] = useState("");
  const [justRecorded, setJustRecorded] = useState<{ closedInvoices: string[]; ruleId?: string } | null>(null);

  const customerId = payment?.proposedCustomerId ?? null;

  // When a credit is assigned to a customer or reversed back to review, fill the recommended proposal.
  useEffect(() => {
    if (!payment) return;
    if (payment.state === "needs_review") {
      const rec = recommendedProposal(payment);
      if (rec) setDraft(draftFromProposal(rec));
      else setDraft(emptyDraft());
      setClampMsg({});
      setDisputeAck(false);
      setStep(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.state, customerId]);

  const openInvoices = useMemo(() => {
    if (!customerId) return [];
    return state.invoices
      .filter((i) => i.customerId === customerId && invoiceTotals(i, state.payments).outstanding > 0)
      .sort((a, b) => (a.dueDate === b.dueDate ? (a.invoiceNo < b.invoiceNo ? -1 : 1) : a.dueDate < b.dueDate ? -1 : 1));
  }, [state.invoices, state.payments, customerId]);

  const outstandingByInvoice = useMemo(
    () => outstandingMap(openInvoices.map((i) => ({ invoiceNo: i.invoiceNo, outstanding: invoiceTotals(i, state.payments).outstanding }))),
    [openInvoices, state.payments],
  );

  // A customer with no open invoices can only hold the money as an advance.
  useEffect(() => {
    if (payment?.state === "needs_review" && customerId && openInvoices.length === 0) {
      setDraft((d) => (d.mode === "advance" ? d : { ...d, mode: "advance" }));
    }
  }, [payment?.state, customerId, openInvoices.length]);

  if (!payment) return <NotFoundBlock />;

  const applied = payment.state === "applied" && payment.applied ? payment.applied : null;
  const excluded = isExcluded(state, txnId);

  const tabsByState: Record<string, string> = { needs_review: "needs-review", applied: "applied", unidentified: "unidentified" };
  const backHref = `/payments?tab=${tabsByState[payment.state] ?? "all"}`;

  const validation = validateDraft(payment, draft, outstandingByInvoice);
  const input = draftToInput(payment, draft, outstandingByInvoice);
  const rec = recommendedProposal(payment);
  const selectedProposal = payment.proposals.find((p) => p.id === draft.proposalId) ?? rec;

  // ---- Applied (read-only) view -------------------------------------------
  if (applied) {
    const next = state.payments.find((p) => p.state === "needs_review" && p.txnId !== txnId);
    const allocated = applied.allocations.reduce((a, x) => a + x.amount, 0);
    const unallocated = payment.amount - allocated - applied.advance;
    const touched = Array.from(
      new Set([...applied.allocations.map((a) => a.invoiceNo), ...applied.deductions.map((d) => d.invoiceNo)]),
    );
    const rule = applied.ruleId ? state.rules.find((r) => r.id === applied.ruleId) : undefined;
    return (
      <div className="pw-workspace">
        <header className="pw-workspace__head">
          <p className="pw-eyebrow">
            <Link className="pw-link" href={backHref}>
              Payments
            </Link>{" "}
            › Applied › {payment.txnId}
          </p>
        </header>

        {justRecorded ? (
          <div className="pw-callout pw-callout--success" role="status">
            <p>
              <strong>
                {inr(payment.amount)} recorded from {customerName(state, payment.proposedCustomerId)}.
              </strong>{" "}
              {justRecorded.closedInvoices.length > 0
                ? `${justRecorded.closedInvoices.length} ${plural(justRecorded.closedInvoices.length, "invoice")} closed.`
                : "Nothing closed; the money is on account."}
            </p>
            <div className="pw-row">
              {justRecorded.closedInvoices[0] ? (
                <Link className="pw-btn pw-btn--secondary pw-btn--small" href={`/invoices/${justRecorded.closedInvoices[0]}`}>
                  View {justRecorded.closedInvoices[0]}
                </Link>
              ) : null}
              {next ? (
                <Link className="pw-btn pw-btn--primary pw-btn--small" href={`/payments/${next.txnId}`}>
                  Next payment in review →
                </Link>
              ) : null}
              <Link className="pw-btn pw-btn--ghost pw-btn--small" href="/today">
                Back to Today
              </Link>
            </div>
          </div>
        ) : null}

        <section className="pw-strip pw-strip--static" aria-label="Payment summary">
          <div className="pw-strip__main">
            <div className="pw-strip__title-row">
              <h1 className="pw-strip__title">{customerName(state, payment.proposedCustomerId)}</h1>
              <span className="pw-amount pw-strip__amount">{inr(payment.amount)}</span>
            </div>
            <p className="pw-meta">
              {payment.txnId} · {dateFull(payment.date)} · Bank credit
            </p>
            <div className="pw-mono-block">
              <code className="pw-mono">{payment.narration}</code>
              <CopyButton text={payment.narration} />
            </div>
          </div>
          <div className="pw-strip__side">
            <AllocationBar
              total={payment.amount}
              allocated={allocated}
              advance={applied.advance}
              unallocated={unallocated}
              deductionLines={deductionLinesFromApplied(applied)}
            />
          </div>
        </section>

        <div className="pw-workspace__grid">
          <section className="pw-card pw-workspace__section" aria-labelledby="applied-what-heading">
            <h2 id="applied-what-heading" className="pw-card__title">
              Applied allocations
            </h2>
            <p className="pw-meta">
              <span className={cx("pw-chip", applied.by === "meera" ? "pw-chip--info" : "pw-chip--brand")}>
                {applied.by === "meera" ? "Confirmed by Meera" : "Applied by ProcWing"}
              </span>{" "}
              {dateShort(applied.at.slice(0, 10))} · {timeIst(applied.at)} · {applied.note}
              {rule ? (
                <>
                  {" "}
                  · Rule{" "}
                  <SourceLink href={`/memory?highlight=${rule.id}`}>{rule.id}</SourceLink> ({rule.scopeLabel})
                </>
              ) : null}
            </p>
            <div className="pw-table-wrap">
              <table className="pw-table">
                <caption>What this payment settled</caption>
                <thead>
                  <tr>
                    <th scope="col">Invoice</th>
                    <th scope="col" className="pw-table__num">
                      Cash
                    </th>
                    <th scope="col">Deductions</th>
                    <th scope="col" className="pw-table__num">
                      Settled
                    </th>
                    <th scope="col">Status now</th>
                  </tr>
                </thead>
                <tbody>
                  {touched.map((invNo) => {
                    const inv = state.invoices.find((i) => i.invoiceNo === invNo);
                    const cash = applied.allocations.filter((a) => a.invoiceNo === invNo).reduce((a, x) => a + x.amount, 0);
                    const deds = applied.deductions.filter((d) => d.invoiceNo === invNo);
                    const settled = cash + deds.reduce((a, d) => a + d.amount, 0);
                    const totals = inv ? invoiceTotals(inv, state.payments) : null;
                    return (
                      <tr key={invNo}>
                        <td>
                          <SourceLink href={`/invoices/${invNo}`}>{invNo}</SourceLink>
                        </td>
                        <td className="pw-table__num pw-amount">{inr(cash)}</td>
                        <td>
                          {deds.length === 0
                            ? "—"
                            : deds.map((d, i) => (
                                <span key={i} className="pw-row">
                                  <span className="pw-amount">{inr(d.amount)}</span> {d.label}
                                  {d.status === "pending_document" ? (
                                    <span className="pw-chip pw-chip--attention">pending</span>
                                  ) : null}
                                </span>
                              ))}
                        </td>
                        <td className="pw-table__num pw-amount">{inr(settled)}</td>
                        <td>
                          {totals ? (
                            <span className={cx("pw-chip", statusChipClass(totals.status))}>{INVOICE_STATUS_LABEL[totals.status]}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {applied.advance > 0 ? (
                    <tr>
                      <td>Advance on account</td>
                      <td className="pw-table__num pw-amount">{inr(applied.advance)}</td>
                      <td>—</td>
                      <td className="pw-table__num pw-amount">{inr(applied.advance)}</td>
                      <td>
                        <span className="pw-chip pw-chip--info">Unapplied advance</span>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="pw-row">
              {payment.proposedCustomerId ? (
                <SourceLink href={`/customers/${payment.proposedCustomerId}`}>
                  {customerName(state, payment.proposedCustomerId)} position
                </SourceLink>
              ) : null}
              {touched.map((invNo) => (
                <SourceLink key={invNo} href={`/invoices/${invNo}`}>
                  {invNo}
                </SourceLink>
              ))}
            </div>

            {confirmReverse ? (
              <div className="pw-confirm" role="alertdialog" aria-label="Confirm reversal">
                <p>
                  <strong>Reverse this application?</strong>{" "}
                  {applied.by === "procwing" ? "It was applied by ProcWing. Reversing it " : ""}
                  {inr(payment.amount)} goes back to Payments to review, invoices and the outlook are recomputed
                  {applied.by === "meera" ? ", and any rule learned from this correction is removed" : ""}.
                </p>
                <div className="pw-confirm__actions">
                  <button
                    type="button"
                    className="pw-btn pw-btn--danger pw-btn--small"
                    onClick={() => {
                      setConfirmReverse(false);
                      reversePayment(txnId);
                    }}
                  >
                    Reverse application
                  </button>
                  <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setConfirmReverse(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="pw-row">
                <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setConfirmReverse(true)}>
                  Reverse application
                </button>
                <span className="pw-meta">Reversing puts the credit back in Needs review.</span>
              </div>
            )}
          </section>

          <section className="pw-card pw-workspace__section" aria-labelledby="applied-evidence-heading">
            <h2 id="applied-evidence-heading" className="pw-card__title">
              Evidence used
            </h2>
            <EvidenceTable payment={payment} />
          </section>
        </div>
      </div>
    );
  }

  // ---- Unidentified credit (identify / park) -------------------------------
  if (payment.state === "unidentified") {
    return (
      <div className="pw-workspace">
        <header className="pw-workspace__head">
          <p className="pw-eyebrow">
            <Link className="pw-link" href="/payments?tab=unidentified">
              Payments
            </Link>{" "}
            › Unidentified › {payment.txnId}
          </p>
        </header>
        <section className="pw-strip pw-strip--static" aria-label="Payment summary">
          <div className="pw-strip__main">
            <div className="pw-strip__title-row">
              <h1 className="pw-strip__title">
                {payment.unidentified?.reason === "not_customer_payment" ? "Not a customer payment" : "Unidentified credit"}
              </h1>
              <span className="pw-amount pw-strip__amount">{inr(payment.amount)}</span>
            </div>
            <p className="pw-meta">
              {payment.txnId} · {dateFull(payment.date)} · Bank credit
            </p>
            <div className="pw-mono-block">
              <code className="pw-mono">{payment.narration}</code>
              <CopyButton text={payment.narration} />
            </div>
          </div>
        </section>
        <section className="pw-card pw-workspace__panel">
          <UnidentifiedPanel txnId={txnId} />
        </section>
      </div>
    );
  }

  // ---- Excluded from a review state ---------------------------------------
  if (excluded) {
    const ex = state.excluded.find((e) => e.txnId === txnId);
    return (
      <div className="pw-workspace">
        <header className="pw-workspace__head">
          <p className="pw-eyebrow">
            <Link className="pw-link" href="/payments?tab=all">
              Payments
            </Link>{" "}
            › {payment.txnId}
          </p>
        </header>
        <div className="pw-callout pw-callout--neutral" role="status">
          <p>
            <strong>{payment.txnId} is marked as not a customer payment.</strong> It is excluded from receivables and
            December&apos;s outlook.
          </p>
          {ex ? <p className="pw-meta">Reason: {ex.reason}</p> : null}
          <Link className="pw-btn pw-btn--secondary pw-btn--small" href="/payments?tab=all">
            Back to all payments
          </Link>
        </div>
      </div>
    );
  }

  // ---- Needs review: 1 Identify → 2 Allocate → 3 Confirm -------------------
  const custName = customerName(state, payment.proposedCustomerId);
  const firstWord = custName.split(" ")[0];

  const proceedToAllocate = () => {
    setClampMsg({});
    setStep(2);
  };

  const handleRecord = () => {
    const applyRule = (() => {
      if (!rec || !selectedProposal) return null;
      if (selectedProposal.id !== rec.id) {
        return {
          statement: `For ${custName}, prefer "${selectedProposal.label}" for payments like ${payment.txnId}.`,
          scope: "customer" as const,
          toastMessage: `Got it. For ${firstWord}, I'll go with "${selectedProposal.label}" when the evidence looks like this.`,
        };
      }
      if (payment.txnId === "TXN90006") {
        return {
          statement:
            "For Trident Hardware Mart, prefer exact-amount matches over oldest-first when the amount matches open invoices to the rupee.",
          scope: "customer" as const,
          toastMessage: "Got it. For Trident, I'll prefer exact amount matches over oldest-first.",
        };
      }
      return null;
    })();

    const res = recordPayment(txnId, {
      allocations: input.allocations,
      deductions: input.deductions,
      advance: input.advance,
      proposalId: selectedProposal?.id,
      applyRule,
    });
    if (res.ok) {
      setJustRecorded({ closedInvoices: res.closedInvoices, ruleId: res.ruleId });
      setStep(1);
    }
  };

  // Simulated state after recording, for the confirm summary.
  const simulatedPayments: Payment[] = state.payments.map((p) =>
    p.txnId === txnId
      ? {
          ...p,
          state: "applied" as const,
          applied: {
            by: "meera" as const,
            at: NOW_ISO,
            ruleId: null,
            note: "",
            allocations: input.allocations,
            deductions: input.deductions,
            advance: input.advance,
          },
        }
      : p,
  );

  const touchedNos = Array.from(new Set([...input.allocations.map((a) => a.invoiceNo), ...input.deductions.map((d) => d.invoiceNo)]));
  const touchedInvoices = touchedNos
    .map((no) => state.invoices.find((i) => i.invoiceNo === no))
    .filter((i): i is Invoice => !!i);
  // Paying a disputed invoice in full with cash needs an explicit acknowledgement.
  // A deduction recorded on the same invoice (e.g. a pending credit note) settles it instead.
  const disputeTouched = touchedInvoices.filter((inv) => {
    const flags = invoiceFlags(inv, state);
    const disputed = flags.some((f) => f.id === "disputed" || f.id === "likely_settled_dispute");
    if (!disputed) return false;
    const after = invoiceTotals(inv, simulatedPayments);
    const closes = after.status === "paid" || after.status === "paid_with_deduction";
    const hasDeduction = input.deductions.some((d) => d.invoiceNo === inv.invoiceNo);
    return closes && !hasDeduction;
  });
  const staysOpen = openInvoices.filter((i) => !touchedNos.includes(i.invoiceNo));
  const pendingDeds = input.deductions.filter((d) => d.status === "pending_document");

  const barBreakdown = input.allocations.length > 0 ? input.allocations.map((a) => `${a.invoiceNo} ${inr(a.amount)}`).join(" + ") : undefined;

  const customerMatches = custQuery.trim()
    ? state.customers.filter((c) => {
        const q = custQuery.trim().toLowerCase();
        return c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q));
      })
    : [];

  // Neighbouring credits for "View in bank feed".
  const chronological = [...state.payments].sort((a, b) => (a.date === b.date ? (a.txnId < b.txnId ? -1 : 1) : a.date < b.date ? -1 : 1));
  const pos = chronological.findIndex((p) => p.txnId === txnId);
  const feedRows = chronological.slice(Math.max(0, pos - 1), Math.min(chronological.length, pos + 2));

  const setAmount = (invoiceNo: string, raw: number, outstanding: number) => {
    const max = maxCashFor(outstanding, draft, invoiceNo);
    const clamped = Math.max(0, Math.min(Math.round(raw), max));
    const msg =
      raw > outstanding
        ? `${invoiceNo} has only ${inr(outstanding)} outstanding.`
        : raw > max
          ? `${invoiceNo} has only ${inr(max)} left after deductions.`
          : null;
    setClampMsg((prev) => {
      const next = { ...prev };
      if (msg) next[invoiceNo] = msg;
      else delete next[invoiceNo];
      return next;
    });
    setDraft((d) => ({ ...d, amounts: { ...d.amounts, [invoiceNo]: clamped } }));
  };

  const addDeduction = (invoiceNo: string) => {
    const t = DEDUCTION_TYPES[0];
    setDraft((d) => ({
      ...d,
      deductions: [
        ...d.deductions,
        { type: t.value, label: t.label, amount: 0, status: t.status, note: "", invoiceNo },
      ],
    }));
  };

  const updateDeduction = (index: number, next: AllocationDraft["deductions"][number]) => {
    setDraft((d) => ({ ...d, deductions: d.deductions.map((x, i) => (i === index ? next : x)) }));
  };

  const removeDeduction = (index: number) => {
    setDraft((d) => ({ ...d, deductions: d.deductions.filter((_, i) => i !== index) }));
  };

  return (
    <div className="pw-workspace">
      <header className="pw-workspace__head">
        <p className="pw-eyebrow">
          <Link className="pw-link" href={backHref}>
            Payments
          </Link>{" "}
          › {payment.txnId}
        </p>
        <ol className="pw-steps" aria-label="Steps">
          <li className={cx("pw-step", step === 1 && "is-current", step > 1 && "is-done")}>
            <button type="button" className="pw-step__btn" aria-current={step === 1 ? "step" : undefined} onClick={() => setStep(1)}>
              <span className="pw-step__num">1</span> Identify
            </button>
          </li>
          <li aria-hidden="true" className="pw-step__arrow">
            →
          </li>
          <li className={cx("pw-step", step === 2 && "is-current", step > 2 && "is-done")}>
            <button
              type="button"
              className="pw-step__btn"
              aria-current={step === 2 ? "step" : undefined}
              disabled={step < 2}
              onClick={() => setStep(2)}
            >
              <span className="pw-step__num">2</span> Allocate
            </button>
          </li>
          <li aria-hidden="true" className="pw-step__arrow">
            →
          </li>
          <li className={cx("pw-step", step === 3 && "is-current")}>
            <button
              type="button"
              className="pw-step__btn"
              aria-current={step === 3 ? "step" : undefined}
              disabled={step < 3}
              onClick={() => setStep(3)}
            >
              <span className="pw-step__num">3</span> Confirm
            </button>
          </li>
        </ol>
      </header>

      {/* Sticky payment strip */}
      <section className="pw-strip" aria-label="Payment summary">
        <div className="pw-strip__main">
          <div className="pw-strip__title-row">
            <h1 className="pw-strip__title">{custName}</h1>
            <span className="pw-amount pw-strip__amount">{inr(payment.amount)}</span>
          </div>
          <p className="pw-meta">
            {payment.txnId} · {dateFull(payment.date)} ·{" "}
            <SourceLink href={`/customers/${payment.proposedCustomerId}`}>{custName}</SourceLink>
          </p>
          <div className="pw-mono-block">
            <code className="pw-mono">{payment.narration}</code>
            <CopyButton text={payment.narration} />
          </div>
        </div>
        <div className="pw-strip__side">
          <AllocationBar
            total={payment.amount}
            allocated={validation.allocated}
            advance={validation.advance}
            unallocated={validation.unallocated}
            deductionLines={validation.deductionLines}
            breakdown={step === 1 ? undefined : barBreakdown}
          />
        </div>
      </section>

      {/* Step 1 — Identify */}
      {step === 1 ? (
        <div className="pw-workspace__grid">
          <section className="pw-card pw-workspace__section" aria-labelledby="step1-think">
            <div className="pw-row">
              <ConfidencePill band={payment.band} conflict={payment.conflict} />
              {payment.conflict ? <span className="pw-chip pw-chip--conflict">Conflicting signals</span> : null}
            </div>
            <h2 id="step1-think" className="pw-card__title">
              What I think
            </h2>
            <AgentNote band={payment.conflict ? "call" : payment.band}>
              I think this is {custName}.{" "}
              {payment.verificationNote ??
                (rec?.summary ? `${rec.summary} My recommendation is: ${rec.label}.` : "")}
            </AgentNote>

            <h2 className="pw-card__title">The credit</h2>
            <dl className="pw-kv">
              <div>
                <dt>Amount</dt>
                <dd className="pw-amount pw-kv__hero">{inr(payment.amount)}</dd>
              </div>
              <div>
                <dt>Date received</dt>
                <dd>{dateFull(payment.date)}</dd>
              </div>
              <div>
                <dt>Transaction ID</dt>
                <dd className="pw-mono">{payment.txnId}</dd>
              </div>
              <div>
                <dt>Proposed customer</dt>
                <dd>
                  <SourceLink href={`/customers/${payment.proposedCustomerId}`}>{custName}</SourceLink>
                </dd>
              </div>
            </dl>

            <button type="button" className="pw-link-btn pw-workspace__feed-toggle" aria-expanded={showFeed} onClick={() => setShowFeed((v) => !v)}>
              {showFeed ? "Hide bank feed" : "View in bank feed"}
            </button>
            {showFeed ? (
              <div className="pw-table-wrap">
                <table className="pw-table">
                  <caption>Bank statement rows around {payment.txnId}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Narration</th>
                      <th scope="col" className="pw-table__num">
                        Amount
                      </th>
                      <th scope="col">Ref</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedRows.map((r) => (
                      <tr key={r.txnId} className={r.txnId === txnId ? "is-hover" : undefined}>
                        <td>{dateShort(r.date)}</td>
                        <td>
                          <code className="pw-mono">{r.narration}</code>
                        </td>
                        <td className="pw-table__num pw-amount">{inr(r.amount)}</td>
                        <td className="pw-mono">{r.txnId}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          <section className="pw-card pw-workspace__section" aria-labelledby="step1-evidence">
            <h2 id="step1-evidence" className="pw-card__title">
              Why I think so
            </h2>
            <EvidenceTable payment={payment} />

            <div className="pw-notthis">
              <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" aria-expanded={notThisOpen} onClick={() => setNotThisOpen((v) => !v)}>
                Not this?
              </button>
              {notThisOpen ? (
                <div className="pw-notthis__body">
                  {payment.alternatives.length > 0 ? (
                    <ul className="pw-notthis__alts">
                      {payment.alternatives.map((a) => (
                        <li key={a.customerId}>
                          <strong>{a.label}</strong> <span className="pw-meta">({a.strength})</span> — {a.reason}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pw-meta">
                      No other customer fits the evidence. If you know it&apos;s someone else, search your customers below.
                    </p>
                  )}
                  <label className="pw-field">
                    <span className="pw-field__label">Change customer</span>
                    <input
                      className="pw-input"
                      type="search"
                      placeholder="Search customers by name"
                      value={custQuery}
                      onChange={(e) => setCustQuery(e.target.value)}
                    />
                  </label>
                  {custQuery.trim() && customerMatches.length === 0 ? (
                    <p className="pw-meta">&ldquo;{custQuery.trim()}&rdquo; is not in your customer list.</p>
                  ) : null}
                  {customerMatches.length > 0 ? (
                    <ul className="pw-unid__matches">
                      {customerMatches.slice(0, 6).map((c) => (
                        <li key={c.id} className="pw-unid__match">
                          <span>{c.name}</span>
                          <button
                            type="button"
                            className="pw-btn pw-btn--secondary pw-btn--small"
                            onClick={() => {
                              assignPaymentToCustomer(txnId, c.id);
                              setCustQuery("");
                              setNotThisOpen(false);
                            }}
                          >
                            Use {c.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="pw-meta">Changing the customer rebuilds the allocation from their open invoices, oldest first.</p>
                </div>
              ) : null}
            </div>

            <div className="pw-workspace__foot">
              <button type="button" className="pw-btn pw-btn--ghost" onClick={() => markNotCustomerPayment(txnId)}>
                Not a customer payment…
              </button>
              <span className="pw-spacer" />
              <button type="button" className="pw-btn pw-btn--primary" onClick={proceedToAllocate}>
                Continue to allocation
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* Step 2 — Allocate */}
      {step === 2 ? (
        <div className="pw-workspace__stack">
          {payment.proposals.length > 0 ? (
            <section className="pw-card pw-workspace__section" aria-labelledby="step2-proposals">
              <h2 id="step2-proposals" className="pw-card__title">
                Which reading fits?
              </h2>
              <div className="pw-proposals" role="group" aria-label="Proposals">
                {payment.proposals.map((prop) => {
                  const selected = draft.proposalId === prop.id;
                  return (
                    <button
                      key={prop.id}
                      type="button"
                      className={cx("pw-proposal", selected && "is-selected")}
                      aria-pressed={selected}
                      onClick={() => {
                        setDraft(draftFromProposal(prop));
                        setClampMsg({});
                        setDisputeAck(false);
                      }}
                    >
                      <span className="pw-proposal__title">
                        {proposalChipTitle(prop)}
                        {prop.recommended ? <span className="pw-chip pw-chip--brand">Recommended</span> : null}
                      </span>
                      <span className="pw-proposal__summary">{prop.summary}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="pw-card pw-workspace__section" aria-labelledby="step2-invoices">
            <div className="pw-workspace__section-head">
              <h2 id="step2-invoices" className="pw-card__title">
                Open invoices for {custName}
              </h2>
              <div className="pw-row">
                <button
                  type="button"
                  className="pw-btn pw-btn--secondary pw-btn--small"
                  title="Refill the selected proposal"
                  onClick={() => {
                    const target = payment.proposals.find((p) => p.id === draft.proposalId) ?? rec;
                    if (target) setDraft(draftFromProposal(target));
                    setClampMsg({});
                  }}
                >
                  Auto-allocate
                </button>
                <SourceLink href={`/customers/${payment.proposedCustomerId}`}>{custName} position</SourceLink>
              </div>
            </div>

            {openInvoices.length === 0 ? (
              <EmptyState
                compact
                title="No open invoices."
                body={`${custName} has no open invoices. Hold ${inr(payment.amount)} as an advance on account?`}
              />
            ) : (
              <div className="pw-table-wrap">
                <table className="pw-table pw-alloc-table">
                  <caption>Open invoices for {custName} — other customers&apos; invoices never appear here</caption>
                  <thead>
                    <tr>
                      <th scope="col">Invoice</th>
                      <th scope="col">Due</th>
                      <th scope="col" className="pw-table__num">
                        Invoice amount
                      </th>
                      <th scope="col" className="pw-table__num">
                        Already paid
                      </th>
                      <th scope="col" className="pw-table__num">
                        Outstanding
                      </th>
                      <th scope="col">Flags</th>
                      <th scope="col">Apply</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openInvoices.map((inv) => {
                      const totals = invoiceTotals(inv, state.payments);
                      const flags = invoiceFlags(inv, state).filter(
                        (f) => !(f.id === "payment_in_review" && f.detail === txnId) && f.id !== "paid",
                      );
                      const overdue = Math.max(0, daysBetween(inv.dueDate, "2026-12-22"));
                      const amount = draft.amounts[inv.invoiceNo] ?? 0;
                      const cash = draftCash(draft, inv.invoiceNo);
                      const dedsHere = draft.deductions.map((d, i) => ({ d, i })).filter((x) => x.d.invoiceNo === inv.invoiceNo);
                      const dedTotal = draftDeductionsOn(draft, inv.invoiceNo);
                      const max = maxCashFor(totals.outstanding, draft, inv.invoiceNo);
                      const others = draftCash(draft) - cash;
                      const balance = Math.min(max, Math.max(0, payment.amount - others));
                      const remainderLine = clampMsg[inv.invoiceNo]
                        ? clampMsg[inv.invoiceNo]
                        : dedTotal > 0
                          ? `${inr(cash)} cash + ${inr(dedTotal)} deductions = ${inr(cash + dedTotal)} of ${inr(totals.outstanding)}`
                          : `of ${inr(totals.outstanding)} outstanding`;
                      const disputed = flags.find((f) => f.id === "disputed");
                      const settledFull = cash + dedTotal >= totals.outstanding && totals.outstanding > 0;
                      return (
                        <FragmentRow key={inv.invoiceNo}>
                          <tr className={cx(amount > 0 && "is-hover")}>
                            <td>
                              <SourceLink href={`/invoices/${inv.invoiceNo}`}>{inv.invoiceNo}</SourceLink>
                            </td>
                            <td>
                              <span>{dateShort(inv.dueDate)}</span>
                              <br />
                              <span className="pw-meta">
                                {overdue > 0 ? `${overdue} ${plural(overdue, "day")} overdue` : "Not yet due"}
                              </span>
                            </td>
                            <td className="pw-table__num pw-amount">{inr(inv.amount)}</td>
                            <td className="pw-table__num pw-amount">
                              {inr(totals.cash + totals.deductions)}
                              {totals.deductions > 0 ? (
                                <>
                                  <br />
                                  <span className="pw-meta">incl. {inr(totals.deductions)} deductions</span>
                                </>
                              ) : null}
                            </td>
                            <td className="pw-table__num pw-amount pw-alloc-table__out">{inr(totals.outstanding)}</td>
                            <td className="pw-alloc-table__flags">
                              <div className="pw-row">
                                {flags.length === 0 ? <span className="pw-meta">—</span> : null}
                                {flags.map((f) => (
                                  <span key={f.id} className={cx("pw-chip", flagChipClass(f))} title={f.detail}>
                                    {f.label}
                                  </span>
                                ))}
                              </div>
                              {disputed ? (
                                <p className="pw-meta pw-alloc-table__note">
                                  {inv.invoiceNo} is disputed{disputed.detail ? ` (${disputed.detail})` : ""} — applying this
                                  payment may settle the dispute.
                                </p>
                              ) : null}
                              {settledFull ? (
                                <p className="pw-alloc-table__closes">
                                  <span aria-hidden="true">✓</span> Closes in full
                                </p>
                              ) : null}
                            </td>
                            <td className="pw-alloc-table__apply">
                              <MoneyInputCell
                                invoiceNo={inv.invoiceNo}
                                value={amount}
                                onChange={(v) => setAmount(inv.invoiceNo, v, totals.outstanding)}
                                quick={[
                                  { label: "Full", value: max },
                                  { label: "Balance", value: balance },
                                ]}
                                remainder={remainderLine}
                                error={null}
                              />
                              <button
                                type="button"
                                className="pw-btn pw-btn--ghost pw-btn--small"
                                onClick={() => addDeduction(inv.invoiceNo)}
                              >
                                + Add deduction
                              </button>
                            </td>
                          </tr>
                          {dedsHere.length > 0 ? (
                            <tr className="pw-alloc-ded-row">
                              <td colSpan={7}>
                                <div className="pw-alloc-ded-list">
                                  {dedsHere.map(({ d, i }) => (
                                    <DeductionLine
                                      key={i}
                                      invoiceNo={inv.invoiceNo}
                                      deduction={d}
                                      maxAmount={maxDeductionFor(totals.outstanding, draft, inv.invoiceNo, i)}
                                      outstanding={totals.outstanding}
                                      cash={cash}
                                      otherDeductions={dedTotal - d.amount}
                                      onChange={(next) => updateDeduction(i, next)}
                                      onRemove={() => removeDeduction(i)}
                                      txnContext={{ txnId: payment.txnId, date: payment.date, amount: payment.amount }}
                                      taskDueOn={TASK_DUE_ON}
                                    />
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ) : null}
                        </FragmentRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="pw-card pw-workspace__section" aria-labelledby="step2-advance">
            <h2 id="step2-advance" className="pw-card__title">
              Anything not allocated
            </h2>
            <div className="pw-segmented" role="group" aria-label="What to do with unallocated cash">
              <button
                type="button"
                className={cx("pw-segmented__btn", draft.mode === "advance" && "is-selected")}
                aria-pressed={draft.mode === "advance"}
                onClick={() => setDraft((d) => ({ ...d, mode: "advance" }))}
              >
                Hold as advance on account
              </button>
              <button
                type="button"
                className={cx("pw-segmented__btn", draft.mode === "unallocated" && "is-selected")}
                aria-pressed={draft.mode === "unallocated"}
                onClick={() => setDraft((d) => ({ ...d, mode: "unallocated" }))}
              >
                Leave unallocated
              </button>
            </div>
            {draft.mode === "advance" ? (
              validation.advance > 0 ? (
                <p className="pw-meta">
                  If you hold this as an advance, {inr(validation.advance)} sits on {custName}&apos;s account and I&apos;ll
                  suggest it against their next invoice.
                </p>
              ) : (
                <p className="pw-meta">Nothing left over — the full payment is allocated to invoices.</p>
              )
            ) : validation.unallocated > 0 ? (
              <p className="pw-meta">
                {inr(validation.unallocated)} stays unallocated. Allocate it to an invoice, or choose &ldquo;Hold as advance
                on account&rdquo;.
              </p>
            ) : (
              <p className="pw-meta">Nothing left unallocated.</p>
            )}

            {validation.balanceError ? (
              <p className="pw-error-line" role="alert">
                {validation.balanceError}
              </p>
            ) : null}
            {validation.errors.map((e) => (
              <p key={e} className="pw-error-line" role="alert">
                {e}
              </p>
            ))}
          </section>

          <div className="pw-workspace__foot pw-workspace__foot--sticky">
            <button type="button" className="pw-btn pw-btn--secondary" onClick={() => setStep(1)}>
              Back to identify
            </button>
            <span className="pw-spacer" />
            {!validation.valid ? (
              <span className="pw-meta">
                {validation.overBy > 0
                  ? `${inr(validation.overBy)} over the payment — reduce an amount to continue.`
                  : validation.unallocated > 0
                    ? `${inr(validation.unallocated)} unallocated — allocate it or hold it as an advance.`
                    : "Fix the highlighted rows to continue."}
              </span>
            ) : null}
            <button
              type="button"
              className="pw-btn pw-btn--primary"
              disabled={!validation.valid}
              aria-disabled={!validation.valid}
              onClick={() => setStep(3)}
            >
              Review and record
            </button>
          </div>
        </div>
      ) : null}

      {/* Step 3 — Confirm */}
      {step === 3 ? (
        <div className="pw-workspace__stack">
          <section className="pw-card pw-workspace__section pw-confirm-card" aria-labelledby="step3-heading">
            <p className="pw-eyebrow">Confirm</p>
            <h2 id="step3-heading" className="pw-confirm-card__title">
              Record {inr(payment.amount)} from {custName}?
            </h2>

            <div className="pw-confirm-grid">
              <div className="pw-confirm-group">
                <h3 className="pw-eyebrow">Invoices</h3>
                <ul className="pw-confirm-list">
                  {input.allocations.map((a) => {
                    const inv = state.invoices.find((i) => i.invoiceNo === a.invoiceNo);
                    if (!inv) return null;
                    const after = invoiceTotals(inv, simulatedPayments);
                    const deds = input.deductions.filter((d) => d.invoiceNo === a.invoiceNo);
                    return (
                      <li key={a.invoiceNo}>
                        <strong>{a.invoiceNo}</strong>{" "}
                        <span className="pw-amount">{inr(a.amount)}</span>
                        {deds.map((d, i) => (
                          <span key={i}>
                            {" "}
                            + <span className="pw-amount">{inr(d.amount)}</span> {d.label}
                          </span>
                        ))}{" "}
                        → <span className={cx("pw-chip", statusChipClass(after.status))}>{INVOICE_STATUS_LABEL[after.status]}</span>
                        {after.outstanding > 0 ? (
                          <span className="pw-meta"> · {inr(after.outstanding)} stays open</span>
                        ) : null}
                        {deds.some((d) => d.status === "pending_document") ? (
                          <span className="pw-meta"> · tagged &lsquo;deduction pending credit note&rsquo;</span>
                        ) : null}
                      </li>
                    );
                  })}
                  {input.advance > 0 ? (
                    <li>
                      <strong>Advance</strong> <span className="pw-amount">{inr(input.advance)}</span> held on{" "}
                      {custName}&apos;s account
                    </li>
                  ) : null}
                  {input.allocations.length === 0 && input.advance === 0 ? <li className="pw-meta">Nothing allocated.</li> : null}
                </ul>
              </div>

              <div className="pw-confirm-group">
                <h3 className="pw-eyebrow">What stays open</h3>
                {staysOpen.length === 0 ? (
                  <p className="pw-meta">Nothing else stays open for {custName}.</p>
                ) : (
                  <ul className="pw-confirm-list">
                    {staysOpen.map((inv) => {
                      const totals = invoiceTotals(inv, simulatedPayments);
                      const promise = promiseForInvoice(state, inv.invoiceNo);
                      return (
                        <li key={inv.invoiceNo}>
                          <SourceLink href={`/invoices/${inv.invoiceNo}`}>{inv.invoiceNo}</SourceLink>{" "}
                          <span className="pw-amount">{inr(totals.outstanding)}</span>
                          {promise?.promisedFor ? (
                            <span className="pw-meta">, promised by {dateFull(promise.promisedFor)}</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pw-confirm-group pw-confirm-group--wide">
                <h3 className="pw-eyebrow">What ProcWing will do next</h3>
                <ul className="pw-confirm-list">
                  {touchedInvoices
                    .filter((inv) => {
                      const after = invoiceTotals(inv, simulatedPayments).status;
                      return after === "paid" || after === "paid_with_deduction";
                    })
                    .map((inv) => (
                      <li key={`stop-${inv.invoiceNo}`}>Stop follow-ups on {inv.invoiceNo}.</li>
                    ))}
                  {pendingDeds.map((d, i) => (
                    <li key={`task-${i}`}>
                      Create a task to raise the {d.type === "credit_note" ? "credit note" : "document"} for {inr(d.amount)} on{" "}
                      {d.invoiceNo} by {dateShort(TASK_DUE_ON)}.
                    </li>
                  ))}
                  {staysOpen.map((inv) => {
                    const promise = promiseForInvoice(state, inv.invoiceNo);
                    return (
                      <li key={`open-${inv.invoiceNo}`}>
                        {promise?.promisedFor
                          ? `Keep ${inv.invoiceNo} paused while its promise runs (by ${dateFull(promise.promisedFor)}).`
                          : `Keep ${inv.invoiceNo} in its current follow-up state.`}
                      </li>
                    );
                  })}
                  {input.advance > 0 ? (
                    <li>
                      Sit {inr(input.advance)} on {custName}&apos;s account as an advance and suggest it against their next
                      invoice.
                    </li>
                  ) : null}
                  <li>Update {custName}&apos;s position and December&apos;s outlook.</li>
                </ul>
              </div>
            </div>

            {disputeTouched.length > 0 ? (
              <div className="pw-callout pw-callout--conflict">
                <p>
                  You&apos;re recording full payment against{" "}
                  {disputeTouched.map((inv) => inv.invoiceNo).join(" and ")}, which{" "}
                  {disputeTouched.length === 1 ? "is" : "are"} disputed. This will close{" "}
                  {disputeTouched.length === 1 ? "the invoice" : "the invoices"}; the dispute will be marked &lsquo;resolved by
                  payment&rsquo;.
                </p>
                <label className="pw-row pw-confirm-card__ack">
                  <input type="checkbox" checked={disputeAck} onChange={(e) => setDisputeAck(e.target.checked)} /> I
                  understand — record payment anyway
                </label>
              </div>
            ) : null}

            {selectedProposal && rec && (selectedProposal.id !== rec.id || payment.txnId === "TXN90006") ? (
              <p className="pw-callout pw-callout--info">
                {selectedProposal.id !== rec.id
                  ? `You picked a different reading from my recommendation. Recording it will teach me a rule for ${firstWord} only, which you can edit or turn off in Memory.`
                  : `Recording the exact match will let me learn a rule for ${firstWord} only (you can turn it off in Memory).`}
              </p>
            ) : null}

            <div className="pw-workspace__foot">
              <button type="button" className="pw-btn pw-btn--secondary" onClick={() => setStep(2)}>
                Back to allocation
              </button>
              <span className="pw-spacer" />
              <button
                type="button"
                className="pw-btn pw-btn--primary"
                disabled={!validation.valid || (disputeTouched.length > 0 && !disputeAck)}
                aria-disabled={!validation.valid || (disputeTouched.length > 0 && !disputeAck)}
                onClick={handleRecord}
              >
                Record payment
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

/** Fragment wrapper so each invoice can render a main row and an optional deductions row. */
function FragmentRow({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** Thin wrapper over MoneyInput so the row component stays readable. */
function MoneyInputCell({
  invoiceNo,
  value,
  onChange,
  quick,
  remainder,
  error,
}: {
  invoiceNo: string;
  value: number;
  onChange: (v: number) => void;
  quick: { label: string; value: number }[];
  remainder: string;
  error: string | null;
}) {
  return (
    <MoneyInput
      ariaLabel={`${invoiceNo} amount`}
      value={value}
      onChange={onChange}
      quick={quick}
      remainder={remainder}
      error={error}
      className="pw-alloc-table__money"
    />
  );
}
