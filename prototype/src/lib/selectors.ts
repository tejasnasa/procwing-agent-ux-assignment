/**
 * Pure selectors over the workspace store. Nothing here touches React,
 * localStorage or the clock: every figure is derived from the current state
 * against the fixed scripted day (Tue 22 Dec 2026, 09:30 IST).
 */

import { BEHAVIOUR } from "@/data/behaviour";
import { IA } from "@/data/ia";
import seedMeta from "@/data/seed/meta.json";
import type {
  ActivityEvent,
  Band,
  Customer,
  Invoice,
  Payment,
  Playbook,
  PromiseRecord,
  Reply,
  Rule,
  Scenario,
  SequenceRun,
  SequencesSeed,
  Suggestion,
} from "@/data/types";
import { MONTH_END, NOW_DATE, NOW_ISO, YESTERDAY_DATE, dateDayMonth, dateFull, dateShort, daysAgo, daysBetween, inr, inrCompact, plural } from "./format";
import { getResolution, isDisputeActive, isDisputeKeptOpen, resolutionSummary } from "./replies";
import { isLiveRun, runStatus } from "./followups";

export const SEED_META = seedMeta;

export interface ExcludedReceipt {
  txnId: string;
  reason: string;
  at: string;
}

export interface ParkedReminder {
  remindOn: string;
  note: string;
  at: string;
}

export type TaskKind = "credit_note" | "follow_up" | "other";

export interface TaskRecord {
  id: string;
  title: string;
  dueOn: string;
  invoiceNo: string;
  txnId: string | null;
  kind: TaskKind;
  status: "open" | "done";
  createdAt: string;
}

/** The mutable, persisted slice of the workspace. */
export interface WorkspaceData {
  customers: Customer[];
  invoices: Invoice[];
  replies: Reply[];
  payments: Payment[];
  promises: PromiseRecord[];
  playbook: Playbook;
  rules: Rule[];
  suggestions: Suggestion[];
  activity: ActivityEvent[];
  sequences: SequencesSeed;
  scenarios: Scenario[];
  /** Card ids Meera set aside with "Not today" (cleared on reset). */
  snoozed: string[];
  /** Unidentified credits Meera marked as not a customer payment. */
  excluded: ExcludedReceipt[];
  /** Unidentified credits parked with a reminder date and note, keyed by txnId. */
  parked: Record<string, ParkedReminder>;
  /** Open tasks ProcWing created while recording payments (e.g. raise a credit note). */
  tasks: TaskRecord[];
}

/** Unidentified credits that still count as unidentified (not excluded). */
export function openUnidentified(state: Pick<WorkspaceData, "payments" | "excluded">): Payment[] {
  const excluded = new Set((state.excluded ?? []).map((e) => e.txnId));
  return state.payments.filter((p) => p.state === "unidentified" && !excluded.has(p.txnId));
}

export function isExcluded(state: Pick<WorkspaceData, "excluded">, txnId: string): boolean {
  return (state.excluded ?? []).some((e) => e.txnId === txnId);
}

// ---------------------------------------------------------------------------
// Invoices
// ---------------------------------------------------------------------------

export type InvoiceStatus = "unpaid" | "part_paid" | "paid" | "paid_with_deduction";

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  unpaid: "Unpaid",
  part_paid: "Part-paid",
  paid: "Paid",
  paid_with_deduction: "Paid with deduction",
};

export interface InvoiceTotals {
  cash: number;
  deductions: number;
  outstanding: number;
  status: InvoiceStatus;
}

/** Cash and deductions on one invoice, from applied payments only. */
export function invoiceTotals(invoice: Invoice, payments: Payment[]): InvoiceTotals {
  let cash = 0;
  let deductions = 0;
  for (const p of payments) {
    if (p.state !== "applied" || !p.applied) continue;
    for (const a of p.applied.allocations) {
      if (a.invoiceNo === invoice.invoiceNo) cash += a.amount;
    }
    for (const d of p.applied.deductions) {
      if (d.invoiceNo === invoice.invoiceNo) deductions += d.amount;
    }
  }
  // Rules from behaviour.json lifecycles.invoice.statusDerivation, in order.
  let status: InvoiceStatus;
  if (cash === invoice.amount && deductions === 0) status = "paid";
  else if (cash > 0 && cash + deductions === invoice.amount && deductions > 0) status = "paid_with_deduction";
  else if (cash + deductions > 0) status = "part_paid";
  else status = "unpaid";
  const outstanding = Math.max(0, invoice.amount - cash - deductions);
  return { cash, deductions, outstanding, status };
}

export function invoiceStatus(invoice: Invoice, payments: Payment[]): InvoiceStatus {
  return invoiceTotals(invoice, payments).status;
}

export function invoiceOutstanding(invoice: Invoice, payments: Payment[]): number {
  return invoiceTotals(invoice, payments).outstanding;
}

export interface InvoiceFlag {
  id: string;
  label: string;
  detail?: string;
}

/** Derived relationship flags (behaviour.json lifecycles.invoice.flags). */
export function invoiceFlags(
  invoice: Invoice,
  state: Pick<WorkspaceData, "payments" | "replies" | "promises" | "customers">,
): InvoiceFlag[] {
  const flags: InvoiceFlag[] = [];
  const totals = invoiceTotals(invoice, state.payments);
  if (totals.status === "paid") flags.push({ id: "paid", label: "Paid" });

  const reviewHit = state.payments.find(
    (p) =>
      p.state === "needs_review" &&
      (p.proposals.find((q) => q.recommended) ?? p.proposals[0])?.allocations.some((a) => a.invoiceNo === invoice.invoiceNo),
  );
  if (reviewHit) flags.push({ id: "payment_in_review", label: "Payment in review", detail: reviewHit.txnId });

  const promised = state.promises.find(
    (p) =>
      p.firmness === "firm" &&
      p.status === "active" &&
      p.promisedFor !== null &&
      p.promisedFor > NOW_DATE &&
      p.invoiceNos.includes(invoice.invoiceNo),
  );
  if (promised && promised.promisedFor) {
    flags.push({ id: "promised", label: `Promised ${dateDayMonth(promised.promisedFor)}`, detail: promised.id });
  }

  // A dispute stays flagged while its reply sits in Needs review, after Meera
  // records it, and when she keeps a conflicting dispute open for a credit note.
  const openDisputes = state.replies.filter(
    (r) =>
      r.invoiceNos.includes(invoice.invoiceNo) &&
      (isDisputeKeptOpen(r) ||
        (r.state === "needs_review" &&
          (r.reading.outlookTreatment === "open_dispute" || r.reading.outlookTreatment === "open_dispute_deduction"))),
  );
  if (openDisputes.length > 0) {
    flags.push({ id: "disputed", label: "Disputed", detail: openDisputes[0].reading.disputeTypeLabel as string | undefined });
  }

  const settled = state.replies.find(
    (r) =>
      r.state === "needs_review" &&
      r.invoiceNos.includes(invoice.invoiceNo) &&
      r.reading.outlookTreatment === "likely_settled_by_payment",
  );
  if (settled) flags.push({ id: "likely_settled_dispute", label: "Probably settled — confirm to close", detail: settled.id });

  // Payment claimed: open with no bank match, or recorded as a claim to watch.
  const claimed = state.replies.find(
    (r) =>
      r.intent === "already_paid" &&
      r.invoiceNos.includes(invoice.invoiceNo) &&
      ((r.state === "needs_review" && (r.reading.bankMatch as { status?: string } | undefined)?.status === "none") ||
        (r.state !== "needs_review" && getResolution(r)?.type === "claim")),
  );
  if (claimed && totals.status !== "paid" && totals.status !== "paid_with_deduction") {
    flags.push({ id: "payment_claimed", label: "Payment claimed", detail: claimed.id });
  }

  const broken = state.promises.find((p) => p.status === "broken" && p.invoiceNos.includes(invoice.invoiceNo));
  if (broken) flags.push({ id: "promise_broken", label: "Promise broken", detail: broken.id });

  const stop = state.replies.find(
    (r) =>
      r.state === "needs_review" &&
      r.intent === "stop" &&
      r.invoiceNos.includes(invoice.invoiceNo) &&
      r.reading.subtype === "wrong_contact_stop",
  );
  if (stop) flags.push({ id: "stop_requested", label: "Stop requested — awaiting Meera", detail: stop.id });

  const customer = state.customers.find((c) => c.id === invoice.customerId);
  const primary = customer?.contacts.find((c) => c.role === "primary") ?? customer?.contacts[0];
  if (primary?.flags.includes("do_not_email")) flags.push({ id: "do_not_email", label: "Do not email" });

  return flags;
}

