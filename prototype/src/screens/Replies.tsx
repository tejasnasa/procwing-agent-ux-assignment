"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReplyUnderstanding } from "@/components/domain/ReplyUnderstanding";
import { SourceLink } from "@/components/domain/SourceLink";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Intent, Reply } from "@/data/types";
import { cx, dateDayMonth, dateFull, dateShort, inr, timeIst } from "@/lib/format";
import {
  REPLY_FILTERS,
  hasDraftBeenSent,
  matchesReplyFilter,
  matchesReplyQuery,
  replyContact,
  resolutionSummary,
  type ReplyFilterId,
} from "@/lib/replies";
import {
  INVOICE_STATUS_LABEL,
  dueText,
  invoiceDetail,
  invoiceRow,
  rulesForCustomer,
  type InvoiceFlag,
  type InvoiceStatus,
  type WorkspaceData,
} from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

const EMPTY_BODY: Record<ReplyFilterId, string> = {
  all: "Nothing in this view right now. Try clearing the search.",
  "needs-review": "You're all caught up. New replies that need a decision will land here.",
  promises: "No replies in Promises right now. When a customer promises a date, it will wait here for you.",
  disputes: "No replies in Disputes right now. When a customer disputes an invoice, it will wait here for you.",
  "already-paid": "No replies in Already paid right now. When a customer says they've paid, it will wait here for you.",
  requests: "No replies in Requests right now. Document, contact and extension requests will wait here for you.",
  unclear: "No replies in Unclear. When I'm not sure what a customer means, they'll wait here for you.",
  auto: "No auto-replies or out-of-office messages right now.",
  stopped: "No stop requests right now.",
};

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

function intentChipClass(intent: Intent): string {
  switch (intent) {
    case "dispute":
      return "pw-chip--conflict";
    case "promise":
    case "already_paid":
      return "pw-chip--brand";
    case "request":
    case "unclear":
      return "pw-chip--unsure";
    case "stop":
      return "pw-chip--attention";
    default:
      return "";
  }
}

function bandLabel(band: Reply["band"]): string {
  return band === "clear" ? "Looks clear" : band === "call" ? "Needs your call" : "Not sure";
}

function primaryLabel(reply: Reply): string {
  switch (reply.intent) {
    case "promise":
      return "Confirm promise";
    case "dispute":
      return reply.conflict && reply.reading.outlookTreatment === "likely_settled_by_payment"
        ? "Close as paid in full"
        : "Record dispute";
    case "already_paid": {
      const bm = reply.reading.bankMatch as { txnId: string | null; status: "matched" | "none" } | undefined;
      return bm?.status === "matched" && bm.txnId ? `Close — matched to ${bm.txnId}` : "Record as paid claim";
    }
    case "request":
      if (reply.reading.requestType === "extension_request") {
        const d = reply.reading.proposedNewDate;
        return d ? `Approve extension to ${dateShort(String(d))} ${String(d).slice(0, 4)}` : "Approve extension";
      }
      if (reply.reading.requestType === "contact_change") return reply.id === "R-29" ? "Add phone-only contact" : "Update contact";
      if (reply.reading.requestType === "resend_invoice") return "Send invoice copy";
      return "Mark request handled";
    case "acknowledgement":
      return "Mark as acknowledged";
    case "out_of_office":
    case "auto_reply":
      return "File it";
    case "stop":
      return "Stop emailing this contact";
    case "unclear":
      return "Record this reading";
    default:
      return "Resolve";
  }
}

