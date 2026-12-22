"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { cx, dateDayMonth, dateFull, dateShort, inr, plural, NOW_DATE } from "@/lib/format";
import { recommendedProposal } from "@/lib/proposals";
import { customerPosition, sequenceForInvoice } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";
import { AnswerBlock, type AnswerAction, type AnswerFollowup } from "./AnswerBlock";
import { SourceLink } from "./SourceLink";

const PAUSE_PHRASE: Record<string, string> = {
  paused_promise: "promise active",
  paused_vague_promise: "vague promise",
  paused_payment_review: "payment in review",
  paused_dispute: "dispute open",
  paused_ooo: "out of office",
  paused_claimed: "payment claimed",
  paused_unclear: "reply needs reading",
  paused_stop: "stop request",
  paused_extension: "extension request",
  soft_follow_up: "soft follow-up scheduled",
  run_paused: "paused by you",
  stopped: "do not email",
};

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

export interface CustomerAnswerProps {
  customerId: string;
  question: string;
  followups: AnswerFollowup[];
}

/** The full-position answer for any customer (used by "What's Trident's full position?" and name lookups). */
export function CustomerAnswer({ customerId, question, followups }: CustomerAnswerProps) {
  const state = useWorkspace();
  const pos = useMemo(() => customerPosition(state, customerId), [state, customerId]);

  if (!pos) {
    return (
      <AnswerBlock
        question={question}
        direct="I couldn't find that customer in this workspace."
        followups={followups}
      />
    );
  }

  const customer = pos.customer;
  const primary = customer.contacts.find((c) => c.role === "primary") ?? customer.contacts[0];
  const openInvoices = pos.openInvoices;
  const openCount = openInvoices.length;
  const owe = pos.totalOutstanding;
  const allPastDue = openCount > 0 && openInvoices.every((r) => r.invoice.dueDate < NOW_DATE);

  const reviewPayments = pos.payments.filter((p) => p.state === "needs_review");
  const appliedPayments = pos.payments.filter((p) => p.state === "applied" && p.applied);
  const activePromises = pos.promises.filter((p) => p.status === "active" || p.status === "likely" || p.status === "at_risk");

  // ---- Narrative ---------------------------------------------------------
  const sentences: ReactNode[] = [];
  if (owe > 0) {
    sentences.push(
      <span key="owe">
        {customer.name} owes <strong>{inr(owe)}</strong> across {openCount} {plural(openCount, "invoice")}
        {allPastDue ? ", all past due" : ""}.
      </span>,
    );
  } else {
    sentences.push(<span key="owe">{customer.name} has no outstanding invoices.</span>);
  }

  reviewPayments.slice(0, 2).forEach((p) => {
    const rec = recommendedProposal(p);
    const alloc = rec?.allocations ?? [];
    const exact =
      alloc.length > 0 &&
      (rec?.deductions.length ?? 0) === 0 &&
      alloc.every((a) => {
        const inv = state.invoices.find((x) => x.invoiceNo === a.invoiceNo);
        return !!inv && Math.abs(inv.amount - a.amount) < 1;
      });
    const altText = typeof rec?.summary === "string" ? rec.summary : "";
    sentences.push(
      <span key={`pay-${p.txnId}`}>
        {" "}
        {inr(p.amount)} arrived on {dateDayMonth(p.date)} ({p.txnId}) and is waiting in Payments for your review
        {exact
          ? ` — it is exactly ${alloc.map((a) => a.invoiceNo).join(" + ")}, so I recommended that split`
          : alloc.length > 0
            ? ` — I proposed ${alloc.map((a) => `${a.invoiceNo} ${inr(a.amount)}`).join(" + ")}`
            : ""}
        .{exact && altText && /oldest/i.test(altText) ? ` The alternative would pay the oldest invoices first instead.` : ""}
      </span>,
    );
  });

  if (reviewPayments.length === 0 && appliedPayments.length > 0) {
    const p = appliedPayments[0];
    const a = p.applied!;
    const targets = [...a.allocations.map((x) => x.invoiceNo), ...a.deductions.map((x) => x.invoiceNo)];
    sentences.push(
      <span key="applied">
        On {dateDayMonth(p.date)} {inr(p.amount)} ({p.txnId}) was applied
        {targets.length > 0 ? ` to ${[...new Set(targets)].join(" + ")}` : ""}
        {a.advance > 0 ? ` with ${inr(a.advance)} held as an advance` : ""}.
      </span>,
    );
  }

  activePromises.forEach((p) => {
    const when = p.promisedFor
      ? dateFull(p.promisedFor)
      : p.weekOf
        ? `the week of ${dateDayMonth(p.weekOf)}`
        : "no fixed date";
    sentences.push(
      <span key={`prom-${p.id}`}>
        {" "}
        A {p.firmness} promise of {inr(p.amount)} is on record for {when} ({p.id})
        {p.status === "at_risk" && p.conditions ? `, conditional on ${lowerFirst(p.conditions.replace(/\.$/, ""))}` : ""}.
      </span>,
    );
  });

  // Follow-up state across open invoices.
  const reasons = new Map<string, string[]>();
  for (const row of openInvoices) {
    const seq = sequenceForInvoice(state, row.invoice, row.flags);
    const phrase = PAUSE_PHRASE[seq.state];
    if (phrase) {
      const list = reasons.get(phrase) ?? [];
      list.push(row.invoice.invoiceNo);
      reasons.set(phrase, list);
    }
  }
  const followupSentence =
    reasons.size > 0
      ? `Reminders paused: ${[...reasons.entries()].map(([phrase, nos]) => `${phrase} (${nos.join(", ")})`).join("; ")}.`
      : openCount > 0
        ? "No reminders are paused right now."
        : "Nothing to follow up.";

  // ---- Actions -----------------------------------------------------------
  const actions: AnswerAction[] = [];
  if (reviewPayments.length > 0) {
    actions.push({ label: "Review the split", href: `/payments/${reviewPayments[0].txnId}`, primary: true });
    actions.push({ label: "Open customer page", href: `/customers/${customer.id}` });
  } else {
    actions.push({ label: "Open customer page", href: `/customers/${customer.id}`, primary: true });
    if (openCount > 0) actions.push({ label: "Open Follow-ups", href: "/followups" });
  }

  const sources = `From ${pos.invoices.length} ${plural(pos.invoices.length, "invoice")}, ${pos.replies.length} ${plural(pos.replies.length, "reply")}, ${pos.payments.length} ${plural(pos.payments.length, "payment")} and ${pos.promises.length} ${plural(pos.promises.length, "promise")} for ${customer.name} · as of 21 Dec, 11:59 pm`;

  const scopedRules = state.rules.filter((r) => r.scope.customerId === customerId);

  return (
    <AnswerBlock
      question={question}
      meta={
        <>
          <strong>{customer.name}</strong> · contact {primary?.name ?? "—"}
          {primary?.email ? ` (${primary.email})` : ""} · {pos.invoices.length} {plural(pos.invoices.length, "invoice")},{" "}
          {inr(owe)} outstanding
        </>
      }
      direct={
        <>
          {sentences} {followupSentence}
        </>
      }
      sources={sources}
      actions={actions}
      followups={followups}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>{customer.name} — invoices</caption>
          <thead>
            <tr>
              <th scope="col">Invoice</th>
              <th scope="col">Due</th>
              <th scope="col" className="pw-table__num">
                Days overdue
              </th>
              <th scope="col" className="pw-table__num">
                Amount
              </th>
              <th scope="col" className="pw-table__num">
                Outstanding
              </th>
              <th scope="col">Flags</th>
            </tr>
          </thead>
          <tbody>
            {[...pos.invoices]
              .sort((a, b) => Number(b.totals.outstanding > 0) - Number(a.totals.outstanding > 0) || a.invoice.dueDate.localeCompare(b.invoice.dueDate))
              .map((row) => {
                const chips = row.flags.filter((f) => f.id !== "paid");
                return (
                  <tr key={row.invoice.invoiceNo}>
                    <td>
                      <SourceLink href={`/invoices/${row.invoice.invoiceNo}`}>{row.invoice.invoiceNo}</SourceLink>
                    </td>
                    <td>{dateShort(row.invoice.dueDate)}</td>
                    <td className="pw-table__num">{row.overdueDays > 0 ? row.overdueDays : "—"}</td>
                    <td className="pw-table__num pw-amount">{inr(row.invoice.amount)}</td>
                    <td className="pw-table__num pw-amount">{inr(row.totals.outstanding)}</td>
                    <td>
                      {chips.length === 0 ? (
                        <span className="pw-meta">{row.totals.outstanding > 0 ? "Open" : "Closed"}</span>
                      ) : (
                        <div className="pw-row">
                          {chips.map((f) => (
                            <span
                              key={f.id}
                              className={cx(
                                "pw-chip",
                                f.id === "promised"
                                  ? "pw-chip--attention"
                                  : f.id === "disputed" || f.id === "promise_broken"
                                    ? "pw-chip--conflict"
                                    : "pw-chip--info",
                              )}
                              title={f.detail}
                            >
                              {f.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {pos.payments.length > 0 ? (
        <div className="pw-table-wrap">
          <table className="pw-table">
            <caption>Money received — {customer.name}</caption>
            <thead>
              <tr>
                <th scope="col">Bank credit</th>
                <th scope="col">Date</th>
                <th scope="col" className="pw-table__num">
                  Amount
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.payments.map((p) => {
                const rec = recommendedProposal(p);
                let statusText: string;
                if (p.state === "applied" && p.applied) {
                  const targets = [
                    ...new Set([
                      ...p.applied.allocations.map((a) => a.invoiceNo),
                      ...p.applied.deductions.map((d) => d.invoiceNo),
                    ]),
                  ];
                  statusText = `Applied to ${targets.join(" + ") || "advance on account"}`;
                } else if (p.state === "needs_review") {
                  statusText = `Waiting for your review${rec && rec.allocations.length > 0 ? ` · ${rec.allocations.map((a) => a.invoiceNo).join(" + ")}` : ""}`;
                } else {
                  statusText = "Unidentified";
                }
                return (
                  <tr key={p.txnId}>
                    <td>
                      <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>
                    </td>
                    <td>{dateShort(p.date)}</td>
                    <td className="pw-table__num pw-amount">{inr(p.amount)}</td>
                    <td>
                      <span
                        className={cx(
                          "pw-chip",
                          p.state === "needs_review" ? "pw-chip--attention" : p.state === "applied" ? "pw-chip--brand" : "pw-chip--info",
                        )}
                      >
                        {statusText}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {pos.promises.length > 0 ? (
        <div className="pw-table-wrap">
          <table className="pw-table">
            <caption>Promises — {customer.name}</caption>
            <thead>
              <tr>
                <th scope="col">Promise</th>
                <th scope="col">Invoice</th>
                <th scope="col" className="pw-table__num">
                  Amount
                </th>
                <th scope="col">For</th>
                <th scope="col">Firmness and status</th>
              </tr>
            </thead>
            <tbody>
              {pos.promises.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.id}</strong>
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
                    {p.promisedFor
                      ? dateFull(p.promisedFor)
                      : p.weekOf
                        ? `Week of ${dateDayMonth(p.weekOf)}`
                        : (p.conditions ?? "No date")}
                  </td>
                  <td>
                    <span className={cx("pw-chip", p.status === "broken" ? "pw-chip--conflict" : p.status === "active" ? "pw-chip--brand" : "pw-chip--info")}>
                      {p.firmness} · {p.status.replace(/_/g, " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {pos.replies.length > 0 ? (
        <div className="pw-table-wrap">
          <table className="pw-table">
            <caption>Replies — {customer.name}</caption>
            <thead>
              <tr>
                <th scope="col">Reply</th>
                <th scope="col">Date</th>
                <th scope="col">Intent</th>
                <th scope="col">What it says</th>
              </tr>
            </thead>
            <tbody>
              {pos.replies.map((r) => (
                <tr key={r.id}>
                  <td>
                    <SourceLink href={`/replies?filter=all&id=${r.id}`}>Reply {r.number}</SourceLink>
                  </td>
                  <td>{dateShort(r.receivedAt.slice(0, 10))}</td>
                  <td>
                    <span className="pw-chip">{r.intentLabel}</span>
                  </td>
                  <td>{r.gist}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="pw-answer-block__meta">
        <p className="pw-eyebrow">Rules in play</p>
        {scopedRules.length === 0 ? (
          <p className="pw-meta">
            No rules are scoped to {customer.name} yet; general payment-matching and follow-up rules apply.
          </p>
        ) : (
          <ul className="pw-rail-list">
            {scopedRules.map((r) => (
              <li key={r.id} className="pw-row">
                <strong>{r.id}</strong>
                <span>{r.statement}</span>
                <span className={cx("pw-chip", r.status === "on" ? "pw-chip--brand" : "pw-chip--attention")}>
                  {r.status === "on" ? "On" : "Off"}
                </span>
                <Link className="pw-link" href={`/memory?highlight=${r.id}`}>
                  Open in Memory
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AnswerBlock>
  );
}

