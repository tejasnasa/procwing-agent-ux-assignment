"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SourceLink } from "@/components/domain/SourceLink";
import { StartFollowupSheet } from "@/components/domain/StartFollowupSheet";
import { cx, dateFull, dateShort, inr, plural } from "@/lib/format";
import {
  INVOICE_STATUS_LABEL,
  customerPosition,
  dueText,
  type InvoiceFlag,
  type InvoiceStatus,
} from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";
import { NotFoundBlock } from "./Placeholder";

function statusChipClass(status: InvoiceStatus): string {
  if (status === "paid" || status === "paid_with_deduction") return "pw-chip--brand";
  if (status === "part_paid") return "pw-chip--attention";
  return "pw-chip--unsure";
}

function flagChipClass(flag: InvoiceFlag): string {
  switch (flag.id) {
    case "disputed":
    case "promise_broken":
      return "pw-chip--conflict";
    case "payment_in_review":
    case "payment_claimed":
    case "stop_requested":
    case "do_not_email":
    case "promised":
      return "pw-chip--attention";
    case "likely_settled_dispute":
      return "pw-chip--info";
    default:
      return "";
  }
}

const CONTACT_FLAG_LABELS: Record<string, string> = {
  do_not_email: "Do not email",
  requested_in_reply: "Requested in reply",
  phone_only: "Phone only",
};