/** Run the header/K-key primary action for a reply using the current store. */
function runPrimary(reply: Reply, unclearChoice: string | null) {
  const st = useWorkspace.getState();
  if (reply.state !== "needs_review") {
    st.pushToast({ kind: "info", message: `${reply.id} is already resolved.`, links: [] });
    return;
  }
  switch (reply.intent) {
    case "promise":
      st.recordPromise(reply.id);
      break;
    case "dispute":
      if (reply.conflict && reply.reading.outlookTreatment === "likely_settled_by_payment") {
        st.closeDispute(reply.id, "paid_in_full");
      } else {
        st.recordDispute(reply.id);
      }
      break;
    case "already_paid":
      st.recordPaidClaim(reply.id);
      break;
    case "request":
      if (reply.reading.requestType === "extension_request") st.approveExtension(reply.id);
      else if (reply.reading.requestType === "contact_change") st.updateContact(reply.id, "add_contact");
      else if (reply.reading.requestType === "resend_invoice") {
        st.resolveReply(reply.id, {
          type: "request",
          outcome: "resend",
          note: "Invoice copy sent (simulated).",
          activityText: `Sent the invoice copy for ${reply.invoiceNos.join(", ")} to ${reply.customerName.split(" ")[0]} (${reply.id}).`,
        });
        st.pushToast({ kind: "success", message: `Invoice copy sent for ${reply.invoiceNos.join(", ")} (simulated).`, links: [] });
      } else {
        st.resolveReply(reply.id, {
          type: "request",
          outcome: "handled",
          note: "Request marked handled.",
          activityText: `Marked ${reply.id} (${reply.customerName}) as handled.`,
        });
      }
      break;
    case "acknowledgement":
      st.markAcknowledged(reply.id);
      break;
    case "out_of_office":
    case "auto_reply":
      st.fileReply(reply.id);
      break;
    case "stop":
      st.setDoNotEmail(reply.id);
      break;
    case "unclear":
      if (unclearChoice) st.resolveUnclear(reply.id, unclearChoice);
      else st.pushToast({ kind: "info", message: "Pick a reading first — I'm not sure what this means.", links: [] });
      break;
    default:
      break;
  }
}

function ReplyRow({
  reply,
  state,
  selected,
  onSelect,
}: {
  reply: Reply;
  state: WorkspaceData;
  selected: boolean;
  onSelect: () => void;
}) {
  const contact = replyContact(state, reply);
  const open = reply.state === "needs_review";
  return (
    <button
      type="button"
      id={`reply-row-${reply.id}`}
      className={cx("pw-reply-row", selected && "pw-reply-row--selected")}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
    >
      <span className="pw-reply-row__top">
        <span className="pw-reply-row__name">{reply.customerName}</span>
        <span className="pw-reply-row__when">
          {dateDayMonth(reply.receivedAt)} · {timeIst(reply.receivedAt)}
        </span>
      </span>
      <span className="pw-reply-row__contact">
        {contact.name}
        {contact.email ? ` · ${contact.email}` : ""}
      </span>
      <span className="pw-reply-row__chips">
        <span className={cx("pw-chip", intentChipClass(reply.intent))}>{reply.intentLabel}</span>
        {reply.invoiceNos.map((no) => (
          <span key={no} className="pw-chip">
            {no}
          </span>
        ))}
        <span className="pw-reply-row__id">{reply.id}</span>
      </span>
      <span className="pw-reply-row__gist">{reply.gist}</span>
      <span className="pw-reply-row__foot">
        {open ? (
          <span className="pw-reply-row__conf">
            <span className={cx("pw-reply-dot", `pw-reply-dot--${reply.band}`)} aria-hidden="true" />
            {bandLabel(reply.band)}
            {reply.conflict ? " · Conflicting signals" : ""}
          </span>
        ) : (
          <span className="pw-reply-row__resolved">{resolutionSummary(reply)}</span>
        )}
      </span>
    </button>
  );
}