// ---------------------------------------------------------------------------
// Outlook
// ---------------------------------------------------------------------------

export interface OutlookBucket {
  id: string;
  label: string;
  figure: number;
  count: number;
  items: string[];
  basis: string;
  href?: string;
}

export interface Outlook {
  inBank: number;
  inBankCount: number;
  inBankItems: string[];
  inReview: number;
  inReviewCount: number;
  inReviewItems: string[];
  promised: number;
  promisedCount: number;
  promisedItems: string[];
  likely: number;
  likelyCount: number;
  likelyItems: string[];
  atRisk: number;
  atRiskCount: number;
  atRiskItems: string[];
  pendingDeduction: number;
  pendingDeductionItems: string[];
  atRiskIncludingPending: number;
  notCustomerReceipt: number;
  notCustomerReceiptCount: number;
  notReceiptItems: string[];
  januaryFirm: number;
  januaryFirmCount: number;
  januaryFirmItems: string[];
  broken: number;
  brokenCount: number;
  brokenItems: string[];
  afterReviewCleared: number;
  withPromisedBalance: number;
  totalBook: number;
  outsideThisMonth: number;
  headline: string;
  bridge: string;
  buckets: OutlookBucket[];
}

const sum = (nums: number[]) => nums.reduce((a, b) => a + b, 0);

/** Derived month outlook. Reproduces the seed figures on the seed state. */
export function outlook(state: WorkspaceData): Outlook {
  const applied = state.payments.filter((p) => p.state === "applied");
  const review = state.payments.filter((p) => p.state === "needs_review");
  const unidentified = openUnidentified(state);

  const inBank = sum(applied.map((p) => p.amount));
  const inReview = sum(review.map((p) => p.amount));

  const promisedList = state.promises.filter(
    (p) => p.firmness === "firm" && p.status === "active" && p.promisedFor !== null && p.promisedFor <= MONTH_END,
  );
  const likelyList = state.promises.filter((p) => p.status === "likely");
  const januaryList = state.promises.filter(
    (p) => p.firmness === "firm" && p.status === "active" && p.promisedFor !== null && p.promisedFor >= "2027-01-01",
  );
  const brokenList = state.promises.filter((p) => p.status === "broken");

  // Open disputes include recorded disputes and conflicts Meera kept open; a
  // reply closed as paid in full (or auto-closed by a payment) drops out.
  const openDisputeReplies = state.replies.filter(
    (r) => isDisputeActive(r) && r.reading.outlookTreatment === "open_dispute",
  );
  const pendingDeductionReplies = state.replies.filter(
    (r) => isDisputeActive(r) && r.reading.outlookTreatment === "open_dispute_deduction",
  );

  const num = (v: unknown) => (typeof v === "number" ? v : 0);

  const inBankItems = applied.map((p) => p.txnId);
  const inReviewItems = review.map((p) => p.txnId);
  const promisedItems = promisedList.map((p) => p.id);
  const likelyItems = likelyList.map((p) => p.id);
  const atRiskItems = openDisputeReplies.map((r) => r.id);
  const pendingDeductionItems = pendingDeductionReplies.map((r) => r.id);
  const notReceiptItems = unidentified.map((p) => p.txnId);
  const januaryFirmItems = januaryList.map((p) => p.id);
  const brokenItems = brokenList.map((p) => p.id);

  const promised = sum(promisedList.map((p) => p.amount));
  const likely = sum(likelyList.map((p) => p.amount));
  const atRisk = sum(openDisputeReplies.map((r) => num(r.reading.amountDisputed)));
  const pendingDeduction = sum(pendingDeductionReplies.map((r) => num(r.reading.amountDisputed)));
  const notCustomerReceipt = sum(unidentified.map((p) => p.amount));
  const januaryFirm = sum(januaryList.map((p) => p.amount));
  const broken = sum(brokenList.map((p) => p.amount));

  const afterReviewCleared = inBank + inReview;
  const withPromisedBalance = afterReviewCleared + promised;
  const totalBook = sum(state.invoices.map((i) => i.amount));
  const outsideThisMonth = totalBook - withPromisedBalance;

  const nilgiri = promisedList[0];
  const nilgiriName = nilgiri ? (state.customers.find((c) => c.id === nilgiri.customerId)?.name.split(" ")[0] ?? "Nilgiri") : null;

  const headline = `${inrCompact(inBank)} in the bank so far.`;
  const bridge =
    `${inrCompact(inBank)} in the bank → ${inrCompact(afterReviewCleared)} after clearing the ${review.length} review ${plural(review.length, "payment")}` +
    (promised > 0 && nilgiriName ? ` → ${inrCompact(withPromisedBalance)} including the ${nilgiriName} promise.` : ".");

  const buckets: OutlookBucket[] = [
    {
      id: "in_bank",
      label: "In the bank",
      figure: inBank,
      count: applied.length,
      items: inBankItems,
      basis: `${applied.length} applied ${plural(applied.length, "payment")}`,
      href: "/payments?tab=applied",
    },
    {
      id: "in_review",
      label: "In review",
      figure: inReview,
      count: review.length,
      items: inReviewItems,
      basis: `${review.length} ${plural(review.length, "payment")} in Needs review`,
      href: "/payments",
    },
    {
      id: "promised_by_31_dec",
      label: "Promised by 31 Dec",
      figure: promised,
      count: promisedList.length,
      items: promisedItems,
      basis: promisedList.length
        ? `${promisedList.map((p) => `${p.id} ${customerName(state, p.customerId)}`).join(", ")}`
        : "No firm promise dated on or before 31 Dec",
    },
    {
      id: "likely_by_31_dec",
      label: "Likely by 31 Dec",
      figure: likely,
      count: likelyList.length,
      items: likelyItems,
      basis: likelyList.length
        ? `${likelyList.map((p) => `${p.id} ${customerName(state, p.customerId)} (vague)`).join(", ")}`
        : "No vague promise pointing at December",
    },
    {
      id: "at_risk",
      label: "At risk",
      figure: atRisk,
      count: openDisputeReplies.length,
      items: atRiskItems,
      basis: `${openDisputeReplies.length} open ${plural(openDisputeReplies.length, "dispute")}`
        + (pendingDeduction > 0 ? `, plus ${inr(pendingDeduction)} credit note pending` : ""),
    },
    {
      id: "not_customer_receipt",
      label: "Not a customer receipt",
      figure: notCustomerReceipt,
      count: unidentified.length,
      items: notReceiptItems,
      basis: `${unidentified.length} unidentified ${plural(unidentified.length, "credit")}`,
      href: "/payments?tab=unidentified",
    },
    {
      id: "january_firm_promises",
      label: "January firm promises",
      figure: januaryFirm,
      count: januaryList.length,
      items: januaryFirmItems,
      basis: `${januaryList.length} firm ${plural(januaryList.length, "promise")} dated January 2027`,
    },
    {
      id: "broken_promises",
      label: "Broken promises",
      figure: broken,
      count: brokenList.length,
      items: brokenItems,
      basis: brokenList.length
        ? brokenList.map((p) => `${p.id} ${customerName(state, p.customerId)}${p.brokenDays ? ` (${p.brokenDays} days late)` : ""}`).join(", ")
        : "None",
    },
  ];

  return {
    inBank,
    inBankCount: applied.length,
    inBankItems,
    inReview,
    inReviewCount: review.length,
    inReviewItems,
    promised,
    promisedCount: promisedList.length,
    promisedItems,
    likely,
    likelyCount: likelyList.length,
    likelyItems,
    atRisk,
    atRiskCount: openDisputeReplies.length,
    atRiskItems,
    pendingDeduction,
    pendingDeductionItems,
    atRiskIncludingPending: atRisk + pendingDeduction,
    notCustomerReceipt,
    notCustomerReceiptCount: unidentified.length,
    notReceiptItems,
    januaryFirm,
    januaryFirmCount: januaryList.length,
    januaryFirmItems,
    broken,
    brokenCount: brokenList.length,
    brokenItems,
    afterReviewCleared,
    withPromisedBalance,
    totalBook,
    outsideThisMonth,
    headline,
    bridge,
    buckets,
  };
}

