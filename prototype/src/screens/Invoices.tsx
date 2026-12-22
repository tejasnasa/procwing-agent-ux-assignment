"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { SourceLink } from "@/components/domain/SourceLink";
import { StartFollowupSheet } from "@/components/domain/StartFollowupSheet";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { cx, dateShort, inr, plural } from "@/lib/format";
import {
  INVOICE_STATUS_LABEL,
  customerPosition,
  dueText,
  invoiceRow,
  type InvoiceFlag,
  type InvoiceStatus,
  type WorkspaceData,
} from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

type LedgerTab = "invoices" | "customers";
type LedgerFilter = "all" | "open" | "paid" | "promised" | "disputed";

const FILTERS: { id: LedgerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "paid", label: "Paid" },
  { id: "promised", label: "Promised" },
  { id: "disputed", label: "Disputed" },
];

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

function countForFilter(state: WorkspaceData, filter: LedgerFilter): number {
  return state.invoices.filter((inv) => {
    const row = invoiceRow(state, inv);
    if (filter === "open") return row.totals.status === "unpaid" || row.totals.status === "part_paid";
    if (filter === "paid") return row.totals.status === "paid" || row.totals.status === "paid_with_deduction";
    if (filter === "promised") return row.flags.some((f) => f.id === "promised");
    if (filter === "disputed") return row.flags.some((f) => f.id === "disputed" || f.id === "likely_settled_dispute");
    return true;
  }).length;
}

