"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { PromiseRecord, Reply, UnclearOption } from "@/data/types";
import { cx, dateDayMonth, dateFull, dateShort, inr, plural, timeIst } from "@/lib/format";
import {
  conflictTxnId,
  getResolution,
  resolutionSummary,
  type ReplyResolutionRecord,
} from "@/lib/replies";
import { useWorkspace } from "@/store/useWorkspace";
import { ConfidencePill } from "./ConfidencePill";

export interface ReplyUnderstandingProps {
  reply: Reply;
  threadReplies: Reply[];
  unclearChoice: string | null;
  onChooseUnclear: (optionId: string) => void;
  onShowOriginal: () => void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pw-understood__field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function firmnessChipClass(firmness: string): string {
  if (firmness === "firm") return "pw-chip--brand";
  if (firmness === "vague") return "pw-chip--attention";
  return "pw-chip--unsure";
}

function promiseOutlook(p: PromiseRecord): string {
  if (p.status === "received") return "Received — linked credit is waiting in Payments";
  if (p.status === "kept" || p.status === "kept_early" || p.status === "kept_late") return "Kept";
  if (p.status === "broken") return "Broken — the date passed unpaid";
  if (p.firmness === "conditional") return "Not counted in the outlook (conditional)";
  if (p.firmness === "vague") return "Shown as Likely by 31 Dec, not Promised";
  if (p.firmness === "firm" && p.promisedFor && p.promisedFor <= "2026-12-31") return "Counts in Promised by 31 Dec";
  if (p.firmness === "firm" && p.promisedFor) return "Counts in January firm promises";
  return "Not dated";
}

function resolutionLine(reply: Reply, res: ReplyResolutionRecord | null) {
  if (reply.state === "needs_review") return null;
  const when = res?.closedAt ? `${dateShort(res.closedAt.slice(0, 10))} · ${timeIst(res.closedAt)}` : null;
  return (
    <div className="pw-callout pw-callout--success pw-resolved-line" role="status">
      <p>
        <strong>{resolutionSummary(reply)}</strong>
        {when ? <span className="pw-meta"> · {when}</span> : null}
      </p>
      {res?.note ? <p className="pw-meta">{res.note}</p> : null}
      {res?.txnId ? (
        <p className="pw-meta">
          <Link className="pw-source-link" href={`/payments/${res.txnId}`}>
            Open payment {res.txnId}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/** Red "Conflicting signals" banner above the What I understood card. */
function ConflictBanner({ reply, threadReplies }: { reply: Reply; threadReplies: Reply[] }) {
  const state = useWorkspace();
  const closeDispute = useWorkspace((s) => s.closeDispute);
  if (!reply.conflict) return null;

  const disputeReply = threadReplies.find((r) => r.intent === "dispute");
  const paidReply = threadReplies.find((r) => r.intent === "already_paid");
  const first = reply.customerName.split(" ")[0];
  const invs = reply.invoiceNos.join(", ");

  // Kaveri thread: an earlier dispute plus a later "already paid" reply and a matching credit.
  if (disputeReply && paidReply && disputeReply.conflict) {
    const txnId = conflictTxnId(state, disputeReply, (paidReply.reading.bankMatch as { txnId?: string | null } | undefined)?.txnId);
    const payment = txnId ? state.payments.find((p) => p.txnId === txnId) : undefined;
    const claimed = typeof paidReply.reading.claimedAmount === "number" ? paidReply.reading.claimedAmount : null;
    const open = disputeReply.state === "needs_review";
    const settledLine =
      payment?.state === "applied"
        ? `${txnId} has settled ${invs} in full.`
        : `A credit of ${claimed ? inr(claimed) : "the full amount"}${txnId ? ` (${txnId})` : ""} arrived on ${dateDayMonth(payment?.date ?? paidReply.receivedAt.slice(0, 10))} and is waiting in Payments.`;
    return (
      <div className="pw-callout pw-callout--conflict pw-conflict-banner" role="alert">
        <p className="pw-eyebrow">Conflicting signals</p>
        <p>
          On {dateDayMonth(disputeReply.receivedAt)} {first} asked for a credit note for damaged coils. On{" "}
          {dateDayMonth(paidReply.receivedAt)} they wrote “Already paid”. {settledLine} I think the payment settles {invs}{" "}
          in full — but the damage claim may still need a credit note. Close the dispute or keep it open?
        </p>
        {open ? (
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => closeDispute(disputeReply.id, "paid_in_full")}>
              Close as paid in full
            </button>
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => closeDispute(disputeReply.id, "keep_open")}>
              Keep dispute open for credit note
            </button>
          </div>
        ) : (
          <p className="pw-meta">
            Recorded: {resolutionSummary(disputeReply)}
            {getResolution(disputeReply)?.type === "dispute_kept_open" ? " — the invoice stays paused while the credit-note claim is open." : "."}
          </p>
        )}
      </div>
    );
  }

  const txnId = conflictTxnId(state, reply);
  const payment = txnId ? state.payments.find((p) => p.txnId === txnId) : undefined;
  const note = typeof reply.reading.conflictNote === "string" ? reply.reading.conflictNote : "";

  // Indus-style dispute conflict: a payment for the full invoice arrived the same day as the dispute.
  if (reply.intent === "dispute" && reply.reading.outlookTreatment === "likely_settled_by_payment") {
    const open = reply.state === "needs_review";
    const amount = typeof reply.reading.amountDisputed === "number" ? reply.reading.amountDisputed : null;
    const paidLine =
      payment?.state === "applied"
        ? `${txnId} has settled ${invs} in full.`
        : `${txnId ?? "A payment"} paid ${invs} in full${payment ? ` (${inr(payment.amount)})` : ""} on ${payment ? dateDayMonth(payment.date) : "21 Dec"} and is waiting in Payments.`;
    return (
      <div className="pw-callout pw-callout--conflict pw-conflict-banner" role="alert">
        <p className="pw-eyebrow">Conflicting signals</p>
        <p>
          {typeof reply.reading.whatTheySay === "string" ? reply.reading.whatTheySay : note}{" "}
          {amount ? `They ask for a reduction of ${inr(amount)}. ` : ""}
          {paidLine} I think the payment settles {invs} in full, but the dispute is yours to close.
        </p>
        {open ? (
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => closeDispute(reply.id, "paid_in_full")}>
              Close as paid in full
            </button>
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => closeDispute(reply.id, "keep_open")}>
              Keep dispute open
            </button>
          </div>
        ) : (
          <p className="pw-meta">
            Recorded: {resolutionSummary(reply)}
            {getResolution(reply)?.type === "dispute_kept_open" ? " — the dispute stays open while the payment is in review." : "."}
          </p>
        )}
      </div>
    );
  }

  // Other conflicts (Shree Balaji promise, Mysore claim, Bharat Glass credit note).
  const extra =
    reply.intent === "dispute" && reply.reading.outlookTreatment === "open_dispute_deduction"
      ? `If ${txnId ?? "the payment"} is recorded with the credit-note deduction pending, ${invs} closes and this reply resolves with it.`
      : reply.intent === "promise"
        ? `Confirm the promise below, or open ${txnId ?? "the payment"} to settle the earlier credit first.`
        : reply.intent === "already_paid"
          ? `Don't record it as settled twice — ${txnId ?? "the credit"} is the matching bank credit.`
          : "";
  return (
    <div className="pw-callout pw-callout--conflict pw-conflict-banner" role="alert">
      <p className="pw-eyebrow">Conflicting signals</p>
      {note ? <p>{note}</p> : null}
      {extra ? <p className="pw-meta">{extra}</p> : null}
      {txnId ? (
        <p>
          <Link className="pw-btn pw-btn--secondary pw-btn--small" href={`/payments/${txnId}`}>
            Open {txnId} in Payments
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/**
 * The "What I understood" card for one reply. Renders a structured body for
 * each intent from reply.intent + reply.reading, with the one or two actions
 * that resolve it. Resolved replies show the recorded resolution instead.
 */
export function ReplyUnderstanding({ reply, threadReplies, unclearChoice, onChooseUnclear, onShowOriginal }: ReplyUnderstandingProps) {
  const state = useWorkspace();
  const recordPromise = useWorkspace((s) => s.recordPromise);
  const recordDispute = useWorkspace((s) => s.recordDispute);
  const closeDispute = useWorkspace((s) => s.closeDispute);
  const recordPaidClaim = useWorkspace((s) => s.recordPaidClaim);
  const markAcknowledged = useWorkspace((s) => s.markAcknowledged);
  const fileReply = useWorkspace((s) => s.fileReply);
  const resolveUnclear = useWorkspace((s) => s.resolveUnclear);
  const setDoNotEmail = useWorkspace((s) => s.setDoNotEmail);
  const keepEmailing = useWorkspace((s) => s.keepEmailing);
  const updateContact = useWorkspace((s) => s.updateContact);
  const approveExtension = useWorkspace((s) => s.approveExtension);
  const declineExtension = useWorkspace((s) => s.declineExtension);
  const resolveReply = useWorkspace((s) => s.resolveReply);
  const createTask = useWorkspace((s) => s.createTask);
  const pushToast = useWorkspace((s) => s.pushToast);

  const res = getResolution(reply);
  const isResolved = reply.state !== "needs_review";
  const open = !isResolved;
  const reading = reply.reading;
  const invs = reply.invoiceNos;
  const first = reply.customerName.split(" ")[0];
  const options: UnclearOption[] = Array.isArray(reading.options) ? reading.options : [];
  const notHuman = reply.intent === "out_of_office" || reply.intent === "auto_reply";

  let sentence: ReactNode = null;
  let body: ReactNode = null;
  let actions: ReactNode = null;

  // ---- Promise ------------------------------------------------------------
  if (reply.intent === "promise") {
    const pids = Array.isArray(reading.promiseIds) ? (reading.promiseIds as string[]) : [];
    const promises = pids
      .map((id) => state.promises.find((p) => p.id === id))
      .filter((p): p is PromiseRecord => !!p);
    const firmness =
      typeof reading.firmness === "string" ? reading.firmness : promises[0]?.firmness ?? "firm";
    sentence = (
      <>
        I read this as a promise: {typeof reading.summary === "string" ? reading.summary : reply.gist}
      </>
    );
    body = (
      <>
        {promises.length > 0 ? (
          <ul className="pw-installments" aria-label="Promised installments">
            {promises.map((p) => (
              <li key={p.id} className="pw-installment">
                <div className="pw-installment__top">
                  <span className="pw-mono-pill">{p.id}</span>
                  <span className="pw-amount">{inr(p.amount)}</span>
                  <span className="pw-installment__date">
                    {p.promisedFor ? dateFull(p.promisedFor) : p.weekOf ? `Week of ${p.weekOf}` : "No date"}
                  </span>
                </div>
                <div className="pw-row">
                  <span className={cx("pw-chip", firmnessChipClass(p.firmness))}>
                    {p.firmness.charAt(0).toUpperCase() + p.firmness.slice(1)}
                  </span>
                  <span className={cx("pw-chip", p.status === "broken" ? "pw-chip--conflict" : p.status === "active" || p.status === "likely" || p.status === "at_risk" || p.status === "received" ? "pw-chip--attention" : "pw-chip--brand")}>
                    {p.status.replace(/_/g, " ")}
                  </span>
                  <span className="pw-meta">{promiseOutlook(p)}</span>
                </div>
                {p.conditions ? <p className="pw-meta">Condition: {p.conditions}</p> : null}
                {p.note ? <p className="pw-meta">{p.note}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <dl className="pw-understood__grid">
          <Field label="Firmness">
            <span className={cx("pw-chip", firmnessChipClass(firmness))}>
              {firmness.charAt(0).toUpperCase() + firmness.slice(1)}
            </span>
          </Field>
          {typeof reading.basis === "string" ? <Field label="How I read the date">{reading.basis}</Field> : null}
          {typeof reading.translation === "string" ? (
            <Field label="Translation">
              <em>{reading.translation}</em>
            </Field>
          ) : null}
          {typeof reading.conditions === "string" ? <Field label="Condition">{reading.conditions}</Field> : null}
          {typeof reading.crossInvoiceNote === "string" ? <Field label="Across invoices">{reading.crossInvoiceNote}</Field> : null}
        </dl>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions = (
        <button type="button" className="pw-btn pw-btn--primary" onClick={() => recordPromise(reply.id)}>
          Confirm promise
        </button>
      );
    }
  }

  // ---- Dispute ------------------------------------------------------------
  if (reply.intent === "dispute") {
    const settledConflict = reply.reading.outlookTreatment === "likely_settled_by_payment";
    sentence = (
      <>
        I think this is a dispute about{" "}
        {typeof reading.disputeTypeLabel === "string" ? reading.disputeTypeLabel.toLowerCase() : "an invoice"}.
      </>
    );
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="Type">
            <span className="pw-chip pw-chip--conflict">{typeof reading.disputeTypeLabel === "string" ? reading.disputeTypeLabel : "Dispute"}</span>
          </Field>
          <Field label="Amount disputed">
            {typeof reading.amountDisputed === "number" && reading.amountDisputed > 0 ? (
              <span className="pw-amount">{inr(reading.amountDisputed)}</span>
            ) : (
              <span>Not stated</span>
            )}
            {typeof reading.amountNote === "string" ? <span className="pw-understood__hint">{reading.amountNote}</span> : null}
          </Field>
          <Field label="What they say">{typeof reading.whatTheySay === "string" ? reading.whatTheySay : reply.body}</Field>
          <Field label="What they ask for">{typeof reading.theyAskFor === "string" ? reading.theyAskFor : "—"}</Field>
          <Field label="Suggested next step">
            {typeof reading.suggestedNextStep === "string" ? reading.suggestedNextStep : "—"}
            {typeof reading.owner === "string" ? <span className="pw-chip">Owner · {reading.owner}</span> : null}
          </Field>
        </dl>
      </>
    );
    if (open) {
      if (settledConflict) {
        actions = (
          <>
            <button type="button" className="pw-btn pw-btn--primary" onClick={() => closeDispute(reply.id, "paid_in_full")}>
              Close as paid in full
            </button>
            <button type="button" className="pw-btn pw-btn--secondary" onClick={() => closeDispute(reply.id, "keep_open")}>
              Keep dispute open
            </button>
          </>
        );
      } else {
        actions = (
          <>
            <button type="button" className="pw-btn pw-btn--primary" onClick={() => recordDispute(reply.id)}>
              Record dispute and pause reminders
            </button>
            <button
              type="button"
              className="pw-btn pw-btn--secondary"
              onClick={() => {
                const owner = typeof reading.owner === "string" ? reading.owner : "a colleague";
                const id = createTask({
                  title: `Ask ${owner} about ${invs.join(", ")} — ${typeof reading.disputeTypeLabel === "string" ? reading.disputeTypeLabel : "dispute"} (${reply.customerName})`,
                  dueOn: "2026-12-23",
                  invoiceNo: invs[0] ?? "—",
                  kind: "follow_up",
                });
                pushToast({ kind: "info", message: `Task ${id} created for ${owner}. The reply stays in Needs review.`, links: [] });
              }}
            >
              Ask a colleague (create task)
            </button>
          </>
        );
      }
    }
  }

  // ---- Already paid -------------------------------------------------------
  if (reply.intent === "already_paid") {
    const bm = reading.bankMatch as { txnId: string | null; status: "matched" | "none"; note: string } | undefined;
    const payment = bm?.txnId ? state.payments.find((p) => p.txnId === bm.txnId) : undefined;
    const claimedAmount = typeof reading.claimedAmount === "number" ? reading.claimedAmount : null;
    sentence =
      bm?.status === "none" ? (
        <>
          {first} wrote “{reply.body.trim()}” for {invs.join(", ")}. I haven&apos;t seen a credit of{" "}
          {claimedAmount ? inr(claimedAmount) : "the invoice amount"} in the bank feed up to 21 Dec. I&apos;ll keep checking
          for 3 working days. If nothing arrives, I&apos;ll ask them for the date and UTR.
        </>
      ) : (
        <>
          I read this as a payment claim: {claimedAmount ? inr(claimedAmount) : "the invoice amount"}{" "}
          {typeof reading.claimedDate === "string" ? `paid on ${dateFull(reading.claimedDate)}` : "already paid"}.
        </>
      );
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="Claimed amount">{claimedAmount ? <span className="pw-amount">{inr(claimedAmount)}</span> : "Not stated"}</Field>
          <Field label="Claimed date">
            {typeof reading.claimedDate === "string" ? dateFull(reading.claimedDate) : "No date given"}
            {typeof reading.claimedDateBasis === "string" ? <span className="pw-understood__hint">{reading.claimedDateBasis}</span> : null}
          </Field>
          <Field label="Reference">
            {reading.reference ? (
              <code className="pw-mono">
                {typeof reading.referenceType === "string" ? `${reading.referenceType} ` : ""}
                {String(reading.reference)}
              </code>
            ) : (
              "None given"
            )}
          </Field>
          {reading.taxDeduction ? (
            <Field label="Tax deducted">
              {reading.taxDeduction.ratePercent}% TDS of {inr(reading.taxDeduction.amount)} on {inr(reading.taxDeduction.invoiceAmount)} —{" "}
              {inr(reading.taxDeduction.invoiceAmount - reading.taxDeduction.amount)} paid
            </Field>
          ) : null}
        </dl>

        {bm?.status === "matched" && bm.txnId ? (
          <div className="pw-bankmatch pw-bankmatch--matched" role="note">
            <p>
              <strong>Matched to {bm.txnId}</strong>
              {payment ? (
                <>
                  {" "}· {inr(payment.amount)} · {dateFull(payment.date)}{" "}
                  <span className={cx("pw-chip", payment.state === "applied" ? "pw-chip--brand" : "pw-chip--attention")}>
                    {payment.state === "applied" ? "Applied" : "In review"}
                  </span>
                </>
              ) : null}
            </p>
            {bm.note ? <p className="pw-meta">{bm.note}</p> : null}
            <Link className="pw-btn pw-btn--secondary pw-btn--small" href={`/payments/${bm.txnId}`}>
              View bank credit · {bm.txnId}
            </Link>
          </div>
        ) : (
          <div className="pw-bankmatch pw-bankmatch--none" role="note">
            <p>
              <strong>No matching credit yet</strong>
              {typeof reading.watchUntil === "string" ? (
                <>
                  {" "}· I&apos;ll check the bank feed again on <strong>{dateFull(reading.watchUntil)}</strong>
                </>
              ) : null}
            </p>
            {bm?.note ? <p className="pw-meta">{bm.note}</p> : null}
          </div>
        )}
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions =
        bm?.status === "matched" && bm.txnId ? (
          <>
            <button type="button" className="pw-btn pw-btn--primary" onClick={() => recordPaidClaim(reply.id)}>
              Close — matched to {bm.txnId}
            </button>
          </>
        ) : (
          <button type="button" className="pw-btn pw-btn--primary" onClick={() => recordPaidClaim(reply.id)}>
            Record as paid claim (watch 3 working days)
          </button>
        );
    }
  }

  // ---- Request ------------------------------------------------------------
  if (reply.intent === "request") {
    const rt = reading.requestType;
    const nc = reading.newContact;
    if (rt === "resend_invoice") {
      sentence = <>I read this as a request to resend {typeof reading.document === "string" ? reading.document.split("·")[0].trim().toLowerCase() : "a document"}.</>;
      body = (
        <dl className="pw-understood__grid">
          <Field label="Document">{typeof reading.document === "string" ? reading.document : "—"}</Field>
          <Field label="Sending">{reading.autoAllowed ? "Allowed under Act-and-tell" : "Needs your OK"}</Field>
        </dl>
      );
      if (open) {
        actions = (
          <button
            type="button"
            className="pw-btn pw-btn--primary"
            onClick={() => {
              resolveReply(reply.id, {
                type: "request",
                outcome: "resend",
                note: "Invoice copy sent (simulated).",
                activityText: `Sent the invoice copy for ${invs.join(", ")} to ${first} (${reply.id}).`,
              });
              pushToast({ kind: "success", message: `Invoice copy sent for ${invs.join(", ")} (simulated).`, links: [] });
            }}
          >
            Send invoice copy
          </button>
        );
      }
    } else if (rt === "contact_change") {
      const phoneOnly = nc && !nc.email;
      sentence = (
        <>
          I read this as a contact change: {nc?.name ?? "a new contact"} handles payments now
          {phoneOnly ? " by phone only." : "."}
        </>
      );
      body = (
        <>
          <dl className="pw-understood__grid">
            <Field label="New contact">
              {nc ? (
                <>
                  <strong>{nc.name}</strong>
                  {nc.email ? (
                    <>
                      {" "}· <code className="pw-mono">{nc.email}</code>
                    </>
                  ) : null}
                  {nc.phone ? <> · {nc.phone}</> : null} · {nc.role}
                </>
              ) : (
                "—"
              )}
            </Field>
            {typeof reading.oldContactNote === "string" ? <Field label="Old contact">{reading.oldContactNote}</Field> : null}
          </dl>
          {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
        </>
      );
      if (open) {
        if (reply.id === "R-29") {
          actions = (
            <>
              <button type="button" className="pw-btn pw-btn--primary" onClick={() => updateContact(reply.id, "add_contact")}>
                Add phone-only contact
              </button>
              <button type="button" className="pw-btn pw-btn--secondary" onClick={() => updateContact(reply.id, "call_task")}>
                Create call task
              </button>
              <button type="button" className="pw-btn pw-btn--ghost" onClick={() => updateContact(reply.id, "keep")}>
                Keep emailing Sanjay Gupta
              </button>
            </>
          );
        } else {
          actions = (
            <button type="button" className="pw-btn pw-btn--primary" onClick={() => updateContact(reply.id, "add_contact")}>
              Update contact
            </button>
          );
        }
      }
    } else if (rt === "extension_request") {
      const due = typeof reading.currentDueDate === "string" ? reading.currentDueDate : null;
      const proposed = typeof reading.proposedNewDate === "string" ? reading.proposedNewDate : null;
      const amount = typeof reading.amount === "number" ? reading.amount : null;
      const days = typeof reading.daysRequested === "number" ? reading.daysRequested : null;
      sentence = (
        <>
          I read this as a request for {days ?? "more"} more {plural(days ?? 0, "day")}
          {proposed ? ` — ${dateFull(proposed)}` : ""}
          {amount ? `, on ${inr(amount)}` : ""}.
        </>
      );
      body = (
        <>
          <p className="pw-understood__quote">
            {invs[0]} was due on {due ? dateDayMonth(due) : "—"}. I think {first} means {days} days from today, which is{" "}
            <strong>{proposed ? `${dateShort(proposed)} ${proposed.slice(0, 4)}` : "—"}</strong>. If you approve, reminders
            pause until then and {amount ? inr(amount) : "the balance"} moves out of December&apos;s outlook.
          </p>
          <dl className="pw-understood__grid">
            <Field label="Days requested">{days ?? "—"}</Field>
            <Field label="Current due date">{due ? dateFull(due) : "—"}</Field>
            <Field label="Proposed new date">{proposed ? dateFull(proposed) : "—"}</Field>
            <Field label="Amount">{amount ? <span className="pw-amount">{inr(amount)}</span> : "—"}</Field>
            {typeof reading.reason === "string" ? <Field label="Reason">{reading.reason}</Field> : null}
            {typeof reading.proposalBasis === "string" ? <Field label="How I read it">{reading.proposalBasis}</Field> : null}
          </dl>
          {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
        </>
      );
      if (open) {
        actions = (
          <>
            <button type="button" className="pw-btn pw-btn--primary" onClick={() => approveExtension(reply.id)}>
              Approve extension to {proposed ? `${dateShort(proposed)} ${proposed.slice(0, 4)}` : "the new date"}
            </button>
            <button type="button" className="pw-btn pw-btn--secondary" onClick={() => declineExtension(reply.id)}>
              Decline
            </button>
          </>
        );
      }
    } else {
      sentence = <>I read this as a request about {invs.join(", ")}.</>;
      body = (
        <dl className="pw-understood__grid">
          {typeof reading.amount === "number" ? <Field label="Amount">{inr(reading.amount)}</Field> : null}
          {typeof reading.reason === "string" ? <Field label="Reason">{reading.reason}</Field> : null}
          {typeof reading.proposalBasis === "string" ? <Field label="How I read it">{reading.proposalBasis}</Field> : null}
          {typeof reading.note === "string" ? <Field label="Note">{reading.note}</Field> : null}
        </dl>
      );
      if (open) {
        actions = (
          <button
            type="button"
            className="pw-btn pw-btn--primary"
            onClick={() => {
              resolveReply(reply.id, {
                type: "request",
                outcome: "handled",
                note: "Request marked handled.",
                activityText: `Marked ${reply.id} (${reply.customerName}) as handled.`,
              });
            }}
          >
            Mark request handled
          </button>
        );
      }
    }
  }

  // ---- Acknowledgement ----------------------------------------------------
  if (reply.intent === "acknowledgement") {
    const wait = typeof reading.waitDays === "number" ? reading.waitDays : 3;
    sentence = <>I read this as an acknowledgement. There&apos;s no date or amount promised.</>;
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="What they said">“{reply.body.trim()}”</Field>
          <Field label="Wait window">{wait} days before following up</Field>
        </dl>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions = (
        <button type="button" className="pw-btn pw-btn--primary" onClick={() => markAcknowledged(reply.id)}>
          Mark as acknowledged
        </button>
      );
    }
  }

  // ---- Out of office / auto-reply -----------------------------------------
  if (reply.intent === "out_of_office") {
    const until = typeof reading.until === "string" ? reading.until : typeof reading.returnDate === "string" ? reading.returnDate : null;
    sentence = <>This is an out-of-office reply — not a human reply.</>;
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="Returns on">{until ? dateFull(until) : "—"}</Field>
          <Field label="Pause until">{until ? dateFull(until) : "—"}</Field>
        </dl>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions = (
        <button type="button" className="pw-btn pw-btn--primary" onClick={() => fileReply(reply.id)}>
          File it
        </button>
      );
    }
  }
  if (reply.intent === "auto_reply") {
    sentence = <>This is an automated reply — not a human reply.</>;
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="Ticket">{typeof reading.ticket === "string" ? <code className="pw-mono">{reading.ticket}</code> : "—"}</Field>
          <Field label="Resume on">{typeof reading.resumeOn === "string" ? dateFull(reading.resumeOn) : "—"}</Field>
        </dl>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions = (
        <button type="button" className="pw-btn pw-btn--primary" onClick={() => fileReply(reply.id)}>
          File it
        </button>
      );
    }
  }

  // ---- Stop request -------------------------------------------------------
  if (reply.intent === "stop") {
    const email = typeof reading.contactEmail === "string" ? reading.contactEmail : "this address";
    const affected = Array.isArray(reading.affectedInvoices) ? (reading.affectedInvoices as string[]) : invs;
    const otherOnAddress = state.invoices
      .filter((i) => i.customerId === reply.customerId && i.contactEmail && i.contactEmail.toLowerCase() === email.toLowerCase() && !affected.includes(i.invoiceNo))
      .map((i) => i.invoiceNo);
    sentence =
      reading.subtype === "wrong_contact_stop" ? (
        <>They asked us to stop emailing {email}. It looks like the wrong contact for invoices.</>
      ) : (
        <>They asked us to stop emailing {email}.</>
      );
    body = (
      <>
        <dl className="pw-understood__grid">
          <Field label="Contact">{email}</Field>
          <Field label="Affected invoices">
            <span className="pw-row">
              {affected.map((no) => (
                <Link key={no} className="pw-chip pw-chip--info" href={`/invoices/${no}`}>
                  {no}
                </Link>
              ))}
            </span>
          </Field>
          <Field label="Other invoices on this address">{otherOnAddress.length ? otherOnAddress.join(", ") : "None"}</Field>
        </dl>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
        {reply.id === "R-40" ? (
          <p className="pw-meta">
            Rule learned from this reply:{" "}
            <Link className="pw-source-link" href="/memory?highlight=R10">
              R10 — phone only for billing.highwayfreight@example.com
            </Link>
          </p>
        ) : null}
        <p className="pw-meta">
          If you stop emailing, {affected.join(" and ")} are followed up by phone only. You&apos;ll need a working contact from the customer.
        </p>
      </>
    );
    if (open) {
      actions = (
        <>
          <button type="button" className="pw-btn pw-btn--primary" onClick={() => setDoNotEmail(reply.id)}>
            Stop emailing this contact
          </button>
          <button type="button" className="pw-btn pw-btn--secondary" onClick={() => keepEmailing(reply.id)}>
            Keep emailing this address
          </button>
        </>
      );
    }
  }

  // ---- Unclear ------------------------------------------------------------
  if (reply.intent === "unclear") {
    const chosen = isResolved ? (res?.chosenOptionId as string | undefined) ?? null : unclearChoice;
    sentence = (
      <>
        I&apos;m not sure what “{reply.body.trim()}” means here. Here&apos;s what I think it could be.
      </>
    );
    body = (
      <>
        <div className="pw-radio-cards" role="radiogroup" aria-label={`Possible readings of “${reply.body.trim()}”`}>
          {options.map((o) => {
            const selected = chosen === o.id;
            return (
              <label key={o.id} className={cx("pw-radio-card", selected && "pw-radio-card--selected", o.recommended && "pw-radio-card--recommended")}>
                <input
                  type="radio"
                  name={`unclear-${reply.id}`}
                  value={o.id}
                  checked={selected}
                  disabled={isResolved}
                  onChange={() => onChooseUnclear(o.id)}
                />
                <span className="pw-radio-card__body">
                  <span className="pw-radio-card__label">
                    {o.label}
                    {o.recommended ? <span className="pw-chip pw-chip--brand">Recommended</span> : null}
                  </span>
                  <span className="pw-radio-card__reason">{o.reason}</span>
                  <span className="pw-radio-card__consequence">If you choose this: {o.consequence}</span>
                </span>
              </label>
            );
          })}
        </div>
        {typeof reading.note === "string" ? <p className="pw-understood__note">{reading.note}</p> : null}
      </>
    );
    if (open) {
      actions = (
        <>
          <button
            type="button"
            className="pw-btn pw-btn--primary"
            disabled={!unclearChoice}
            title={!unclearChoice ? "Choose a reading first" : undefined}
            onClick={() => {
              if (unclearChoice) resolveUnclear(reply.id, unclearChoice);
            }}
          >
            Record this reading
          </button>
          <button
            type="button"
            className="pw-btn pw-btn--ghost"
            onClick={() => pushToast({ kind: "info", message: "Left in Needs review. I'll keep it here until you decide.", links: [] })}
          >
            Leave for later
          </button>
        </>
      );
    }
  }

  return (
    <>
      <ConflictBanner reply={reply} threadReplies={threadReplies} />
      <section className="pw-understood" aria-labelledby={`understood-${reply.id}`}>
        <header className="pw-understood__head">
          <div className="pw-row">
            <h2 id={`understood-${reply.id}`} className="pw-understood__title">
              What I understood
            </h2>
            <span className="pw-chip">{reply.intentLabel}</span>
            {notHuman ? <span className="pw-chip pw-chip--unsure">Not a human reply</span> : null}
            {reply.conflict ? <span className="pw-chip pw-chip--conflict">Conflicting signals</span> : null}
          </div>
          <button type="button" className="pw-link-btn pw-source-link" onClick={onShowOriginal}>
            Show original email
          </button>
        </header>

        <div className="pw-understood__pill-row">
          <ConfidencePill band={reply.band} conflict={reply.conflict} />
          <p className="pw-understood__reading">{sentence}</p>
        </div>

        {body}

        {resolutionLine(reply, res)}

        {open && actions ? <div className="pw-understood__actions">{actions}</div> : null}
      </section>
    </>
  );
}