function ThreadMessage({
  msg,
  state,
  selected,
  flash,
  onRead,
}: {
  msg: Reply;
  state: WorkspaceData;
  selected: boolean;
  flash: boolean;
  onRead: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const contact = replyContact(state, msg);
  const isLong = msg.body.length > 420 || msg.body.split("\n").length > 10;
  return (
    <article
      id={`msg-${msg.id}`}
      className={cx("pw-thread__msg", selected && "pw-thread__msg--selected", flash && "pw-thread__msg--flash")}
      aria-current={selected ? "true" : undefined}
    >
      <header className="pw-thread__meta">
        <span className="pw-thread__from">
          <strong>{contact.name}</strong>
          {contact.email ? <span className="pw-meta"> &lt;{contact.email}&gt;</span> : null}
        </span>
        <span className="pw-thread__stamp">
          {dateShort(msg.receivedAt)} · {timeIst(msg.receivedAt)} · {msg.id}
        </span>
      </header>
      <p className="pw-thread__subject">{msg.subject}</p>
      <p className={cx("pw-thread__body", isLong && !expanded && "pw-thread__body--clamp")}>{msg.body}</p>
      {isLong ? (
        <button type="button" className="pw-link-btn pw-source-link" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Show less" : "Show full email"}
        </button>
      ) : null}
      {msg.attachments.length > 0 ? (
        <ul className="pw-thread__attachments" aria-label="Attachments">
          {msg.attachments.map((a) => (
            <li key={a.id} className="pw-thread__attachment">
              <span className="pw-thread__thumb" aria-hidden="true">
                {a.mime.startsWith("image/") ? "IMG" : "PDF"}
              </span>
              <span>
                <strong>{a.filename}</strong>
                <span className="pw-meta"> · {a.sizeKb} KB · Preview not available in this prototype</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {!selected ? (
        <button type="button" className="pw-link-btn pw-source-link" onClick={onRead}>
          Read this message
        </button>
      ) : null}
    </article>
  );
}

/** Replies inbox: filter chips, grouped list, reading pane with "What I understood" cards, context rail. */
export function RepliesScreen() {
  const state = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawFilter = searchParams.get("filter");
  const filter: ReplyFilterId = REPLY_FILTERS.some((f) => f.id === rawFilter) ? (rawFilter as ReplyFilterId) : "needs-review";
  const selectedIdParam = searchParams.get("id");

  const [query, setQuery] = useState("");
  const [unclearChoice, setUnclearChoice] = useState<string | null>(null);
  const [draftBody, setDraftBody] = useState("");
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  const counts = useMemo(() => {
    const out = {} as Record<ReplyFilterId, number>;
    for (const f of REPLY_FILTERS) out[f.id] = state.replies.filter((r) => matchesReplyFilter(r, f.id)).length;
    return out;
  }, [state.replies]);

  const filtered = useMemo(
    () => state.replies.filter((r) => matchesReplyFilter(r, filter) && matchesReplyQuery(r, query)),
    [state.replies, filter, query],
  );
  const reviewRows = useMemo(
    () =>
      filtered
        .filter((r) => r.state === "needs_review")
        .sort((a, b) => (a.receivedAt === b.receivedAt ? b.number - a.number : a.receivedAt < b.receivedAt ? 1 : -1)),
    [filtered],
  );
  const handledRows = useMemo(
    () =>
      filtered
        .filter((r) => r.state !== "needs_review")
        .sort((a, b) => (a.receivedAt === b.receivedAt ? b.number - a.number : a.receivedAt < b.receivedAt ? 1 : -1)),
    [filtered],
  );
  const visibleRows = useMemo(() => [...reviewRows, ...handledRows], [reviewRows, handledRows]);

  const explicitSelected = selectedIdParam ? state.replies.find((r) => r.id === selectedIdParam) ?? null : null;
  const selected = explicitSelected ?? visibleRows[0] ?? null;
  const selectedInFilter = selected ? filtered.some((r) => r.id === selected.id) : false;
  const threadReplies = useMemo(
    () =>
      selected
        ? state.replies.filter((r) => r.threadId === selected.threadId).sort((a, b) => (a.receivedAt < b.receivedAt ? -1 : 1))
        : [],
    [state.replies, selected],
  );

  // Reset per-reply local state when the selection changes.
  useEffect(() => {
    setUnclearChoice(null);
    setDraftBody(selected?.draft?.body ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const syncUrl = (nextFilter: ReplyFilterId, nextId: string | null) => {
    const params = new URLSearchParams();
    params.set("filter", nextFilter);
    if (nextId) params.set("id", nextId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const selectReply = (id: string) => {
    if (id === selected?.id && id === selectedIdParam) return;
    syncUrl(filter, id);
  };

  const changeFilter = (next: ReplyFilterId) => {
    const keep = selected && matchesReplyFilter(selected, next) && matchesReplyQuery(selected, query) ? selected.id : null;
    syncUrl(next, keep);
  };

  const clearSearch = () => setQuery("");

  const showOriginal = (id: string) => {
    const el = typeof document !== "undefined" ? document.getElementById(`msg-${id}`) : null;
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashMsg(id);
    window.setTimeout(() => setFlashMsg((cur) => (cur === id ? null : cur)), 1200);
  };

  const draftAlreadySent = selected ? hasDraftBeenSent(state.activity, selected.id) : false;

  const sendDraftNow = () => {
    if (!selected?.draft || draftAlreadySent || !draftBody.trim()) return;
    useWorkspace.getState().sendDraft(selected.id, draftBody);
  };

  // Keyboard: J/K next/previous, R resolve (primary action), Mod+Enter sends the draft.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const typing =
      !!target &&
      (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      if (selected?.draft && !draftAlreadySent && draftBody.trim()) {
        e.preventDefault();
        sendDraftNow();
      }
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== "j" && k !== "k" && k !== "r") return;
    if (!selected) return;
    if (k === "j" || k === "k") {
      if (visibleRows.length === 0) return;
      e.preventDefault();
      const idx = visibleRows.findIndex((r) => r.id === selected.id);
      const nextIdx = idx === -1 ? 0 : k === "j" ? Math.min(visibleRows.length - 1, idx + 1) : Math.max(0, idx - 1);
      const next = visibleRows[nextIdx];
      if (next && next.id !== selected.id) syncUrl(filter, next.id);
    } else {
      e.preventDefault();
      runPrimary(selected, unclearChoice);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Context rail data for the selected reply.
  const rail = useMemo(() => {
    if (!selected) return null;
    const invoiceRows = selected.invoiceNos
      .map((no) => state.invoices.find((i) => i.invoiceNo === no))
      .filter((i): i is NonNullable<typeof i> => !!i)
      .map((inv) => invoiceRow(state, inv));
    const customer = state.customers.find((c) => c.id === selected.customerId);
    const customerRows = state.invoices.filter((i) => i.customerId === selected.customerId).map((i) => invoiceRow(state, i));
    const outstanding = customerRows.reduce((a, r) => a + r.totals.outstanding, 0);
    const openCount = customerRows.filter((r) => r.totals.outstanding > 0).length;
    const rules = rulesForCustomer(state, selected.customerId);
    const promises = state.promises.filter(
      (p) =>
        p.invoiceNos.some((no) => selected.invoiceNos.includes(no)) ||
        (p.source.type === "reply" && p.source.replyId === selected.id),
    );
    const earlier = selected.invoiceNos.length > 0 ? invoiceDetail(state, selected.invoiceNos[0])?.events ?? [] : [];
    return { invoiceRows, customer, outstanding, openCount, rules, promises, earlier: earlier.filter((e) => e.kind !== "reply").slice(0, 5) };
  }, [state, selected]);

  const selectedContact = selected ? replyContact(state, selected) : null;
  const filterLabel = REPLY_FILTERS.find((f) => f.id === filter)?.label ?? filter;
  const needsReviewCount = counts["needs-review"];

  return (
    <div className="pw-page pw-replies">
      <header className="pw-page-head">
        <div>
          <p className="pw-eyebrow">Inbox · as of Tue 22 Dec</p>
          <h1 className="pw-page-title">Replies</h1>
        </div>
        <p className="pw-page-caption">
          {needsReviewCount} need review · {counts.all - needsReviewCount} handled · {counts.all} total
          <span className="pw-replies__keys"> · J/K move · R resolve · ⌘/Ctrl+Enter send</span>
        </p>
      </header>

      <div className="pw-replies__toolbar">
        <div className="pw-chipbar" role="group" aria-label="Filter replies">
          {REPLY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={cx("pw-chip", filter === f.id && "pw-chip--selected")}
              aria-pressed={filter === f.id}
              onClick={() => changeFilter(f.id)}
            >
              {f.label} {counts[f.id]}
            </button>
          ))}
        </div>
        <label className="pw-field pw-replies__search">
          <span className="pw-field__label">Search</span>
          <input
            className="pw-input"
            type="search"
            placeholder="Customer, invoice or words from the email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search replies"
          />
        </label>
      </div>

      <div className="pw-replies__body">
        {/* List column */}
        <nav className="pw-replies__list" aria-label="Replies list">
          {visibleRows.length === 0 ? (
            <p className="pw-meta pw-replies__list-empty">
              No replies match {query.trim() ? `“${query.trim()}”` : filterLabel}.
            </p>
          ) : null}

          {selectedIdParam && explicitSelected && !selectedInFilter ? (
            <div className="pw-callout pw-callout--info pw-replies__notinfilter">
              <p className="pw-meta">
                {explicitSelected.id} isn&apos;t in this filter.
              </p>
              <button type="button" className="pw-link-btn pw-source-link" onClick={() => syncUrl("all", explicitSelected.id)}>
                Show it in All
              </button>
            </div>
          ) : null}

          {reviewRows.length > 0 ? (
            <p className="pw-reply-group__head">
              Needs review <span>{reviewRows.length}</span>
            </p>
          ) : null}
          {reviewRows.map((r) => (
            <ReplyRow key={r.id} reply={r} state={state} selected={selected?.id === r.id} onSelect={() => selectReply(r.id)} />
          ))}

          {handledRows.length > 0 ? (
            <p className="pw-reply-group__head">
              Handled <span>{handledRows.length}</span>
            </p>
          ) : null}
          {handledRows.map((r) => (
            <ReplyRow key={r.id} reply={r} state={state} selected={selected?.id === r.id} onSelect={() => selectReply(r.id)} />
          ))}
        </nav>

        {/* Reading pane */}
        <div className="pw-replies__pane">
          {selected ? (
            <>
              <header className="pw-reply-head">
                <div className="pw-reply-head__main">
                  <p className="pw-eyebrow">
                    Replies › {selected.id}
                    {threadReplies.length > 1 ? ` · ${threadReplies.length}-message thread` : ""}
                  </p>
                  <h2 className="pw-reply-head__title">
                    <Link className="pw-link" href={`/customers/${selected.customerId}`}>
                      {selected.customerName}
                    </Link>
                  </h2>
                  <p className="pw-reply-head__meta">
                    {selectedContact ? (
                      <>
                        <SourceLink href={`/customers/${selected.customerId}`}>{selectedContact.name}</SourceLink>
                        {selectedContact.email ? (
                          <>
                            {" "}· <span className="pw-link">{selectedContact.email}</span>
                          </>
                        ) : null}
                      </>
                    ) : null}
                    {" · "}Received {dateShort(selected.receivedAt)} · {timeIst(selected.receivedAt)}
                  </p>
                  <div className="pw-row">
                    {selected.invoiceNos.map((no) => (
                      <Link key={no} className="pw-chip pw-chip--info" href={`/invoices/${no}`}>
                        {no}
                      </Link>
                    ))}
                    <span className={cx("pw-chip", selected.state === "needs_review" ? "pw-chip--attention" : "pw-chip--brand")}>
                      {selected.state === "needs_review" ? "Needs review" : resolutionSummary(selected)}
                    </span>
                  </div>
                </div>
                <div className="pw-reply-head__side">
                  {selected.state === "needs_review" ? (
                    <button
                      type="button"
                      className="pw-btn pw-btn--primary"
                      disabled={selected.intent === "unclear" && !unclearChoice}
                      title={selected.intent === "unclear" && !unclearChoice ? "Choose a reading below first" : undefined}
                      onClick={() => runPrimary(selected, unclearChoice)}
                    >
                      {primaryLabel(selected)}
                    </button>
                  ) : (
                    <span className="pw-meta">Resolved</span>
                  )}
                </div>
              </header>

              <div className="pw-thread" aria-label="Email thread">
                {threadReplies.map((msg) => (
                  <ThreadMessage
                    key={msg.id}
                    msg={msg}
                    state={state}
                    selected={msg.id === selected.id}
                    flash={flashMsg === msg.id}
                    onRead={() => selectReply(msg.id)}
                  />
                ))}
              </div>

              <ReplyUnderstanding
                key={selected.id}
                reply={selected}
                threadReplies={threadReplies}
                unclearChoice={unclearChoice}
                onChooseUnclear={setUnclearChoice}
                onShowOriginal={() => showOriginal(selected.id)}
              />

              {rail && rail.earlier.length > 0 ? (
                <details className="pw-reply-earlier">
                  <summary>Earlier on {selected.invoiceNos.join(", ")}</summary>
                  <ul className="pw-rail-list">
                    {rail.earlier.map((e) => (
                      <li key={e.id} className="pw-meta">
                        {dateDayMonth(e.at.slice(0, 10))} · {e.text}{" "}
                        {e.linkHref && e.linkLabel ? <SourceLink href={e.linkHref}>{e.linkLabel}</SourceLink> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              {selected.draft ? (
                <section className="pw-composer" aria-labelledby="composer-heading">
                  <header className="pw-composer__head">
                    <h3 id="composer-heading" className="pw-card__title">
                      Reply
                    </h3>
                    <span className={cx("pw-chip", draftAlreadySent ? "pw-chip--brand" : "pw-chip--info")}>
                      {draftAlreadySent ? "Sent · waiting for reply" : "Draft ready"}
                    </span>
                  </header>
                  <dl className="pw-composer__meta">
                    <div>
                      <dt>To</dt>
                      <dd>{selected.draft.to}</dd>
                    </div>
                    <div>
                      <dt>Subject</dt>
                      <dd>{selected.draft.subject}</dd>
                    </div>
                  </dl>
                  <textarea
                    className="pw-input pw-composer__body"
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    rows={9}
                    disabled={draftAlreadySent}
                    aria-label={`Drafted reply to ${selected.customerName}`}
                  />
                  <footer className="pw-composer__foot">
                    <span className="pw-meta">Prototype: replies are simulated. ⌘/Ctrl + Enter sends.</span>
                    <button
                      type="button"
                      className="pw-btn pw-btn--primary pw-btn--small"
                      disabled={draftAlreadySent || !draftBody.trim()}
                      onClick={sendDraftNow}
                    >
                      {draftAlreadySent ? "Sent (simulated)" : "Send reply"}
                    </button>
                  </footer>
                </section>
              ) : null}
            </>
          ) : (
            <div className="pw-replies__empty">
              <EmptyState
                title={`No replies in ${filterLabel}.`}
                body={EMPTY_BODY[filter]}
                actions={[
                  ...(query.trim() ? [{ label: "Clear search", primary: true, onClick: clearSearch }] : []),
                  ...(filter !== "all" ? [{ label: "Show all replies", primary: !query.trim(), onClick: () => changeFilter("all") }] : []),
                ]}
              />
            </div>
          )}
        </div>

        {/* Context rail */}
        {selected && rail ? (
          <aside className="pw-replies__rail" aria-label="Invoice and customer context">
            {rail.invoiceRows.map((row) => (
              <section key={row.invoice.invoiceNo} className="pw-card pw-reply-rail-card" aria-label={`Invoice ${row.invoice.invoiceNo}`}>
                <div className="pw-reply-rail-card__top">
                  <Link className="pw-link pw-reply-rail-card__no" href={`/invoices/${row.invoice.invoiceNo}`}>
                    {row.invoice.invoiceNo}
                  </Link>
                  <span className={cx("pw-chip", statusChipClass(row.totals.status))}>
                    {INVOICE_STATUS_LABEL[row.totals.status]}
                  </span>
                </div>
                <p className="pw-amount pw-reply-rail-card__amount">{inr(row.invoice.amount)}</p>
                <p className="pw-meta">
                  Due {dateFull(row.invoice.dueDate)} · {dueText(row)}
                </p>
                <p className="pw-meta">
                  Outstanding <strong className="pw-amount">{inr(row.totals.outstanding)}</strong>
                </p>
                {row.flags.length > 0 ? (
                  <div className="pw-row">
                    {row.flags.map((f) => (
                      <span key={f.id} className={cx("pw-chip", flagChipClass(f))} title={f.detail}>
                        {f.label}
                      </span>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}

            {rail.customer ? (
              <section className="pw-card" aria-label="Customer">
                <h3 className="pw-card__title">
                  <Link className="pw-link" href={`/customers/${rail.customer.id}`}>
                    {rail.customer.name}
                  </Link>
                </h3>
                <p className="pw-meta">
                  Total outstanding <strong className="pw-amount">{inr(rail.outstanding)}</strong> across {rail.openCount} open{" "}
                  {rail.openCount === 1 ? "invoice" : "invoices"}
                </p>
                <ul className="pw-rail-list">
                  {rail.customer.contacts.map((c) => (
                    <li key={c.id} className="pw-contact">
                      <span className="pw-contact__name">{c.name}</span>{" "}
                      <span className="pw-chip">{c.role}</span>
                      {c.status === "pending" ? <span className="pw-chip pw-chip--attention">Pending</span> : null}
                      {c.flags.includes("do_not_email") ? <span className="pw-chip pw-chip--conflict">Do not email</span> : null}
                      <p className="pw-meta">{c.email ?? c.phone ?? "No email or phone on record"}</p>
                    </li>
                  ))}
                </ul>
                <h4 className="pw-eyebrow">Rules that apply</h4>
                {rail.rules.length === 0 ? (
                  <p className="pw-meta">No rules apply to this customer.</p>
                ) : (
                  <ul className="pw-rail-list">
                    {rail.rules.map((r) => (
                      <li key={r.id}>
                        <Link className="pw-source-link" href={`/memory?highlight=${r.id}`}>
                          {r.id}
                        </Link>{" "}
                        <span className={cx("pw-chip", r.status === "off" && "pw-chip--attention")}>
                          {r.status === "off" ? "Off" : r.scopeLabel}
                        </span>
                        <p className="pw-meta">{r.statement}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            <section className="pw-card" aria-label="Related promises">
              <h3 className="pw-card__title">Related promises</h3>
              {rail.promises.length === 0 ? (
                <p className="pw-meta">No promises recorded on these invoices.</p>
              ) : (
                <ul className="pw-rail-list">
                  {rail.promises.map((p) => (
                    <li key={p.id}>
                      <div className="pw-row">
                        <strong>{p.id}</strong>
                        <span className="pw-amount">{inr(p.amount)}</span>
                        <span
                          className={cx(
                            "pw-chip",
                            p.status === "broken" ? "pw-chip--conflict" : p.status === "active" || p.status === "likely" || p.status === "at_risk" || p.status === "received" ? "pw-chip--attention" : "pw-chip--brand",
                          )}
                        >
                          {p.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="pw-meta">
                        {p.promisedFor ? dateFull(p.promisedFor) : p.weekOf ? `Week of ${p.weekOf}` : "No date"} · {p.firmness}
                        {p.txnId ? (
                          <>
                            {" "}· <SourceLink href={`/payments/${p.txnId}`}>{p.txnId}</SourceLink>
                          </>
                        ) : null}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
