/**
 * Pure helpers for the Replies inbox: filter definitions, resolution records
 * (the seed type narrows `resolution` to closed_by_match, so session
 * resolutions are read through ReplyResolutionRecord) and conflict lookups.
 * Nothing here touches React, storage or the clock.
 */

import type { ActivityEvent, Customer, Payment, Reply } from "@/data/types";

export type ReplyFilterId =
  | "all"
  | "needs-review"
  | "promises"
  | "disputes"
  | "already-paid"
  | "requests"
  | "unclear"
  | "auto"
  | "stopped";

export const REPLY_FILTERS: { id: ReplyFilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "needs-review", label: "Needs review" },
  { id: "promises", label: "Promises" },
  { id: "disputes", label: "Disputes" },
  { id: "already-paid", label: "Already paid" },
  { id: "requests", label: "Requests" },
  { id: "unclear", label: "Unclear" },
  { id: "auto", label: "Auto-replies and OOO" },
  { id: "stopped", label: "Stopped" },
];

export type ReplyResolutionType =
  | "closed_by_match"
  | "promise"
  | "dispute"
  | "dispute_kept_open"
  | "claim"
  | "request"
  | "acknowledgement"
  | "not_a_human_reply"
  | "unclear"
  | "superseded";

export interface ReplyResolutionRecord {
  type: ReplyResolutionType | string;
  closedAt?: string;
  note?: string;
  /** Extra fields written by the store actions. */
  outcome?: string;
  txnId?: string;
  by?: "meera" | "procwing";
  auto?: boolean;
  paymentInReview?: boolean;
  chosenOptionId?: string;
  chosenLabel?: string;
  watchUntil?: string;
  contactEmail?: string;
  stop?: "do_not_email" | "keep_emailing";
  forDate?: string;
  [key: string]: unknown;
}

export function getResolution(reply: Reply): ReplyResolutionRecord | null {
  return (reply.resolution as unknown as ReplyResolutionRecord | null) ?? null;
}

export function isReplyOpen(reply: Reply): boolean {
  return reply.state === "needs_review";
}

/**
 * A dispute stays active while its reply sits in Needs review, or after Meera
 * records it as a dispute (and possibly keeps a conflict open for a credit note).
 */
export function isDisputeActive(reply: Reply): boolean {
  if (reply.intent !== "dispute") return false;
  if (reply.state === "needs_review") return true;
  const t = getResolution(reply)?.type;
  return t === "dispute" || t === "dispute_kept_open";
}

/** A conflict dispute that Meera explicitly kept open for a credit note. */
export function isDisputeKeptOpen(reply: Reply): boolean {
  return reply.intent === "dispute" && reply.state !== "needs_review" && getResolution(reply)?.type === "dispute_kept_open";
}

export function matchesReplyFilter(reply: Reply, filter: ReplyFilterId): boolean {
  switch (filter) {
    case "all":
      return true;
    case "needs-review":
      return reply.state === "needs_review";
    case "promises":
      return reply.intent === "promise";
    case "disputes":
      return reply.intent === "dispute";
    case "already-paid":
      return reply.intent === "already_paid";
    case "requests":
      return reply.intent === "request";
    case "unclear":
      return reply.intent === "unclear";
    case "auto":
      return reply.intent === "out_of_office" || reply.intent === "auto_reply";
    case "stopped":
      return reply.intent === "stop";
    default:
      return true;
  }
}

/** Search across customer, invoice numbers and words from the email. */
export function matchesReplyQuery(reply: Reply, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    reply.customerName,
    reply.customerId,
    reply.invoiceNos.join(" "),
    reply.subject,
    reply.body,
    reply.gist,
    reply.intentLabel,
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((part) => hay.includes(part));
}

export interface ReplyContact {
  name: string;
  email: string | null;
  role?: string;
}

