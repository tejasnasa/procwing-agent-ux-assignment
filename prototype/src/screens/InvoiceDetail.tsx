"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SourceLink } from "@/components/domain/SourceLink";
import { StartFollowupSheet } from "@/components/domain/StartFollowupSheet";
import { Timeline, type TimelineItem, type TimelineUpcomingItem } from "@/components/domain/Timeline";
import { cx, dateFull, dateShort, inr, timeIst } from "@/lib/format";
import { INVOICE_STATUS_LABEL, dueText, invoiceDetail, type InvoiceFlag, type InvoiceStatus } from "@/lib/selectors";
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

function formatWhen(iso: string): string {
  return iso.includes("T") ? `${dateShort(iso.slice(0, 10))} · ${timeIst(iso)}` : dateShort(iso);
}

/** Invoice detail: sticky header, money summary, timeline of replies, payments, promises and sequence state. */
export function InvoiceDetail({ invoiceNo }: { invoiceNo: string }) {
  const state = useWorkspace();
  const openAsk = useWorkspace((s) => s.openAsk);
  const [sheetOpen, setSheetOpen] = useState(false);
  const detail = useMemo(() => invoiceDetail(state, invoiceNo), [state, invoiceNo]);

  if (!detail) return <NotFoundBlock />;

  const { invoice, totals, flags, overdueDays, customer, sequence, replies, promises, payments, tasks } = detail;
  const closed = totals.status === "paid" || totals.status === "paid_with_deduction";
  const chips = flags.filter((f) => f.id !== "paid");
  const sequenceActive = ["on_track", "awaiting_approval", "run_paused"].includes(sequence.state);

  const timelineEvents: TimelineItem[] = detail.events.map((e) => ({
    id: e.id,
    at: e.at,
    actor: e.actor,
    kind: e.kind,
    text: e.text,
    linkLabel: e.linkLabel,
    linkHref: e.linkHref,
  }));
  const upcoming: TimelineUpcomingItem[] = detail.upcoming.map((u) => ({ id: u.id, text: u.text, meta: u.meta }));

  return (
    <div className="pw-page pw-detail">
      <section className="pw-detail-head" aria-label="Invoice header">
        <div className="pw-detail-head__main">
          <p className="pw-eyebrow">
            <Link className="pw-link" href="/invoices">
              Invoices
            </Link>{" "}
            › {invoice.invoiceNo}
          </p>
          <div className="pw-detail-head__title-row">
            <h1 className="pw-page-title pw-amount">{invoice.invoiceNo}</h1>
            <span className={cx("pw-chip", statusChipClass(totals.status))}>{INVOICE_STATUS_LABEL[totals.status]}</span>
            {chips.map((f) => (
              <span key={f.id} className={cx("pw-chip", flagChipClass(f))} title={f.detail}>
                {f.label}
              </span>
            ))}
          </div>
          <p className="pw-detail-head__meta">
            <SourceLink href={`/customers/${invoice.customerId}`}>{invoice.customerName}</SourceLink> · Invoice date{" "}
            {dateFull(invoice.invoiceDate)} · Due {dateFull(invoice.dueDate)} ({dueText({ invoice, totals, overdueDays })}) ·
            Contact {invoice.contactName}
            {invoice.contactEmail ? ` (${invoice.contactEmail})` : ""}
          </p>
        </div>
        <div className="pw-detail-head__side">
          <span className="pw-amount pw-detail-head__amount">{inr(invoice.amount)}</span>
          <div className="pw-row">
            {sequenceActive ? (
              <Link className="pw-btn pw-btn--primary pw-btn--small" href="/followups">
                View sequence
              </Link>
            ) : (
              <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => setSheetOpen(true)}>
                Start follow-up
              </button>
            )}
            <button
              type="button"
              className="pw-btn pw-btn--secondary pw-btn--small"
              onClick={(e) => openAsk(`What's the position on ${invoice.invoiceNo}?`, e.currentTarget)}
            >
              Ask about this invoice
            </button>
          </div>
        </div>
      </section>

      <div className="pw-detail-grid">
        <div className="pw-detail__main">
          <section className="pw-card" aria-labelledby="invoice-summary-heading">
            <h2 id="invoice-summary-heading" className="pw-card__title">
              Summary
            </h2>
            <dl className="pw-stats">
              <div className="pw-stat">
                <dt>Invoice amount</dt>
                <dd className="pw-amount">{inr(invoice.amount)}</dd>
              </div>
              <div className="pw-stat">
                <dt>Received</dt>
                <dd className="pw-amount">{inr(totals.cash + totals.deductions)}</dd>
                <span className="pw-meta">
                  {inr(totals.cash)} cash
                  {totals.deductions > 0 ? ` + ${inr(totals.deductions)} deductions` : ""}
                </span>
              </div>
              <div className="pw-stat">
                <dt>Outstanding</dt>
                <dd className="pw-amount">{inr(totals.outstanding)}</dd>
                <span className="pw-meta">{closed ? "Closed" : overdueDays > 0 ? `${overdueDays} days overdue` : "Not yet due"}</span>
              </div>
            </dl>
            {totals.deductions > 0 ? (
              <p className="pw-meta">
                Deductions settled on this invoice:{" "}
                {payments
                  .filter((p) => p.state === "applied" && p.applied)
                  .flatMap((p) => p.applied!.deductions.filter((d) => d.invoiceNo === invoice.invoiceNo).map((d) => ({ txnId: p.txnId, d })))
                  .map(({ txnId, d }, i) => (
                    <span key={`${txnId}-${i}`}>
                      {i > 0 ? " · " : ""}
                      <span className="pw-amount">{inr(d.amount)}</span> {d.label}
                      {d.status === "pending_document" ? " (pending document)" : ""} on{" "}
                      <SourceLink href={`/payments/${txnId}`}>{txnId}</SourceLink>
                    </span>
                  ))}
              </p>
            ) : null}
            {tasks.length > 0 ? (
              <div className="pw-callout pw-callout--amber">
                <p className="pw-eyebrow">Open tasks</p>
                {tasks.map((t) => (
                  <p key={t.id}>
                    <strong>{t.id}</strong> · {t.title} · due {dateShort(t.dueOn)}
                  </p>
                ))}
              </div>
            ) : null}
          </section>

          <section className="pw-card" aria-labelledby="invoice-timeline-heading">
            <h2 id="invoice-timeline-heading" className="pw-card__title">
              Timeline
            </h2>
            <Timeline
              events={timelineEvents}
              upcoming={upcoming}
              formatWhen={formatWhen}
              emptyText="No events yet on this invoice."
            />
          </section>
        </div>

        <aside className="pw-detail__rail">
          <section className="pw-card" aria-labelledby="invoice-sequence-heading">
            <h2 id="invoice-sequence-heading" className="pw-card__title">
              Follow-up state
            </h2>
            <p className="pw-row">
              <span
                className={cx(
                  "pw-chip",
                  sequence.ended
                    ? "pw-chip--brand"
                    : sequence.state === "awaiting_approval"
                      ? "pw-chip--attention"
                      : sequence.state === "on_track"
                        ? "pw-chip--brand"
                        : "pw-chip--info",
                )}
              >
                {sequence.label}
              </span>
            </p>
            <p className="pw-meta">{sequence.detail}</p>
          </section>

          <section className="pw-card" aria-labelledby="invoice-promises-heading">
            <h2 id="invoice-promises-heading" className="pw-card__title">
              Promises
            </h2>
            {promises.length === 0 ? (
              <p className="pw-meta">No promises recorded on this invoice.</p>
            ) : (
              <ul className="pw-rail-list">
                {promises.map((p) => (
                  <li key={p.id}>
                    <div className="pw-row">
                      <strong>{p.id}</strong>
                      <span className="pw-amount">{inr(p.amount)}</span>
                      <span className={cx("pw-chip", p.status === "broken" ? "pw-chip--conflict" : p.status === "active" ? "pw-chip--attention" : "pw-chip--brand")}>
                        {p.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="pw-meta">
                      {p.promisedFor ? `Promised ${dateFull(p.promisedFor)}` : p.weekOf ? `Week of ${p.weekOf}` : "No date"} ·{" "}
                      {p.firmness}
                      {p.txnId ? (
                        <>
                          {" "}
                          · <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>
                        </>
                      ) : null}
                    </p>
                    {p.note ? <p className="pw-meta">{p.note}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="pw-card" aria-labelledby="invoice-payments-heading">
            <h2 id="invoice-payments-heading" className="pw-card__title">
              Payments touching this invoice
            </h2>
            {payments.length === 0 ? (
              <p className="pw-meta">No bank credits proposed or applied to this invoice.</p>
            ) : (
              <ul className="pw-rail-list">
                {payments.map((p) => (
                  <li key={p.txnId} className="pw-rail-row">
                    <span>
                      <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>{" "}
                      <span className="pw-meta">· {dateShort(p.date)}</span>
                    </span>
                    <span className="pw-amount">{inr(p.amount)}</span>
                    <span
                      className={cx(
                        "pw-chip",
                        p.state === "applied" ? "pw-chip--brand" : p.state === "needs_review" ? "pw-chip--attention" : "pw-chip--unsure",
                      )}
                    >
                      {p.state === "applied" ? "Applied" : p.state === "needs_review" ? "In review" : "Unidentified"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="pw-card" aria-labelledby="invoice-replies-heading">
            <h2 id="invoice-replies-heading" className="pw-card__title">
              Replies
            </h2>
            {replies.length === 0 ? (
              <p className="pw-meta">No replies on this invoice.</p>
            ) : (
              <ul className="pw-rail-list">
                {replies.map((r) => (
                  <li key={r.id}>
                    <Link className="pw-link" href={`/replies?filter=${r.state === "needs_review" ? "needs-review" : "all"}&id=${r.id}`}>
                      {r.id} · {r.intentLabel}
                    </Link>{" "}
                    <span className="pw-meta">· {dateShort(r.receivedAt)}</span>
                    <p className="pw-meta">{r.gist}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="pw-card" aria-labelledby="invoice-links-heading">
            <h2 id="invoice-links-heading" className="pw-card__title">
              Where else this lives
            </h2>
            <ul className="pw-rail-list">
              {customer ? (
                <li>
                  <SourceLink href={`/customers/${customer.id}`}>{customer.name} position</SourceLink>
                </li>
              ) : null}
              {payments.map((p) => (
                <li key={`lnk-${p.txnId}`}>
                  <SourceLink href={`/payments/${p.txnId}`}>Payment {p.txnId}</SourceLink>
                </li>
              ))}
              {replies.map((r) => (
                <li key={`lnk-${r.id}`}>
                  <SourceLink href={`/replies?filter=${r.state === "needs_review" ? "needs-review" : "all"}&id=${r.id}`}>
                    Reply {r.id}
                  </SourceLink>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <StartFollowupSheet open={sheetOpen} customerId={invoice.customerId} invoiceNo={invoice.invoiceNo} onClose={() => setSheetOpen(false)} />
    </div>
  );
}
