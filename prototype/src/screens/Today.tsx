"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  ChevronRight,
  CircleHelp,
  MessageSquare,
  Send,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DecisionCard } from "@/components/domain/DecisionCard";
import { SourceLink } from "@/components/domain/SourceLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { IA } from "@/data/ia";
import type { ActivityEvent } from "@/data/types";
import {
  NOW_DATE,
  cx,
  dateDayMonth,
  dateLong,
  dateShort,
  inr,
  plural,
  timeIst,
} from "@/lib/format";
import { handledLog, outlook, todayQueue, type AlsoWaitingGroup, type WorkspaceData } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

const GROUP_ICONS: Record<AlsoWaitingGroup["icon"], LucideIcon> = {
  banknote: Banknote,
  help: CircleHelp,
  message: MessageSquare,
  send: Send,
};

function itemHref(id: string, state: WorkspaceData): string {
  if (id.startsWith("TXN")) return `/payments/${id}`;
  if (id.startsWith("R-")) return `/replies?filter=needs-review&id=${id}`;
  if (id.startsWith("INV-")) return `/invoices/${id}`;
  if (/^P\d+$/.test(id)) {
    const p = state.promises.find((x) => x.id === id);
    return p?.invoiceNos[0] ? `/invoices/${p.invoiceNos[0]}` : "/today";
  }
  if (/^SUG-/.test(id) || /^R\d+$/.test(id)) return "/memory";
  return "/today";
}

function eventRefLinks(e: ActivityEvent): { label: string; href: string }[] {
  const out: { label: string; href: string }[] = [];
  if (e.refs.invoiceNo) out.push({ label: e.refs.invoiceNo, href: `/invoices/${e.refs.invoiceNo}` });
  if (e.refs.txnId) out.push({ label: e.refs.txnId, href: `/payments/${e.refs.txnId}` });
  if (e.refs.replyId) out.push({ label: e.refs.replyId, href: `/replies?filter=needs-review&id=${e.refs.replyId}` });
  if (e.refs.ruleId) out.push({ label: e.refs.ruleId, href: "/memory" });
  if (e.refs.suggestionId) out.push({ label: e.refs.suggestionId, href: "/memory" });
  return out;
}