export function customerName(state: Pick<WorkspaceData, "customers">, customerId: string | null | undefined): string {
  if (!customerId) return "Unknown customer";
  return state.customers.find((c) => c.id === customerId)?.name ?? customerId;
}

// ---------------------------------------------------------------------------
// Today queue
// ---------------------------------------------------------------------------

export interface CardEvidenceChip {
  label: string;
  href?: string;
}

export interface CardEvidenceRow {
  signal: string;
  finding: string;
  strength: string;
}

export interface CardRadio {
  id: string;
  label: string;
  reason: string;
  recommended: boolean;
}

export interface DecisionCardModel {
  cardId: string;
  slot: number;
  eyebrow: string;
  title: string;
  type: string;
  primaryAction: string;
  primaryHref: string;
  secondaryAction?: string;
  secondaryHref?: string;
  secondaryIsWhy?: boolean;
  band: Band;
  conflict?: boolean;
  variant: "default" | "conflict" | "broken-promise" | "not-sure";
  valueAtStake: number | null;
  amountLabel: string;
  meta: string;
  note: string;
  evidence: CardEvidenceChip[];
  evidenceRows: CardEvidenceRow[];
  why: string;
  refs: string[];
  radios?: CardRadio[];
}

export interface AlsoWaitingGroup {
  id: string;
  label: string;
  count: number;
  total?: number;
  items: string[];
  itemLabels: string[];
  href: string;
  icon: "banknote" | "help" | "message" | "send";
}

export interface TodayQueue {
  cards: DecisionCardModel[];
  groups: AlsoWaitingGroup[];
  cardCount: number;
  totalAtStake: number;
  totalLabel: string;
  headline: string;
  followsUpHandled: number;
  repliesHandled: number;
  morePaymentsCount: number;
  allClear: {
    activeFollowups: number;
    pausedFollowups: number;
    openPromises: number;
  } | null;
}

function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** Payments that seed the four money cards; kept out of "more payments" even when snoozed. */
const PAYMENT_CARD_TXNS = ["TXN90006", "TXN90020", "TXN90004", "TXN90024"] as const;

function strengthLabel(strength: string): string {
  return strength.charAt(0).toUpperCase() + strength.slice(1);
}

export function evidenceRowsFromPayment(p: Payment | undefined): CardEvidenceRow[] {
  if (!p) return [];
  return p.evidence.map((e) => ({ signal: e.signal, finding: e.finding, strength: strengthLabel(e.strength) }));
}