/** Ledger: 43 invoices and 20 customers with derived status, outstanding, flags and filters. */
export function Invoices() {
  const state = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  /** Invoice numbers ticked in the ledger for a group follow-up. */
  const [selected, setSelected] = useState<string[]>([]);
  const [groupOpen, setGroupOpen] = useState(false);

  const tab: LedgerTab = searchParams.get("tab") === "customers" ? "customers" : "invoices";
  const rawFilter = searchParams.get("filter");
  const filter: LedgerFilter = FILTERS.some((f) => f.id === rawFilter) ? (rawFilter as LedgerFilter) : "all";

  const syncUrl = (nextTab: LedgerTab, nextFilter: LedgerFilter = "all") => {
    const params = new URLSearchParams();
    if (nextTab !== "invoices") params.set("tab", nextTab);
    if (nextFilter !== "all") params.set("filter", nextFilter);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const tabs: TabItem[] = [
    { id: "invoices", label: "Invoices", count: String(state.invoices.length) },
    { id: "customers", label: "Customers", count: String(state.customers.length) },
  ];

  const q = query.trim().toLowerCase();

  const invoiceRows = useMemo(() => {
    return state.invoices
      .map((inv) => invoiceRow(state, inv))
      .filter((row) => {
        if (filter === "open" && !(row.totals.status === "unpaid" || row.totals.status === "part_paid")) return false;
        if (filter === "paid" && !(row.totals.status === "paid" || row.totals.status === "paid_with_deduction")) return false;
        if (filter === "promised" && !row.flags.some((f) => f.id === "promised")) return false;
        if (filter === "disputed" && !row.flags.some((f) => f.id === "disputed" || f.id === "likely_settled_dispute")) return false;
        if (q) {
          const hay = `${row.invoice.invoiceNo} ${row.invoice.customerName} ${row.invoice.customerId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [state, filter, q]);

  const customers = useMemo(() => {
    return state.customers
      .map((c) => customerPosition(state, c.id)!)
      .filter((pos) => {
        if (!q) return true;
        return (
          pos.customer.name.toLowerCase().includes(q) ||
          pos.customer.id.toLowerCase().includes(q) ||
          pos.invoices.some((r) => r.invoice.invoiceNo.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.totalOutstanding === a.totalOutstanding ? a.customer.name.localeCompare(b.customer.name) : b.totalOutstanding - a.totalOutstanding));
  }, [state, q]);

  const openCount = state.invoices.filter((i) => {
    const t = invoiceRow(state, i).totals.status;
    return t === "unpaid" || t === "part_paid";
  }).length;

  const selectedSet = new Set(selected);
  const selectedInvoices = state.invoices.filter((i) => selectedSet.has(i.invoiceNo));
  const selectedTotal = selectedInvoices.reduce((n, i) => n + i.amount, 0);
  const visibleNos = invoiceRows.map((r) => r.invoice.invoiceNo);
  const allVisibleSelected = visibleNos.length > 0 && visibleNos.every((no) => selectedSet.has(no));
  const someVisibleSelected = visibleNos.some((no) => selectedSet.has(no));

  const toggleRow = (invoiceNo: string) =>
    setSelected((s) => (s.includes(invoiceNo) ? s.filter((x) => x !== invoiceNo) : [...s, invoiceNo]));
  const toggleAllVisible = () =>
    setSelected((s) => {
      if (allVisibleSelected) return s.filter((no) => !visibleNos.includes(no));
      return [...new Set([...s, ...visibleNos])];
    });

  return (
    <div className="pw-page pw-ledger-page">
      <header className="pw-page-head">
        <div>
          <p className="pw-eyebrow">Ledger · as of Tue 22 Dec</p>
          <h1 className="pw-page-title">Invoices</h1>
        </div>
        <p className="pw-page-caption pw-amount">
          {state.invoices.length} invoices · {openCount} open · {state.customers.length} customers
        </p>
      </header>

      <Tabs items={tabs} value={tab} onChange={(id) => syncUrl(id as LedgerTab)} ariaLabel="Ledger" idPrefix="ledger" />

      <div className="pw-ledger__toolbar">
        <label className="pw-field pw-ledger__search">
          <span className="pw-field__label">Search</span>
          <input
            className="pw-input"
            type="search"
            placeholder={tab === "invoices" ? "Search by invoice number or customer" : "Search customers or invoice numbers"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {tab === "invoices" ? (
          <div className="pw-row pw-ledger__filters" role="group" aria-label="Filter invoices">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={cx("pw-chip", filter === f.id && "pw-chip--selected")}
                aria-pressed={filter === f.id}
                onClick={() => syncUrl(tab, f.id)}
              >
                {f.label} {countForFilter(state, f.id)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {tab === "invoices" ? (
        <div role="tabpanel" id="ledger-panel-invoices" aria-labelledby="ledger-tab-invoices">
          {invoiceRows.length === 0 ? (
            <EmptyState
              compact
              title="No invoices match."
              body="Try a different search or clear the filter to see all 43 invoices."
              actions={[
                {
                  label: "Clear filters",
                  primary: true,
                  onClick: () => {
                    syncUrl("invoices", "all");
                    setQuery("");
                  },
                },
              ]}
            />
          ) : (
            <>
            {selected.length > 0 ? (
              <div className="pw-ledger__bulk" role="region" aria-label="Bulk actions for selected invoices">
                <span className="pw-ledger__bulk-count">
                  <strong>
                    {selected.length} {plural(selected.length, "invoice")} selected
                  </strong>{" "}
                  · <span className="pw-amount">{inr(selectedTotal)}</span>
                  {selected.length > visibleNos.length ? (
                    <span className="pw-meta"> · {selected.length - visibleNos.filter((no) => selectedSet.has(no)).length} not in this view</span>
                  ) : null}
                </span>
                <div className="pw-row pw-ledger__bulk-actions">
                  <button
                    type="button"
                    className="pw-btn pw-btn--primary pw-btn--small"
                    onClick={() => setGroupOpen(true)}
                  >
                    Start follow-up ({selected.length})
                  </button>
                  <button
                    type="button"
                    className="pw-btn pw-btn--ghost pw-btn--small"
                    onClick={() => setSelected([])}
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : null}
            <div className="pw-table-wrap pw-ledger__table-wrap">
              <table className="pw-table pw-table--sticky">
                <caption>
                  {invoiceRows.length} of {state.invoices.length} invoices · {filter === "all" ? "all" : filter}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="pw-ledger__check">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                        }}
                        onChange={toggleAllVisible}
                        aria-label={`Select all ${invoiceRows.length} matching invoices`}
                        title="Select all matching"
                      />
                    </th>
                    <th scope="col">Invoice</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Due date</th>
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
                  {invoiceRows.map((row) => {
                    const { invoice, totals, flags, overdueDays } = row;
                    const chips = flags.filter((f) => f.id !== "paid");
                    const closed = totals.status === "paid" || totals.status === "paid_with_deduction";
                    return (
                      <tr key={invoice.invoiceNo} className={cx(selectedSet.has(invoice.invoiceNo) && "pw-ledger__row--selected")}>
                        <td className="pw-ledger__check">
                          <input
                            type="checkbox"
                            checked={selectedSet.has(invoice.invoiceNo)}
                            onChange={() => toggleRow(invoice.invoiceNo)}
                            aria-label={`Select ${invoice.invoiceNo}`}
                          />
                        </td>
                        <td>
                          <Link className="pw-link pw-amount" href={`/invoices/${invoice.invoiceNo}`}>
                            {invoice.invoiceNo}
                          </Link>
                        </td>
                        <td>
                          <SourceLink href={`/customers/${invoice.customerId}`}>{invoice.customerName}</SourceLink>
                        </td>
                        <td>
                          <span>{dateShort(invoice.dueDate)}</span>
                          <br />
                          <span className={cx("pw-meta", !closed && overdueDays > 0 && "pw-ledger__overdue")}>
                            {dueText(row)}
                          </span>
                        </td>
                        <td className="pw-table__num pw-amount">{inr(invoice.amount)}</td>
                        <td className={cx("pw-table__num pw-amount", totals.outstanding > 0 && "pw-ledger__outstanding")}>
                          {inr(totals.outstanding)}
                        </td>
                        <td>
                          <span className={cx("pw-chip", statusChipClass(totals.status))}>{INVOICE_STATUS_LABEL[totals.status]}</span>
                          {totals.status === "paid_with_deduction" && totals.deductions > 0 ? (
                            <span className="pw-meta pw-ledger__sub"> incl. {inr(totals.deductions)} deduction</span>
                          ) : null}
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
            </>
          )}
        </div>
      ) : (
        <div role="tabpanel" id="ledger-panel-customers" aria-labelledby="ledger-tab-customers">
          {customers.length === 0 ? (
            <EmptyState compact title="No customers match." body="Try a different name or clear the search." />
          ) : (
            <div className="pw-table-wrap pw-ledger__table-wrap">
              <table className="pw-table pw-table--sticky">
                <caption>
                  {customers.length} of {state.customers.length} customers · sorted by outstanding
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Contacts</th>
                    <th scope="col" className="pw-table__num">
                      Invoices
                    </th>
                    <th scope="col" className="pw-table__num">
                      Open invoices
                    </th>
                    <th scope="col" className="pw-table__num">
                      Outstanding
                    </th>
                    <th scope="col">Needs attention</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((pos) => {
                    const pendingContacts = pos.customer.contacts.filter((c) => c.status === "pending");
                    const openCountFor = pos.openInvoices.length;
                    const reviewCount = pos.repliesNeedingReview;
                    const requested = pos.rules.filter((r) => r.category === "payment_matching" && r.scope.type !== "all").length;
                    return (
                      <tr key={pos.customer.id}>
                        <td>
                          <Link className="pw-link" href={`/customers/${pos.customer.id}`}>
                            {pos.customer.name}
                          </Link>
                        </td>
                        <td>
                          {pos.customer.contacts.length} {plural(pos.customer.contacts.length, "contact")}
                          {pendingContacts.length > 0 ? (
                            <>
                              {" "}
                              <span className="pw-chip pw-chip--info">{pendingContacts.length} pending</span>
                            </>
                          ) : null}
                        </td>
                        <td className="pw-table__num pw-amount">{pos.invoices.length}</td>
                        <td className="pw-table__num pw-amount">{openCountFor}</td>
                        <td className={cx("pw-table__num pw-amount", pos.totalOutstanding > 0 && "pw-ledger__outstanding")}>
                          {inr(pos.totalOutstanding)}
                        </td>
                        <td>
                          <div className="pw-row">
                            {reviewCount > 0 ? <span className="pw-chip pw-chip--attention">{reviewCount} replies to read</span> : null}
                            {pos.activePromises.length > 0 ? (
                              <span className="pw-chip">{pos.activePromises.length} active {plural(pos.activePromises.length, "promise")}</span>
                            ) : null}
                            {requested > 0 ? (
                              <span className="pw-chip">{requested} {plural(requested, "rule")}</span>
                            ) : null}
                            {pos.tasks.length > 0 ? <span className="pw-chip pw-chip--unsure">{pos.tasks.length} open {plural(pos.tasks.length, "task")}</span> : null}
                            {reviewCount === 0 && pos.activePromises.length === 0 && requested === 0 && pos.tasks.length === 0 ? (
                              <span className="pw-meta">—</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <StartFollowupSheet
        open={groupOpen}
        customerId={null}
        groupInvoiceNos={selected}
        onStarted={(started) => setSelected((s) => s.filter((no) => !started.includes(no)))}
        onClose={() => setGroupOpen(false)}
      />
    </div>
  );
}