/** Today — Meera's starting screen: brief, Decide now, Also waiting, outlook, changes, handled log. */
export function Today() {
  const state = useWorkspace();
  const router = useRouter();
  const openAsk = useWorkspace((s) => s.openAsk);
  const snoozeDecision = useWorkspace((s) => s.snoozeDecision);
  const unsnoozeAll = useWorkspace((s) => s.unsnoozeAll);
  const reversePayment = useWorkspace((s) => s.reversePayment);

  const queue = useMemo(() => todayQueue(state), [state]);
  const o = useMemo(() => outlook(state), [state]);
  const handled = useMemo(() => handledLog(state), [state]);

  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [handledOpen, setHandledOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(-1);

  const cards = queue.cards;
  const safeFocus = cards.length === 0 ? -1 : Math.min(Math.max(focusIndex, -1), cards.length - 1);

  // Keyboard shortcuts on Today: J/K move, Enter open, S snooze (ignored in text fields).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const st = useWorkspace.getState();
      if (st.ask.open) return;
      const ids = todayQueue(st).cards.map((c) => c.cardId);
      if (ids.length === 0) return;
      const k = e.key.toLowerCase();
      const focusCard = (id: string) => {
        const el = document.getElementById(`card-${id}`);
        el?.focus();
        el?.scrollIntoView({ block: "nearest" });
      };
      if (k === "j" || k === "k") {
        e.preventDefault();
        const cur = cards.length === 0 ? -1 : Math.min(Math.max(focusIndex, -1), cards.length - 1);
        const next = k === "j" ? Math.min(ids.length - 1, cur + 1) : Math.max(0, cur - 1);
        setFocusIndex(next);
        focusCard(ids[next]);
      } else if (e.key === "Enter" && safeFocus >= 0) {
        if (t && t.closest("a,button,input,select,textarea")) return;
        const card = cards[safeFocus];
        if (card) {
          e.preventDefault();
          router.push(card.primaryHref);
        }
      } else if (k === "s" && safeFocus >= 0) {
        const card = cards[safeFocus];
        if (card) {
          e.preventDefault();
          snoozeDecision(card.cardId);
          setFocusIndex(-1);
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cards, focusIndex, safeFocus, router, snoozeDecision]);

  const story = IA.story.thisMorning;
  const awaiting = state.sequences.activeRuns.filter((r) => r.status === "awaiting_approval");
  const p3 = state.promises.find((p) => p.id === "P3");
  const p3Pay = p3?.txnId ? state.payments.find((p) => p.txnId === p3.txnId) : undefined;

  return (
    <div className="pw-today">
      <header className="pw-today__header">
        <div className="pw-today__greet-row">
          <h1 className="pw-today__greeting">{story.greeting}</h1>
          <span className="pw-today__date">{dateLong(NOW_DATE)}</span>
        </div>
        <p className="pw-today__brief">{queue.headline}</p>
        {queue.cardCount > 0 ? <p className="pw-meta pw-today__total">{queue.totalLabel}</p> : null}
      </header>

      <div className="pw-today__grid">
        <div className="pw-today__main">
          <section aria-labelledby="today-decide-heading" className="pw-today__section">
            <div className="pw-today__section-head">
              <h2 id="today-decide-heading" className="pw-today__section-title">
                Needs you today
              </h2>
              {queue.cardCount > 0 ? (
                <span className="pw-meta">
                  {queue.cardCount} {plural(queue.cardCount, "decision")} · {inr(queue.totalAtStake)}
                </span>
              ) : null}
            </div>

            {cards.length > 0 ? (
              <div className="pw-today__cards">
                {cards.map((card) => (
                  <DecisionCard key={card.cardId} model={card} />
                ))}
                <p className="pw-meta pw-today__keys">
                  Keyboard: <kbd className="pw-kbd">J</kbd> / <kbd className="pw-kbd">K</kbd> move ·{" "}
                  <kbd className="pw-kbd">Enter</kbd> open · <kbd className="pw-kbd">S</kbd> not today
                </p>
              </div>
            ) : (
              <EmptyState
                title="Nothing needs you right now."
                body={
                  queue.allClear
                    ? `I'm watching ${queue.allClear.activeFollowups} active follow-ups, ${queue.allClear.pausedFollowups} paused ones and ${queue.allClear.openPromises} open promises. Ask me anything, or see what I handled.`
                    : "Ask me anything, or see what I handled."
                }
                actions={[
                  { label: "See what I handled", primary: true, onClick: () => setHandledOpen(true) },
                  { label: "Ask about this month", onClick: (e) => openAsk("outlook", e.currentTarget) },
                ]}
              />
            )}

            {state.snoozed.length > 0 ? (
              <p className="pw-today__snoozed">
                <span className="pw-meta">
                  {state.snoozed.length} {plural(state.snoozed.length, "item")} snoozed until later ·{" "}
                </span>
                <button type="button" className="pw-link-btn" onClick={unsnoozeAll}>
                  Show {state.snoozed.length === 1 ? "it" : "them"}
                </button>
              </p>
            ) : null}
          </section>

          <section aria-labelledby="today-waiting-heading" className="pw-today__section">
            <div className="pw-today__section-head">
              <h2 id="today-waiting-heading" className="pw-today__section-title">
                Also waiting on you
              </h2>
            </div>
            {queue.groups.length > 0 ? (
              <ul className="pw-waiting">
                {queue.groups.map((g) => {
                  const Icon = GROUP_ICONS[g.icon];
                  const open = openGroup === g.id;
                  return (
                    <li key={g.id} className="pw-waiting__item">
                      <div className="pw-waiting__row">
                        <button
                          type="button"
                          className="pw-waiting__expand"
                          aria-expanded={open}
                          aria-label={open ? `Hide items in: ${g.label}` : `Preview items in: ${g.label}`}
                          onClick={() => setOpenGroup(open ? null : g.id)}
                        >
                          <ChevronRight size={16} aria-hidden="true" className={cx("pw-waiting__chevron", open && "is-open")} />
                        </button>
                        <Link className="pw-waiting__link" href={g.href}>
                          <Icon size={17} strokeWidth={1.75} aria-hidden="true" className="pw-waiting__icon" />
                          <span className="pw-waiting__label">{g.label}</span>
                          <span className="pw-waiting__go">
                            Open
                            <ChevronRight size={14} aria-hidden="true" />
                          </span>
                        </Link>
                      </div>
                      {open ? (
                        <div className="pw-waiting__panel">
                          <ul className="pw-waiting__items">
                            {g.itemLabels.slice(0, 3).map((label) => (
                              <li key={label}>{label}</li>
                            ))}
                          </ul>
                          <Link className="pw-link" href={g.href}>
                            See all {g.count}
                          </Link>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="pw-meta">Nothing else is waiting right now.</p>
            )}
          </section>

          <section aria-labelledby="today-handled-heading" className="pw-today__section">
            <div className="pw-handled">
              <button
                type="button"
                className="pw-handled__toggle"
                aria-expanded={handledOpen}
                onClick={() => setHandledOpen((v) => !v)}
              >
                <span className="pw-handled__chevron-wrap">
                  <ChevronRight size={16} aria-hidden="true" className={cx("pw-waiting__chevron", handledOpen && "is-open")} />
                </span>
                <span className="pw-handled__titles">
                  <span className="pw-eyebrow">Handled for you while you were away</span>
                  <span id="today-handled-heading" className="pw-handled__summary">
                    {handled.summaryLine}
                  </span>
                </span>
                <span className="pw-handled__count pw-meta">{handled.summary.total} events</span>
              </button>

              {handledOpen ? (
                <ol className="pw-handled__list">
                  {handled.events.map((e) => {
                    const refs = eventRefLinks(e);
                    const sessionPayment = e.type === "payment_applied" && e.actor === "meera" && !e.text.startsWith("Reversed") && e.refs.txnId;
                    return (
                      <li key={e.id} className={cx("pw-handled__row", e.actor === "meera" && "pw-handled__row--meera")}>
                        <span className="pw-handled__when pw-meta">
                          {dateShort(e.at.slice(0, 10))} · {timeIst(e.at)}
                        </span>
                        <span className={cx("pw-chip", e.actor === "meera" ? "pw-chip--info" : "pw-chip--brand")}>
                          {e.actor === "meera" ? "You" : "ProcWing"}
                        </span>
                        <span className="pw-handled__text">{e.text}</span>
                        <span className="pw-handled__refs">
                          {refs.map((r, i) => (
                            <span key={`${r.label}-${i}`}>
                              {i > 0 ? " · " : null}
                              <SourceLink href={r.href}>{r.label}</SourceLink>
                            </span>
                          ))}
                          {sessionPayment ? (
                            <button
                              type="button"
                              className="pw-link-btn pw-handled__undo"
                              onClick={() => reversePayment(e.refs.txnId as string)}
                            >
                              Undo
                            </button>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="pw-today__rail" aria-label="Outlook, changes and what is coming up">
          {/* December outlook */}
          <section className="pw-card pw-outlook" aria-labelledby="today-outlook-heading">
            <p className="pw-eyebrow">December outlook</p>
            <h2 id="today-outlook-heading" className="pw-outlook__headline">
              {o.headline}
            </h2>
            <p className="pw-outlook__bridge">{o.bridge}</p>

            <dl className="pw-outlook__rows">
              <div className="pw-outlook__row">
                <dt>
                  <Link className="pw-link" href="/payments?tab=applied">
                    In the bank
                  </Link>
                </dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.inBank)}</span>
                  <span className="pw-meta">{o.inBankCount} payments</span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>
                  <Link className="pw-link" href="/payments">
                    In review
                  </Link>
                </dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.inReview)}</span>
                  <span className="pw-meta">{o.inReviewCount} payments</span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>Promised by 31 Dec</dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.promised)}</span>
                  <span className="pw-meta">
                    {o.promisedCount > 0
                      ? o.buckets.find((b) => b.id === "promised_by_31_dec")?.basis.replace(/^P\d+\s/, "")
                      : "None"}
                  </span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>Likely by 31 Dec</dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.likely)}</span>
                  <span className="pw-meta">Ganga cheque, tagged Vague</span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>
                  <button type="button" className="pw-link-btn" onClick={(e) => openAsk("outlook", e.currentTarget)}>
                    At risk
                  </button>
                </dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.atRisk)}</span>
                  <span className="pw-meta">{o.atRiskCount} open disputes</span>
                </dd>
              </div>
              {o.pendingDeduction > 0 ? (
                <div className="pw-outlook__row pw-outlook__row--sub">
                  <dt>Credit note pending</dt>
                  <dd>
                    <span className="pw-amount pw-outlook__figure">+{inr(o.pendingDeduction)}</span>
                    <span className="pw-meta">counted separately ({o.pendingDeductionItems.join(", ")})</span>
                  </dd>
                </div>
              ) : null}
              <div className="pw-outlook__row">
                <dt>
                  <Link className="pw-link" href="/payments?tab=unidentified">
                    Not a customer receipt
                  </Link>
                </dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.notCustomerReceipt)}</span>
                  <span className="pw-meta">{o.notCustomerReceiptCount} credits</span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>January firm promises</dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.januaryFirm)}</span>
                  <span className="pw-meta">{o.januaryFirmCount} promises</span>
                </dd>
              </div>
              <div className="pw-outlook__row">
                <dt>Broken promises</dt>
                <dd>
                  <span className="pw-amount pw-outlook__figure">{inr(o.broken)}</span>
                  <span className="pw-meta">{o.brokenCount} promises</span>
                </dd>
              </div>
            </dl>

            <p className="pw-meta pw-outlook__outside">
              Full book {inr(o.totalBook)} · {inr(o.outsideThisMonth)} sits outside this month
            </p>

            <button
              type="button"
              className="pw-btn pw-btn--secondary pw-btn--small pw-outlook__how"
              onClick={(e) => openAsk("outlook", e.currentTarget)}
            >
              How I worked this out
            </button>
          </section>

          {/* Changed since yesterday */}
          <section className="pw-card pw-changed" aria-labelledby="today-changed-heading">
            <h2 id="today-changed-heading" className="pw-card__title">
              Changed since yesterday
            </h2>
            <ul className="pw-changed__list">
              {story.changedSinceYesterday.map((item) => (
                <li key={item.id} className="pw-changed__item">
                  <p className="pw-changed__text">{item.text}</p>
                  <p className="pw-changed__refs">
                    {item.items.map((id, i) => (
                      <span key={id}>
                        {i > 0 ? " · " : null}
                        <SourceLink href={itemHref(id, state)}>{id}</SourceLink>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* Coming up */}
          <section className="pw-card pw-coming" aria-labelledby="today-coming-heading">
            <h2 id="today-coming-heading" className="pw-card__title">
              Coming up
            </h2>
            <ul className="pw-coming__list">
              {awaiting.length > 0 ? (
                <li>
                  <strong>
                    {awaiting.length} final {plural(awaiting.length, "notice")} await your OK:
                  </strong>{" "}
                  {awaiting.map((r, i) => {
                    const customer = state.customers.find((c) => c.id === r.customerId)?.name.split(" ")[0] ?? r.customerId;
                    const due = r.approvalDueDate ?? r.nextSendDate;
                    const wasDue = due <= NOW_DATE;
                    return (
                      <span key={r.invoiceNo}>
                        {i > 0 ? ", " : ""}
                        {customer} <SourceLink href={`/invoices/${r.invoiceNo}`}>{r.invoiceNo}</SourceLink> ({wasDue ? "was due" : "due"}{" "}
                        {dateDayMonth(due)})
                      </span>
                    );
                  })}
                  .
                </li>
              ) : null}
              {p3 && p3.txnId ? (
                <li>
                  Deccan&apos;s {inr(p3.amount)} installment (promised {p3.promisedFor ? dateShort(p3.promisedFor) : "Fri 25 Dec"}){" "}
                  already arrived{p3Pay ? ` on ${dateDayMonth(p3Pay.date)}` : ""} and is waiting in{" "}
                  <SourceLink href={`/payments/${p3.txnId}`}>Payments</SourceLink>.
                </li>
              ) : null}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