function buildCandidateCards(state: WorkspaceData): Array<{ live: boolean; model: DecisionCardModel }> {
  const out: Array<{ live: boolean; model: DecisionCardModel }> = [];
  const byTxn = (id: string) => state.payments.find((p) => p.txnId === id);
  const byReply = (id: string) => state.replies.find((r) => r.id === id);
  const byPromise = (id: string) => state.promises.find((p) => p.id === id);
  const byInvoice = (no: string) => state.invoices.find((i) => i.invoiceNo === no);

  // 1. Trident split ------------------------------------------------------
  {
    const p = byTxn("TXN90006");
    const r = byReply("R-32");
    const prop = p?.proposals.find((q) => q.recommended) ?? p?.proposals[0];
    if (p && prop) {
      const allocs = prop.allocations;
      const names = allocs.map((a) => a.invoiceNo);
      const mentioned = (r?.invoiceNos ?? []).filter((n) => !names.includes(n));
      const chips: CardEvidenceChip[] = [
        { label: "Bank · TRIDENT HW MART", href: `/payments/${p.txnId}` },
        { label: `Reply · ${r ? dateDayMonth(r.receivedAt) : "12 Dec"}`, href: r ? `/replies?filter=needs-review&id=${r.id}` : undefined },
      ];
      if (allocs.length >= 2) {
        chips.push({
          label: `${inr(allocs[0].amount)} + ${inr(allocs[1].amount)} = ${inr(p.amount)}`,
          href: `/payments/${p.txnId}`,
        });
      }
      const note = mentioned.length
        ? `I think it's ${joinList(names)}: the amount matches to the rupee. Their email also mentions ${joinList(mentioned)}, but ${inr(p.amount)} doesn't cover it.`
        : `I think it's ${joinList(names)}: the amount matches to the rupee.`;
      const waitDays = daysAgo(p.date);
      out.push({
        live: p.state === "needs_review",
        model: {
          cardId: "trident-split",
          slot: 1,
          eyebrow: `Payment · Waiting ${waitDays} ${plural(waitDays, "day")}`,
          title: `Which invoices does Trident's ${inr(p.amount)} cover?`,
          type: "Payment · split",
          primaryAction: "Review split",
          primaryHref: `/payments/${p.txnId}`,
          secondaryAction: "See why",
          secondaryIsWhy: true,
          band: "call",
          variant: "default",
          valueAtStake: p.amount,
          amountLabel: inr(p.amount),
          meta: `${p.txnId} · ${dateDayMonth(p.date)} · ${p.narration}`,
          note,
          evidence: chips,
          evidenceRows: evidenceRowsFromPayment(p),
          why: `Shown because ${inr(p.amount)} has waited ${waitDays} ${plural(waitDays, "day")} and the allocation is not obvious.`,
          refs: [p.txnId],
        },
      });
    }
  }

  // 2. Bharat Glass credit note ------------------------------------------
  {
    const p = byTxn("TXN90020");
    const r = byReply("R-33");
    const prop = p?.proposals.find((q) => q.recommended) ?? p?.proposals[0];
    const ded = prop?.deductions[0];
    const inv = prop?.allocations[0]?.invoiceNo ?? "INV-135";
    if (p && prop && ded) {
      const waitDays = daysAgo(p.date);
      const note =
        `${inr(p.amount)} is ${inr(p.amount + ded.amount)} less the ${inr(ded.amount)} credit note they mention. ` +
        `There's no credit note for it on record. If you record it as a deduction pending credit note, ${inv} closes and I'll add a task to raise it.`;
      out.push({
        live: p.state === "needs_review",
        model: {
          cardId: "bharat-glass-credit-note",
          slot: 2,
          eyebrow: `Payment · Deduction${waitDays > 0 ? ` · Waiting ${waitDays} ${plural(waitDays, "day")}` : ""}`,
          title: `Bharat Glass paid ${inr(p.amount)} after a ${inr(ded.amount)} credit note. You have no credit note on record.`,
          type: "Payment · deduction",
          primaryAction: "Review payment",
          primaryHref: `/payments/${p.txnId}`,
          secondaryAction: "See why",
          secondaryIsWhy: true,
          band: "call",
          conflict: p.conflict,
          variant: "default",
          valueAtStake: p.amount,
          amountLabel: inr(p.amount),
          meta: `${p.txnId} · ${dateDayMonth(p.date)} · ${p.narration}`,
          note,
          evidence: [
            { label: "Bank · BHARAT GLASS IND", href: `/payments/${p.txnId}` },
            { label: `Reply · ${r ? dateDayMonth(r.receivedAt) : "20 Dec"}`, href: r ? `/replies?filter=needs-review&id=${r.id}` : undefined },
            { label: `${inr(p.amount + ded.amount)} − ${inr(ded.amount)} = ${inr(p.amount)}`, href: `/payments/${p.txnId}` },
          ],
          evidenceRows: evidenceRowsFromPayment(p),
          why: `Shown because ${inr(p.amount)} arrived net of a ${inr(ded.amount)} credit note that isn't on record, and ${inv} can't close without your call.`,
          refs: [p.txnId, ...(r ? [r.id] : [])],
        },
      });
    }
  }

  // 3. Ganga TDS -----------------------------------------------------------
  {
    const p = byTxn("TXN90004");
    const r = byReply("R-19");
    const prop = p?.proposals.find((q) => q.recommended) ?? p?.proposals[0];
    const ded = prop?.deductions[0];
    const inv = prop?.allocations[0]?.invoiceNo ?? "INV-119";
    const invRec = byInvoice(inv);
    const gross = invRec?.amount ?? (ded && p ? p.amount + ded.amount : p?.amount ?? 0);
    const pct = invRec && ded ? Math.round((ded.amount / invRec.amount) * 100) : 2;
    if (p && prop && ded) {
      const waitDays = daysAgo(p.date);
      const note = `${inr(p.amount)} is exactly ${inr(gross)} less ${pct}% TDS of ${inr(ded.amount)}, and their reply says so. If you accept it, ${inv} closes in full and I track ${inr(ded.amount)} as TDS receivable.`;
      out.push({
        live: p.state === "needs_review",
        model: {
          cardId: "ganga-tds",
          slot: 3,
          eyebrow: `Payment · Deduction${waitDays > 0 ? ` · Waiting ${waitDays} ${plural(waitDays, "day")}` : ""}`,
          title: `Accept ${inr(ded.amount)} TDS deduction on Ganga Fertilisers' ${inr(p.amount)}?`,
          type: "Payment · deduction",
          primaryAction: "Review payment",
          primaryHref: `/payments/${p.txnId}`,
          secondaryAction: "See why",
          secondaryIsWhy: true,
          band: "call",
          variant: "default",
          valueAtStake: p.amount,
          amountLabel: inr(p.amount),
          meta: `${p.txnId} · ${dateDayMonth(p.date)} · ${p.narration}`,
          note,
          evidence: [
            { label: "Bank · GANGA FERTILISERS", href: `/payments/${p.txnId}` },
            { label: `Reply · ${r ? dateDayMonth(r.receivedAt) : "15 Dec"}`, href: r ? `/replies?filter=needs-review&id=${r.id}` : undefined },
            { label: `${inr(p.amount)} + ${inr(ded.amount)} TDS = ${inr(gross)}`, href: `/payments/${p.txnId}` },
          ],
          evidenceRows: evidenceRowsFromPayment(p),
          why: `Shown because ${inr(p.amount)} is ${inr(ded.amount)} short of ${inv} and accepting TDS changes how the invoice closes.`,
          refs: [p.txnId, ...(r ? [r.id] : [])],
        },
      });
    }
  }

  // 4. Indus conflict ------------------------------------------------------
  {
    const p = byTxn("TXN90024");
    const r = byReply("R-23");
    if (p && r) {
      const inv = r.invoiceNos[0] ?? "INV-123";
      const revised = Math.round(p.amount - (typeof r.reading.amountDisputed === "number" ? r.reading.amountDisputed : 0));
      const note =
        `${p.txnId} paid the full ${inr(p.amount)} on ${dateDayMonth(p.date)}. The same day's email asks for a revised invoice of ${inr(revised)} for 460 of 500 units. ` +
        `I think the payment settles ${inv} in full, but the dispute is yours to close.`;
      out.push({
        live: p.state === "needs_review" || r.state === "needs_review",
        model: {
          cardId: "indus-conflict",
          slot: 4,
          eyebrow: "Conflict · Reply + payment",
          title: `Indus Pharma paid ${inr(p.amount)} in full after asking you to reduce ${inv} for short shipment. Close the dispute or hold it?`,
          type: "Conflict · reply + payment",
          primaryAction: "Open reply",
          primaryHref: `/replies?filter=needs-review&id=${r.id}`,
          secondaryAction: "Keep dispute open",
          secondaryHref: `/replies?filter=needs-review&id=${r.id}`,
          band: "call",
          conflict: true,
          variant: "conflict",
          valueAtStake: p.amount,
          amountLabel: inr(p.amount),
          meta: `${p.txnId} · ${dateDayMonth(p.date)}`,
          note,
          evidence: [
            { label: "Bank · INDUS PHARMA DIST", href: `/payments/${p.txnId}` },
            { label: `Reply · ${dateDayMonth(r.receivedAt)}`, href: `/replies?filter=needs-review&id=${r.id}` },
            { label: `${inr(p.amount)} = ${inv}`, href: `/payments/${p.txnId}` },
          ],
          evidenceRows: evidenceRowsFromPayment(p),
          why: "Shown because a payment and a dispute about the same invoice arrived on the same day and they point different ways.",
          refs: [p.txnId, r.id],
        },
      });
    }
  }

  // 5. Mehta broken promise ------------------------------------------------
  {
    const pr = byPromise("P6");
    const r = byReply("R-10");
    if (pr) {
      const inv = pr.invoiceNos[0] ?? "INV-108";
      const late = pr.brokenDays ?? (pr.promisedFor ? daysBetween(pr.promisedFor, NOW_DATE) : 0);
      out.push({
        live: pr.status === "broken",
        model: {
          cardId: "mehta-broken-promise",
          slot: 5,
          eyebrow: `Broken promise · ${late} ${plural(late, "day")} late`,
          title: `Mehta Logistics promised ${inr(pr.amount)} by ${pr.promisedFor ? dateDayMonth(pr.promisedFor) : "15 Dec"}. It hasn't arrived, and Priya is out until 2 Jan.`,
          type: "Broken promise",
          primaryAction: "Review draft nudge",
          primaryHref: `/invoices/${inv}`,
          secondaryAction: "Wait until 2 Jan",
          secondaryHref: `/invoices/${inv}`,
          band: "call",
          variant: "broken-promise",
          valueAtStake: pr.amount,
          amountLabel: inr(pr.amount),
          meta: `${inv} · ${pr.id} · ${late} days late`,
          note: "Priya is out of office until 2 Jan. I've drafted a short nudge to their finance team. You can send it today or wait until she's back.",
          evidence: [
            { label: "Call · 4 Dec · Priya Mehta", href: `/invoices/${inv}` },
            { label: `Promise · ${pr.promisedFor ? dateDayMonth(pr.promisedFor) : "15 Dec"}`, href: `/invoices/${inv}` },
            { label: `Reply · ${r ? dateDayMonth(r.receivedAt) : "21 Dec"} · out of office`, href: r ? `/replies?filter=needs-review&id=${r.id}` : undefined },
          ],
          evidenceRows: [
            { signal: "Promise", finding: `${inr(pr.amount)} by ${pr.promisedFor ? dateDayMonth(pr.promisedFor) : "15 Dec"} (call with Priya, 4 Dec)`, strength: "Strong" },
            ...(r ? [{ signal: "Reply", finding: `Out of office until 2 Jan 2027 (${r.id}, ${dateDayMonth(r.receivedAt)})`, strength: "Medium" }] : []),
          ],
          why: `Shown because a firm promise is ${late} days late and the contact is out of office until 2 Jan.`,
          refs: [pr.id, ...(r ? [r.id] : [])],
        },
      });
    }
  }

  // 6. Konkan "Ok" ---------------------------------------------------------
  {
    const r = byReply("R-27");
    if (r) {
      const invNo = r.invoiceNos[0] ?? "INV-127";
      const inv = byInvoice(invNo);
      const options = r.reading.options ?? [];
      out.push({
        live: r.state === "needs_review",
        model: {
          cardId: "konkan-ok",
          slot: 6,
          eyebrow: "Reply · Not sure",
          title: "Konkan Seafoods replied 'Ok' to our follow-up on INV-127. I'm not sure what they meant.",
          type: "Reply · Not sure",
          primaryAction: "Choose interpretation",
          primaryHref: `/replies?filter=needs-review&id=${r.id}`,
          secondaryAction: "Ask the customer",
          secondaryHref: `/replies?filter=needs-review&id=${r.id}`,
          band: "unsure",
          variant: "not-sure",
          valueAtStake: null,
          amountLabel: inv ? inr(inv.amount) : "—",
          meta: `${invNo} · Reply ${r.id} · ${dateDayMonth(r.receivedAt)}`,
          note: "I don't know if 'Ok' means they'll pay or just that they read it. Here's what I think it could be.",
          evidence: [
            { label: `Reply · ${dateDayMonth(r.receivedAt)} · "Ok"`, href: `/replies?filter=needs-review&id=${r.id}` },
            { label: `${invNo} · ${inv ? inr(inv.amount) : "—"}`, href: `/invoices/${invNo}` },
          ],
          evidenceRows: [
            { signal: "Reply", finding: `${r.id}: "${r.body}" (${dateDayMonth(r.receivedAt)})`, strength: "Unclear" },
            ...(inv ? [{ signal: "Invoice", finding: `${invNo} is ${inr(inv.amount)} and past due`, strength: "Strong" }] : []),
          ],
          why: "Shown because I couldn't read the reply with confidence and it affects INV-127.",
          refs: [r.id],
          radios: options.map((o) => ({ id: o.id, label: o.label, reason: o.consequence, recommended: o.recommended })),
        },
      });
    }
  }

  return out;
}

