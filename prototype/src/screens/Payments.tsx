"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ConfidencePill } from "@/components/domain/ConfidencePill";
import { UnidentifiedPanel } from "@/components/domain/UnidentifiedPanel";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import type { Payment } from "@/data/types";
import { cx, dateDayMonth, dateShort, daysAgo, inr, plural } from "@/lib/format";
import { recommendedProposal as recommendedProposalFor } from "@/lib/proposals";
import { customerName, isExcluded, paymentTabCounts, type WorkspaceData } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

export type PaymentsTabId = "needs-review" | "applied" | "unidentified" | "all";

const TAB_IDS: PaymentsTabId[] = ["needs-review", "applied", "unidentified", "all"];

function normaliseTab(raw: string | null): PaymentsTabId {
  return TAB_IDS.includes(raw as PaymentsTabId) ? (raw as PaymentsTabId) : "needs-review";
}

function shortEvidence(state: WorkspaceData, p: Payment): string {
  if (p.state === "applied" && p.applied) {
    const invs = p.applied.allocations.map((a) => a.invoiceNo);
    const ded = p.applied.deductions;
    const parts: string[] = [];
    if (invs.length > 0) parts.push(`${invs.join(" + ")}${p.applied.allocations.length === 1 && p.applied.allocations[0].type === "partial" ? " (part)" : " in full"}`);
    for (const d of ded) parts.push(`${inr(d.amount)} ${d.label}`);
    if (p.applied.advance > 0) parts.push(`${inr(p.applied.advance)} advance`);
    return parts.join(" · ");
  }
  if (p.state === "needs_review") {
    if (p.verificationNote) return p.verificationNote;
    const prop = recommendedProposalFor(p);
    return prop?.summary ?? "";
  }
  if (isExcluded(state, p.txnId)) {
    const ex = state.excluded.find((e) => e.txnId === p.txnId);
    return `Not a customer payment${ex ? ` · ${ex.reason.toLowerCase()}` : ""}. Excluded from receivables and the outlook.`;
  }
  return p.unidentified?.note ?? "";
}

function StateCell({ p, excluded, remindOn }: { p: Payment; excluded: boolean; remindOn?: string }) {
  if (p.state === "applied") {
    return (
      <div className="pw-pay-state">
        <span className="pw-chip pw-chip--brand">Applied</span>
        <span className="pw-meta">{p.applied?.by === "meera" ? "By Meera" : "By ProcWing"}</span>
      </div>
    );
  }
  if (p.state === "needs_review") {
    return (
      <div className="pw-pay-state">
        <ConfidencePill band={p.band} conflict={p.conflict} />
        {p.conflict ? <span className="pw-chip pw-chip--conflict pw-pay-state__tag">Conflicting signals</span> : null}
      </div>
    );
  }
  if (excluded) {
    return (
      <div className="pw-pay-state">
        <span className="pw-chip">Not a customer payment</span>
      </div>
    );
  }
  return (
    <div className="pw-pay-state">
      <span className="pw-chip pw-chip--unsure">Unidentified</span>
      {remindOn ? <span className="pw-chip pw-chip--info pw-pay-state__tag">Remind {dateDayMonth(remindOn)}</span> : null}
    </div>
  );
}

