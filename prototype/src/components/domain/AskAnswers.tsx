"use client";

import { useMemo, type ReactNode } from "react";
import { NOW_DATE, YESTERDAY_DATE, cx, dateDayMonth, dateFull, dateShort, daysBetween, inr, plural } from "@/lib/format";
import { SUGGESTED_QUESTIONS, resolveQuery, resolveSlug, slugifyQuestion, type ResolvedQuestion } from "@/lib/ask";
import { recommendedProposal } from "@/lib/proposals";
import { isDisputeActive } from "@/lib/replies";
import { outlook, todayQueue, type WorkspaceData } from "@/lib/selectors";
import type { PromiseRecord } from "@/data/types";
import { useWorkspace } from "@/store/useWorkspace";
import { AnswerBlock, type AnswerAction, type AnswerFollowup } from "./AnswerBlock";
import { CustomerAnswer } from "./CustomerAnswer";
import { OutlookAnswer } from "./OutlookAnswer";
import { SourceLink } from "./SourceLink";

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
function numWord(n: number): string {
  return WORDS[n] ?? String(n);
}
function wordLower(n: number): string {
  return n <= 12 ? numWord(n).toLowerCase() : String(n);
}
function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}
function custName(state: Pick<WorkspaceData, "customers">, id: string | null | undefined): string {
  return state.customers.find((c) => c.id === id)?.name ?? id ?? "Unknown";
}
function custShort(state: Pick<WorkspaceData, "customers">, id: string | null | undefined): string {
  return custName(state, id).split(" ")[0];
}
function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
function poss(name: string): string {
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

type AskFn = ((query: string) => void) | undefined;
interface AnswerProps {
  resolved: ResolvedQuestion;
  followups: AnswerFollowup[];
  onAsk?: AskFn;
}

function chip(label: string, onAsk: AskFn): AnswerFollowup {
  return onAsk ? { label, onClick: () => onAsk(label) } : { label, href: `/ask?q=${encodeURIComponent(slugifyQuestion(label))}` };
}

function askAction(label: string, query: string, onAsk: AskFn, primary = false): AnswerAction {
  return onAsk
    ? { label, onClick: () => onAsk(query), primary }
    : { label, href: `/ask?q=${encodeURIComponent(slugifyQuestion(query))}`, primary };
}

function byPromised(a: PromiseRecord, b: PromiseRecord): number {
  return (a.promisedFor ?? a.weekOf ?? "").localeCompare(b.promisedFor ?? b.weekOf ?? "");
}

function PromiseSource({ state, p }: { state: WorkspaceData; p: PromiseRecord }) {
  const src = p.source;
  if (src.type === "reply") {
    const replyId = src.replyId;
    const r = state.replies.find((x) => x.id === replyId);
    return (
      <SourceLink href={`/replies?filter=all&id=${replyId}`}>
        {r ? `Reply ${r.number} · ${dateShort(r.receivedAt.slice(0, 10))}` : replyId}
      </SourceLink>
    );
  }
  return <span>{src.label}</span>;
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

export interface AskAnswerProps {
  query: string;
  /** When true the query is a /ask?q= slug rather than free text. */
  asSlug?: boolean;
  /** Provided by the side panel so chips ask in place; omitted on /ask so chips link. */
  onAsk?: (query: string) => void;
}

/** Renders the seeded answer for any question, from live workspace state. */
export function AskAnswer({ query, asSlug, onAsk }: AskAnswerProps) {
  const state = useWorkspace();
  const resolved: ResolvedQuestion = useMemo(
    () =>
      (asSlug ? resolveSlug(query, state.customers, state.invoices) : resolveQuery(query, state.customers, state.invoices)) ?? {
        id: "fallback",
        question: query,
        slug: "",
      },
    [query, asSlug, state.customers, state.invoices],
  );

  switch (resolved.id) {
    case "outlook":
      return <OutlookAnswer />;
    case "customer-position":
      return (
        <CustomerAnswer
          customerId={resolved.customerId ?? ""}
          question={resolved.question}
          followups={[
            chip("What else is due in January?", onAsk),
            chip("Show me Konkan's position", onAsk),
            chip("Show open disputes", onAsk),
          ]}
        />
      );
    case "next-week":
      return (
        <NextWeekAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("What about January?", onAsk),
            chip("Show me Ganga's position", onAsk),
            chip("What's broken?", onAsk),
          ]}
        />
      );
    case "january-promises":
      return (
        <JanuaryPromisesAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("How much will we collect this month?", onAsk),
            chip("What's due next week?", onAsk),
            chip("Which promises are broken?", onAsk),
          ]}
        />
      );
    case "open-disputes":
      return (
        <OpenDisputesAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("Which promises are broken?", onAsk),
            chip("What's Trident's position?", onAsk),
            chip("What's at risk?", onAsk),
          ]}
        />
      );
    case "broken-promises":
      return (
        <BrokenPromisesAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("Show me Mehta's position", onAsk),
            chip("What's due next week?", onAsk),
            chip("Show open disputes", onAsk),
          ]}
        />
      );
    case "at-risk":
      return (
        <AtRiskAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("Show me Konkan's position", onAsk),
            chip("Which promises are broken?", onAsk),
            chip("How much will we collect this month?", onAsk),
          ]}
        />
      );
    case "changed-yesterday":
      return (
        <ChangedYesterdayAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("What should I focus on today?", onAsk),
            chip("Show open disputes", onAsk),
            chip("How much will we collect this month?", onAsk),
          ]}
        />
      );
    case "focus-today":
      return (
        <FocusTodayAnswer
          resolved={resolved}
          onAsk={onAsk}
          followups={[
            chip("What's due next week?", onAsk),
            chip("How much will we collect this month?", onAsk),
            chip("What changed since yesterday?", onAsk),
          ]}
        />
      );
    default:
      return <FallbackAnswer question={resolved.question} onAsk={onAsk} />;
  }
}