/** Who wrote the reply: the address named in the reading, else the primary contact. */
export function replyContact(state: { customers: Customer[] }, reply: Reply): ReplyContact {
  const customer = state.customers.find((c) => c.id === reply.customerId);
  const readingEmail = typeof reply.reading.contactEmail === "string" ? reply.reading.contactEmail : null;
  if (readingEmail) {
    const hit = customer?.contacts.find((c) => c.email && c.email.toLowerCase() === readingEmail.toLowerCase());
    if (hit) return { name: hit.name, email: hit.email, role: hit.role };
    return { name: customer?.contacts[0]?.name ?? reply.customerName, email: readingEmail };
  }
  const primary = customer?.contacts.find((c) => c.role === "primary") ?? customer?.contacts[0];
  return primary
    ? { name: primary.name, email: primary.email, role: primary.role }
    : { name: reply.customerName, email: null };
}

export function hasDraftBeenSent(activity: ActivityEvent[], replyId: string): boolean {
  return activity.some((e) => (e.type as string) === "draft_sent" && e.refs.replyId === replyId);
}

/** Short state line for the inbox list and reading-pane header. */
export function resolutionSummary(reply: Reply): string {
  const res = getResolution(reply);
  if (!res) return reply.state === "needs_review" ? "Needs review" : "Resolved";
  const txn = typeof res.txnId === "string" ? res.txnId : null;
  switch (res.type) {
    case "closed_by_match":
      if (res.outcome === "paid_in_full") return `Resolved · closed as paid in full${txn ? ` (${txn})` : ""}`;
      if (res.outcome === "confirmed") return `Resolved · confirmed${txn ? ` against ${txn}` : ""}`;
      return `Resolved · matched to${txn ? ` ${txn}` : " payment"}`;
    case "promise":
      return "Resolved · promise recorded";
    case "dispute":
      return "Resolved · dispute recorded";
    case "dispute_kept_open":
      return "Resolved · dispute kept open";
    case "claim":
      return "Resolved · paid claim, watching bank";
    case "request":
      if (res.outcome === "stop") return res.stop === "keep_emailing" ? "Resolved · kept emailing" : "Resolved · emails stopped";
      if (res.outcome === "extension_approved") return "Resolved · extension approved";
      if (res.outcome === "extension_declined") return "Resolved · extension declined";
      if (res.outcome === "contact_updated") return "Resolved · contact updated";
      return "Resolved · request handled";
    case "acknowledgement":
      return "Resolved · acknowledged";
    case "not_a_human_reply":
      return "Resolved · filed, not a human reply";
    case "unclear":
      return `Resolved · read as “${res.chosenLabel ?? "chosen reading"}”`;
    default:
      return "Resolved";
  }
}

/** The payment a conflicting thread is about (bank match on any reply, or a credit touching its invoices). */
export function conflictTxnId(
  state: { payments: Payment[]; replies: Reply[] },
  reply: Reply,
  override?: string | null,
): string | null {
  if (override) return override;
  const ownMatch = (reply.reading.bankMatch as { txnId?: string | null } | undefined)?.txnId;
  if (ownMatch) return ownMatch;
  const thread = state.replies.filter((r) => r.threadId === reply.threadId && r.id !== reply.id);
  for (const r of thread) {
    const t = (r.reading.bankMatch as { txnId?: string | null } | undefined)?.txnId;
    if (t) return t;
  }
  const invs = new Set(reply.invoiceNos);
  const touching = state.payments.filter((p) => {
    if (p.state !== "needs_review" && p.state !== "applied") return false;
    const allocs =
      p.state === "applied" && p.applied
        ? p.applied.allocations
        : (p.proposals.find((q) => q.recommended) ?? p.proposals[0])?.allocations ?? [];
    return allocs.some((a) => invs.has(a.invoiceNo));
  });
  const inReview = touching.find((p) => p.state === "needs_review");
  return (inReview ?? touching[0])?.txnId ?? null;
}