/** The six Decide-now cards and four Also-waiting groups for the current state. */
export function todayQueue(state: WorkspaceData): TodayQueue {
  const snoozed = new Set(state.snoozed);
  const candidates = buildCandidateCards(state);
  const cards = candidates.filter((c) => c.live && !snoozed.has(c.model.cardId)).map((c) => c.model);

  // Payments already featured by a money card are not repeated in "more payments".
  const featured = new Set<string>(PAYMENT_CARD_TXNS);
  const review = state.payments.filter((p) => p.state === "needs_review");
  const morePayments = review.filter((p) => !featured.has(p.txnId));

  const unidentified = openUnidentified(state);

  const disputeReplies = state.replies.filter(
    (r) => r.state === "needs_review" && (r.intent === "dispute" || r.intent === "request"),
  );
  const disputeCount = disputeReplies.filter((r) => r.intent === "dispute").length;
  const requestCount = disputeReplies.filter((r) => r.intent === "request").length;
  const extensions = disputeReplies.filter((r) => r.intent === "request" && r.reading.requestType === "extension_request");

  const awaiting = state.sequences.activeRuns.filter((r) => r.status === "awaiting_approval");

  const groups: AlsoWaitingGroup[] = [];

  if (morePayments.length > 0) {
    const total = sum(morePayments.map((p) => p.amount));
    groups.push({
      id: "more_payments",
      label: `${morePayments.length} more ${plural(morePayments.length, "payment")} to review · ${inr(total)}`,
      count: morePayments.length,
      total,
      items: morePayments.map((p) => p.txnId),
      itemLabels: morePayments.map((p) => `${p.txnId} · ${inr(p.amount)} · ${p.proposedCustomerId ? customerName(state, p.proposedCustomerId) : "Unidentified"}`),
      href: "/payments",
      icon: "banknote",
    });
  }

  if (unidentified.length > 0) {
    const total = sum(unidentified.map((p) => p.amount));
    groups.push({
      id: "unidentified_credits",
      label: `${unidentified.length} unidentified ${plural(unidentified.length, "credit")} · ${inr(total)}`,
      count: unidentified.length,
      total,
      items: unidentified.map((p) => p.txnId),
      itemLabels: unidentified.map((p) => `${p.txnId} · ${inr(p.amount)} · ${p.narration}`),
      href: "/payments?tab=unidentified",
      icon: "help",
    });
  }

  if (disputeReplies.length > 0) {
    const ext = extensions.length
      ? `, including ${extensions.length} extension ${plural(extensions.length, "request")} — ${extensions
          .map((r) => `${r.customerName.split(" ")[0]}, ${r.invoiceNos[0] ?? ""}`.trim())
          .join(", ")}`
      : "";
    groups.push({
      id: "disputes_and_requests",
      label: `${disputeReplies.length} disputes and requests (${disputeCount} ${plural(disputeCount, "dispute")}, ${requestCount} ${plural(requestCount, "request")}${ext})`,
      count: disputeReplies.length,
      items: disputeReplies.map((r) => r.id),
      itemLabels: disputeReplies.map(
        (r) => `${r.id} · ${r.customerName} · ${r.invoiceNos.join(", ")} · ${r.intentLabel}`,
      ),
      href: "/replies",
      icon: "message",
    });
  }

  if (awaiting.length > 0) {
    groups.push({
      id: "final_notice_drafts",
      label: `${awaiting.length} follow-up ${plural(awaiting.length, "draft")} awaiting your OK (final notices)`,
      count: awaiting.length,
      items: awaiting.map((r) => r.invoiceNo),
      itemLabels: awaiting.map((r) => `${r.invoiceNo} · ${customerName(state, r.customerId)} · due ${dateShort(r.approvalDueDate ?? r.nextSendDate)}`),
      href: "/followups",
      icon: "send",
    });
  }

  const cardCount = cards.length;
  const totalAtStake = sum(cards.map((c) => c.valueAtStake ?? 0));
  const followupsHandled = state.activity.filter((e) => e.type === "followup_sent").length;

  // "9 replies while you were away": replies received 19–21 Dec (the three days before today).
  const repliesHandled = state.replies.filter((r) => {
    const d = r.receivedAt.slice(0, 10);
    return d >= "2026-12-19" && d <= YESTERDAY_DATE;
  }).length;

  let headline: string;
  let allClear: TodayQueue["allClear"] = null;
  if (cardCount > 0) {
    const m = morePayments.length;
    headline =
      `${cardCount} ${plural(cardCount, "thing")} ${cardCount === 1 ? "needs" : "need"} you today; ` +
      `${m} more ${plural(m, "payment")} ${m === 1 ? "is" : "are"} waiting when you have a minute. ` +
      `I've handled ${followupsHandled} follow-ups and ${repliesHandled} replies while you were away.`;
  } else {
    const activeFollowups = state.sequences.activeRuns.filter((r) => isLiveRun(r) && runStatus(r) !== "paused").length;
    const pausedFollowups = SEED_META.followupInFlight.paused;
    const openPromises = state.promises.filter((p) => p.status === "active").length;
    allClear = { activeFollowups, pausedFollowups, openPromises };
    headline = `Nothing needs you right now. I'm watching ${activeFollowups} active follow-ups, ${pausedFollowups} paused ones and ${openPromises} open promises.`;
  }

  const totalLabel =
    cardCount > 0
      ? `${cardCount} ${plural(cardCount, "thing")} ${cardCount === 1 ? "needs" : "need"} you today, worth ${inr(totalAtStake)} in payments and promises`
      : "Nothing needs you today";

  return {
    cards,
    groups,
    cardCount,
    totalAtStake,
    totalLabel,
    headline,
    followsUpHandled: followupsHandled,
    repliesHandled,
    morePaymentsCount: morePayments.length,
    allClear,
  };
}

// ---------------------------------------------------------------------------
// Sidebar badges and Handled log
// ---------------------------------------------------------------------------

export interface SidebarBadges {
  replies: number;
  payments: number;
  memory: number;
}

export function sidebarBadges(state: WorkspaceData): SidebarBadges {
  return {
    replies: state.replies.filter((r) => r.state === "needs_review").length,
    payments: state.payments.filter((p) => p.state === "needs_review").length,
    memory: state.suggestions.length,
  };
}

export interface HandledSummary {
  followups: number;
  paymentsApplied: number;
  repliesRecorded: number;
  rulesLearned: number;
  suggestions: number;
  total: number;
}

export interface HandledLog {
  summary: HandledSummary;
  summaryLine: string;
  events: ActivityEvent[]; // newest first
  sessionPaymentTxns: string[];
}

function isReversal(e: ActivityEvent): boolean {
  return e.type === "payment_applied" && e.text.startsWith("Reversed");
}

export function handledLog(state: WorkspaceData): HandledLog {
  const events = state.activity
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      if (a.e.at !== b.e.at) return a.e.at < b.e.at ? 1 : -1;
      return b.i - a.i;
    })
    .map((x) => x.e);

  const real = events.filter((e) => !isReversal(e));
  const summary: HandledSummary = {
    followups: real.filter((e) => e.type === "followup_sent").length,
    paymentsApplied: real.filter((e) => e.type === "payment_applied").length,
    repliesRecorded: real.filter((e) => e.type === "reply_recorded").length,
    rulesLearned: real.filter((e) => e.type === "rule_learned").length,
    suggestions: real.filter((e) => e.type === "suggestion_raised").length,
    total: real.length,
  };
  const summaryLine =
    `${summary.followups} follow-ups · ${summary.paymentsApplied} payments applied · ` +
    `${summary.repliesRecorded} replies recorded · ${summary.rulesLearned} ${plural(summary.rulesLearned, "rule")} learned · ` +
    `${summary.suggestions} ${plural(summary.suggestions, "suggestion")}`;

  const sessionPaymentTxns = real
    .filter((e) => e.type === "payment_applied" && e.actor === "meera" && e.refs.txnId)
    .map((e) => e.refs.txnId as string);

  return { summary, summaryLine, events, sessionPaymentTxns };
}

/** Session activity events (not from the seed) get an Undo where reversible. */
export function isSeedActivity(e: ActivityEvent): boolean {
  return /^A-(\d+)$/.test(e.id) && Number(e.id.slice(2)) <= 32;
}

// ---------------------------------------------------------------------------
// Payments tabs, ledger, invoice detail and customer position
// ---------------------------------------------------------------------------

export interface PaymentTabSummary {
  count: number;
  total: number;
}