function FallbackAnswer({ question, onAsk }: { question: string; onAsk?: AskFn }) {
  return (
    <AnswerBlock
      question={question || "Your question"}
      direct="I can only answer from what's in this workspace right now — invoices, replies, payments and what I've learned. Try one of these:"
      followups={SUGGESTED_QUESTIONS.map((q) => chip(q, onAsk))}
    />
  );
}

// ---------------------------------------------------------------------------
// A. What's due next week?
// ---------------------------------------------------------------------------

function NextWeekAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const start = "2026-12-28";
  const end = "2027-01-03";
  const firm = state.promises
    .filter((p) => p.status === "active" && p.firmness === "firm" && p.promisedFor !== null && p.promisedFor >= start && p.promisedFor <= end)
    .sort(byPromised);
  const vague = state.promises
    .filter((p) => p.status === "likely" && p.weekOf !== undefined && p.weekOf >= start && p.weekOf <= end)
    .sort(byPromised);
  const rows = [...firm, ...vague].sort(byPromised);
  const firmSum = sum(firm.map((p) => p.amount));
  const firmCustomers = new Set(firm.map((p) => p.customerId)).size;
  const justAfter = state.promises
    .filter((p) => p.status === "active" && p.firmness === "firm" && p.promisedFor !== null && p.promisedFor > end)
    .sort(byPromised)[0];

  const p3 = state.promises.find((p) => p.id === "P3");
  const txn = state.payments.find((p) => p.txnId === p3?.txnId) ?? state.payments.find((p) => p.txnId === "TXN90012");
  const deccanWhen = p3?.promisedFor ? dateShort(p3.promisedFor) : "Fri 25 Dec";
  const footerNote =
    p3 && txn && txn.state === "needs_review"
      ? `Nothing firm is due this week (23–27 Dec). Deccan's ${inr(p3.amount)} installment for ${deccanWhen} already arrived on ${dateDayMonth(txn.date)} and is waiting in Payments for your review.`
      : p3 && txn && txn.state === "applied"
        ? `Nothing firm is due this week (23–27 Dec). Deccan's ${inr(p3.amount)} installment for ${deccanWhen} arrived early and has been recorded.`
        : "Nothing firm is due this week (23–27 Dec).";

  const direct = (
    <>
      All {state.invoices.length} invoices are already past due, so nothing falls due next week by date — I think you mean what
      customers have promised for next week (Mon 28 Dec – Sun 3 Jan).{" "}
      {firm.length > 0
        ? `Firm promises for next week add up to ${inr(firmSum)} from ${wordLower(firmCustomers)} ${plural(firmCustomers, "customer")}.`
        : "No firm promises are dated for next week yet."}
      {vague.length > 0
        ? ` ${custShort(state, vague[0].customerId)}'s ${inr(vague[0].amount)} cheque is probably coming that week too, but they haven't given a date.`
        : ""}
      {justAfter
        ? ` Just after: ${custName(state, justAfter.customerId)} ${inr(justAfter.amount)} on ${dateShort(justAfter.promisedFor as string)}.`
        : ""}
    </>
  );

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      meta={footerNote}
      sources={`From ${state.promises.length} promises, ${state.invoices.length} invoices and ${state.replies.length} replies · as of 21 Dec, 11:59 pm`}
      actions={[
        { label: "Open Payments", href: "/payments", primary: true },
        askAction("Show January promises", "What about January?", onAsk),
      ]}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>Promises dated Mon 28 Dec – Sun 3 Jan</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Invoice</th>
              <th scope="col" className="pw-table__num">
                Amount
              </th>
              <th scope="col">Promised for</th>
              <th scope="col">Firmness</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="pw-meta">
                  No promises are dated for next week.
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <SourceLink href={`/customers/${p.customerId}`}>{custName(state, p.customerId)}</SourceLink>
                  </td>
                  <td>
                    {p.invoiceNos.map((no, i) => (
                      <span key={no}>
                        {i > 0 ? " + " : ""}
                        <SourceLink href={`/invoices/${no}`}>{no}</SourceLink>
                      </span>
                    ))}
                  </td>
                  <td className="pw-table__num pw-amount">{inr(p.amount)}</td>
                  <td>
                    {p.firmness === "vague" && p.weekOf
                      ? `Week of ${dateDayMonth(p.weekOf)}`
                      : p.promisedFor
                        ? dateShort(p.promisedFor)
                        : "—"}
                  </td>
                  <td>
                    {p.firmness === "firm" ? (
                      <span className="pw-chip pw-chip--brand">Firm</span>
                    ) : (
                      <span className="pw-chip pw-chip--attention">Vague (likely, not counted as firm)</span>
                    )}
                  </td>
                  <td>
                    <PromiseSource state={state} p={p} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// January promises
