"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { StartFollowupSheet } from "@/components/domain/StartFollowupSheet";
import { BEHAVIOUR } from "@/data/behaviour";
import { cx, dateFull, dateShort, inr, plural } from "@/lib/format";
import { SENDING_WINDOW, HOLIDAYS, holidayLabel, isLiveRun, runStatus } from "@/lib/followups";
import { followupOverview, SEED_META, type FollowupRunRow, type WorkspaceData } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

type TabId = "active" | "playbooks" | "rules";

const TABS: { id: TabId; label: string }[] = [
  { id: "active", label: "Active runs" },
  { id: "playbooks", label: "Playbooks" },
  { id: "rules", label: "Rules" },
];

function statusChipClass(row: FollowupRunRow): string {
  if (row.status === "awaiting_approval") return "pw-chip--attention";
  if (row.status === "paused") return "pw-chip--info";
  return "pw-chip--brand";
}

export function FollowupsScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: TabId = tabParam === "playbooks" || tabParam === "rules" ? tabParam : "active";
  const state = useWorkspace();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showPaused, setShowPaused] = useState(true);

  const overview = useMemo(() => followupOverview(state), [state]);
  const pb = state.playbook;
  const lastVersion = pb.versions[pb.versions.length - 1];

  const setTab = (next: TabId) => {
    router.replace(next === "active" ? "/followups" : `/followups?tab=${next}`, { scroll: false });
  };

  const liveRows = [...overview.onTrack, ...overview.pausedByUser].sort((a, b) =>
    a.run.nextSendDate < b.run.nextSendDate ? -1 : a.run.nextSendDate > b.run.nextSendDate ? 1 : a.invoiceNo < b.invoiceNo ? -1 : 1,
  );

  const activeCountLabel = `${overview.activeCount} active · ${overview.onTrackCount} on track · ${overview.awaitingCount} final ${plural(overview.awaitingCount, "notice")} waiting for your OK`;
  const pausedStoppedLabel = `${overview.pausedCount} paused · ${overview.stoppedCount} stopped (do not email)`;

  return (
    <div className="pw-page pw-followups">
      <header className="pw-page-head">
        <div>
          <p className="pw-eyebrow">Follow-ups</p>
          <h1 className="pw-page-title">Follow-ups</h1>
          <p className="pw-meta">
            Every sequence ProcWing is running, the playbooks it follows and the rules that pause it.
          </p>
        </div>
        <div className="pw-row">
          <Link className="pw-btn pw-btn--secondary pw-btn--small" href={`/followups/playbooks/${pb.id}`}>
            Edit playbook
          </Link>
          <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => setSheetOpen(true)}>
            Start new
          </button>
        </div>
      </header>

      <div className="pw-tabs" role="tablist" aria-label="Follow-ups sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`followups-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`followups-panel-${t.id}`}
            className={cx("pw-tab", tab === t.id && "pw-tab--selected")}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {t.id === "active" ? <span className="pw-tab__count">{overview.activeCount}</span> : null}
            {t.id === "playbooks" ? <span className="pw-tab__count">{1 + (state.playbookCopies?.length ?? 0)}</span> : null}
            {t.id === "rules" ? <span className="pw-tab__count">{state.rules.filter((r) => r.category === "follow_ups").length}</span> : null}
          </button>
        ))}
      </div>

      {tab === "active" ? (
        <section id="followups-panel-active" role="tabpanel" aria-labelledby="followups-tab-active" className="pw-followups__panel">
          <div className="pw-followups__stats">
            <p className="pw-followups__stat">{activeCountLabel}</p>
            <button type="button" className="pw-link-btn" onClick={() => setShowPaused((v) => !v)} aria-expanded={showPaused}>
              {pausedStoppedLabel} {showPaused ? "· hide paused" : "· show paused"}
            </button>
          </div>

          {/* Final notices waiting for approval */}
          {overview.approvals.length > 0 ? (
            <section aria-labelledby="followups-approvals-heading" className="pw-followups__approvals">
              <h2 id="followups-approvals-heading" className="pw-card__title">
                Final notices waiting for your OK
              </h2>
              <p className="pw-meta">
                I draft final notices but never send them without you. Approving sends it at the next send window; Undo recalls it.
              </p>
              <ul className="pw-followups__approval-list">
                {overview.approvals.map((row) => (
                  <li key={row.invoiceNo} className="pw-card pw-followups__approval">
                    <div className="pw-followups__approval-main">
                      <p className="pw-eyebrow">
                        {row.customerName} · {row.invoiceNo}
                      </p>
                      <p className="pw-followups__approval-title">
                        {row.run.nextStepName} · <span className="pw-amount">{inr(row.amount)}</span>
                      </p>
                      <p className="pw-meta">{row.note}</p>
                      <p className="pw-meta">
                        Steps sent: {row.stepSentLabel} · Drafted {row.nextDateLabel} · Playbook v{row.run.version}
                      </p>
                    </div>
                    <div className="pw-followups__approval-actions">
                      <button
                        type="button"
                        className="pw-btn pw-btn--primary pw-btn--small"
                        onClick={() => state.approveFinalNotice(row.invoiceNo)}
                      >
                        Approve &amp; send
                      </button>
                      <Link className="pw-btn pw-btn--secondary pw-btn--small" href={`/invoices/${row.invoiceNo}`}>
                        View invoice
                      </Link>
                      <button
                        type="button"
                        className="pw-btn pw-btn--ghost pw-btn--small"
                        onClick={() => state.stopRun(row.invoiceNo)}
                      >
                        Stop sequence
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="pw-callout pw-callout--neutral">No final notices are waiting for your OK right now.</p>
          )}

          {/* Live runs table */}
          <section aria-labelledby="followups-runs-heading">
            <h2 id="followups-runs-heading" className="pw-card__title">
              In progress
            </h2>
            {liveRows.length === 0 ? (
              <p className="pw-meta">No sequences are in progress. Use Start new to begin one.</p>
            ) : (
              <div className="pw-table-wrap">
                <table className="pw-table">
                  <caption>Active follow-up sequences</caption>
                  <thead>
                    <tr>
                      <th scope="col">Customer</th>
                      <th scope="col">Invoice</th>
                      <th scope="col" className="pw-table__num">
                        Amount
                      </th>
                      <th scope="col">Sent so far</th>
                      <th scope="col">Next step</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveRows.map((row) => (
                      <tr key={row.invoiceNo}>
                        <td>
                          <Link className="pw-link" href={`/customers/${row.run.customerId}`}>
                            {row.customerName}
                          </Link>
                        </td>
                        <td>
                          <Link className="pw-link pw-amount" href={`/invoices/${row.invoiceNo}`}>
                            {row.invoiceNo}
                          </Link>
                        </td>
                        <td className="pw-table__num pw-amount">{inr(row.amount)}</td>
                        <td>{row.stepSentLabel}</td>
                        <td>
                          {row.nextStepName} · {row.nextDateLabel}
                          <br />
                          <span className="pw-meta">Playbook v{row.run.version}</span>
                        </td>
                        <td>
                          <span className={cx("pw-chip", statusChipClass(row))}>{row.statusLabel}</span>
                        </td>
                        <td>
                          <div className="pw-row pw-followups__actions">
                            {row.status === "on_track" ? (
                              <>
                                <button
                                  type="button"
                                  className="pw-btn pw-btn--secondary pw-btn--small"
                                  onClick={() => state.sendNextNow(row.invoiceNo)}
                                >
                                  Send next now
                                </button>
                                <button
                                  type="button"
                                  className="pw-btn pw-btn--ghost pw-btn--small"
                                  onClick={() => state.pauseRun(row.invoiceNo)}
                                >
                                  Pause
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="pw-btn pw-btn--secondary pw-btn--small"
                                onClick={() => state.resumeRun(row.invoiceNo)}
                              >
                                Resume
                              </button>
                            )}
                            <button
                              type="button"
                              className="pw-btn pw-btn--ghost pw-btn--small"
                              onClick={() => state.stopRun(row.invoiceNo)}
                            >
                              Stop
                            </button>
                          </div>
                          <p className="pw-meta pw-followups__note">{row.note}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Ended this session */}
          {overview.completed.length > 0 || overview.stoppedByUser.length > 0 ? (
            <section aria-labelledby="followups-ended-heading">
              <h2 id="followups-ended-heading" className="pw-card__title">
                Ended or stopped by you
              </h2>
              <ul className="pw-rail-list">
                {[...overview.completed, ...overview.stoppedByUser].map((row) => (
                  <li key={row.invoiceNo} className="pw-row">
                    <Link className="pw-link pw-amount" href={`/invoices/${row.invoiceNo}`}>
                      {row.invoiceNo}
                    </Link>
                    <span>{row.customerName}</span>
                    <span className="pw-amount">{inr(row.amount)}</span>
                    <span className="pw-chip">{runStatus(row.run) === "stopped" ? "Stopped — by you" : `${row.run.nextStepName} sent`}</span>
                    <span className="pw-meta">{row.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Paused and stopped (derived from invoice flags) */}
          {showPaused ? (
            <section aria-labelledby="followups-paused-heading" className="pw-followups__paused">
              <h2 id="followups-paused-heading" className="pw-card__title">
                Paused and stopped, grouped by reason
              </h2>
              <p className="pw-meta">
                {overview.pausedCount} paused · {overview.stoppedCount} stopped (do not email). These invoices are not in a sequence
                right now; I&apos;ll pick them up when the reason clears.
              </p>
              <div className="pw-followups__paused-groups">
                {overview.pausedGroups.map((g) => (
                  <details key={g.state} className="pw-followups__paused-group">
                    <summary>
                      <span className="pw-chip pw-chip--info">{g.label}</span> <strong>{g.rows.length}</strong>{" "}
                      <span className="pw-meta">{inr(g.rows.reduce((n, r) => n + r.outstanding, 0))} outstanding</span>
                    </summary>
                    <div className="pw-table-wrap">
                      <table className="pw-table">
                        <caption>{g.label}</caption>
                        <thead>
                          <tr>
                            <th scope="col">Invoice</th>
                            <th scope="col">Customer</th>
                            <th scope="col" className="pw-table__num">
                              Outstanding
                            </th>
                            <th scope="col">Why it&apos;s paused</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.rows.map((r) => (
                            <tr key={r.invoiceNo}>
                              <td>
                                <Link className="pw-link pw-amount" href={`/invoices/${r.invoiceNo}`}>
                                  {r.invoiceNo}
                                </Link>
                              </td>
                              <td>{r.customerName}</td>
                              <td className="pw-table__num pw-amount">{inr(r.outstanding)}</td>
                              <td>{r.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ))}
                {overview.stoppedCount > 0 ? (
                  <details className="pw-followups__paused-group">
                    <summary>
                      <span className="pw-chip">Stopped — do not email</span> <strong>{overview.stoppedCount}</strong>{" "}
                      <span className="pw-meta">{inr(overview.stopped.reduce((n, r) => n + r.outstanding, 0))} outstanding</span>
                    </summary>
                    <div className="pw-table-wrap">
                      <table className="pw-table">
                        <caption>Stopped — do not email</caption>
                        <thead>
                          <tr>
                            <th scope="col">Invoice</th>
                            <th scope="col">Customer</th>
                            <th scope="col" className="pw-table__num">
                              Outstanding
                            </th>
                            <th scope="col">Why</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overview.stopped.map((r) => (
                            <tr key={r.invoiceNo}>
                              <td>
                                <Link className="pw-link pw-amount" href={`/invoices/${r.invoiceNo}`}>
                                  {r.invoiceNo}
                                </Link>
                              </td>
                              <td>{r.customerName}</td>
                              <td className="pw-table__num pw-amount">{inr(r.outstanding)}</td>
                              <td>{r.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ) : null}
              </div>
            </section>
          ) : null}
        </section>
      ) : null}

      {tab === "playbooks" ? (
        <section id="followups-panel-playbooks" role="tabpanel" aria-labelledby="followups-tab-playbooks" className="pw-followups__panel">
          <div className="pw-card pw-playbook-card">
            <div className="pw-playbook-card__head">
              <div>
                <p className="pw-eyebrow">Playbook</p>
                <h2 className="pw-playbook-card__title">
                  {pb.name} {pb.isDefault ? <span className="pw-chip pw-chip--brand">Default</span> : null}
                </h2>
                <p className="pw-meta">
                  {pb.steps.map((s) => `${s.name} · Day ${s.day}`).join(" · ")} · Tone {pb.tone} · v{pb.version} · edited{" "}
                  {lastVersion ? dateShort(lastVersion.savedAt.slice(0, 10)) : "2 Dec"} by {lastVersion?.savedBy ?? "Meera"}
                </p>
              </div>
              <Link className="pw-btn pw-btn--primary pw-btn--small" href={`/followups/playbooks/${pb.id}`}>
                Edit playbook
              </Link>
            </div>
            <p className="pw-meta">
              Used by {overview.activeCount} active {plural(overview.activeCount, "sequence")} and every new follow-up you start.
            </p>
            <h3 className="pw-eyebrow">Version history</h3>
            <ol className="pw-playbook-card__versions">
              {[...pb.versions].reverse().map((v) => (
                <li key={v.version} className="pw-playbook-card__version">
                  <strong>v{v.version}</strong>
                  <span className="pw-meta">
                    {dateFull(v.savedAt.slice(0, 10))} · {v.savedBy}
                  </span>
                  <span>{v.summary}</span>
                  {v.version === pb.version ? <span className="pw-chip pw-chip--brand">Current</span> : null}
                </li>
              ))}
            </ol>
          </div>

          {(state.playbookCopies ?? []).length > 0 ? (
            <div className="pw-card pw-playbook-card">
              <div className="pw-playbook-card__head">
                <div>
                  <p className="pw-eyebrow">Copies</p>
                  <h2 className="pw-playbook-card__title">Saved from your edits</h2>
                  <p className="pw-meta">The default playbook stays untouched when you save a draft as a new playbook.</p>
                </div>
              </div>
              <ul className="pw-rail-list">
                {(state.playbookCopies ?? []).map((c) => (
                  <li key={c.id} className="pw-rail-row">
                    <div className="pw-row">
                      <strong>{c.name}</strong>
                      <span className="pw-chip">v{c.version}</span>
                      <span className="pw-chip pw-chip--info">{c.steps.map((s) => `Day ${s.day}`).join(" · ")}</span>
                      <Link className="pw-link" href={`/followups/playbooks/${pb.id}?copy=${encodeURIComponent(c.id)}`}>
                        Edit copy
                      </Link>
                    </div>
                    <p className="pw-meta">
                      {c.steps.map((s) => `${s.name} · Day ${s.day}`).join(" · ")} · Tone {c.tone} · saved{" "}
                      {dateShort(c.versions[c.versions.length - 1].savedAt.slice(0, 10))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "rules" ? (
        <section id="followups-panel-rules" role="tabpanel" aria-labelledby="followups-tab-rules" className="pw-followups__panel">
          <div className="pw-detail-grid">
            <div className="pw-detail__main">
              <section className="pw-card" aria-labelledby="followup-rules-pause">
                <h2 id="followup-rules-pause" className="pw-card__title">
                  Pause conditions
                </h2>
                <p className="pw-meta">Company-wide. They apply to every playbook and every sequence. All are on.</p>
                <ul className="pw-rule-list">
                  {BEHAVIOUR.pauseReasons.map((r) => (
                    <li key={r.id} className="pw-rule-list__row">
                      <div className="pw-row">
                        <strong>{r.label}</strong>
                        <span className={cx("pw-chip", r.autoResume ? "pw-chip--brand" : "pw-chip--attention")}>
                          {r.autoResume ? "Resumes on its own" : "Resumes when you act"}
                        </span>
                      </div>
                      <p className="pw-meta">{r.trigger}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="pw-card" aria-labelledby="followup-rules-exceptions">
                <h2 id="followup-rules-exceptions" className="pw-card__title">
                  Per-customer exceptions
                </h2>
                <p className="pw-meta">
                  Rules ProcWing learned that change timing for one customer. Turn them on or off in Memory.
                </p>
                {state.rules.filter((r) => r.category === "follow_ups").length === 0 ? (
                  <p className="pw-meta">No follow-up exceptions are on record.</p>
                ) : (
                  <ul className="pw-rail-list">
                    {state.rules
                      .filter((r) => r.category === "follow_ups")
                      .map((r) => (
                        <li key={r.id} className="pw-rail-row">
                          <div className="pw-row">
                            <strong>{r.id}</strong>
                            <span className="pw-chip">{r.scopeLabel}</span>
                            <span className={cx("pw-chip", r.status === "on" ? "pw-chip--brand" : "pw-chip--attention")}>
                              {r.status === "on" ? "On" : "Off"}
                            </span>
                          </div>
                          <p>{r.statement}</p>
                          <p className="pw-meta">
                            {r.source.label} · <Link className="pw-link" href={`/memory?highlight=${r.id}`}>Open in Memory</Link>
                          </p>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="pw-detail__rail">
              <section className="pw-card" aria-labelledby="followup-rules-window">
                <h2 id="followup-rules-window" className="pw-card__title">
                  Sending window and holidays
                </h2>
                <dl className="pw-kv">
                  <dt>Days</dt>
                  <dd>{SENDING_WINDOW.days.join("–")}</dd>
                  <dt>Hours</dt>
                  <dd>9:30 am–6 pm IST</dd>
                  <dt>Weekends</dt>
                  <dd>Skip and move to the next working day</dd>
                  <dt>Holidays</dt>
                  <dd>
                    {HOLIDAYS.map((h) => `${dateShort(h)} (${holidayLabel(h)})`).join(", ")}
                  </dd>
                </dl>
                <p className="pw-meta">
                  Shared with Settings. <Link className="pw-link" href="/settings">Open Settings</Link>
                </p>
              </section>

              <section className="pw-card" aria-labelledby="followup-rules-escalation">
                <h2 id="followup-rules-escalation" className="pw-card__title">
                  After a final notice
                </h2>
                <ul className="pw-rail-list">
                  <li className="pw-rail-row">
                    <div className="pw-row">
                      <strong>Create a call task for Meera</strong>
                      <span className="pw-chip pw-chip--brand">On</span>
                    </div>
                  </li>
                  <li className="pw-rail-row">
                    <div className="pw-row">
                      <strong>Notify manager</strong>
                      <span className="pw-chip">Off</span>
                    </div>
                  </li>
                </ul>
                <p className="pw-meta">
                  Defaults: {SEED_META.followupInFlight.active} active, {SEED_META.followupInFlight.paused} paused at the start of the
                  day.
                </p>
              </section>
            </aside>
          </div>
        </section>
      ) : null}

      <StartFollowupSheet open={sheetOpen} customerId={null} allowCustomerPick onClose={() => setSheetOpen(false)} />
    </div>
  );
}

/** Exported for tests: live run count across every status. */
export function countLiveRuns(state: WorkspaceData): number {
  return state.sequences.activeRuns.filter((r) => isLiveRun(r)).length;
}