export interface PaymentTabCounts {
  needs_review: PaymentTabSummary;
  applied: PaymentTabSummary;
  unidentified: PaymentTabSummary;
  all: PaymentTabSummary;
}

/** Counts and totals shown on the Payments tabs. Excluded receipts leave Unidentified but stay in All. */
export function paymentTabCounts(state: WorkspaceData): PaymentTabCounts {
  const review = state.payments.filter((p) => p.state === "needs_review");
  const applied = state.payments.filter((p) => p.state === "applied");
  const unidentified = openUnidentified(state);
  const summary = (list: Payment[]): PaymentTabSummary => ({ count: list.length, total: sum(list.map((p) => p.amount)) });
  return {
    needs_review: summary(review),
    applied: summary(applied),
    unidentified: summary(unidentified),
    all: summary(state.payments),
  };
}

export interface InvoiceRow {
  invoice: Invoice;
  totals: InvoiceTotals;
  flags: InvoiceFlag[];
  /** Days past due, 0 when not overdue or already paid. */
  overdueDays: number;
}

export function invoiceRow(state: WorkspaceData, invoice: Invoice): InvoiceRow {
  const totals = invoiceTotals(invoice, state.payments);
  const closed = totals.status === "paid" || totals.status === "paid_with_deduction";
  return {
    invoice,
    totals,
    flags: invoiceFlags(invoice, state),
    overdueDays: closed ? 0 : Math.max(0, daysBetween(invoice.dueDate, NOW_DATE)),
  };
}

export function dueText(row: Pick<InvoiceRow, "invoice" | "totals" | "overdueDays">): string {
  const closed = row.totals.status === "paid" || row.totals.status === "paid_with_deduction";
  if (closed) return dateShort(row.invoice.dueDate);
  if (row.overdueDays > 0) return `${row.overdueDays} ${plural(row.overdueDays, "day")} overdue`;
  if (row.overdueDays === 0) return "Due today";
  return `Due in ${-row.overdueDays} ${plural(-row.overdueDays, "day")}`;
}

/** Rules whose scope applies to a customer (all customers, or scoped to them or their contacts). */
export function rulesForCustomer(state: Pick<WorkspaceData, "rules">, customerId: string): Rule[] {
  return state.rules.filter(
    (r) => r.scope.type === "all" || r.scope.customerId === customerId,
  );
}

export interface AdvanceRecord {
  txnId: string;
  at: string;
  amount: number;
}

export interface CustomerPosition {
  customer: Customer;
  invoices: InvoiceRow[];
  openInvoices: InvoiceRow[];
  closedInvoices: InvoiceRow[];
  totalOutstanding: number;
  totalInvoiced: number;
  promises: PromiseRecord[];
  activePromises: PromiseRecord[];
  rules: Rule[];
  payments: Payment[];
  advances: AdvanceRecord[];
  replies: Reply[];
  tasks: TaskRecord[];
  repliesNeedingReview: number;
}

export function customerPosition(state: WorkspaceData, slug: string): CustomerPosition | null {
  const customer = state.customers.find((c) => c.id === slug);
  if (!customer) return null;
  const invoices = state.invoices.filter((i) => i.customerId === slug).map((i) => invoiceRow(state, i));
  const openInvoices = invoices.filter((r) => r.totals.outstanding > 0 || (r.totals.status !== "paid" && r.totals.status !== "paid_with_deduction"));
  const closedInvoices = invoices.filter((r) => !openInvoices.includes(r));
  const invoiceNos = new Set(invoices.map((r) => r.invoice.invoiceNo));

  const touchesCustomer = (p: Payment): boolean => {
    if (p.proposedCustomerId === slug) return true;
    if (p.state === "applied" && p.applied) {
      return [...p.applied.allocations, ...p.applied.deductions].some((a) => invoiceNos.has(a.invoiceNo));
    }
    return false;
  };

  const payments = state.payments.filter(touchesCustomer).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.txnId < b.txnId ? 1 : -1));
  const advances: AdvanceRecord[] = state.payments
    .filter((p) => p.state === "applied" && p.applied && p.applied.advance > 0 && p.proposedCustomerId === slug)
    .map((p) => ({ txnId: p.txnId, at: p.applied!.at, amount: p.applied!.advance }));

  const promises = state.promises.filter((p) => p.customerId === slug);
  const replies = state.replies.filter((r) => r.customerId === slug);
  const tasks = (state.tasks ?? []).filter((t) => invoiceNos.has(t.invoiceNo));

  const totalOutstanding = invoices.reduce((a, r) => a + r.totals.outstanding, 0);
  const totalInvoiced = invoices.reduce((a, r) => a + r.invoice.amount, 0);

  return {
    customer,
    invoices,
    openInvoices,
    closedInvoices,
    totalOutstanding,
    totalInvoiced,
    promises,
    activePromises: promises.filter((p) => p.status === "active" || p.status === "likely" || p.status === "at_risk"),
    rules: rulesForCustomer(state, slug),
    payments,
    advances,
    replies,
    tasks,
    repliesNeedingReview: replies.filter((r) => r.state === "needs_review").length,
  };
}

export interface DerivedSequence {
  state: string;
  label: string;
  detail: string;
  ended: boolean;
}

/** Derive the follow-up state of one invoice (seed active runs first, then the §5.4 priority). */
export function sequenceForInvoice(state: WorkspaceData, invoice: Invoice, flags: InvoiceFlag[]): DerivedSequence {
  const totals = invoiceTotals(invoice, state.payments);
  if (totals.status === "paid" || totals.status === "paid_with_deduction") {
    return { state: "ended", label: "Ended — paid", detail: "No further follow-ups. The sequence ends as Paid.", ended: true };
  }
  const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoice.invoiceNo);
  if (run) {
    const status = run.status as string;
    if (status === "awaiting_approval") {
      return {
        state: "awaiting_approval",
        label: "Awaiting your OK",
        detail: `${run.nextStepName} awaiting your OK (${run.approvalDueDate ? dateShort(run.approvalDueDate) : dateShort(run.nextSendDate)}).`,
        ended: false,
      };
    }
    if (status === "completed") {
      return {
        state: "completed",
        label: `${run.nextStepName} sent`,
        detail: `${run.nextStepName} was sent. Waiting for a reply or payment.`,
        ended: true,
      };
    }
    if (status === "paused") {
      return {
        state: "run_paused",
        label: "Paused — by you",
        detail: `${run.nextStepName} on hold. Resume when you're ready.`,
        ended: false,
      };
    }
    if (status === "stopped") {
      return {
        state: "stopped",
        label: "Stopped — by you",
        detail: "You stopped this sequence. Nothing more will be sent.",
        ended: false,
      };
    }
    return {
      state: "on_track",
      label: "On track",
      detail: `${run.nextStepName} scheduled for ${dateShort(run.nextSendDate)}.`,
      ended: false,
    };
  }
  const has = (id: string) => flags.some((f) => f.id === id);
  const replies = state.replies.filter((r) => r.invoiceNos.includes(invoice.invoiceNo));
  const promised = state.promises.find(
    (p) => p.status === "active" && p.firmness === "firm" && p.promisedFor !== null && p.promisedFor > NOW_DATE && p.invoiceNos.includes(invoice.invoiceNo),
  );
  if (has("do_not_email")) {
    return { state: "stopped", label: "Stopped — do not email", detail: "Contact asked not to be emailed. Use phone only.", ended: false };
  }
  if (has("disputed") || has("likely_settled_dispute")) {
    const r = replies.find((x) => x.intent === "dispute" && (x.state === "needs_review" || isDisputeActive(x)));
    const detail = r
      ? isDisputeKeptOpen(r)
        ? `Paused while ${r.id} (dispute) stays open for a credit note — you kept it open.`
        : `Paused while ${r.id} (dispute) is open.`
      : "Paused while a dispute is open.";
    return { state: "paused_dispute", label: "Paused — dispute", detail, ended: false };
  }
  if (has("stop_requested")) {
    return { state: "paused_stop", label: "Paused — stop request", detail: "Paused while a stop request awaits your decision.", ended: false };
  }
  // An out-of-office reply pauses even when another reply (e.g. an acknowledgement) is still open in the same thread.
  const ooo = replies.find((r) => r.state === "needs_review" && r.intent === "out_of_office");
  if (ooo) {
    const until = typeof ooo.reading.until === "string" ? ` until ${dateFull(ooo.reading.until)}` : "";
    return { state: "paused_ooo", label: "Paused — out of office", detail: `Paused — contact is out of office${until}.`, ended: false };
  }
  if (has("payment_claimed")) {
    return { state: "paused_claimed", label: "Paused — payment claimed", detail: "Customer says already paid; no matching credit yet.", ended: false };
  }
  if (has("payment_in_review")) {
    return { state: "paused_payment_review", label: "Paused — payment in review", detail: "Paused while a matching payment is in review.", ended: false };
  }
  const extension = replies.find(
    (r) => r.state === "needs_review" && r.intent === "request" && r.reading.requestType === "extension_request",
  );
  if (extension) {
    const to = typeof extension.reading.proposedNewDate === "string" ? ` to ${dateFull(extension.reading.proposedNewDate)}` : "";
    return { state: "paused_extension", label: "Paused — extension request", detail: `Extension requested${to} — awaiting your decision.`, ended: false };
  }
  const unclearReply = replies.find((r) => r.state === "needs_review" && r.intent === "unclear");
  if (unclearReply) {
    return { state: "paused_unclear", label: "Paused — reply needs interpretation", detail: `Paused while ${unclearReply.id} needs your reading.`, ended: false };
  }
  if (state.promises.some((p) => p.status === "likely" && p.invoiceNos.includes(invoice.invoiceNo))) {
    return { state: "paused_vague_promise", label: "Paused — vague promise", detail: "Holding until the vague promise date passes.", ended: false };
  }
  // A soft follow-up task (e.g. from Konkan's "Ok" reading) holds the invoice on that date.
  const softTask = (state.tasks ?? []).find(
    (t) => t.invoiceNo === invoice.invoiceNo && t.kind === "follow_up" && t.status === "open",
  );
  if (softTask) {
    return {
      state: "soft_follow_up",
      label: "Soft follow-up scheduled",
      detail: `${softTask.title} — due ${dateShort(softTask.dueOn)}.`,
      ended: false,
    };
  }
  if (promised) {
    return {
      state: "paused_promise",
      label: "Paused — promise",
      detail: `Paused while ${promised.id} runs (${inr(promised.amount)} promised by ${promised.promisedFor ? dateFull(promised.promisedFor) : "—"}).`,
      ended: false,
    };
  }
  return { state: "on_track", label: "On track", detail: "Eligible for the standard follow-up sequence.", ended: false };
}