// ---------------------------------------------------------------------------

function JanuaryPromisesAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const jan = state.promises
    .filter((p) => p.status === "active" && p.firmness === "firm" && p.promisedFor !== null && p.promisedFor >= "2027-01-01")
    .sort(byPromised);
  const total = sum(jan.map((p) => p.amount));
  const customers = new Set(jan.map((p) => p.customerId)).size;
  const first = jan[0];
  const conditional = state.promises.filter((p) => p.status === "at_risk");

  const direct =
    jan.length > 0
      ? `January already has ${inr(total)} in firm promises from ${wordLower(customers)} ${plural(customers, "customer")}` +
        (first ? `, starting with ${custName(state, first.customerId)} ${inr(first.amount)} on ${dateFull(first.promisedFor as string)}.` : ".")
      : "No firm promises are dated for January yet.";

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      meta={
        conditional.length > 0
          ? `Not counted: ${conditional
              .map((p) => `${poss(custName(state, p.customerId))} ${inr(p.amount)} is ${p.firmness} with no date (${p.id})`)
              .join("; ")}.`
          : undefined
      }
      sources={`From ${state.promises.length} promises · as of 21 Dec, 11:59 pm`}
      actions={[{ label: "Open Follow-ups", href: "/followups", primary: true }]}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>Firm promises dated January 2027</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Invoice</th>
              <th scope="col" className="pw-table__num">
                Amount
              </th>
              <th scope="col">Promised for</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {jan.length === 0 ? (
              <tr>
                <td colSpan={5} className="pw-meta">
                  No firm January promises are on record.
                </td>
              </tr>
            ) : (
              jan.map((p) => (
                <tr key={p.id}>
                  <td>
                    <SourceLink href={`/customers/${p.customerId}`}>{custName(state, p.customerId)}</SourceLink>
                  </td>
                  <td>
                    {p.invoiceNos.map((no, i) => (
                      <span key={no}>
                        {i > 0 ? " + " : ""}
                        <SourceLink href={`/invoices/${no}`}>{no}</SourceLink>
                      </span>
                    ))}
                  </td>
                  <td className="pw-table__num pw-amount">{inr(p.amount)}</td>
                  <td>{dateFull(p.promisedFor as string)}</td>
                  <td>
                    <PromiseSource state={state} p={p} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// B. Show open disputes
// ---------------------------------------------------------------------------

function overdueOf(state: WorkspaceData, invoiceNo: string): number {
  const inv = state.invoices.find((i) => i.invoiceNo === invoiceNo);
  if (!inv) return 0;
  return Math.max(0, daysBetween(inv.dueDate, NOW_DATE));
}

function OpenDisputesAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const openDisputes = state.replies
    .filter((r) => isDisputeActive(r) && (r.reading.outlookTreatment === "open_dispute" || r.reading.outlookTreatment === "open_dispute_deduction"))
    .sort((a, b) => overdueOf(state, b.invoiceNos[0] ?? "") - overdueOf(state, a.invoiceNos[0] ?? ""));
  const likely = state.replies.filter((r) => r.state === "needs_review" && r.reading.outlookTreatment === "likely_settled_by_payment");
  const amtOf = (r: (typeof openDisputes)[number]) => (typeof r.reading.amountDisputed === "number" ? r.reading.amountDisputed : 0);
  const total = sum(openDisputes.map(amtOf));
  const credit = openDisputes.find((r) => r.reading.outlookTreatment === "open_dispute_deduction");

  const direct = (
    <>
      {openDisputes.length > 0
        ? `${numWord(openDisputes.length)} open ${plural(openDisputes.length, "dispute")} worth ${inr(total)}${
            credit ? `, including a ${inr(amtOf(credit))} credit note that hasn't been raised yet` : ""
          }.`
        : "No open disputes right now."}{" "}
      {likely.length > 0
        ? `${numWord(likely.length)} more look${likely.length === 1 ? "s" : ""} settled by payments this week and need${likely.length === 1 ? "s" : ""} your confirmation.`
        : "Nothing is waiting for a settle-or-reopen decision."}
    </>
  );

  const likelyRows = likely.map((r) => {
    const invNo = r.invoiceNos[0] ?? "";
    const inv = state.invoices.find((i) => i.invoiceNo === invNo);
    const recTxn = state.payments.find(
      (p) => p.state === "needs_review" && recommendedProposal(p)?.allocations.some((a) => a.invoiceNo === invNo),
    );
    const txn = recTxn ?? state.payments.find((p) => p.state === "needs_review" && p.proposedCustomerId === r.customerId);
    const amount = txn?.amount ?? inv?.amount ?? 0;
    const inFull = inv ? amount >= inv.amount : false;
    const arrived = txn ? txn.date : r.receivedAt.slice(0, 10);
    const claim = (r.reading.disputeTypeLabel ?? "dispute").toLowerCase();
    return {
      r,
      text: `${r.customerName} ${invNo} — ${inr(amount)} ${inFull ? "paid in full" : "paid in part"} on ${dateShort(arrived)} (${
        txn ? txn.txnId : "bank credit"
      }${txn && txn.state === "needs_review" ? ", payment still waiting for your OK" : ""}) after a ${claim} claim.`,
    };
  });

  const closeAll = () => {
    likely.forEach((r) => state.closeDispute(r.id, "paid_in_full"));
  };

  const makeTask = (r: (typeof openDisputes)[number]) => {
    const invNo = r.invoiceNos[0] ?? "";
    const isCredit = r.reading.outlookTreatment === "open_dispute_deduction";
    const title = r.reading.suggestedNextStep ?? `Resolve the dispute on ${invNo}`;
    const id = state.createTask({
      title,
      dueOn: NOW_DATE,
      invoiceNo: invNo,
      kind: isCredit ? "credit_note" : "other",
      txnId: isCredit ? "TXN90020" : null,
    });
    state.pushToast({
      kind: "info",
      message: `Task ${id} created: ${title}.`,
      links: [{ label: `View ${invNo}`, href: `/invoices/${invNo}` }],
    });
  };

  const taskFor = (r: (typeof openDisputes)[number]) => {
    const invNo = r.invoiceNos[0] ?? "";
    const isCredit = r.reading.outlookTreatment === "open_dispute_deduction";
    return (state.tasks ?? []).find(
      (t) => t.invoiceNo === invNo && t.status === "open" && t.kind === (isCredit ? "credit_note" : "other"),
    );
  };

  const actions: AnswerAction[] = [];
  if (likely.length > 0) {
    actions.push({ label: `Close ${likely.length === 1 ? "it" : "both"}`, onClick: closeAll, primary: true });
    actions.push({ label: "Review each", href: `/replies?filter=needs-review&id=${likely[0].id}` });
  } else {
    actions.push({ label: "Open Replies", href: "/replies", primary: true });
  }

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      sources={`From ${state.replies.length} replies and ${state.invoices.length} invoices · as of 21 Dec, 11:59 pm`}
      actions={actions}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>Open disputes — oldest first</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Invoice</th>
              <th scope="col">What they say</th>
              <th scope="col" className="pw-table__num">
                Amount in question
              </th>
              <th scope="col" className="pw-table__num">
                Days overdue
              </th>
              <th scope="col">Next step</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {openDisputes.length === 0 ? (
              <tr>
                <td colSpan={7} className="pw-meta">
                  No open disputes.
                </td>
              </tr>
            ) : (
              openDisputes.map((r) => {
                const invNo = r.invoiceNos[0] ?? "";
                const isCredit = r.reading.outlookTreatment === "open_dispute_deduction";
                const task = taskFor(r);
                const filter = r.state === "needs_review" ? "needs-review" : "all";
                return (
                  <tr key={r.id}>
                    <td>
                      <SourceLink href={`/customers/${r.customerId}`}>{r.customerName}</SourceLink>
                    </td>
                    <td>
                      <SourceLink href={`/invoices/${invNo}`}>{invNo}</SourceLink>
                    </td>
                    <td>{r.reading.whatTheySay}</td>
                    <td className="pw-table__num pw-amount">{inr(amtOf(r))}</td>
                    <td className="pw-table__num">{overdueOf(state, invNo)}</td>
                    <td>{r.reading.suggestedNextStep}</td>
                    <td>
                      <div className="pw-row pw-answer-block__row-actions">
                        {task ? (
                          <span className="pw-chip pw-chip--brand">Task {task.id} open</span>
                        ) : isCredit || r.reading.disputeType === "temperature_breach" || r.reading.disputeType === "no_grn_delivery_proof" ? (
                          <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => makeTask(r)}>
                            {isCredit ? "Create credit note task" : "Create task"}
                          </button>
                        ) : null}
                        <SourceLink href={`/replies?filter=${filter}&id=${r.id}`}>Open reply</SourceLink>
                        {!isCredit && r.reading.disputeType !== "temperature_breach" && r.reading.disputeType !== "no_grn_delivery_proof" ? (
                          <SourceLink href={`/invoices/${invNo}`}>Open invoice</SourceLink>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="pw-answer-block__group">
        <p className="pw-eyebrow">Probably settled — confirm to close</p>
        {likelyRows.length === 0 ? (
          <p className="pw-meta">Both are closed or confirmed. Nothing to settle.</p>
        ) : (
          <ul className="pw-rail-list">
            {likelyRows.map(({ r, text }) => (
              <li key={r.id} className="pw-rail-row">
                <div className="pw-row">
                  <span className="pw-chip pw-chip--info">Probably settled</span>
                  <span>{text}</span>
                  <SourceLink href={`/replies?filter=needs-review&id=${r.id}`}>Review reply</SourceLink>
                </div>
                <p className="pw-meta">{r.reading.conflictNote}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// C. Which promises are broken?
// ---------------------------------------------------------------------------

function promiseWhen(state: WorkspaceData, p: PromiseRecord): string {
  if (p.source.type === "call_log") {
    const contact = (p.source.label.match(/^Call with ([^,]+)/)?.[1] ?? "").split(" ")[0];
    let text = `${inr(p.amount)} by ${p.promisedFor ? dateDayMonth(p.promisedFor) : "—"} (call with ${contact}, ${dateDayMonth(p.source.date)})`;
    if (p.note?.includes("Noted.")) text += `; “Noted.” on 15 Dec`;
    return text;
  }
  return `${inr(p.amount)} by ${p.promisedFor ? dateDayMonth(p.promisedFor) : "—"}`;
}

function BrokenPromisesAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const broken = state.promises.filter((p) => p.status === "broken").sort((a, b) => (b.brokenDays ?? 0) - (a.brokenDays ?? 0));
  const keptLate = state.promises.filter((p) => p.status === "kept_late");
  const atRiskP = state.promises
    .filter((p) => p.status === "at_risk" || p.status === "likely")
    .sort((a, b) => Number(b.status === "at_risk") - Number(a.status === "at_risk"));
  const brokenSum = sum(broken.map((p) => p.amount));

  const direct =
    broken.length > 0
      ? `${numWord(broken.length)} ${broken.length === 1 ? "promise is" : "promises are"} broken, worth ${inr(brokenSum)}. ${
          keptLate.length > 0 ? `${numWord(keptLate.length)} ${keptLate.length === 1 ? "was" : "were"} kept late` : "None were kept late"
        } and ${wordLower(atRiskP.length)} ${atRiskP.length === 1 ? "is" : "are"} at risk.`
      : `No promises are broken right now. ${keptLate.length} ${keptLate.length === 1 ? "was" : "were"} kept late and ${wordLower(atRiskP.length)} ${atRiskP.length === 1 ? "is" : "are"} at risk.`;

  const suggestionFor = (p: PromiseRecord): string => {
    if (p.id === "P6") return "Priya is out until 2 Jan. I drafted a short nudge to their finance team — send today or wait until 2 Jan.";
    if (p.id === "P8") return "No dispute on INV-118 (their dispute is on INV-116). Draft a firm follow-up; a final notice would need your OK.";
    return p.draftNudge ? `I drafted a nudge to ${p.draftNudge.to}.` : "Open the invoice to draft a follow-up.";
  };

  const vardhmanTask = (state.tasks ?? []).find((t) => t.invoiceNo === "INV-118" && t.kind === "other" && t.status === "open");
  const actions: AnswerAction[] = [
    { label: "Open Follow-ups", href: "/followups", primary: true },
    { label: "Open Mehta's invoice", href: "/invoices/INV-108" },
  ];
  if (!vardhmanTask) {
    actions.push({
      label: "Call task for Vardhman",
      onClick: () => {
        const id = state.createTask({
          title: "Call Gurpreet Singh about broken promise P8 — INV-118 ₹2,09,070",
          dueOn: NOW_DATE,
          invoiceNo: "INV-118",
          kind: "other",
        });
        state.pushToast({ kind: "info", message: `Task ${id} created: call Gurpreet Singh about INV-118.`, links: [] });
      },
    });
  } else {
    actions.push({
      label: `Task ${vardhmanTask.id} open`,
      onClick: () => state.pushToast({ kind: "info", message: `Task ${vardhmanTask.id} is already open for INV-118.`, links: [] }),
    });
  }

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      sources={`From ${state.promises.length} promises, ${state.replies.length} replies and ${state.invoices.length} invoices · as of 21 Dec, 11:59 pm`}
      actions={actions}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>Broken promises</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Invoice</th>
              <th scope="col">Promised</th>
              <th scope="col" className="pw-table__num">
                Amount
              </th>
              <th scope="col">Status</th>
              <th scope="col">What I suggest</th>
            </tr>
          </thead>
          <tbody>
            {broken.length === 0 ? (
              <tr>
                <td colSpan={6} className="pw-meta">
                  No broken promises.
                </td>
              </tr>
            ) : (
              broken.map((p) => (
                <tr key={p.id}>
                  <td>
                    <SourceLink href={`/customers/${p.customerId}`}>{custName(state, p.customerId)}</SourceLink>
                  </td>
                  <td>
                    {p.invoiceNos.map((no, i) => (
                      <span key={no}>
                        {i > 0 ? " + " : ""}
                        <SourceLink href={`/invoices/${no}`}>{no}</SourceLink>
                      </span>
                    ))}
                  </td>
                  <td>{promiseWhen(state, p)}</td>
                  <td className="pw-table__num pw-amount">{inr(p.amount)}</td>
                  <td>
                    <span className="pw-chip pw-chip--conflict">
                      Broken · {p.brokenDays ?? 0} {plural(p.brokenDays ?? 0, "day")}
                    </span>
                  </td>
                  <td>{suggestionFor(p)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="pw-answer-block__group">
        {keptLate.length > 0 ? (
          <p className="pw-meta">
            <strong>Kept late:</strong>{" "}
            {keptLate
              .map(
                (p) =>
                  `${custName(state, p.customerId)} ${p.invoiceNos.join(" + ")}, ${inr(p.amount)} promised for ${
                    p.promisedFor ? dateDayMonth(p.promisedFor) : "—"
                  }, paid ${p.keptOn ? dateDayMonth(p.keptOn) : "late"}${p.lateDays ? ` (${p.lateDays} ${plural(p.lateDays, "day")} late)` : ""}.`,
              )
              .join(" ")}
          </p>
        ) : null}
        {atRiskP.length > 0 ? (
          <p className="pw-meta">
            <strong>At risk:</strong>{" "}
            {atRiskP
              .map((p) => {
                const why =
                  p.status === "at_risk"
                    ? `conditional on: ${lowerFirst((p.conditions ?? "a condition").replace(/\.$/, ""))} (no date)`
                    : p.weekOf
                      ? `promised for the week of ${dateDayMonth(p.weekOf)} (vague)`
                      : "no fixed date (vague)";
                return `${custName(state, p.customerId)} ${p.invoiceNos.join(" + ")}, ${inr(p.amount)} — ${why}.`;
              })
              .join(" ")}
          </p>
        ) : null}
      </div>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// What's at risk?
// ---------------------------------------------------------------------------

function AtRiskAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const o = outlook(state);
  const risky = state.replies
    .filter((r) => isDisputeActive(r) && (r.reading.outlookTreatment === "open_dispute" || r.reading.outlookTreatment === "open_dispute_deduction"))
    .sort((a, b) => overdueOf(state, b.invoiceNos[0] ?? "") - overdueOf(state, a.invoiceNos[0] ?? ""));
  const soft = state.promises
    .filter((p) => p.status === "at_risk" || p.status === "likely")
    .sort((a, b) => Number(b.status === "at_risk") - Number(a.status === "at_risk"));
  const amtOf = (r: (typeof risky)[number]) => (typeof r.reading.amountDisputed === "number" ? r.reading.amountDisputed : 0);

  const direct = (
    <>
      {o.atRiskCount > 0
        ? `${inr(o.atRisk)} across ${wordLower(o.atRiskCount)} open ${plural(o.atRiskCount, "dispute")} is at risk`
        : "No open disputes are counted at risk"}
      {o.pendingDeduction > 0 ? `, plus ${inr(o.pendingDeduction)} waiting on a credit note that hasn't been raised` : ""}.
      {soft.length > 0
        ? ` Beyond that, ${soft
            .map(
              (p) =>
                `${inr(p.amount)} from ${custShort(state, p.customerId)} is ${
                  p.status === "at_risk" ? "conditional on their buyer paying" : "only a vague cheque promise"
                }`,
            )
            .join(", and ")} — ${soft.length === 1 ? "it is not counted as firm" : "neither is counted as firm"}.`
        : ""}
    </>
  );

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      sources={`From ${state.replies.length} replies and ${state.promises.length} promises · as of 21 Dec, 11:59 pm`}
      actions={[
        askAction("Show open disputes", "Show open disputes", onAsk, true),
        { label: "Open Follow-ups", href: "/followups" },
      ]}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>What is at risk</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Invoice</th>
              <th scope="col" className="pw-table__num">
                Amount
              </th>
              <th scope="col">Why it&apos;s at risk</th>
            </tr>
          </thead>
          <tbody>
            {risky.map((r) => {
              const invNo = r.invoiceNos[0] ?? "";
              return (
                <tr key={r.id}>
                  <td>
                    <SourceLink href={`/customers/${r.customerId}`}>{r.customerName}</SourceLink>
                  </td>
                  <td>
                    <SourceLink href={`/invoices/${invNo}`}>{invNo}</SourceLink>
                  </td>
                  <td className="pw-table__num pw-amount">{inr(amtOf(r))}</td>
                  <td>
                    {r.reading.outlookTreatment === "open_dispute_deduction"
                      ? `Credit note pending: ${r.reading.whatTheySay}`
                      : `Dispute — ${(r.reading.disputeTypeLabel ?? "open dispute").toLowerCase()}. ${r.reading.suggestedNextStep ?? ""}`}
                  </td>
                </tr>
              );
            })}
            {soft.map((p) => (
              <tr key={p.id}>
                <td>
                  <SourceLink href={`/customers/${p.customerId}`}>{custName(state, p.customerId)}</SourceLink>
                </td>
                <td>
                  {p.invoiceNos.map((no, i) => (
                    <span key={no}>
                      {i > 0 ? " + " : ""}
                      <SourceLink href={`/invoices/${no}`}>{no}</SourceLink>
                    </span>
                  ))}
                </td>
                <td className="pw-table__num pw-amount">{inr(p.amount)}</td>
                <td>
                  {p.status === "at_risk"
                    ? `${p.firmness} promise (${p.id}): ${lowerFirst((p.conditions ?? "depends on a third party").replace(/\.$/, ""))}${p.note ? ` — ${lowerFirst(p.note)}` : ""}`
                    : `Vague promise (${p.id}): ${p.note ?? "no firm date"}`}
                </td>
              </tr>
            ))}
            {risky.length === 0 && soft.length === 0 ? (
              <tr>
                <td colSpan={4} className="pw-meta">
                  Nothing is at risk right now.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// E. What changed since yesterday?
// ---------------------------------------------------------------------------

function ChangedYesterdayAnswer({ resolved, followups }: AnswerProps) {
  const state = useWorkspace();
  const y = YESTERDAY_DATE;
  const payIn = state.payments.filter((p) => p.date.slice(0, 10) === y);
  const payTotal = sum(payIn.map((p) => p.amount));
  const replies = state.replies.filter((r) => r.receivedAt.slice(0, 10) === y);
  const delivered = state.activity.filter((e) => e.type === "followup_sent" && e.at.slice(0, 10) === y);
  const rules = state.activity.filter((e) => e.type === "rule_learned" && e.at.slice(0, 10) === y);
  const broken = state.promises.filter((p) => p.status === "broken");
  const keptYesterday = state.promises.filter((p) => p.keptOn === y);

  const parts = [
    `${payIn.length} ${payIn.length === 1 ? "credit" : "credits"} worth ${inr(payTotal)}`,
    `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`,
    `${delivered.length} ${delivered.length === 1 ? "follow-up" : "follow-ups"} delivered`,
  ];
  const direct = `Here's what changed since yesterday (Mon 21 Dec): ${parts.join(", ")}${
    rules.length > 0 ? `, and ${rules.length} new ${plural(rules.length, "rule")} learned` : ""
  }.`;

  const identifiedLeft = payIn.filter((p) => p.state === "needs_review" && p.proposedCustomerId);
  const identifiedSum = sum(identifiedLeft.map((p) => p.amount));
  const o = outlook(state);
  const summary =
    identifiedLeft.length > 0
      ? `If you clear the ${wordLower(identifiedLeft.length)} identified ${plural(identifiedLeft.length, "payment")} from yesterday, ${inr(
          identifiedSum,
        )} moves from “in review” to “in the bank” and December's collected figure rises to ${inr(o.inBank + identifiedSum)}.`
      : `Yesterday's identified payments are cleared. December's collected figure stands at ${inr(o.inBank)}.`;

  const payText = (p: (typeof payIn)[number]): string => {
    if (p.state === "applied" && p.applied) {
      const targets = [...new Set([...p.applied.allocations.map((a) => a.invoiceNo), ...p.applied.deductions.map((d) => d.invoiceNo)])];
      return `applied to ${targets.join(" + ") || "advance on account"}`;
    }
    if (p.state === "unidentified") return `${p.narration} → unidentified`;
    const rec = recommendedProposal(p);
    const target = rec && rec.allocations.length > 0 ? `proposed for ${rec.allocations.map((a) => a.invoiceNo).join(" + ")}` : "needs your OK";
    return `${target} (needs your OK${p.conflict ? ", conflict with a reply" : ""})`;
  };

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      meta={summary}
      sources={`From ${state.activity.length} activity events, ${state.payments.length} payments and ${state.replies.length} replies · as of 21 Dec, 11:59 pm`}
      actions={[
        { label: "Open Payments", href: "/payments", primary: true },
        { label: "Open Replies", href: "/replies?filter=needs-review" },
        { label: "Open Activity", href: "/memory?tab=activity" },
      ]}
      followups={followups}
    >
      <details className="pw-changed-group" open>
        <summary>
          <strong>Payments in</strong> · {payIn.length} {payIn.length === 1 ? "credit" : "credits"}, {inr(payTotal)}
        </summary>
        <ul className="pw-changed-group__list">
          {payIn.map((p) => (
            <li key={p.txnId}>
              <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>{" "}
              <strong>{p.proposedCustomerId ? custName(state, p.proposedCustomerId) : "Unidentified credit"}</strong>{" "}
              <span className="pw-amount">{inr(p.amount)}</span> → {payText(p)}
            </li>
          ))}
        </ul>
      </details>

      <details className="pw-changed-group" open>
        <summary>
          <strong>Replies</strong> · {replies.length} arrived
        </summary>
        <ul className="pw-changed-group__list">
          {[...replies]
            .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
            .map((r) => (
              <li key={r.id}>
                <SourceLink href={`/replies?filter=all&id=${r.id}`}>Reply {r.number}</SourceLink>{" "}
                <strong>{r.customerName}</strong> — {r.gist}{" "}
                <span className="pw-meta">({r.intentLabel.toLowerCase()})</span>
              </li>
            ))}
        </ul>
      </details>

      <details className="pw-changed-group" open>
        <summary>
          <strong>Follow-ups delivered</strong> · {delivered.length}
        </summary>
        <ul className="pw-changed-group__list">
          {delivered.map((e) => (
            <li key={e.id}>
              {e.refs.invoiceNo ? <SourceLink href={`/invoices/${e.refs.invoiceNo}`}>{e.refs.invoiceNo}</SourceLink> : null} {e.text}
            </li>
          ))}
        </ul>
      </details>

      <details className="pw-changed-group" open>
        <summary>
          <strong>Rules and promises</strong> · {rules.length} {plural(rules.length, "rule")} added
        </summary>
        <ul className="pw-changed-group__list">
          {rules.map((e) => (
            <li key={e.id}>
              {e.refs.ruleId ? <SourceLink href={`/memory?highlight=${e.refs.ruleId}`}>{e.refs.ruleId}</SourceLink> : null} {e.text}
            </li>
          ))}
          <li>
            <strong>Promises:</strong>{" "}
            {keptYesterday.length > 0
              ? `${keptYesterday.length} kept (${keptYesterday.map((p) => `${custShort(state, p.customerId)} ${p.invoiceNos[0]}`).join(", ")}). `
              : "None kept or broken yesterday. "}
            {broken.length > 0
              ? `${numWord(broken.length)} older ${broken.length === 1 ? "promise is" : "promises are"} still broken (${broken
                  .map((p) => custShort(state, p.customerId))
                  .join(", ")}).`
              : "No older promises are still broken."}
          </li>
        </ul>
      </details>
    </AnswerBlock>
  );
}

// ---------------------------------------------------------------------------
// F. What should I focus on today?
// ---------------------------------------------------------------------------

function shortLabelForHref(state: WorkspaceData, href: string): string {
  const payMatch = href.match(/^\/payments\/(TXN\d+)/);
  if (payMatch) {
    const p = state.payments.find((x) => x.txnId === payMatch[1]);
    if (p?.proposedCustomerId) return custShort(state, p.proposedCustomerId);
  }
  const invMatch = href.match(/^\/invoices\/(INV-\d+)/);
  if (invMatch) {
    const inv = state.invoices.find((i) => i.invoiceNo === invMatch[1]);
    if (inv) return custShort(state, inv.customerId);
  }
  const repMatch = href.match(/[?&]id=(R-\d+)/);
  if (repMatch) {
    const r = state.replies.find((x) => x.id === repMatch[1]);
    if (r) return r.customerName.split(" ")[0];
  }
  return "the first one";
}

function FocusTodayAnswer({ resolved, followups, onAsk }: AnswerProps) {
  const state = useWorkspace();
  const q = todayQueue(state);
  const cards = q.cards;
  // The reply decoding card(s) in today's queue — e.g. Konkan's "Ok".
  const openUnclear = cards.filter((c) => c.variant === "not-sure").length;
  const minutes = Math.max(5, Math.round(cards.length * 2.5));
  const more = q.groups.find((g) => g.id === "more_payments");
  const others = q.groups.filter((g) => g.id !== "more_payments");

  const direct =
    cards.length > 0 ? (
      <>
        {cards.length === 1 ? "Just this one, first" : `These ${wordLower(cards.length)}, in this order`}. It should take about{" "}
        {minutes} minutes; it moves <strong>{inr(q.totalAtStake)}</strong>
        {openUnclear === 1
          ? " and clears the one reply I couldn't read."
          : openUnclear > 1
            ? ` and clears the ${openUnclear} replies I couldn't read.`
            : "."}
      </>
    ) : (
      q.headline
    );

  const actions: AnswerAction[] = [];
  if (cards.length > 0) {
    const label = shortLabelForHref(state, cards[0].primaryHref);
    actions.push({ label: `Start with ${label}`, href: cards[0].primaryHref, primary: true });
  }

  return (
    <AnswerBlock
      question={resolved.question}
      direct={direct}
      sources={`From today's queue: ${cards.length} ${plural(cards.length, "decision")} and ${q.groups.length} waiting ${plural(q.groups.length, "group")} · as of 22 Dec, 9:30 am`}
      actions={actions}
      followups={followups}
    >
      {cards.length > 0 ? (
        <ol className="pw-focus-list">
          {cards.map((card, i) => (
            <li key={card.cardId} className="pw-focus-list__item">
              <p className="pw-focus-list__title">
                <span className="pw-focus-list__rank">{i + 1}</span>
                <SourceLink href={card.primaryHref}>{card.title}</SourceLink>
              </p>
              <p className="pw-meta">
                {card.eyebrow} · about 2 min · {card.amountLabel} · {card.primaryAction}
              </p>
              <p className="pw-meta">{card.note}</p>
            </li>
          ))}
        </ol>
      ) : null}

      {cards.length > 0 ? (
        <p className="pw-meta">
          {more
            ? `Then, when you have another 20 minutes: the ${more.count} remaining ${plural(more.count, "payment")} (${inr(more.total ?? 0)}). Nothing breaks if they wait until after lunch.`
            : "Nothing else is waiting right now."}
          {others.length > 0 ? ` Also waiting: ${others.map((g) => g.label).join("; ")}.` : ""}
        </p>
      ) : null}
    </AnswerBlock>
  );
}
