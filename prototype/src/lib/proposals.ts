/**
 * Pure helpers for the split allocator: proposal → editable draft → validated
 * payment input. No React, no store, no clock.
 *
 * Invariants (docs/data-notes.md §13.2):
 *   sum(allocations) + advance + unallocated == payment.amount
 *   cash + deductions on an invoice <= invoice outstanding
 * Deductions are non-cash credits settled on top of cash.
 */

import type { Allocation, Deduction, DeductionType, Payment, Proposal } from "@/data/types";
import { inr, plural } from "./format";

export type UnappliedMode = "unallocated" | "advance";

export interface AllocationDraft {
  /** Cash applied per invoice number. Missing or 0 means not applied. */
  amounts: Record<string, number>;
  /** Non-cash deductions, each tied to an invoice. */
  deductions: Deduction[];
  /**
   * What to do with cash not allocated to an invoice.
   * - "unallocated": stays as unallocated cash (blocks recording until 0).
   * - "advance": parks as an advance on the customer's account.
   */
  mode: UnappliedMode;
  /** The proposal chip currently selected (for "Auto-allocate"). */
  proposalId: string | null;
}

export interface DeductionTypeInfo {
  value: DeductionType;
  label: string;
  status: Deduction["status"];
  defaultNote: string;
}

export const DEDUCTION_TYPES: DeductionTypeInfo[] = [
  { value: "tds", label: "TDS", status: "approved_now", defaultNote: "TDS deducted" },
  { value: "credit_note", label: "Credit note", status: "pending_document", defaultNote: "Credit note pending" },
  { value: "short_payment", label: "Short payment or damage", status: "pending_document", defaultNote: "Short payment or damage" },
  { value: "bank_charge", label: "Bank charge", status: "approved_now", defaultNote: "Bank charge" },
  { value: "round_off", label: "Round-off", status: "approved_now", defaultNote: "Round-off" },
  { value: "other", label: "Other", status: "pending_document", defaultNote: "" },
];

export function deductionTypeLabel(type: DeductionType): string {
  return DEDUCTION_TYPES.find((d) => d.value === type)?.label ?? "Other";
}

export function deductionStatusLabel(d: Pick<Deduction, "type" | "status">): string {
  if (d.status === "approved_now") return "Approved now";
  if (d.type === "credit_note") return "Pending credit note";
  return "Pending document";
}

/** Short label for the allocation bar, without trailing qualifiers like "(2%)" or "(pending)". */
export function barDeductionLabel(label: string, type?: DeductionType): string {
  if (type) return deductionTypeLabel(type);
  const short = label.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return short || label;
}

export function recommendedProposal(payment: Payment): Proposal | undefined {
  return payment.proposals.find((p) => p.recommended) ?? payment.proposals[0];
}

export function draftFromProposal(proposal: Proposal): AllocationDraft {
  const amounts: Record<string, number> = {};
  for (const a of proposal.allocations) amounts[a.invoiceNo] = a.amount;
  return {
    amounts,
    deductions: proposal.deductions.map((d) => ({ ...d })),
    mode: proposal.advance > 0 ? "advance" : "unallocated",
    proposalId: proposal.id,
  };
}

export function emptyDraft(mode: UnappliedMode = "unallocated"): AllocationDraft {
  return { amounts: {}, deductions: [], mode, proposalId: null };
}

export interface DeductionLineModel {
  invoiceNo: string;
  label: string;
  amount: number;
  cash: number;
  settled: number;
}

export interface DraftValidation {
  total: number;
  allocated: number;
  advance: number;
  /** positive = cash still unallocated; negative = allocated more than the payment */
  unallocated: number;
  overBy: number;
  deductionsTotal: number;
  balanced: boolean;
  valid: boolean;
  balanceError: string | null;
  errors: string[];
  deductionLines: DeductionLineModel[];
}

/** Outstanding per invoice (from applied payments only) for the customer's open invoices. */
export function outstandingMap(openInvoices: { invoiceNo: string; outstanding: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of openInvoices) out[i.invoiceNo] = i.outstanding;
  return out;
}

export function draftCash(draft: AllocationDraft, invoiceNo?: string): number {
  if (invoiceNo) return Math.max(0, draft.amounts[invoiceNo] ?? 0);
  return Object.values(draft.amounts).reduce((a, b) => a + Math.max(0, b), 0);
}

export function draftDeductionsOn(draft: AllocationDraft, invoiceNo: string): number {
  return draft.deductions.filter((d) => d.invoiceNo === invoiceNo).reduce((a, d) => a + d.amount, 0);
}

/** Most cash an invoice row may take: its outstanding less any deductions already on it. */
export function maxCashFor(outstanding: number, draft: AllocationDraft, invoiceNo: string): number {
  return Math.max(0, Math.round(outstanding - draftDeductionsOn(draft, invoiceNo)));
}

