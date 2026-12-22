"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AgentNote } from "@/components/domain/AgentNote";
import { ConfidencePill } from "@/components/domain/ConfidencePill";
import { CopyButton } from "@/components/ui/CopyButton";
import type { EvidenceStrength, Payment } from "@/data/types";
import { cx, dateFull, dateShort, inr } from "@/lib/format";
import { customerName, isExcluded, type WorkspaceData } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

export function strengthClass(strength: EvidenceStrength): string {
  switch (strength) {
    case "strong":
      return "pw-chip--brand";
    case "medium":
      return "pw-chip--info";
    case "weak":
      return "pw-chip--attention";
    case "negative":
      return "pw-chip--conflict";
    default:
      return "";
  }
}

export function strengthLabel(strength: EvidenceStrength): string {
  return strength.charAt(0).toUpperCase() + strength.slice(1);
}

export interface EvidenceTableProps {
  payment: Payment;
}

/** Evidence table: signal / what I found / strength (real seed values). */
export function EvidenceTable({ payment }: EvidenceTableProps) {
  return (
    <div className="pw-table-wrap pw-evidence-table">
      <table className="pw-table">
        <caption>What I checked for {payment.txnId}</caption>
        <thead>
          <tr>
            <th scope="col">Signal</th>
            <th scope="col">What I found</th>
            <th scope="col">Strength</th>
          </tr>
        </thead>
        <tbody>
          {payment.evidence.map((e, i) => (
            <tr key={`${e.signal}-${i}`}>
              <td>{e.signal}</td>
              <td>{e.finding}</td>
              <td>
                <span className={cx("pw-chip", strengthClass(e.strength))}>{strengthLabel(e.strength)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface UnidentifiedPanelProps {
  txnId: string;
  /** Called after the credit is assigned to a customer. */
  onAssigned?: (customerId: string) => void;
  /** Hide the credit header when the workspace strip already shows it. */
  compactHeader?: boolean;
}

/**
 * Identify / park flow for unidentified credits: evidence, closest-name
 * alternatives, customer search and assign, mark as not a customer payment
 * (applies rule R3 for cash deposits) and park with a reminder date and note.
 */
export function UnidentifiedPanel({ txnId, onAssigned, compactHeader = false }: UnidentifiedPanelProps) {
  const router = useRouter();
  const state = useWorkspace();
  const markNotCustomerPayment = useWorkspace((s) => s.markNotCustomerPayment);
  const parkUnidentified = useWorkspace((s) => s.parkUnidentified);
  const assignPaymentToCustomer = useWorkspace((s) => s.assignPaymentToCustomer);

  const [query, setQuery] = useState("");
  const [remindOn, setRemindOn] = useState(state.parked?.[txnId]?.remindOn ?? "2026-12-29");
  const [note, setNote] = useState(state.parked?.[txnId]?.note ?? "");

  const p = state.payments.find((x) => x.txnId === txnId);
  if (!p) return <p className="pw-meta">That payment is not in this workspace.</p>;

  const excluded = isExcluded(state, txnId);
  const parked = state.parked?.[txnId];
  const rule = p.ruleHint?.ruleId ? state.rules.find((r) => r.id === p.ruleHint?.ruleId) : undefined;

  const q = query.trim().toLowerCase();
  const matches = q
    ? state.customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.aliases.some((a) => a.toLowerCase().includes(q)),
      )
    : [];
  const noMatch = q.length > 0 && matches.length === 0;

  const suggestion = p.unidentified?.reason === "not_customer_payment";

  return (
    <div className="pw-unid">
      {!compactHeader ? (
        <div className="pw-unid__head">
          <div>
            <p className="pw-eyebrow">{p.txnId} · {dateFull(p.date)}</p>
            <h2 className="pw-unid__amount pw-amount">{inr(p.amount)}</h2>
          </div>
          <ConfidencePill band={p.band} />
        </div>
      ) : null}

      <div className="pw-mono-block">
        <code className="pw-mono">{p.narration}</code>
        <CopyButton text={p.narration} />
      </div>

      {excluded ? (
        <div className="pw-callout pw-callout--neutral" role="status">
          <p>
            <strong>Not a customer payment.</strong> This credit is excluded: it won&apos;t be counted in receivables or
            December&apos;s outlook.
          </p>
          {rule ? (
            <p className="pw-meta">
              Applied rule{" "}
              <a className="pw-source-link" href={`/memory?highlight=${rule.id}`}>
                {rule.id}
              </a>
              : {rule.statement} Used {rule.usage.count} {rule.usage.count === 1 ? "time" : "times"}.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <AgentNote band="unsure">
            I can&apos;t tell whose this is yet. Here&apos;s what the bank gave us and what I checked.
            {p.unidentified?.note ? ` ${p.unidentified.note}` : ""}
          </AgentNote>

          <EvidenceTable payment={p} />

          {p.alternatives.length > 0 ? (
            <div className="pw-callout pw-callout--neutral">
              <p className="pw-eyebrow">Closest name</p>
              {p.alternatives.map((a) => (
                <p key={a.customerId} className="pw-unid__alt">
                  <strong>{a.label}</strong>{" "}
                  <span className={cx("pw-chip", strengthClass(a.strength))}>{strengthLabel(a.strength)}</span>
                  <br />
                  <span className="pw-meta">{a.reason}</span>
                </p>
              ))}
              <p className="pw-meta">
                I don&apos;t think this is theirs. Search below if you know the customer.
              </p>
            </div>
          ) : null}

          <section className="pw-unid__section" aria-labelledby={`unid-search-${txnId}`}>
            <h3 id={`unid-search-${txnId}`} className="pw-card__title">
              Whose payment is it?
            </h3>
            <label className="pw-field">
              <span className="pw-field__label">Search customers</span>
              <input
                className="pw-input"
                type="search"
                placeholder="Search by customer name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {noMatch ? (
              <p className="pw-callout pw-callout--neutral pw-unid__nomatch" role="status">
                <strong>&ldquo;{query.trim()}&rdquo; is not in your customer list.</strong>{" "}
                {p.alternatives[0]
                  ? `The closest name is ${p.alternatives[0].label}, but ${p.alternatives[0].reason.replace(/^Closest name is [^,]+, but they /, "they ")}`
                  : "Check the spelling, or park this credit for later."}
              </p>
            ) : null}
            {matches.length > 0 ? (
              <ul className="pw-unid__matches">
                {matches.map((c) => (
                  <li key={c.id} className="pw-unid__match">
                    <span>
                      <strong>{c.name}</strong>{" "}
                      <span className="pw-meta">· {state.invoices.filter((i) => i.customerId === c.id).length} invoices</span>
                    </span>
                    <button
                      type="button"
                      className="pw-btn pw-btn--secondary pw-btn--small"
                      onClick={() => {
                        assignPaymentToCustomer(txnId, c.id);
                        if (onAssigned) onAssigned(c.id);
                        else router.push(`/payments/${txnId}`);
                      }}
                    >
                      Assign to {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="pw-row">
              <button
                type="button"
                className="pw-btn pw-btn--secondary pw-btn--small"
                disabled
                aria-disabled="true"
                title="Not available in this prototype"
              >
                Create a new customer
              </button>
              <span className="pw-meta">Not available in this prototype</span>
            </div>
          </section>

          <section className="pw-unid__section" aria-labelledby={`unid-actions-${txnId}`}>
            <h3 id={`unid-actions-${txnId}`} className="pw-card__title">
              Or leave it as it is
            </h3>

            <div className="pw-callout pw-callout--neutral">
              <p>
                <strong>Not a customer payment</strong>{" "}
                <span className="pw-meta">
                  {p.unidentified?.suggestedReason === "cash_deposit" ? "· Reason: cash deposit or bank credit" : "· e.g. bank charge, interest or own transfer"}
                </span>
              </p>
              {rule ? (
                <p className="pw-meta">
                  Uses rule <strong>{rule.id}</strong>: {rule.statement} (used {rule.usage.count}{" "}
                  {rule.usage.count === 1 ? "time" : "times"} so far)
                </p>
              ) : null}
              <div className="pw-row">
                <button
                  type="button"
                  className={cx("pw-btn pw-btn--small", suggestion || rule ? "pw-btn--primary" : "pw-btn--secondary")}
                  onClick={() => markNotCustomerPayment(txnId)}
                >
                  Mark as not a customer payment
                </button>
                <span className="pw-meta">It won&apos;t be counted in receivables or December&apos;s outlook.</span>
              </div>
            </div>

            <div className="pw-park">
              {parked ? (
                <p className="pw-callout pw-callout--info" role="status">
                  <strong>Parked.</strong> Reminder set for {dateShort(parked.remindOn)}
                  {parked.note ? ` · Note: ${parked.note}` : ""}. You can update the reminder below.
                </p>
              ) : null}
              <div className="pw-park__row">
                <label className="pw-field">
                  <span className="pw-field__label">Remind me on</span>
                  <input
                    className="pw-input"
                    type="date"
                    value={remindOn}
                    min="2026-12-22"
                    onChange={(e) => setRemindOn(e.target.value || "2026-12-29")}
                  />
                </label>
                <label className="pw-field pw-park__note">
                  <span className="pw-field__label">Note (optional)</span>
                  <input
                    className="pw-input"
                    type="text"
                    placeholder="e.g. Ask Priya if this is theirs"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="pw-btn pw-btn--secondary pw-btn--small"
                  onClick={() => parkUnidentified(txnId, { remindOn, note })}
                >
                  Leave unidentified and remind me on {dateShort(remindOn)}
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export function paymentCustomerLabel(state: WorkspaceData, p: Payment): string {
  return paymentDisplayCustomer(state, p);
}

function paymentDisplayCustomer(state: WorkspaceData, p: Payment): string {
  if (p.state === "unidentified") {
    if (p.unidentified?.reason === "not_customer_payment") return "Not a customer payment";
    return "I don't know whose this is";
  }
  return customerName(state, p.proposedCustomerId);
}
