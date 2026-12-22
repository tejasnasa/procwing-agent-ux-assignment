"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BEHAVIOUR } from "@/data/behaviour";
import { cx, dateShort } from "@/lib/format";
import { SEED_META } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

function autonomyLabel(value: string): string {
  if (value === "act_and_tell") return "Act and tell";
  if (value === "ask_first") return "Ask first";
  return value.replace(/_/g, " ");
}

function escalateText(value: string | string[]): string {
  return Array.isArray(value) ? value.join(" · ") : value;
}

/** Settings: autonomy defaults (read-only), sending window, reset demo, data notes, gallery link. */
export function Settings() {
  const router = useRouter();
  const resetDemo = useWorkspace((s) => s.resetDemo);
  const awaiting = useWorkspace((s) => s.sequences.activeRuns.filter((r) => r.status === "awaiting_approval").length);
  const [confirming, setConfirming] = useState(false);

  const meta = SEED_META;
  const days = meta.sendingWindow.days;

  return (
    <div className="pw-settings">
      <header className="pw-settings__head">
        <h1 className="pw-settings__title">Settings</h1>
        <p className="pw-meta">
          Autonomy defaults, the sending window and demo controls for this workspace. Settings live behind the avatar, not
          in the sidebar.
        </p>
      </header>

      <section className="pw-card pw-settings__section" aria-labelledby="settings-autonomy">
        <h2 id="settings-autonomy" className="pw-card__title">
          Autonomy defaults
        </h2>
        <p className="pw-meta">
          What ProcWing may do without asking. Read-only in this build chunk, so the scripted day stays predictable.
        </p>
        <ul className="pw-autonomy">
          {BEHAVIOUR.autonomy.map((a) => (
            <li key={a.id} className="pw-autonomy__row">
              <div className="pw-autonomy__main">
                <div className="pw-autonomy__title-row">
                  <span className="pw-autonomy__job">{a.job}</span>
                  <span className={cx("pw-chip", a.default === "ask_first" ? "pw-chip--attention" : "pw-chip--brand")}>
                    {autonomyLabel(a.default)}
                  </span>
                </div>
                <p className="pw-autonomy__sees">
                  <span className="pw-eyebrow">What you see</span> {a.meeraSees}
                </p>
                <p className="pw-meta">
                  <span className="pw-autonomy__label">Asks first when:</span> {escalateText(a.escalatesWhen)}
                </p>
                {a.id === "send-final-notice" ? (
                  <p className="pw-autonomy__consequence">
                    Final notices wait for your approval. {awaiting} {awaiting === 1 ? "is" : "are"} waiting now
                    {awaiting > 0 ? " (INV-118, INV-136, INV-137)" : ""}.
                  </p>
                ) : null}
                {a.defaultNote ? <p className="pw-meta">{a.defaultNote}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="pw-card pw-settings__section" aria-labelledby="settings-window">
        <h2 id="settings-window" className="pw-card__title">
          Sending window and holidays
        </h2>
        <dl className="pw-settings__facts">
          <div>
            <dt>Days</dt>
            <dd>{days.length > 1 ? `${days[0]}–${days[days.length - 1]}` : days.join("")}</dd>
          </div>
          <div>
            <dt>Hours</dt>
            <dd>
              {meta.sendingWindow.start}–{meta.sendingWindow.end} IST
            </dd>
          </div>
          <div>
            <dt>Holidays</dt>
            <dd>{meta.holidays.map((h) => (h.startsWith("2027") ? `${dateShort(h)} ${h.slice(0, 4)}` : dateShort(h))).join(", ")}</dd>
          </div>
        </dl>
        <p className="pw-meta">
          Nothing is sent outside this window. Shared with Follow-ups › Rules. No real emails are sent from this prototype.
        </p>
      </section>

      <section className="pw-card pw-settings__section" aria-labelledby="settings-demo">
        <h2 id="settings-demo" className="pw-card__title">
          Data and demo
        </h2>

        <div className="pw-settings__reset">
          <div>
            <p className="pw-settings__reset-title">Reset demo to the start of 22 Dec</p>
            <p className="pw-meta">
              Clears your saved changes in this browser (localStorage key <code className="pw-mono">procwing-demo-v1</code>),
              reloads the seed and returns to Today.
            </p>
          </div>
          {!confirming ? (
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setConfirming(true)}>
              Reset demo…
            </button>
          ) : null}
        </div>
        {confirming ? (
          <div className="pw-confirm" role="alertdialog" aria-label="Confirm reset demo">
            <p>
              Reset the workspace to Tue 22 Dec, 9:30 am IST? Any payments you recorded or cards you snoozed in this
              browser will be cleared.
            </p>
            <div className="pw-confirm__actions">
              <button
                type="button"
                className="pw-btn pw-btn--danger pw-btn--small"
                onClick={() => {
                  setConfirming(false);
                  resetDemo();
                  router.push("/today");
                }}
              >
                Yes, reset demo
              </button>
              <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <div className="pw-datanotes">
          <h3 className="pw-datanotes__title">Data notes</h3>
          <ul className="pw-datanotes__list">
            <li>
              <strong>Seed day:</strong> Tuesday 22 December 2026, 9:30 am IST. The clock is fixed at {meta.scriptedNow}; the
              real system clock is never read.
            </li>
            <li>
              <strong>Sources:</strong> {meta.sourceFiles.join(", ")}. <code className="pw-mono">examples.xlsx</code> is
              excluded from the main seed because its bank sheet disagrees with the CSV.
            </li>
            <li>
              <strong>Seed files:</strong> 20 customers, 43 invoices, 41 replies, 24 bank credits, 23 promises, 10 rules,
              2 suggestions, 32 activity events and 5 active sequence runs (seed {meta.seedVersion}).
            </li>
            <li>
              <strong>Synthetic layer:</strong> replies, promises, rules, activity and sequences are a pre-seeded synthetic
              layer on top of the source files. No real emails are sent; matching is pre-seeded and deterministic.
            </li>
            <li>
              <strong>Saved state:</strong> changes live in this browser only. Add <code className="pw-mono">?fresh=1</code>{" "}
              to any URL for a clean start.
            </li>
          </ul>
        </div>
      </section>

      <section className="pw-card pw-settings__section" aria-labelledby="settings-gallery">
        <h2 id="settings-gallery" className="pw-card__title">
          Component gallery
        </h2>
        <p className="pw-meta">
          A live React gallery of the components built so far. Not linked in navigation. The full static foundations
          gallery lives at <code className="pw-mono">prototype/design/gallery.html</code>.
        </p>
        <Link className="pw-btn pw-btn--secondary pw-btn--small" href="/settings/components">
          Open component gallery
        </Link>
      </section>
    </div>
  );
}