/** Most a new deduction may take on an invoice: outstanding less cash and other deductions. */
export function maxDeductionFor(outstanding: number, draft: AllocationDraft, invoiceNo: string, excludeIndex = -1): number {
  const others = draft.deductions.reduce((a, d, i) => (d.invoiceNo === invoiceNo && i !== excludeIndex ? a + d.amount : a), 0);
  return Math.max(0, Math.round(outstanding - draftCash(draft, invoiceNo) - others));
}

export function validateDraft(payment: Payment, draft: AllocationDraft, outstanding: Record<string, number>): DraftValidation {
  const activeDeductions = draft.deductions.filter((d) => d.amount > 0);
  const allocated = Math.round(draftCash(draft));
  const advance = draft.mode === "advance" ? Math.max(0, payment.amount - allocated) : 0;
  const unallocated = payment.amount - allocated - advance;
  const overBy = Math.max(0, -unallocated);
  const deductionsTotal = activeDeductions.reduce((a, d) => a + d.amount, 0);

  const errors: string[] = [];
  const invoiceNos = Array.from(new Set([...Object.keys(draft.amounts), ...activeDeductions.map((d) => d.invoiceNo)]));
  for (const no of invoiceNos) {
    const cash = Math.max(0, draft.amounts[no] ?? 0);
    const deds = draftDeductionsOn(draft, no);
    if (cash + deds === 0) continue;
    const out = outstanding[no];
    if (out === undefined) {
      errors.push(`${no} is not an open invoice for this customer.`);
    } else if (cash > out) {
      errors.push(`${no} has only ${inr(out)} outstanding.`);
    } else if (cash + deds > out) {
      errors.push(`${inr(cash + deds - out)} more than the ${inr(out - cash)} left after cash on ${no}.`);
    }
  }

  const balanceError = overBy > 0 ? `${inr(overBy)} more than the payment` : null;
  const whole = Object.values(draft.amounts).every((n) => Number.isInteger(n)) && draft.deductions.every((d) => Number.isInteger(d.amount));
  const balanced = overBy === 0 && unallocated === 0;
  const valid = balanced && errors.length === 0 && whole;

  const deductionLines: DeductionLineModel[] = [];
  const byInvoice = new Map<string, DeductionLineModel>();
  for (const d of activeDeductions) {
    let line = byInvoice.get(d.invoiceNo);
    if (!line) {
      const cash = Math.max(0, draft.amounts[d.invoiceNo] ?? 0);
      line = { invoiceNo: d.invoiceNo, label: barDeductionLabel(d.label, d.type), amount: d.amount, cash, settled: cash + d.amount };
      byInvoice.set(d.invoiceNo, line);
      deductionLines.push(line);
    } else {
      line.amount += d.amount;
      line.settled += d.amount;
      line.label = "deductions";
    }
  }

  return {
    total: payment.amount,
    allocated,
    advance,
    unallocated,
    overBy,
    deductionsTotal,
    balanced,
    valid,
    balanceError,
    errors,
    deductionLines,
  };
}

/** Convert the editable draft to the payment input the store records. */
export function draftToInput(
  payment: Payment,
  draft: AllocationDraft,
  outstanding: Record<string, number>,
): { allocations: Allocation[]; deductions: Deduction[]; advance: number } {
  const allocations: Allocation[] = [];
  for (const [invoiceNo, raw] of Object.entries(draft.amounts)) {
    const amount = Math.round(raw);
    if (amount <= 0) continue;
    const out = outstanding[invoiceNo];
    const settled = amount + draftDeductionsOn(draft, invoiceNo);
    const type: Allocation["type"] = out !== undefined && settled >= out ? "settlement" : "partial";
    allocations.push({ invoiceNo, amount, type });
  }
  allocations.sort((a, b) => (a.invoiceNo < b.invoiceNo ? -1 : 1));
  const deductions = draft.deductions
    .filter((d) => d.amount > 0)
    .map((d) => ({ ...d, amount: Math.round(d.amount), note: d.note.trim() || deductionTypeLabel(d.type) }));
  const allocated = allocations.reduce((a, x) => a + x.amount, 0);
  const advance = draft.mode === "advance" ? Math.max(0, payment.amount - allocated) : 0;
  return { allocations, deductions, advance };
}

/** Human sentence for a proposal chip's one-line consequence. */
export function proposalChipTitle(p: Proposal): string {
  return p.recommended ? `${p.label} (recommended)` : p.label;
}

export function closedCount(input: ReturnType<typeof draftToInput>): number {
  const byInv = new Map<string, number>();
  for (const a of input.allocations) byInv.set(a.invoiceNo, (byInv.get(a.invoiceNo) ?? 0) + a.amount);
  for (const d of input.deductions) byInv.set(d.invoiceNo, (byInv.get(d.invoiceNo) ?? 0) + d.amount);
  let n = 0;
  for (const a of input.allocations) {
    if (a.type === "settlement") n += 1;
  }
  return n;
}

export function draftSummaryLine(allocated: number, deductionCount: number): string {
  return `${inr(allocated)} allocated${deductionCount > 0 ? ` · ${deductionCount} ${plural(deductionCount, "deduction")}` : ""}`;
}

export { inr };
