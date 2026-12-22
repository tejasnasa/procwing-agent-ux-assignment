"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AgentNote } from "@/components/domain/AgentNote";
import { ConfidencePill } from "@/components/domain/ConfidencePill";
import { DecisionCard } from "@/components/domain/DecisionCard";
import { EvidenceChip } from "@/components/domain/EvidenceChip";
import { SourceLink } from "@/components/domain/SourceLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { cx, inr } from "@/lib/format";
import { todayQueue } from "@/lib/selectors";
import { createSeedData, useWorkspace } from "@/store/useWorkspace";

function GalleryBlock({
  id,
  title,
  purpose,
  children,
}: {
  id: string;
  title: string;
  purpose: string;
  children: ReactNode;
}) {
  return (
    <section className="pw-gallery__block" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="pw-gallery__title">
        {title}
      </h2>
      <p className="pw-gallery__purpose">{purpose}</p>
      {children}
    </section>
  );
}

/** Live React component gallery at /settings/components. Not linked in navigation. */
export function Gallery() {
  const live = useWorkspace();
  const seed = useMemo(() => createSeedData(), []);
  const seedCards = useMemo(() => todayQueue(seed).cards, [seed]);
  const trident = seedCards.find((c) => c.cardId === "trident-split");
  const indus = seedCards.find((c) => c.cardId === "indus-conflict");
  const konkan = seedCards.find((c) => c.cardId === "konkan-ok");

  const [tab, setTab] = useState("needs-review");
  const review = live.payments.filter((p) => p.state === "needs_review");
  const applied = live.payments.filter((p) => p.state === "applied");
  const unidentified = live.payments.filter((p) => p.state === "unidentified");
  const tabs = [
    { id: "needs-review", label: "Needs review", count: `${review.length} · ${inr(review.reduce((a, p) => a + p.amount, 0))}` },
    { id: "applied", label: "Applied", count: `${applied.length} · ${inr(applied.reduce((a, p) => a + p.amount, 0))}` },
    { id: "unidentified", label: "Unidentified", count: `${unidentified.length} · ${inr(unidentified.reduce((a, p) => a + p.amount, 0))}` },
    { id: "all", label: "All", count: `${live.payments.length} · ${inr(live.payments.reduce((a, p) => a + p.amount, 0))}` },
  ];
  const [toggleOn, setToggleOn] = useState(true);

  return (
    <div className="pw-gallery">
      <header className="pw-gallery__head">
        <p className="pw-eyebrow">Settings › Component gallery</p>
        <h1 className="pw-gallery__h1">Component gallery</h1>
        <p className="pw-meta">
          Live React renderings of the ProcWing components built so far, using real seed copy and the shared{" "}
          <code className="pw-mono">pw-*</code> classes. This page is not linked in navigation. The full static foundations
          gallery (colour, type, every component state) lives at <code className="pw-mono">prototype/design/gallery.html</code>.
        </p>
      </header>

      <GalleryBlock id="g-confidence" title="ConfidencePill" purpose="How sure ProcWing is, in plain words with a colour dot.">
        <div className="pw-gallery__row">
          <ConfidencePill band="clear" />
          <ConfidencePill band="call" />
          <ConfidencePill band="unsure" />
          <span className="pw-row">
            <ConfidencePill band="call" conflict />
            <span className="pw-chip pw-chip--conflict">Conflicting signals</span>
          </span>
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-evidence" title="EvidenceChip" purpose="A single fact backing the agent's reading. Max three chips visible, '+N more' expands the full evidence list.">
        <div className="pw-gallery__stack">
          <div>
            <EvidenceChip fact="Bank narration · TRIDENT HW MART" href="/payments/TXN90006" icon="bank" />
          </div>
          <ul className="pw-evidence-chip-list" role="list">
            <li>
              <EvidenceChip fact="Bank · TRIDENT HW MART" href="/payments/TXN90006" icon="bank" />
            </li>
            <li>
              <EvidenceChip fact="₹1,67,610 = INV-133 + INV-134" href="/payments/TXN90006" icon="amount" />
            </li>
            <li>
              <EvidenceChip fact="Reply · 12 Dec" href="/replies?filter=needs-review&id=R-32" icon="reply" />
            </li>
            <li>
              <button type="button" className="pw-evidence-chip pw-evidence-chip--more" aria-expanded="false">
                +2 more
              </button>
            </li>
          </ul>
          <ul className="pw-evidence-list">
            <li className="pw-evidence-list__row">
              <span className="pw-evidence-list__signal">Name in narration</span>
              <span>&apos;TRIDENT HW MART&apos; matches Trident Hardware Mart</span>
              <span className="pw-chip pw-chip--brand">Strong</span>
            </li>
            <li className="pw-evidence-list__row">
              <span className="pw-evidence-list__signal">Memory rule</span>
              <span>R1: &apos;TRIDENT HW&apos; narrations are Trident Hardware Mart</span>
              <span className="pw-chip pw-chip--attention">Medium</span>
            </li>
          </ul>
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-agent-note" title="AgentNote" purpose="ProcWing's first-person explanation, with a left border in the confidence band colour.">
        <div className="pw-gallery__stack">
          <AgentNote band="clear">
            I&apos;m confident this is Patel Packaging. The UTR in their email matches the bank narration (TXN90002, 10 Dec).
          </AgentNote>
          <AgentNote band="call">
            I think it&apos;s INV-133 and INV-134: the amount matches to the rupee. Their email also mentions INV-132, but
            ₹1,67,610 doesn&apos;t cover it.
          </AgentNote>
          <AgentNote band="unsure">
            I&apos;m not sure what &apos;Ok&apos; means. I don&apos;t know if it means they&apos;ll pay or just that they
            read it. Here&apos;s what I think it could be.
          </AgentNote>
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-decision-card" title="DecisionCard" purpose="The unit of Today's queue. Three seeded cards rendered from a seed snapshot: split (Needs your call), conflict and Not sure.">
        <div className="pw-gallery__stack pw-gallery__cards">
          {trident ? <DecisionCard model={trident} gallery /> : null}
          {indus ? <DecisionCard model={indus} gallery /> : null}
          {konkan ? <DecisionCard model={konkan} gallery /> : null}
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-source-link" title="SourceLink" purpose="Inline link to an entity; muted when the target is not in this workspace.">
        <p>
          The exact match closes <SourceLink href="/invoices/INV-134">INV-134</SourceLink> and{" "}
          <SourceLink href="/invoices/INV-133">INV-133</SourceLink>; the credit is{" "}
          <SourceLink href="/payments/TXN90006">TXN90006 · 12 Dec</SourceLink>. Removed attachment:{" "}
          <SourceLink>ATT-014 · screenshot.png</SourceLink>.
        </p>
      </GalleryBlock>

      <GalleryBlock id="g-toast" title="Toast" purpose="Bottom-left confirmation: one line plus up to two links. Live toasts appear bottom-left for 6 s, max two stacked.">
        <div className="pw-gallery__stack pw-gallery__toasts">
          <div className="pw-toast pw-toast--success" role="status">
            <svg className="pw-icon pw-toast__icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8l3 3 7-7" />
            </svg>
            <div className="pw-toast__body">
              <p className="pw-toast__message">₹1,67,610 recorded. 2 invoices closed.</p>
              <div className="pw-toast__links">
                <span className="pw-toast__link">View INV-133</span>
                <span className="pw-toast__link">Undo</span>
              </div>
            </div>
            <button type="button" className="pw-toast__dismiss" aria-label="Dismiss notification">
              ×
            </button>
          </div>
          <div className="pw-toast pw-toast--learned" role="status">
            <svg className="pw-icon pw-toast__icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 2v4M8 10v4M2 8h4M10 8h4" />
            </svg>
            <div className="pw-toast__body">
              <p className="pw-toast__message">Got it. For Trident, I&apos;ll prefer exact-amount matches over oldest-first.</p>
              <div className="pw-toast__links">
                <span className="pw-toast__link">See what I learned</span>
                <span className="pw-toast__link">That&apos;s not right</span>
              </div>
            </div>
            <button type="button" className="pw-toast__dismiss" aria-label="Dismiss notification">
              ×
            </button>
          </div>
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-empty" title="EmptyState" purpose="All-clear state used on Today when the queue is empty; the same classes back placeholder screens.">
        <div className="pw-gallery__stack">
          <EmptyState
            title="Nothing needs you right now."
            body="I'm watching 5 active follow-ups, 25 paused ones and 6 open promises. Ask me anything, or see what I handled."
            actions={[
              { label: "See what I handled", primary: true },
              { label: "Ask about this month" },
            ]}
          />
        </div>
      </GalleryBlock>

      <GalleryBlock id="g-primitives" title="Primitives" purpose="Buttons, chips, toggle, tabs, input and table from components.css.">
        <div className="pw-gallery__prim-grid">
          <div className="pw-gallery__prim">
            <h3 className="pw-gallery__h3">Buttons</h3>
            <div className="pw-gallery__row">
              <button type="button" className="pw-btn pw-btn--primary">
                Review split
              </button>
              <button type="button" className="pw-btn pw-btn--secondary">
                See why
              </button>
              <button type="button" className="pw-btn pw-btn--ghost">
                Open full answer
              </button>
              <button type="button" className="pw-btn pw-btn--danger">
                Delete rule
              </button>
              <button type="button" className="pw-btn pw-btn--primary pw-btn--small">
                Small primary
              </button>
              <button type="button" className="pw-btn pw-btn--primary" disabled aria-disabled="true">
                Disabled
              </button>
              <button type="button" className="pw-btn pw-btn--primary pw-btn--loading" aria-busy="true" disabled>
                <span className="pw-btn__spinner" aria-hidden="true" />
                Recording payment…
              </button>
            </div>
          </div>

          <div className="pw-gallery__prim">
            <h3 className="pw-gallery__h3">Chips</h3>
            <div className="pw-gallery__row">
              <span className="pw-chip">Trident only</span>
              <span className="pw-chip pw-chip--brand">Paid</span>
              <span className="pw-chip pw-chip--attention">Pending credit note</span>
              <span className="pw-chip pw-chip--conflict">Broken promise</span>
              <span className="pw-chip pw-chip--unsure">Waiting for your approval</span>
              <span className="pw-chip pw-chip--info">Source</span>
              <button type="button" className="pw-chip pw-chip--selected" aria-pressed="true">
                Needs review 11
              </button>
            </div>
          </div>

          <div className="pw-gallery__prim">
            <h3 className="pw-gallery__h3">Toggle</h3>
            <div className="pw-gallery__row">
              <button
                type="button"
                className={cx("pw-toggle", toggleOn && "pw-toggle--on")}
                role="switch"
                aria-checked={toggleOn}
                aria-label="Toggle demo switch"
                onClick={() => setToggleOn((v) => !v)}
              />
              <span className="pw-meta">{toggleOn ? "On" : "Off"}</span>
              <button
                type="button"
                className="pw-toggle pw-toggle--disabled"
                role="switch"
                aria-checked={false}
                aria-label="Waiting for your approval"
                disabled
                aria-disabled="true"
              />
              <span className="pw-meta">Waiting for your approval</span>
            </div>
          </div>

          <div className="pw-gallery__prim">
            <h3 className="pw-gallery__h3">Tabs</h3>
            <div className="pw-tabs" role="tablist" aria-label="Payments">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  tabIndex={tab === t.id ? 0 : -1}
                  className={cx("pw-tab", tab === t.id && "pw-tab--selected")}
                  onClick={() => setTab(t.id)}
                >
                  {t.label} <span className="pw-tab__count">{t.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pw-gallery__prim">
            <h3 className="pw-gallery__h3">Input</h3>
            <label className="pw-field">
              <span className="pw-field__label">Search customers</span>
              <input className="pw-input" type="text" placeholder="e.g. Shree Enterprises" />
            </label>
          </div>

          <div className="pw-gallery__prim pw-gallery__prim--wide">
            <h3 className="pw-gallery__h3">Table</h3>
            <div className="pw-table-wrap">
              <table className="pw-table">
                <caption>Broken promises as of Tue 22 Dec, 9:30 am IST</caption>
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Invoice</th>
                    <th scope="col" className="pw-table__num">
                      Amount
                    </th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Mehta Logistics</td>
                    <td>
                      <SourceLink href="/invoices/INV-108">INV-108</SourceLink>
                    </td>
                    <td className="pw-table__num">₹50,000</td>
                    <td>
                      <span className="pw-chip pw-chip--conflict">Broken · 7 days</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Vardhman Auto Components</td>
                    <td>
                      <SourceLink href="/invoices/INV-118">INV-118</SourceLink>
                    </td>
                    <td className="pw-table__num">₹2,09,070</td>
                    <td>
                      <span className="pw-chip pw-chip--conflict">Broken · 3 days</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </GalleryBlock>
    </div>
  );
}