// ---------------------------------------------------------------------------
// Follow-ups overview (Active runs, approvals, paused/stopped groups)
// ---------------------------------------------------------------------------

export interface FollowupRunRow {
  run: SequenceRun;
  invoiceNo: string;
  customerName: string;
  amount: number;
  overdueDays: number;
  status: "on_track" | "awaiting_approval" | "paused";
  statusLabel: string;
  stepSentLabel: string;
  nextStepName: string;
  nextDateLabel: string;
  note: string;
}

export interface FollowupPausedRow {
  invoiceNo: string;
  customerName: string;
  amount: number;
  outstanding: number;
  detail: string;
}

export interface FollowupPausedGroup {
  state: string;
  label: string;
  rows: FollowupPausedRow[];
}

export interface FollowupOverview {
  approvals: FollowupRunRow[];
  onTrack: FollowupRunRow[];
  pausedByUser: FollowupRunRow[];
  completed: FollowupRunRow[];
  stoppedByUser: FollowupRunRow[];
  activeCount: number;
  onTrackCount: number;
  awaitingCount: number;
  pausedGroups: FollowupPausedGroup[];
  pausedCount: number;
  stopped: FollowupPausedRow[];
  stoppedCount: number;
}

export function followupOverview(state: WorkspaceData): FollowupOverview {
  const approvals: FollowupRunRow[] = [];
  const onTrack: FollowupRunRow[] = [];
  const pausedByUser: FollowupRunRow[] = [];
  const completed: FollowupRunRow[] = [];
  const stoppedByUser: FollowupRunRow[] = [];

  for (const run of state.sequences.activeRuns) {
    const inv = state.invoices.find((i) => i.invoiceNo === run.invoiceNo);
    if (!inv) continue;
    const totals = invoiceTotals(inv, state.payments);
    if (totals.status === "paid" || totals.status === "paid_with_deduction") continue;
    const status = runStatus(run);
    if (status === "stopped") continue;
    const lastSent = run.stepsSent[run.stepsSent.length - 1];
    const row: FollowupRunRow = {
      run,
      invoiceNo: run.invoiceNo,
      customerName: customerName(state, run.customerId),
      amount: inv.amount,
      overdueDays: Math.max(0, daysBetween(inv.dueDate, NOW_DATE)),
      status: status === "awaiting_approval" ? "awaiting_approval" : status === "paused" ? "paused" : "on_track",
      statusLabel:
        status === "awaiting_approval"
          ? "Waiting for your OK"
          : status === "paused"
            ? "Paused — by you"
            : "On track",
      stepSentLabel: lastSent ? `${lastSent.name} · ${dateShort(lastSent.sentAt)}` : "Nothing sent yet",
      nextStepName: run.nextStepName,
      nextDateLabel: dateShort(run.approvalDueDate ?? run.nextSendDate),
      note: run.note,
    };
    if (status === "awaiting_approval") approvals.push(row);
    else if (status === "paused") pausedByUser.push(row);
    else if (status === "completed") completed.push(row);
    else onTrack.push(row);
  }
  // Runs stopped by Meera are tracked separately so they don't show as active.
  for (const run of state.sequences.activeRuns) {
    if (runStatus(run) !== "stopped") continue;
    const inv = state.invoices.find((i) => i.invoiceNo === run.invoiceNo);
    if (!inv) continue;
    const totals = invoiceTotals(inv, state.payments);
    if (totals.status === "paid" || totals.status === "paid_with_deduction") continue;
    const lastSent = run.stepsSent[run.stepsSent.length - 1];
    stoppedByUser.push({
      run,
      invoiceNo: run.invoiceNo,
      customerName: customerName(state, run.customerId),
      amount: inv.amount,
      overdueDays: Math.max(0, daysBetween(inv.dueDate, NOW_DATE)),
      status: "paused",
      statusLabel: "Stopped — by you",
      stepSentLabel: lastSent ? `${lastSent.name} · ${dateShort(lastSent.sentAt)}` : "Nothing sent yet",
      nextStepName: run.nextStepName,
      nextDateLabel: "—",
      note: run.note,
    });
  }

  // Everything open that is not in a run derives its paused/stopped state from invoice flags.
  const runSet = new Set(state.sequences.activeRuns.map((r) => r.invoiceNo));
  const groups = new Map<string, FollowupPausedGroup>();
  const stopped: FollowupPausedRow[] = [];
  for (const inv of state.invoices) {
    if (runSet.has(inv.invoiceNo)) continue;
    const totals = invoiceTotals(inv, state.payments);
    if (totals.status === "paid" || totals.status === "paid_with_deduction") continue;
    const flags = invoiceFlags(inv, state);
    const seq = sequenceForInvoice(state, inv, flags);
    if (seq.state === "stopped") {
      stopped.push({
        invoiceNo: inv.invoiceNo,
        customerName: customerName(state, inv.customerId),
        amount: inv.amount,
        outstanding: totals.outstanding,
        detail: seq.detail,
      });
      continue;
    }
    if (!seq.state.startsWith("paused")) continue;
    const group = groups.get(seq.state) ?? { state: seq.state, label: seq.label, rows: [] };
    group.rows.push({
      invoiceNo: inv.invoiceNo,
      customerName: customerName(state, inv.customerId),
      amount: inv.amount,
      outstanding: totals.outstanding,
      detail: seq.detail,
    });
    groups.set(seq.state, group);
  }
  const pausedGroups = [...groups.values()].sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label));
  const pausedCount = pausedGroups.reduce((n, g) => n + g.rows.length, 0);

  const activeCount = approvals.length + onTrack.length + pausedByUser.length;
  return {
    approvals,
    onTrack,
    pausedByUser,
    completed,
    stoppedByUser,
    activeCount,
    onTrackCount: onTrack.length,
    awaitingCount: approvals.length,
    pausedGroups,
    pausedCount,
    stopped,
    stoppedCount: stopped.length,
  };
}