/** Customer position: contacts, outstanding, open invoices, promises, rules, advances, payments and replies. */
export function Customer({ slug }: { slug: string }) {
  const state = useWorkspace();
  const openAsk = useWorkspace((s) => s.openAsk);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pos = useMemo(() => customerPosition(state, slug), [state, slug]);

  if (!pos) return <NotFoundBlock />;

  const { customer, openInvoices, closedInvoices, totalOutstanding, promises, activePromises, rules, payments, advances, replies, tasks } = pos;

  return (
    <div className="pw-page pw-customer">
      <section className="pw-detail-head" aria-label="Customer header">
        <div className="pw-detail-head__main">
          <p className="pw-eyebrow">
            <Link className="pw-link" href="/invoices?tab=customers">
              Customers
            </Link>{" "}
            › {customer.name}
          </p>
          <div className="pw-detail-head__title-row">
            <h1 className="pw-page-title">{customer.name}</h1>
            {openInvoices.length > 0 ? (
              <span className="pw-chip pw-chip--attention">
                {openInvoices.length} open {plural(openInvoices.length, "invoice")}
              </span>
            ) : (
              <span className="pw-chip pw-chip--brand">All invoices closed</span>
            )}
          </div>
          <ul className="pw-contacts" aria-label="Contacts">
            {customer.contacts.map((c) => (
              <li key={c.id} className={cx("pw-contact", c.status === "pending" && "pw-contact--pending")}>
                <span className="pw-contact__name">{c.name}</span>
                <span className="pw-chip pw-chip--info">{c.role === "primary" ? "Primary" : c.role === "ap" ? "Accounts payable" : "Payments"}</span>
                {c.status === "pending" ? <span className="pw-chip pw-chip--attention">Pending</span> : null}
                {c.flags.map((f) => (
                  <span key={f} className="pw-chip">
                    {CONTACT_FLAG_LABELS[f] ?? f}
                  </span>
                ))}
                <span className="pw-meta">
                  {c.email ?? "No email"}
                  {c.phone ? ` · ${c.phone}` : ""}
                  {c.sourceReplyId ? ` · from ${c.sourceReplyId}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="pw-detail-head__side">
          <div>
            <p className="pw-eyebrow">Total outstanding</p>
            <span className="pw-amount pw-detail-head__amount">{inr(totalOutstanding)}</span>
            <p className="pw-meta">
              {openInvoices.length} open of {pos.invoices.length} invoices · {inr(pos.totalInvoiced)} invoiced
            </p>
          </div>
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => setSheetOpen(true)}>
              Start follow-up
            </button>
            <button
              type="button"
              className="pw-btn pw-btn--secondary pw-btn--small"
              onClick={(e) => openAsk(`What's ${customer.name}'s full position?`, e.currentTarget)}
            >
              Ask about this customer
            </button>
          </div>
        </div>
      </section>

      {tasks.length > 0 ? (
        <div className="pw-callout pw-callout--amber">
          <p className="pw-eyebrow">Open tasks from payments</p>
          {tasks.map((t) => (
            <p key={t.id}>
              <strong>{t.id}</strong> · {t.title} · due {dateShort(t.dueOn)}
              {t.txnId ? (
                <>
                  {" "}
                  · <SourceLink href={`/payments/${t.txnId}`}>{t.txnId}</SourceLink>
                </>
              ) : null}
            </p>
          ))}
        </div>
      ) : null}

      <div className="pw-detail-grid">
        <div className="pw-detail__main">
          <section className="pw-card" aria-labelledby="cust-open-heading">
            <div className="pw-workspace__section-head">
              <h2 id="cust-open-heading" className="pw-card__title">
                Open invoices
              </h2>
              <span className="pw-meta">
                {openInvoices.length} open · {inr(totalOutstanding)} outstanding
              </span>
            </div>
            {openInvoices.length === 0 ? (
              <p className="pw-meta">No open invoices. All {closedInvoices.length} invoices are paid.</p>
            ) : (
              <div className="pw-table-wrap">
                <table className="pw-table">
                  <caption>{customer.name} — open invoices</caption>
                  <thead>
                    <tr>
                      <th scope="col">Invoice</th>
                      <th scope="col">Due</th>
                      <th scope="col" className="pw-table__num">
                        Amount
                      </th>
                      <th scope="col" className="pw-table__num">
                        Outstanding
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openInvoices.map((row) => {
                      const chips = row.flags.filter((f) => f.id !== "paid");
                      return (
                        <tr key={row.invoice.invoiceNo}>
                          <td>
                            <Link className="pw-link pw-amount" href={`/invoices/${row.invoice.invoiceNo}`}>
                              {row.invoice.invoiceNo}
                            </Link>
                          </td>
                          <td>
                            <span>{dateShort(row.invoice.dueDate)}</span>
                            <br />
                            <span className="pw-meta">{dueText(row)}</span>
                          </td>
                          <td className="pw-table__num pw-amount">{inr(row.invoice.amount)}</td>
                          <td className="pw-table__num pw-amount pw-ledger__outstanding">{inr(row.totals.outstanding)}</td>
                          <td>
                            <span className={cx("pw-chip", statusChipClass(row.totals.status))}>
                              {INVOICE_STATUS_LABEL[row.totals.status]}
                            </span>
                          </td>
                          <td>
                            {chips.length === 0 ? (
                              <span className="pw-meta">—</span>
                            ) : (
                              <div className="pw-row">
                                {chips.map((f) => (
                                  <span key={f.id} className={cx("pw-chip", flagChipClass(f))} title={f.detail}>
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
            )}
            {closedInvoices.length > 0 ? (
              <p className="pw-meta">
                Closed:{" "}
                {closedInvoices.map((r, i) => (
                  <span key={r.invoice.invoiceNo}>
                    {i > 0 ? " · " : ""}
                    <SourceLink href={`/invoices/${r.invoice.invoiceNo}`}>{r.invoice.invoiceNo}</SourceLink> (
                    {INVOICE_STATUS_LABEL[r.totals.status].toLowerCase()})
                  </span>
                ))}
              </p>
            ) : null}
          </section>

          <section className="pw-card" aria-labelledby="cust-promises-heading">
            <h2 id="cust-promises-heading" className="pw-card__title">
              Promises
            </h2>
            {promises.length === 0 ? (
              <p className="pw-meta">No promises recorded for this customer.</p>
            ) : (
              <div className="pw-table-wrap">
                <table className="pw-table">
                  <caption>Active promises first, then history</caption>
                  <thead>
                    <tr>
                      <th scope="col">Promise</th>
                      <th scope="col">Invoices</th>
                      <th scope="col" className="pw-table__num">
                        Amount
                      </th>
                      <th scope="col">For</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...promises]
                      .sort((a, b) => Number(b.status === "active") - Number(a.status === "active"))
                      .map((p) => (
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
                            {p.promisedFor ? dateFull(p.promisedFor) : p.weekOf ? `Week of ${p.weekOf}` : "No date"}
                            <br />
                            <span className="pw-meta">{p.firmness}</span>
                          </td>
                          <td>
                            <span
                              className={cx(
                                "pw-chip",
                                p.status === "broken"
                                  ? "pw-chip--conflict"
                                  : p.status === "active" || p.status === "likely" || p.status === "at_risk"
                                    ? "pw-chip--attention"
                                    : "pw-chip--brand",
                              )}
                            >
                              {p.status.replace(/_/g, " ")}
                              {p.brokenDays ? ` · ${p.brokenDays}d late` : ""}
                            </span>
                            {p.txnId ? (
                              <>
                                {" "}
                                <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>
                              </>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="pw-card" aria-labelledby="cust-payments-heading">
            <h2 id="cust-payments-heading" className="pw-card__title">
              Recent payments
            </h2>
            {advances.length > 0 ? (
              <div className="pw-callout pw-callout--amber">
                <p className="pw-eyebrow">Unapplied advances</p>
                {advances.map((a) => (
                  <p key={a.txnId}>
                    <strong className="pw-amount">{inr(a.amount)}</strong> on account from{" "}
                    <SourceLink href={`/payments/${a.txnId}`}>{a.txnId}</SourceLink> · {dateShort(a.at.slice(0, 10))}. I&apos;ll
                    suggest it against their next new invoice.
                  </p>
                ))}
              </div>
            ) : null}
            {payments.length === 0 ? (
              <p className="pw-meta">No bank credits for this customer yet.</p>
            ) : (
              <ul className="pw-rail-list">
                {payments.map((p) => {
                  const prop = p.state === "needs_review" ? p.proposals.find((q) => q.recommended) ?? p.proposals[0] : undefined;
                  const allocs = p.state === "applied" && p.applied ? p.applied.allocations : prop?.allocations ?? [];
                  const deds = p.state === "applied" && p.applied ? p.applied.deductions : prop?.deductions ?? [];
                  const adv = p.state === "applied" && p.applied ? p.applied.advance : prop?.advance ?? 0;
                  return (
                    <li key={p.txnId} className="pw-rail-row pw-rail-row--wide">
                      <span>
                        <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>{" "}
                        <span className="pw-meta">· {dateShort(p.date)}</span>
                      </span>
                      <span className="pw-amount">{inr(p.amount)}</span>
                      <span className="pw-meta">
                        {allocs.map((a) => `${a.invoiceNo} ${inr(a.amount)}`).join(" + ")}
                        {deds.map((d) => `${allocs.length ? " + " : ""}${inr(d.amount)} ${d.label}`).join("")}
                        {adv > 0 ? `${allocs.length ? " + " : ""}${inr(adv)} advance` : ""}
                      </span>
                      <span
                        className={cx(
                          "pw-chip",
                          p.state === "applied" ? "pw-chip--brand" : p.state === "needs_review" ? "pw-chip--attention" : "pw-chip--unsure",
                        )}
                      >
                        {p.state === "applied" ? (p.applied?.by === "meera" ? "Applied by Meera" : "Applied by ProcWing") : p.state === "needs_review" ? "In review" : "Unidentified"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="pw-card" aria-labelledby="cust-replies-heading">
            <h2 id="cust-replies-heading" className="pw-card__title">
              Replies
            </h2>
            {replies.length === 0 ? (
              <p className="pw-meta">No replies from this customer.</p>
            ) : (
              <ul className="pw-rail-list">
                {[...replies]
                  .sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1))
                  .map((r) => (
                    <li key={r.id}>
                      <Link className="pw-link" href={`/replies?filter=${r.state === "needs_review" ? "needs-review" : "all"}&id=${r.id}`}>
                        {r.id} · {r.intentLabel}
                      </Link>{" "}
                      <span className="pw-meta">
                        · {dateShort(r.receivedAt)} · {r.invoiceNos.join(", ")} ·{" "}
                        {r.state === "needs_review" ? "needs review" : "auto-closed"}
                      </span>
                      <p className="pw-meta">{r.gist}</p>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="pw-detail__rail">
          <section className="pw-card" aria-labelledby="cust-rules-heading">
            <h2 id="cust-rules-heading" className="pw-card__title">
              Rules that apply
            </h2>
            <p className="pw-meta">
              {rules.length} {plural(rules.length, "rule")} shaped how I read this customer&apos;s payments and replies.
            </p>
            {rules.length === 0 ? (
              <p className="pw-meta">No rules apply to this customer yet.</p>
            ) : (
              <ul className="pw-rail-list">
                {rules.map((r) => (
                  <li key={r.id}>
                    <div className="pw-row">
                      <SourceLink href={`/memory?highlight=${r.id}`}>{r.id}</SourceLink>
                      <span className="pw-chip">{r.scopeLabel}</span>
                      <span className={cx("pw-chip", r.status === "on" ? "pw-chip--brand" : "pw-chip--attention")}>
                        {r.status === "on" ? "On" : "Off"}
                      </span>
                    </div>
                    <p className="pw-rail-list__text">{r.statement}</p>
                    <p className="pw-meta">
                      Used {r.usage.count} {plural(r.usage.count, "time")}
                      {r.usage.lastUsed ? ` · last ${dateShort(r.usage.lastUsed)}` : ""} · {r.source.label}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="pw-card" aria-labelledby="cust-active-heading">
            <h2 id="cust-active-heading" className="pw-card__title">
              At a glance
            </h2>
            <dl className="pw-kv">
              <div>
                <dt>Total outstanding</dt>
                <dd className="pw-amount">{inr(totalOutstanding)}</dd>
              </div>
              <div>
                <dt>Open invoices</dt>
                <dd>{openInvoices.length}</dd>
              </div>
              <div>
                <dt>Active promises</dt>
                <dd>{activePromises.length}</dd>
              </div>
              <div>
                <dt>Replies to read</dt>
                <dd>{pos.repliesNeedingReview}</dd>
              </div>
              <div>
                <dt>Aliases in narration</dt>
                <dd className="pw-mono">{customer.aliases.join(" · ")}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <StartFollowupSheet open={sheetOpen} customerId={customer.id} onClose={() => setSheetOpen(false)} />
    </div>
  );
}