/** Payments list: Needs review, Applied, Unidentified and All, with query-backed tab and selection. */
export function Payments() {
  const state = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tab = normaliseTab(searchParams.get("tab"));
  const selectedId = searchParams.get("id");
  const counts = useMemo(() => paymentTabCounts(state), [state]);

  const setQuery = (nextTab: PaymentsTabId, id?: string | null) => {
    const params = new URLSearchParams();
    if (nextTab !== "needs-review") params.set("tab", nextTab);
    if (id) params.set("id", id);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const tabs: TabItem[] = [
    { id: "needs-review", label: "Needs review", count: `${counts.needs_review.count} · ${inr(counts.needs_review.total)}` },
    { id: "applied", label: "Applied", count: `${counts.applied.count} · ${inr(counts.applied.total)}` },
    { id: "unidentified", label: "Unidentified", count: `${counts.unidentified.count} · ${inr(counts.unidentified.total)}` },
    { id: "all", label: "All", count: `${counts.all.count} · ${inr(counts.all.total)}` },
  ];

  const rows = useMemo(() => {
    const list =
      tab === "needs-review"
        ? state.payments.filter((p) => p.state === "needs_review")
        : tab === "applied"
          ? state.payments.filter((p) => p.state === "applied")
          : tab === "unidentified"
            ? state.payments.filter((p) => p.state === "unidentified" && !isExcluded(state, p.txnId))
            : state.payments;
    return [...list].sort((a, b) => (a.date === b.date ? (a.txnId < b.txnId ? -1 : 1) : a.date < b.date ? 1 : -1));
  }, [state, tab]);

  const selected = selectedId ? state.payments.find((p) => p.txnId === selectedId) : undefined;

  const headerNote = (() => {
    if (tab === "needs-review") {
      const n = counts.needs_review.count;
      return n === 0
        ? "No payments are waiting for review. Everything I applied is in the Applied tab."
        : `${n} ${plural(n, "payment")} ${n === 1 ? "needs" : "need"} you. I've matched each one to a customer and an invoice where I can; where the money could go more than one way, I've said so.`;
    }
    if (tab === "applied") {
      const n = counts.applied.count;
      return `${n} ${plural(n, "payment")} applied, ${inr(counts.applied.total)}. They count in the bank and in December's outlook.`;
    }
    if (tab === "unidentified") {
      const n = counts.unidentified.count;
      if (n === 0) {
        return `No unidentified credits. ${state.excluded.length > 0 ? `${state.excluded.length} ${plural(state.excluded.length, "credit")} marked as not a customer payment.` : ""}`;
      }
      return `${n} ${plural(n, "credit")}, ${inr(counts.unidentified.total)}: no reliable payer yet. Tell me whose it is, mark it as not a customer payment, or park it with a reminder.`;
    }
    return `All ${counts.all.count} bank credits from 9–21 Dec, totalling ${inr(counts.all.total)}.`;
  })();

  const openRow = (p: Payment) => {
    if (p.state === "unidentified") setQuery(tab, p.txnId);
    else router.push(`/payments/${p.txnId}`);
  };

  return (
    <div className="pw-page pw-payments-page">
      <header className="pw-page-head">
        <div>
          <p className="pw-eyebrow">Bank feed · 9–21 Dec</p>
          <h1 className="pw-page-title">Payments</h1>
        </div>
        <p className="pw-page-caption pw-amount">
          {counts.all.count} credits · {inr(counts.all.total)}
        </p>
      </header>

      <Tabs
        items={tabs}
        value={tab}
        onChange={(id) => setQuery(id as PaymentsTabId, null)}
        ariaLabel="Payments"
        idPrefix="payments"
      />

      <p className="pw-page-note" role="tabpanel" id={`payments-panel-${tab}`} aria-labelledby={`payments-tab-${tab}`}>
        {headerNote}
      </p>

      <div className={cx("pw-payments", tab === "unidentified" && selected ? "pw-payments--split" : undefined)}>
        <section className="pw-payments__list" aria-label={`${tab} payments`}>
          {rows.length === 0 ? (
            <EmptyState
              compact
              title={
                tab === "needs-review"
                  ? "Nothing waiting for review."
                  : tab === "applied"
                    ? "No payments applied yet."
                    : tab === "unidentified"
                      ? "No unidentified credits."
                      : "No bank credits."
              }
              body={
                tab === "needs-review"
                  ? "Every credit that needed your call has been recorded or reversed. I'll bring new ones here as they arrive."
                  : tab === "applied"
                    ? "Payments you record will move here and count in the bank."
                    : tab === "unidentified"
                      ? "Every bank credit has a payer or has been marked as not a customer payment."
                      : "Nothing in the bank feed for this workspace."
              }
              actions={
                tab === "needs-review"
                  ? [{ label: "See applied payments", primary: true, onClick: () => setQuery("applied") }]
                  : tab === "applied"
                    ? [{ label: "See what needs review", primary: true, onClick: () => setQuery("needs-review") }]
                    : undefined
              }
            />
          ) : (
            <div className="pw-table-wrap pw-payments__table-wrap">
              <table className="pw-table pw-pay-table">
                <caption className="pw-sr-only">Payments — {tab}</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Narration</th>
                    <th scope="col">Payer / proposed customer</th>
                    <th scope="col" className="pw-table__num">
                      Amount
                    </th>
                    <th scope="col">State</th>
                    <th scope="col">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const excluded = isExcluded(state, p.txnId);
                    const parked = state.parked?.[p.txnId];
                    const isSelected = selectedId === p.txnId;
                    const who =
                      p.state === "unidentified"
                        ? p.unidentified?.reason === "not_customer_payment"
                          ? "Not a customer payment"
                          : "I don't know whose this is"
                        : customerName(state, p.proposedCustomerId);
                    return (
                      <tr
                        key={p.txnId}
                        className={cx("pw-pay-row", isSelected && "is-hover pw-pay-row--selected")}
                        onClick={() => openRow(p)}
                      >
                        <td className="pw-pay-row__date">
                          <span className="pw-pay-row__day">{dateDayMonth(p.date)}</span>
                          <span className="pw-meta">{daysAgo(p.date)}d ago</span>
                        </td>
                        <td className="pw-pay-row__narration">
                          <code className="pw-mono-pill" title={p.narration}>
                            {p.narration}
                          </code>
                          <span className="pw-meta pw-pay-row__txn">{p.txnId}</span>
                        </td>
                        <td>
                          {p.state === "unidentified" ? (
                            excluded ? (
                              <span className="pw-pay-row__who">{who}</span>
                            ) : (
                              <button
                                type="button"
                                className="pw-link-btn pw-pay-row__who"
                                aria-pressed={isSelected}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQuery(tab, p.txnId);
                                }}
                              >
                                {who}
                              </button>
                            )
                          ) : (
                            <Link
                              className="pw-pay-row__who pw-link"
                              href={`/payments/${p.txnId}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {who}
                            </Link>
                          )}
                          {p.state === "needs_review" && p.proposals.length > 1 ? (
                            <span className="pw-meta pw-pay-row__sub">
                              {p.proposals.length} readings · {recommendedProposalFor(p)?.allocations.map((a) => a.invoiceNo).join(" + ") || `${inr(recommendedProposalFor(p)?.advance ?? 0)} advance`}
                            </span>
                          ) : null}
                          {parked && p.state === "unidentified" ? (
                            <span className="pw-meta pw-pay-row__sub">
                              Reminder {dateShort(parked.remindOn)}
                              {parked.note ? ` · ${parked.note}` : ""}
                            </span>
                          ) : null}
                        </td>
                        <td className="pw-table__num pw-amount pw-pay-row__amount">{inr(p.amount)}</td>
                        <td>
                          <StateCell p={p} excluded={excluded} remindOn={parked?.remindOn} />
                        </td>
                        <td className="pw-pay-row__evidence">
                          <span className="pw-pay-row__evidence-text">{shortEvidence(state, p)}</span>
                          {p.state !== "unidentified" ? (
                            <Link
                              className="pw-source-link pw-pay-row__open"
                              href={`/payments/${p.txnId}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {p.state === "applied" ? "View" : "Review"}
                            </Link>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {tab === "unidentified" ? (
          <aside className="pw-payments__panel pw-card" aria-label="Identify or park this credit">
            {selected && selected.state === "unidentified" ? (
              <UnidentifiedPanel txnId={selected.txnId} onAssigned={() => router.push(`/payments/${selected.txnId}`)} />
            ) : (
              <EmptyState
                compact
                title="Pick a credit to look at"
                body="Choose an unidentified credit from the list. I'll show what the bank gave us, what I checked, and the ways to assign, exclude or park it."
              />
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