export interface InvoiceTimelineEvent {
  id: string;
  at: string;
  actor: "procwing" | "meera" | "customer";
  kind: "reply" | "payment" | "promise" | "activity" | "sequence";
  text: string;
  linkLabel?: string;
  linkHref?: string;
}

export interface InvoiceDetail {
  invoice: Invoice;
  totals: InvoiceTotals;
  flags: InvoiceFlag[];
  overdueDays: number;
  customer: Customer | undefined;
  events: InvoiceTimelineEvent[];
  upcoming: { id: string; text: string; meta?: string }[];
  replies: Reply[];
  promises: PromiseRecord[];
  payments: Payment[];
  sequence: DerivedSequence;
  tasks: TaskRecord[];
}

function promiseStatusLabel(p: PromiseRecord): string {
  switch (p.status) {
    case "active":
      return "active";
    case "likely":
      return "likely, vague";
    case "at_risk":
      return "at risk, conditional";
    case "received":
      return "marked received, awaiting allocation";
    case "kept":
      return "kept";
    case "kept_early":
      return "kept early";
    case "kept_late":
      return "kept late";
    case "broken":
      return `broken${p.brokenDays ? `, ${p.brokenDays} days late` : ""}`;
    default:
      return p.status;
  }
}

export function invoiceDetail(state: WorkspaceData, invoiceNo: string): InvoiceDetail | null {
  const invoice = state.invoices.find((i) => i.invoiceNo === invoiceNo);
  if (!invoice) return null;
  const totals = invoiceTotals(invoice, state.payments);
  const flags = invoiceFlags(invoice, state);
  const closed = totals.status === "paid" || totals.status === "paid_with_deduction";
  const overdueDays = closed ? 0 : Math.max(0, daysBetween(invoice.dueDate, NOW_DATE));
  const customer = state.customers.find((c) => c.id === invoice.customerId);
  const sequence = sequenceForInvoice(state, invoice, flags);

  const replies = state.replies
    .filter((r) => r.invoiceNos.includes(invoiceNo))
    .sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1));
  const promises = state.promises.filter((p) => p.invoiceNos.includes(invoiceNo));
  const payments = state.payments.filter((p) => {
    const list = p.state === "applied" && p.applied ? p.applied.allocations : p.state === "needs_review" ? (p.proposals.find((q) => q.recommended) ?? p.proposals[0])?.allocations ?? [] : [];
    return list.some((a) => a.invoiceNo === invoiceNo);
  });

  const events: InvoiceTimelineEvent[] = [];

  for (const r of replies) {
    events.push({
      id: `reply-${r.id}`,
      at: r.receivedAt,
      actor: "customer",
      kind: "reply",
      text: `Reply ${r.id} · ${r.intentLabel}: ${r.gist}${r.state !== "needs_review" ? ` (${resolutionSummary(r).toLowerCase()})` : ""}`,
      linkLabel: `Email · ${r.id}`,
      linkHref: `/replies?filter=${r.state === "needs_review" ? "needs-review" : "all"}&id=${r.id}`,
    });
  }

  for (const p of state.payments) {
    if (p.state === "applied" && p.applied) {
      const alloc = p.applied.allocations.find((a) => a.invoiceNo === invoiceNo);
      const deds = p.applied.deductions.filter((d) => d.invoiceNo === invoiceNo);
      if (!alloc && deds.length === 0) continue;
      const parts: string[] = [];
      if (alloc) parts.push(`${inr(alloc.amount)} cash`);
      for (const d of deds) parts.push(`${inr(d.amount)} ${d.label}`);
      events.push({
        id: `pay-${p.txnId}`,
        at: p.applied.at,
        actor: p.applied.by === "meera" ? "meera" : "procwing",
        kind: "payment",
        text: `${p.applied.by === "meera" ? "Recorded" : "Matched"} credit ${p.txnId} for ${inr(p.amount)}: ${parts.join(" + ")} on ${invoiceNo}.`,
        linkLabel: `Payment · ${p.txnId}`,
        linkHref: `/payments/${p.txnId}`,
      });
    } else if (p.state === "needs_review") {
      const prop = p.proposals.find((q) => q.recommended) ?? p.proposals[0];
      if (!prop) continue;
      const alloc = prop.allocations.find((a) => a.invoiceNo === invoiceNo);
      const deds = prop.deductions.filter((d) => d.invoiceNo === invoiceNo);
      if (!alloc && deds.length === 0) continue;
      const parts: string[] = [];
      if (alloc) parts.push(`${inr(alloc.amount)} cash`);
      for (const d of deds) parts.push(`${inr(d.amount)} ${d.label}`);
      events.push({
        id: `pay-review-${p.txnId}`,
        at: `${p.date}T12:00:00+05:30`,
        actor: "procwing",
        kind: "payment",
        text: `Credit ${p.txnId} for ${inr(p.amount)} is in review. I propose ${parts.join(" + ")} on ${invoiceNo}.`,
        linkLabel: `Payment · ${p.txnId}`,
        linkHref: `/payments/${p.txnId}`,
      });
    }
  }

  for (const pr of promises) {
    let at = `${pr.promisedFor ?? NOW_DATE}T09:30:00+05:30`;
    if (pr.source.type === "reply") {
      const replyId = pr.source.replyId;
      const r = state.replies.find((x) => x.id === replyId);
      if (r) at = r.receivedAt;
    } else if (pr.source.type === "call_log") {
      at = `${pr.source.date}T09:30:00+05:30`;
    }
    events.push({
      id: `promise-${pr.id}`,
      at,
      actor: "procwing",
      kind: "promise",
      text: `Promise ${pr.id}: ${inr(pr.amount)}${pr.promisedFor ? ` by ${dateFull(pr.promisedFor)}` : pr.weekOf ? ` (week of ${pr.weekOf})` : ""} — ${promiseStatusLabel(pr)}.${pr.note ? ` ${pr.note}` : ""}`,
    });
  }

  const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
  const runSentAts = new Set<string>();
  if (run) {
    for (const s of run.stepsSent) {
      runSentAts.add(s.sentAt);
      events.push({
        id: `seq-${invoiceNo}-${s.step}`,
        at: s.sentAt,
        actor: "procwing",
        kind: "sequence",
        text: `Sent ${s.name} (${state.playbook.name} v${run.version}).`,
      });
    }
  }

  for (const e of state.activity) {
    if (e.refs.invoiceNo !== invoiceNo) continue;
    if (e.type === "payment_applied") continue;
    // Seed reply_recorded events duplicate the reply timeline rows; session ones are new information.
    if (e.type === "reply_recorded" && isSeedActivity(e)) continue;
    if (e.type === "followup_sent" && runSentAts.has(e.at)) continue;
    events.push({
      id: `act-${e.id}`,
      at: e.at,
      actor: e.actor === "meera" ? "meera" : "procwing",
      kind: "activity",
      text: e.text,
      linkLabel: e.refs.ruleId ? `Rule ${e.refs.ruleId}` : e.refs.txnId ? e.refs.txnId : undefined,
      linkHref: e.refs.ruleId ? `/memory?highlight=${e.refs.ruleId}` : e.refs.txnId ? `/payments/${e.refs.txnId}` : undefined,
    });
  }

  // De-dupe by id and sort newest first.
  const seen = new Set<string>();
  const sorted = events
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.at === b.e.at ? b.i - a.i : a.e.at < b.e.at ? 1 : -1))
    .map((x) => x.e);

  const tasks = (state.tasks ?? []).filter((t) => t.invoiceNo === invoiceNo && t.status === "open");
  const upcoming: InvoiceDetail["upcoming"] = [];
  if (closed) {
    upcoming.push({ id: "closed", text: "No further follow-ups. The sequence ends as Paid." });
  } else {
    upcoming.push({ id: "sequence", text: sequence.detail, meta: sequence.label });
    for (const pr of promises) {
      if (pr.status === "active" && pr.promisedFor) {
        upcoming.push({
          id: `up-${pr.id}`,
          text: `${pr.id}: ${inr(pr.amount)} promised by ${dateFull(pr.promisedFor)}.`,
          meta: `Promised ${dateShort(pr.promisedFor)}`,
        });
      }
    }
  }
  for (const t of tasks) {
    upcoming.push({ id: `task-${t.id}`, text: t.title, meta: `Task due ${dateShort(t.dueOn)}` });
  }

  return { invoice, totals, flags, overdueDays, customer, events: sorted, upcoming, replies, promises, payments, sequence, tasks };
}

export { NOW_ISO };
