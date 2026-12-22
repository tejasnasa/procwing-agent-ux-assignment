"use client";

import { EmptyState } from "@/components/ui/EmptyState";
import { SourceLink } from "@/components/domain/SourceLink";
import { cx, dateFull, inr } from "@/lib/format";
import { customerName, invoiceOutstanding, invoiceTotals } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

export interface PlaceholderProps {
  eyebrow?: string;
  title: string;
  cardTitle: string;
  body: string;
  note?: string;
}

/** Honest placeholder for routes that arrive in a later build chunk. */
export function Placeholder({ eyebrow, title, cardTitle, body, note }: PlaceholderProps) {
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        {eyebrow ? <p className="pw-eyebrow">{eyebrow}</p> : null}
        <h1 className="pw-placeholder__title">{title}</h1>
      </header>
      <EmptyState
        title={cardTitle}
        body={body}
        actions={[
          { label: "Back to Today", href: "/today", primary: true },
          { label: "Ask about this month", href: "/ask?q=outlook" },
        ]}
      />
      {note ? <p className="pw-meta pw-placeholder__note">{note}</p> : null}
    </div>
  );
}

export function NotFoundBlock() {
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        <p className="pw-eyebrow">ProcWing</p>
        <h1 className="pw-placeholder__title">Not in this workspace</h1>
      </header>
      <EmptyState
        title="Not in this workspace."
        body="That ID isn't in the seed for Tue 22 Dec. Nothing is broken — head back to Today."
        actions={[{ label: "Back to Today", href: "/today", primary: true }]}
      />
    </div>
  );
}

const PAYMENT_STATE_LABEL: Record<string, string> = {
  applied: "Applied",
  needs_review: "Needs review",
  unidentified: "Unidentified",
};

export function PaymentPlaceholder({ txnId }: { txnId: string }) {
  const state = useWorkspace();
  const p = state.payments.find((x) => x.txnId === txnId);
  if (!p) return <NotFoundBlock />;
  const stateClass = p.state === "applied" ? "pw-chip--brand" : p.state === "needs_review" ? "pw-chip--attention" : "pw-chip--unsure";
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        <p className="pw-eyebrow">
          Payments › <SourceLink href="/payments">All payments</SourceLink> › {p.txnId}
        </p>
        <h1 className="pw-placeholder__title">
          {inr(p.amount)} · {customerName(state, p.proposedCustomerId)}
        </h1>
      </header>
      <div className="pw-card pw-placeholder__card">
        <dl className="pw-facts">
          <div>
            <dt>Narration</dt>
            <dd>
              <code className="pw-mono">{p.narration}</code>
            </dd>
          </div>
          <div>
            <dt>Bank credit date</dt>
            <dd>{dateFull(p.date)}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{inr(p.amount)}</dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>
              <span className={cx("pw-chip", stateClass)}>{PAYMENT_STATE_LABEL[p.state] ?? p.state}</span>
            </dd>
          </div>
          {p.proposedCustomerId ? (
            <div>
              <dt>Proposed customer</dt>
              <dd>
                <SourceLink href={`/customers/${p.proposedCustomerId}`}>{customerName(state, p.proposedCustomerId)}</SourceLink>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
      <EmptyState
        title="Payment workspace arrives in the next build chunk."
        body="The bank credit above is from the verified seed. The Identify → Allocate → Confirm steps are built next; nothing on this page changes state yet."
        actions={[{ label: "Back to Today", href: "/today", primary: true }]}
      />
    </div>
  );
}

export function InvoicePlaceholder({ invoiceNo }: { invoiceNo: string }) {
  const state = useWorkspace();
  const inv = state.invoices.find((x) => x.invoiceNo === invoiceNo);
  if (!inv) return <NotFoundBlock />;
  const totals = invoiceTotals(inv, state.payments);
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        <p className="pw-eyebrow">
          Invoices › <SourceLink href="/invoices">Ledger</SourceLink> › {inv.invoiceNo}
        </p>
        <h1 className="pw-placeholder__title">
          {inv.invoiceNo} · {inv.customerName}
        </h1>
      </header>
      <div className="pw-card pw-placeholder__card">
        <dl className="pw-facts">
          <div>
            <dt>Customer</dt>
            <dd>
              <SourceLink href={`/customers/${inv.customerId}`}>{inv.customerName}</SourceLink>
            </dd>
          </div>
          <div>
            <dt>Invoice amount</dt>
            <dd>{inr(inv.amount)}</dd>
          </div>
          <div>
            <dt>Due date</dt>
            <dd>{dateFull(inv.dueDate)}</dd>
          </div>
          <div>
            <dt>Outstanding (derived)</dt>
            <dd>
              {inr(totals.outstanding)} · {totals.status === "paid" ? "Paid" : totals.status === "paid_with_deduction" ? "Paid with deduction" : totals.status === "part_paid" ? "Part-paid" : "Unpaid"}
            </dd>
          </div>
        </dl>
      </div>
      <EmptyState
        title="Invoice detail arrives in the next build chunk."
        body="The invoice and its derived position above come from the seed. The timeline, payment history and follow-up actions are built next."
        actions={[{ label: "Back to Today", href: "/today", primary: true }]}
      />
    </div>
  );
}

export function CustomerPlaceholder({ slug }: { slug: string }) {
  const state = useWorkspace();
  const customer = state.customers.find((c) => c.id === slug);
  if (!customer) return <NotFoundBlock />;
  const invoices = state.invoices.filter((i) => i.customerId === customer.id);
  const outstanding = invoices.reduce((a, i) => a + invoiceOutstanding(i, state.payments), 0);
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        <p className="pw-eyebrow">
          Customers › <SourceLink href="/invoices">Customers</SourceLink> › {customer.name}
        </p>
        <h1 className="pw-placeholder__title">{customer.name}</h1>
      </header>
      <div className="pw-card pw-placeholder__card">
        <dl className="pw-facts">
          <div>
            <dt>Contacts</dt>
            <dd>{customer.contacts.map((c) => `${c.name} (${c.role})`).join(", ")}</dd>
          </div>
          <div>
            <dt>Open invoices</dt>
            <dd>
              {invoices.length} invoices · {inr(outstanding)} outstanding (derived)
            </dd>
          </div>
        </dl>
      </div>
      <EmptyState
        title="Customer position arrives in the next build chunk."
        body="The customer and derived outstanding above come from the seed. Invoices, payments, promises, replies and follow-up state are laid out here next."
        actions={[{ label: "Back to Today", href: "/today", primary: true }]}
      />
    </div>
  );
}

export function PlaybookPlaceholder({ id }: { id: string }) {
  const state = useWorkspace();
  const pb = state.playbook;
  if (pb.id !== id) return <NotFoundBlock />;
  return (
    <div className="pw-placeholder">
      <header className="pw-placeholder__head">
        <p className="pw-eyebrow">
          Follow-ups › <SourceLink href="/followups">Overview</SourceLink> › Playbooks › {pb.id}
        </p>
        <h1 className="pw-placeholder__title">
          {pb.name} · v{pb.version}
        </h1>
      </header>
      <div className="pw-card pw-placeholder__card">
        <dl className="pw-facts">
          <div>
            <dt>Steps</dt>
            <dd>{pb.steps.map((s) => `${s.name} (day ${s.day})`).join(" → ")}</dd>
          </div>
          <div>
            <dt>Tone</dt>
            <dd>{pb.tone}</dd>
          </div>
          <div>
            <dt>Active runs</dt>
            <dd>{pb.usage.activeRuns} active</dd>
          </div>
        </dl>
      </div>
      <EmptyState
        title="Playbook editor arrives in the next build chunk."
        body="The playbook summary above comes from the seed. Steps, tone variants, the impact panel and versions are built next."
        actions={[{ label: "Back to Today", href: "/today", primary: true }]}
      />
    </div>
  );
}
