"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import type { Playbook, PlaybookStep, Tone } from "@/data/types";
import { NOW_DATE, addDaysIso, cx, dateFull, dateShort, inr, plural } from "@/lib/format";
import {
  TONES,
  TONE_LABEL,
  holidayLabel,
  isWorkingDay,
  needsApproval,
  nextWorkingDay,
  projectedSends,
  renderTemplate,
  sendLabel,
  templateVars,
  toneVariantFor,
  type ProjectedSend,
} from "@/lib/followups";
import { customerPosition, invoiceRow, sequenceForInvoice, type WorkspaceData } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

export interface StartFollowupSheetProps {
  open: boolean;
  customerId: string | null;
  invoiceNo?: string;
  /** When true the sheet shows a customer picker (Follow-ups › Start new). */
  allowCustomerPick?: boolean;
  /**
   * Group start from the ledger: these invoices (across customers) pre-flight in
   * the sheet with a Will start / Excluded / Paused outcome for each.
   */
  groupInvoiceNos?: string[];
  /** Called with the invoice numbers that actually started. */
  onStarted?: (invoiceNos: string[]) => void;
  onClose: () => void;
}

type PlaybookKind = "standard" | "single" | "final";

type BlockCode = "paid" | "active" | "dispute" | "dne" | "review" | "stop";

interface InvoiceOption {
  invoiceNo: string;
  dueDate: string;
  amount: number;
  outstanding: number;
  statusLabel: string;
  eligible: boolean;
  blockCode?: BlockCode;
  reason?: string;
  warning?: string;
  warningKind?: "vague" | "note";
  holdUntil?: string;
}

function buildOptions(state: WorkspaceData, customerId: string): InvoiceOption[] {
  const pos = customerPosition(state, customerId);
  if (!pos) return [];
  const out: InvoiceOption[] = [];
  for (const row of pos.invoices) {
    const inv = row.invoice;
    const closed = row.totals.status === "paid" || row.totals.status === "paid_with_deduction";
    const base: InvoiceOption = {
      invoiceNo: inv.invoiceNo,
      dueDate: inv.dueDate,
      amount: inv.amount,
      outstanding: row.totals.outstanding,
      statusLabel: closed ? "Paid" : row.overdueDays > 0 ? `Overdue ${row.overdueDays} days` : "Open",
      eligible: true,
    };
    if (closed) {
      const paidOn = state.payments
        .filter(
          (p) =>
            p.state === "applied" &&
            p.applied &&
            [...p.applied.allocations, ...p.applied.deductions].some((a) => a.invoiceNo === inv.invoiceNo),
        )
        .map((p) => p.applied!.at.slice(0, 10))
        .sort()
        .pop();
      out.push({
        ...base,
        eligible: false,
        blockCode: "paid",
        reason: `Already paid${paidOn ? ` on ${dateShort(paidOn)}` : ""}`,
      });
      continue;
    }
    const liveRun = state.sequences.activeRuns.find(
      (r) => r.invoiceNo === inv.invoiceNo && (r.status as string) !== "stopped" && (r.status as string) !== "completed",
    );
    if (liveRun) {
      const paused = (liveRun.status as string) === "paused";
      out.push({
        ...base,
        eligible: paused,
        blockCode: paused ? undefined : "active",
        reason: paused
          ? undefined
          : `Follow-up in progress · next step ${liveRun.nextStepName} ${dateShort(liveRun.approvalDueDate ?? liveRun.nextSendDate)}`,
      });
      continue;
    }
    const flags = row.flags;
    const has = (id: string) => flags.some((f) => f.id === id);
    const seq = sequenceForInvoice(state, inv, flags);
    if (has("do_not_email")) {
      out.push({ ...base, eligible: false, blockCode: "dne", reason: "Do not email this address" });
      continue;
    }
    if (has("disputed")) {
      out.push({ ...base, eligible: false, blockCode: "dispute", reason: "Dispute open — reminders paused" });
      continue;
    }
    if (has("stop_requested")) {
      out.push({ ...base, eligible: false, blockCode: "stop", reason: "Stop request awaiting your decision" });
      continue;
    }
    if (has("payment_in_review")) {
      const txn = flags.find((f) => f.id === "payment_in_review")?.detail;
      out.push({
        ...base,
        eligible: false,
        blockCode: "review",
        reason: `Payment${txn ? ` ${txn}` : ""} in review — reminders pause until you resolve it`,
      });
      continue;
    }
    if (has("payment_claimed")) {
      out.push({ ...base, eligible: false, blockCode: "review", reason: "Customer says already paid — no matching credit yet" });
      continue;
    }
    // Eligible, but surface the vague-promise hold (e.g. Ganga INV-120, P10) or another pause note.
    if (seq.state === "paused_vague_promise") {
      const vague = state.promises.find((p) => p.status === "likely" && p.invoiceNos.includes(inv.invoiceNo));
      const holdUntil = vague?.weekOf ? addDaysIso(vague.weekOf, 7) : nextWorkingDay(addDaysIso(NOW_DATE, 7));
      const noteText = vague?.note ?? "Vague promise on this invoice.";
      out.push({
        ...base,
        warning: `${pos.customer.name} has a vague promise for ${inv.invoiceNo}: ${noteText.replace(/\.$/, "")}. I'll hold reminders until ${dateShort(holdUntil)} unless you turn that off.`,
        warningKind: "vague",
        holdUntil,
      });
      continue;
    }
    if (seq.state.startsWith("paused") || seq.state === "soft_follow_up") {
      out.push({ ...base, warning: `${seq.label} — ${seq.detail}`, warningKind: "note" });
      continue;
    }
    out.push(base);
  }
  // Open invoices first so the eligible ones are on top.
  return out.sort((a, b) => Number(a.eligible === false) - Number(b.eligible === false));
}

function effectiveSteps(pb: Playbook, kind: PlaybookKind, tone: Tone): PlaybookStep[] {
  let base: { idx: number; step: PlaybookStep }[];
  if (kind === "single") {
    base = [{ idx: 0, step: { ...pb.steps[0], day: 0 } }];
  } else if (kind === "final") {
    const i = Math.max(
      0,
      pb.steps.findIndex((s) => /final notice/i.test(s.name)) >= 0
        ? pb.steps.findIndex((s) => /final notice/i.test(s.name))
        : pb.steps.length - 1,
    );
    base = [{ idx: i, step: { ...pb.steps[i], day: 0 } }];
  } else {
    base = pb.steps.map((s, i) => ({ idx: i, step: s }));
  }
  return base
    .map(({ idx, step }) => {
      const variant = toneVariantFor(pb, idx, tone);
      return {
        ...step,
        tone,
        ...(variant ? { subject: variant.subject, body: variant.body } : {}),
      };
    })
    .map((s, i) => ({ ...s, step: i + 1 }));
}

const PLAYBOOK_OPTIONS: { kind: PlaybookKind; label: string; summary: string }[] = [
  { kind: "standard", label: "Standard 3-step", summary: "Reminder now, Follow-up in 3 days, Final notice in 7 days" },
  { kind: "single", label: "Single reminder", summary: "One friendly reminder now, then I wait for a reply or payment" },
  { kind: "final", label: "Final notice only", summary: "A single final notice — I'll draft it and wait for your OK" },
];

export function StartFollowupSheet(props: StartFollowupSheetProps) {
  if (!props.open) return null;
  return <SheetForm {...props} />;
}

function SheetForm(props: StartFollowupSheetProps) {
  if (props.groupInvoiceNos) return <GroupSheetForm {...props} />;
  return <SingleSheetForm {...props} />;
}

function SingleSheetForm({ open, customerId, invoiceNo, allowCustomerPick, onClose, onStarted }: StartFollowupSheetProps) {
  const state = useWorkspace();
  const pb = state.playbook;
  const [custId, setCustId] = useState<string>(customerId ?? "");
  const [selected, setSelected] = useState<string[]>(() => {
    if (!customerId) return [];
    const opts = buildOptions(state, customerId);
    const eligible = opts.filter((o) => o.eligible).map((o) => o.invoiceNo);
    if (invoiceNo) return eligible.includes(invoiceNo) ? [invoiceNo] : [];
    return eligible;
  });
  const [kind, setKind] = useState<PlaybookKind>("standard");
  const [tone, setTone] = useState<Tone>(pb.tone);
  const [previewStep, setPreviewStep] = useState(0);
  const [startMode, setStartMode] = useState<"now" | "schedule">("now");
  const [scheduleDate, setScheduleDate] = useState(NOW_DATE);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const customersWithOpen = useMemo(
    () =>
      state.customers
        .map((c) => ({ c, options: buildOptions(state, c.id) }))
        .filter((x) => x.options.some((o) => o.eligible)),
    [state],
  );

  const options = useMemo(() => (custId ? buildOptions(state, custId) : []), [state, custId]);
  const pos = custId ? customerPosition(state, custId) : null;

  const onPickCustomer = (id: string) => {
    setCustId(id);
    const opts = id ? buildOptions(state, id) : [];
    setSelected(opts.filter((o) => o.eligible).map((o) => o.invoiceNo));
    setOverrides({});
  };

  const steps = useMemo(() => effectiveSteps(pb, kind, tone), [pb, kind, tone]);
  const selectedOptions = options.filter((o) => selected.includes(o.invoiceNo));
  const firstSelected = selectedOptions[0];
  const firstInvoice = firstSelected ? state.invoices.find((i) => i.invoiceNo === firstSelected.invoiceNo) : undefined;
  const firstCustomer = custId ? state.customers.find((c) => c.id === custId) : undefined;
  const vars = firstInvoice ? templateVars(firstInvoice, firstCustomer) : null;

  // Vague-promise holds: unless overridden, the run waits until the hold date passes.
  const holds = selectedOptions.filter((o) => o.warningKind === "vague" && o.holdUntil && !overrides[o.invoiceNo]);
  const baseStart = startMode === "schedule" && scheduleDate ? scheduleDate : NOW_DATE;
  const holdDates = holds.map((h) => h.holdUntil as string).sort();
  const effectiveStart = holdDates.length > 0 && holdDates[holdDates.length - 1] > baseStart ? holdDates[holdDates.length - 1] : baseStart;
  const startRolled = effectiveStart !== baseStart;
  const projected: ProjectedSend[] = useMemo(() => projectedSends(effectiveStart, steps), [effectiveStart, steps]);
  const rolledNote = startRolled && startMode === "now" && baseStart === NOW_DATE;

  const dneOnly =
    options.length > 0 && options.filter((o) => !(o.blockCode === "paid")).length > 0 &&
    options.filter((o) => o.blockCode !== "paid").every((o) => o.blockCode === "dne");
  const openCount = options.filter((o) => o.blockCode !== "paid").length;

  const toggle = (no: string) =>
    setSelected((s) => (s.includes(no) ? s.filter((x) => x !== no) : [...s, no]));

  const firstName = pos?.customer.name.split(" ")[0] ?? "them";

  const start = () => {
    if (!custId || selected.length === 0) return;
    const started = state.startSequences({
      customerId: custId,
      invoiceNos: selected,
      playbookId: `${pb.id}:${kind}`,
      playbookName: kind === "standard" ? pb.name : PLAYBOOK_OPTIONS.find((p) => p.kind === kind)?.label ?? pb.name,
      version: pb.version,
      steps,
      startDate: effectiveStart,
      note:
        holdDates.length > 0
          ? `Started by Meera on ${dateShort(NOW_DATE)}. Held until ${dateShort(effectiveStart)} because of a vague promise.`
          : undefined,
    });
    if (started.length > 0) {
      onStarted?.(started);
      onClose();
    }
  };

  const createCallTask = () => {
    if (!custId || !pos) return;
    const dne = options.find((o) => o.blockCode === "dne");
    if (!dne) return;
    state.createTask({
      title: `Call ${pos.customer.name} about ${dne.invoiceNo} (${inr(dne.outstanding)} outstanding) — email is blocked`,
      dueOn: NOW_DATE,
      invoiceNo: dne.invoiceNo,
      kind: "other",
    });
    state.pushToast({
      kind: "info",
      message: `Call task created for ${pos.customer.name}. ${dne.invoiceNo} needs a phone call, not an email.`,
      links: [],
    });
    onClose();
  };

  const footerPrimary = dneOnly ? (
    <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={createCallTask}>
      Create call task
    </button>
  ) : (
    <button
      type="button"
      className={cx("pw-btn pw-btn--primary pw-btn--small", selected.length === 0 && "pw-btn--disabled")}
      disabled={selected.length === 0}
      onClick={start}
    >
      {selected.length === 0
        ? "Start follow-up"
        : `Start ${selected.length === 1 ? "follow-up" : "follow-ups"} · ${selected.length} ${plural(selected.length, "invoice")}`}
    </button>
  );

  const futureFirstNeedsOk = steps[0] && needsApproval(steps[0]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow={pos ? pos.customer.name : "Follow-ups"}
      title="Start follow-up"
      footer={
        <>
          <span className="pw-meta">
            {futureFirstNeedsOk
              ? "I'll draft the final notice. It won't send until you approve it. Sending is simulated in this prototype."
              : "Sending is simulated in this prototype — nothing leaves the workspace."}
          </span>
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={onClose}>
              Cancel
            </button>
            {footerPrimary}
          </div>
        </>
      }
    >
      {/* Customer picker (Follow-ups › Start new) */}
      {!customerId && allowCustomerPick ? (
        <div className="pw-field">
          <label className="pw-field__label" htmlFor="start-followup-customer">
            Customer
          </label>
          <select
            id="start-followup-customer"
            className="pw-input"
            value={custId}
            onChange={(e) => onPickCustomer(e.target.value)}
          >
            <option value="">Pick a customer with an open invoice…</option>
            {customersWithOpen.map(({ c, options: opts }) => (
              <option key={c.id} value={c.id}>
                {c.name} — {opts.filter((o) => o.eligible).length} eligible · {inr(opts.reduce((n, o) => n + o.outstanding, 0))} outstanding
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {!custId ? (
        <p className="pw-meta">
          Pick a customer above and I&apos;ll list their invoices, flag the ones I can&apos;t email, and project every send date
          before anything starts.
        </p>
      ) : !pos || options.length === 0 ? (
        <div className="pw-empty-state">
          <p className="pw-empty-state__title">Nothing to chase</p>
          <p className="pw-empty-state__body">
            {pos ? `${pos.customer.name} has no invoices in the ledger.` : "This customer has no invoices in the ledger."}
          </p>
        </div>
      ) : openCount === 0 ? (
        <div className="pw-empty-state">
          <p className="pw-empty-state__title">Nothing to chase for {pos.customer.name}.</p>
          <p className="pw-empty-state__body">All invoices are paid or disputed.</p>
          <div className="pw-empty-state__actions">
            <Link className="pw-btn pw-btn--secondary pw-btn--small" href="/replies" onClick={onClose}>
              Open the disputes
            </Link>
          </div>
        </div>
      ) : (
        <div className="pw-start-sheet">
          {invoiceNo && !selected.includes(invoiceNo) && options.some((o) => o.invoiceNo === invoiceNo && !o.eligible) ? (
            <p className="pw-callout pw-callout--amber">
              <strong>{invoiceNo} can&apos;t start a follow-up right now:</strong>{" "}
              {options.find((o) => o.invoiceNo === invoiceNo)?.reason}. Pick another invoice below.
            </p>
          ) : null}

          {dneOnly ? (
            <p className="pw-callout pw-callout--amber">
              {pos.customer.name} asked us to stop emailing billing@…. I can create a call task instead.
            </p>
          ) : null}

          {/* 1. What */}
          <section className="pw-start-sheet__part" aria-labelledby="start-what">
            <h3 id="start-what" className="pw-start-sheet__title">
              <span className="pw-start-sheet__num">1</span> What
            </h3>
            <div className="pw-table-wrap">
              <table className="pw-table">
                <caption>Invoices for {pos.customer.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Include</th>
                    <th scope="col">Invoice</th>
                    <th scope="col">Due</th>
                    <th scope="col" className="pw-table__num">
                      Amount
                    </th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {options.map((o) => (
                    <tr key={o.invoiceNo} className={cx(!o.eligible && "pw-start-sheet__row--off")}>
                      <td>
                        <input
                          type="checkbox"
                          checked={o.eligible && selected.includes(o.invoiceNo)}
                          disabled={!o.eligible}
                          onChange={() => toggle(o.invoiceNo)}
                          aria-label={
                            o.eligible
                              ? `Include ${o.invoiceNo}`
                              : `${o.invoiceNo} not eligible: ${o.reason}`
                          }
                        />
                      </td>
                      <td>
                        <Link className="pw-link pw-amount" href={`/invoices/${o.invoiceNo}`} onClick={onClose}>
                          {o.invoiceNo}
                        </Link>
                      </td>
                      <td>{dateShort(o.dueDate)}</td>
                      <td className="pw-table__num pw-amount">{inr(o.eligible ? o.outstanding : o.amount)}</td>
                      <td>
                        {o.eligible ? (
                          <span className="pw-chip pw-chip--info">
                            {o.statusLabel}
                            {o.outstanding !== o.amount && o.outstanding > 0 ? ` · ${inr(o.outstanding)} left` : ""}
                          </span>
                        ) : (
                          <span className="pw-chip">{o.reason}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. How */}
          <section className="pw-start-sheet__part" aria-labelledby="start-how">
            <h3 id="start-how" className="pw-start-sheet__title">
              <span className="pw-start-sheet__num">2</span> How
            </h3>
            <div className="pw-radio-cards" role="radiogroup" aria-label="Playbook">
              {PLAYBOOK_OPTIONS.map((opt) => (
                <label key={opt.kind} className={cx("pw-radio-card", kind === opt.kind && "pw-radio-card--selected")}>
                  <input
                    type="radio"
                    name="start-playbook"
                    checked={kind === opt.kind}
                    onChange={() => {
                      setKind(opt.kind);
                      setPreviewStep(0);
                    }}
                  />
                  <span className="pw-radio-card__body">
                    <span className="pw-radio-card__label">{opt.label}</span>
                    <span className="pw-radio-card__reason">{opt.summary}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="pw-row">
              <span className="pw-eyebrow">Tone</span>
              <div className="pw-segmented" role="group" aria-label="Tone for this run">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={cx("pw-segmented__btn", tone === t && "is-selected")}
                    aria-pressed={tone === t}
                    onClick={() => setTone(t)}
                  >
                    {TONE_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            <div className="pw-start-sheet__preview">
              <div className="pw-row">
                <span className="pw-eyebrow">Email preview</span>
                <div className="pw-segmented" role="tablist" aria-label="Preview step">
                  {steps.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={previewStep === i}
                      className={cx("pw-segmented__btn", previewStep === i && "is-selected")}
                      onClick={() => setPreviewStep(i)}
                    >
                      {s.name} · Day {s.day}
                    </button>
                  ))}
                </div>
              </div>
              {steps[previewStep] ? (
                <div className="pw-email pw-email--full">
                  <span className="pw-email__meta">
                    Accounts Receivable &lt;ar@yourcompany.example&gt; →{" "}
                    {firstInvoice ? `${firstInvoice.contactName} <${firstInvoice.contactEmail}>` : "the customer&apos;s AP contact"}
                  </span>
                  <strong className="pw-start-sheet__subject">{renderInline(steps[previewStep].subject, vars)}</strong>
                  <div className="pw-start-sheet__body">{renderInline(steps[previewStep].body, vars)}</div>
                </div>
              ) : null}
              {firstInvoice ? (
                <p className="pw-meta">
                  Rendered with {firstInvoice.invoiceNo} · {pos.customer.name} · {inr(firstInvoice.amount)} · due{" "}
                  {dateShort(firstInvoice.dueDate)}.
                </p>
              ) : (
                <p className="pw-meta">Select an invoice above to render the preview with its real details.</p>
              )}
            </div>
            <p className="pw-meta">
              Sending: I&apos;ll send reminders and follow-ups myself and tell you. Final notices wait for your OK.{" "}
              <Link className="pw-link" href="/settings" onClick={onClose}>
                Change for this run
              </Link>
            </p>
          </section>

          {/* 3. When */}
          <section className="pw-start-sheet__part" aria-labelledby="start-when">
            <h3 id="start-when" className="pw-start-sheet__title">
              <span className="pw-start-sheet__num">3</span> When
            </h3>
            <div className="pw-segmented" role="group" aria-label="When to start">
              <button
                type="button"
                className={cx("pw-segmented__btn", startMode === "now" && "is-selected")}
                aria-pressed={startMode === "now"}
                onClick={() => setStartMode("now")}
              >
                Start now — next send window: today 9:30 am
              </button>
              <button
                type="button"
                className={cx("pw-segmented__btn", startMode === "schedule" && "is-selected")}
                aria-pressed={startMode === "schedule"}
                onClick={() => setStartMode("schedule")}
              >
                Schedule for…
              </button>
            </div>
            {startMode === "schedule" ? (
              <div className="pw-field pw-start-sheet__date">
                <label className="pw-field__label" htmlFor="start-followup-date">
                  First send date
                </label>
                <input
                  id="start-followup-date"
                  type="date"
                  className="pw-input"
                  value={scheduleDate}
                  min={NOW_DATE}
                  onChange={(e) => setScheduleDate(e.target.value || NOW_DATE)}
                />
                {!isWorkingDay(effectiveStart) ? (
                  <p className="pw-field__hint">
                    {dateShort(effectiveStart)} is not a working day, so the first send rolls forward to{" "}
                    {dateShort(nextWorkingDay(effectiveStart))}.
                  </p>
                ) : null}
              </div>
            ) : null}
            {startRolled ? (
              <p className="pw-callout pw-callout--amber">
                Starting {rolledNote ? "today" : `on ${dateShort(baseStart)}`} would chase an invoice with a vague promise, so I&apos;ll
                hold the first send until <strong>{dateShort(effectiveStart)}</strong> unless you turn that off below.
              </p>
            ) : null}
            <ol className="pw-start-sheet__sends">
              {projected.map((p, i) => (
                <li key={i} className="pw-start-sheet__send">
                  <span className="pw-start-sheet__send-step">{p.name}</span>
                  <span>
                    {p.rolled ? (
                      <>
                        <span className="pw-meta">
                          {dateShort(p.rawDate)} ({rolledReason(p.rawDate)}) →{" "}
                        </span>
                        {sendLabel(p.sendDate)}
                      </>
                    ) : (
                      sendLabel(p.sendDate)
                    )}
                    {p.needsApproval ? <span className="pw-meta"> (needs your OK)</span> : null}
                  </span>
                </li>
              ))}
            </ol>
            <p className="pw-meta">Send windows are Mon–Fri, 9:30 am–6 pm IST. Weekends and holidays (25 Dec, 1 Jan) are skipped.</p>
          </section>

          {/* 4. Before you start */}
          <section className="pw-start-sheet__part" aria-labelledby="start-before">
            <h3 id="start-before" className="pw-start-sheet__title">
              <span className="pw-start-sheet__num">4</span> Before you start
            </h3>
            {firstInvoice ? (
              <div className="pw-start-sheet__recipient">
                <p className="pw-eyebrow">Recipient</p>
                <p>
                  <strong>{firstInvoice.contactName}</strong> &lt;{firstInvoice.contactEmail}&gt;
                </p>
                {pos.customer.contacts.some((c) => c.status === "pending") ? (
                  <p className="pw-meta">
                    {pos.customer.contacts
                      .filter((c) => c.status === "pending")
                      .map((c) => `${c.name} is unverified (${c.sourceReplyId ?? "requested in a reply"})`)
                      .join(" · ")}
                    . I&apos;ll use the primary contact above until you confirm.
                  </p>
                ) : null}
              </div>
            ) : null}
            <p className="pw-meta">
              I&apos;ll stop these automatically if the customer replies, pays, disputes, goes on leave or asks us to stop.
            </p>
            {selectedOptions
              .filter((o) => o.warning)
              .map((o) => (
                <div key={o.invoiceNo} className="pw-callout pw-callout--amber">
                  <p>
                    <strong>{o.invoiceNo}:</strong> {o.warning}
                  </p>
                  {o.warningKind === "vague" && o.holdUntil ? (
                    <label className="pw-row pw-start-sheet__override">
                      <input
                        type="checkbox"
                        checked={!!overrides[o.invoiceNo]}
                        onChange={(e) => setOverrides((v) => ({ ...v, [o.invoiceNo]: e.target.checked }))}
                      />
                      <span>
                        Start despite this — begin on {dateShort(baseStart)} instead of holding until{" "}
                        {dateShort(o.holdUntil)}.
                      </span>
                    </label>
                  ) : null}
                </div>
              ))}
            {selectedOptions.filter((o) => o.warningKind !== "vague").length === 0 &&
            selectedOptions.filter((o) => o.warningKind === "vague").length === 0 ? (
              <p className="pw-meta">
                No warnings for {firstName}. {selected.length > 0 ? `${selected.length} ${plural(selected.length, "invoice")} ready to start.` : "Pick an invoice above to begin."}
              </p>
            ) : null}
          </section>
        </div>
      )}
    </Sheet>
  );
}

function rolledReason(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (day === 0 || day === 6) return "weekend";
  return holidayLabel(iso);
}

/** Render a subject or body template, substituting real invoice values and flagging unknown fields. */
function renderInline(text: string, vars: ReturnType<typeof templateVars> | null) {
  return renderTemplate(text, vars).map((part, i) => {
    if (part.kind === "text") return <span key={i}>{part.text}</span>;
    if (part.unknown) {
      return (
        <span key={i} className="pw-chip pw-chip--attention" title="Unknown field — will be left blank">
          {`{${part.key}}`}
        </span>
      );
    }
    return <span key={i}>{part.value}</span>;
  });
}

export function followupSummary(state: WorkspaceData, customerId: string): string {
  const pos = customerPosition(state, customerId);
  if (!pos) return "";
  return `${pos.openInvoices.length} open ${pos.openInvoices.length === 1 ? "invoice" : "invoices"} · ${inr(pos.totalOutstanding)} outstanding`;
}

// ---------------------------------------------------------------------------
// Group start (ledger multi-select): pre-flight across customers
// ---------------------------------------------------------------------------

interface GroupOption extends InvoiceOption {
  customerId: string;
  customerName: string;
  outcome: "start" | "excluded" | "paused";
  /** "Will start", "Excluded — dispute open (INV-113)", "Paused until Mon 4 Jan — vague promise" */
  outcomeLabel: string;
  /** One-line confirmation naming the risk when Meera overrides an exclusion. */
  risk?: string;
  overridable: boolean;
}

function buildGroupOptions(state: WorkspaceData, invoiceNos: string[]): GroupOption[] {
  const out: GroupOption[] = [];
  for (const no of invoiceNos) {
    const inv = state.invoices.find((i) => i.invoiceNo === no);
    if (!inv) continue;
    const row = invoiceRow(state, inv);
    const cust = state.customers.find((c) => c.id === inv.customerId);
    const custName = cust?.name ?? inv.customerName;
    const closed = row.totals.status === "paid" || row.totals.status === "paid_with_deduction";
    const base: InvoiceOption = {
      invoiceNo: inv.invoiceNo,
      dueDate: inv.dueDate,
      amount: inv.amount,
      outstanding: row.totals.outstanding,
      statusLabel: closed ? "Paid" : row.overdueDays > 0 ? `Overdue ${row.overdueDays} days` : "Open",
      eligible: false,
    };
    const make = (extra: Partial<GroupOption>): GroupOption => ({
      ...base,
      customerId: inv.customerId,
      customerName: custName,
      outcome: "excluded",
      outcomeLabel: "Excluded",
      overridable: false,
      ...extra,
    });

    if (closed) {
      const paidOn = state.payments
        .filter(
          (p) =>
            p.state === "applied" &&
            p.applied &&
            [...p.applied.allocations, ...p.applied.deductions].some((a) => a.invoiceNo === inv.invoiceNo),
        )
        .map((p) => p.applied!.at.slice(0, 10))
        .sort()
        .pop();
      out.push(make({ outcomeLabel: `Excluded — already paid${paidOn ? ` on ${dateShort(paidOn)}` : ""}` }));
      continue;
    }

    const liveRun = state.sequences.activeRuns.find(
      (r) => r.invoiceNo === inv.invoiceNo && (r.status as string) !== "stopped" && (r.status as string) !== "completed",
    );
    if (liveRun) {
      out.push(make({ outcomeLabel: `Excluded — follow-up in progress · next step ${dateShort(liveRun.approvalDueDate ?? liveRun.nextSendDate)}` }));
      continue;
    }

    const flags = row.flags;
    const has = (id: string) => flags.some((f) => f.id === id);
    const seq = sequenceForInvoice(state, inv, flags);

    if (has("do_not_email")) {
      out.push(make({ outcomeLabel: `Excluded — do not email (${inv.invoiceNo})` }));
      continue;
    }
    if (has("stop_requested")) {
      out.push(make({ outcomeLabel: "Excluded — stop request awaiting your decision" }));
      continue;
    }
    if (has("disputed")) {
      const flag = flags.find((f) => f.id === "disputed");
      const kind = (flag?.detail ?? "open dispute").toLowerCase();
      out.push(
        make({
          outcomeLabel: `Excluded — dispute open (${inv.invoiceNo})`,
          overridable: true,
          risk: `${inv.invoiceNo} is in dispute (${kind}, ${row.overdueDays} ${plural(row.overdueDays, "day")} overdue). I've left it out so we don't chase a disputed invoice.`,
        }),
      );
      continue;
    }
    if (has("payment_in_review")) {
      const txn = flags.find((f) => f.id === "payment_in_review")?.detail;
      out.push(
        make({
          outcome: "paused",
          outcomeLabel: "Paused — payment in review",
          overridable: true,
          risk: `${inv.invoiceNo} has a payment${txn ? ` (${txn})` : ""} in review. Starting now may chase an invoice that is already being paid.`,
        }),
      );
      continue;
    }
    if (has("payment_claimed")) {
      out.push(make({ outcomeLabel: "Excluded — customer says already paid (no matching credit yet)" }));
      continue;
    }

    if (seq.state === "paused_vague_promise") {
      const vague = state.promises.find((p) => p.status === "likely" && p.invoiceNos.includes(inv.invoiceNo));
      const holdUntil = vague?.weekOf ? addDaysIso(vague.weekOf, 7) : nextWorkingDay(addDaysIso(NOW_DATE, 7));
      out.push(
        make({
          outcome: "paused",
          outcomeLabel: `Paused until ${dateShort(holdUntil)} — vague promise`,
          overridable: true,
          holdUntil,
          warningKind: "vague",
          risk: `${custName} has a vague promise for ${inv.invoiceNo}: ${(vague?.note ?? "no firm date").replace(/\.$/, "")}. Starting now will chase before the promised cheque arrives.`,
        }),
      );
      continue;
    }
    if (seq.state === "paused_ooo") {
      const ooo = state.replies.find(
        (r) => r.state === "needs_review" && r.intent === "out_of_office" && r.invoiceNos.includes(inv.invoiceNo),
      );
      const until = typeof ooo?.reading.until === "string" ? ooo.reading.until : null;
      const who = custName.endsWith("s") ? `${custName}'` : `${custName}'s`;
      out.push(
        make({
          outcome: "paused",
          outcomeLabel: `Paused${until ? ` until ${dateFull(until)}` : ""} — out of office`,
          overridable: true,
          risk: `${who} contact is out of office${until ? ` until ${dateFull(until)}` : ""}. An email now will likely go unread.`,
        }),
      );
      continue;
    }
    if (seq.state === "paused_promise") {
      const promise = state.promises.find(
        (p) =>
          p.status === "active" &&
          p.firmness === "firm" &&
          p.promisedFor !== null &&
          p.promisedFor > NOW_DATE &&
          p.invoiceNos.includes(inv.invoiceNo),
      );
      out.push(
        make({
          outcome: "paused",
          outcomeLabel: `Paused until ${promise?.promisedFor ? dateShort(promise.promisedFor) : "the promise date"} — promise`,
          overridable: true,
          risk: `${custName} has a firm promise (${promise?.id ?? "promise"}) for ${inr(promise?.amount ?? inv.amount)} by ${promise?.promisedFor ? dateFull(promise.promisedFor) : "a later date"}. Chasing before then can sour it.`,
        }),
      );
      continue;
    }
    if (seq.state.startsWith("paused") || seq.state === "soft_follow_up") {
      out.push(
        make({
          outcome: "paused",
          outcomeLabel: seq.label,
          overridable: true,
          risk: `${inv.invoiceNo}: ${seq.detail}`,
        }),
      );
      continue;
    }

    out.push(make({ outcome: "start", outcomeLabel: "Will start", eligible: true }));
  }
  return out;
}

function GroupSheetForm({ open, groupInvoiceNos, onClose, onStarted }: StartFollowupSheetProps) {
  const state = useWorkspace();
  const pb = state.playbook;
  const options = useMemo(() => buildGroupOptions(state, groupInvoiceNos ?? []), [state, groupInvoiceNos]);
  const [selected, setSelected] = useState<string[]>(() =>
    options.filter((o) => o.outcome === "start").map((o) => o.invoiceNo),
  );
  const [override, setOverride] = useState<Record<string, boolean>>({});
  const [kind, setKind] = useState<PlaybookKind>("standard");
  const [tone, setTone] = useState<Tone>(pb.tone);
  const [previewStep, setPreviewStep] = useState(0);
  const [startMode, setStartMode] = useState<"now" | "schedule">("now");
  const [scheduleDate, setScheduleDate] = useState(NOW_DATE);

  const overridden = options.filter((o) => o.outcome !== "start" && o.overridable && override[o.invoiceNo]);
  const startList = [...options.filter((o) => o.outcome === "start" && selected.includes(o.invoiceNo)).map((o) => o.invoiceNo), ...overridden.map((o) => o.invoiceNo)];
  const startSet = new Set(startList);
  const leftOut = options.filter(
    (o) => !startSet.has(o.invoiceNo) && (o.outcome === "excluded" || o.outcome === "start"),
  );
  const pausedNotStarted = options.filter((o) => !startSet.has(o.invoiceNo) && o.outcome === "paused");
  const customersInvolved = new Set(options.filter((o) => startSet.has(o.invoiceNo)).map((o) => o.customerId)).size;

  const steps = useMemo(() => effectiveSteps(pb, kind, tone), [pb, kind, tone]);
  const baseStart = startMode === "schedule" && scheduleDate ? scheduleDate : NOW_DATE;
  const effectiveStart = baseStart;
  const projected: ProjectedSend[] = useMemo(() => projectedSends(effectiveStart, steps), [effectiveStart, steps]);

  const firstNo = startList[0] ?? options[0]?.invoiceNo;
  const firstOption = options.find((o) => o.invoiceNo === firstNo);
  const firstInvoice = firstOption ? state.invoices.find((i) => i.invoiceNo === firstOption.invoiceNo) : undefined;
  const firstCustomer = firstOption ? state.customers.find((c) => c.id === firstOption.customerId) : undefined;
  const vars = firstInvoice ? templateVars(firstInvoice, firstCustomer) : null;

  const toggleEligible = (no: string) =>
    setSelected((s) => (s.includes(no) ? s.filter((x) => x !== no) : [...s, no]));
  const toggleOverride = (no: string) => setOverride((v) => ({ ...v, [no]: !v[no] }));

  const summaryBits: string[] = [];
  if (leftOut.length > 0) {
    summaryBits.push(
      `${leftOut.length} ${plural(leftOut.length, "invoice")} ${leftOut.length === 1 ? "was" : "were"} left out`,
    );
  }
  if (pausedNotStarted.length > 0) {
    summaryBits.push(`${pausedNotStarted.length} ${pausedNotStarted.length === 1 ? "is" : "are"} paused`);
  }
  const summary =
    `${startList.length} ${plural(startList.length, "sequence")} will start. ` +
    (summaryBits.length === 0 ? "Nothing was left out." : `${summaryBits.join(", and ")} — here's why.`);

  const start = () => {
    if (startList.length === 0) return;
    const started = state.startSequences({
      invoiceNos: startList,
      playbookId: `${pb.id}:${kind}`,
      playbookName: kind === "standard" ? pb.name : PLAYBOOK_OPTIONS.find((p) => p.kind === kind)?.label ?? pb.name,
      version: pb.version,
      steps,
      startDate: effectiveStart,
    });
    if (started.length > 0) {
      onStarted?.(started);
      onClose();
    }
  };

  const futureFirstNeedsOk = steps[0] && needsApproval(steps[0]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Ledger selection · group follow-up"
      title="Start follow-ups"
      footer={
        <>
          <span className="pw-meta">
            {futureFirstNeedsOk
              ? "I'll draft the final notice. It won't send until you approve it. Sending is simulated in this prototype."
              : "Sending is simulated in this prototype — nothing leaves the workspace."}
          </span>
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className={cx("pw-btn pw-btn--primary pw-btn--small", startList.length === 0 && "pw-btn--disabled")}
              disabled={startList.length === 0}
              onClick={start}
            >
              {startList.length === 0
                ? "Start follow-ups"
                : `Start ${startList.length === 1 ? "follow-up" : "follow-ups"} · ${startList.length} ${plural(startList.length, "invoice")}`}
            </button>
          </div>
        </>
      }
    >
      <div className="pw-start-sheet">
        {options.length === 0 ? (
          <p className="pw-meta">No invoices were selected. Close this sheet and pick invoices in the ledger.</p>
        ) : (
          <>
            {/* 1. What — pre-flight table */}
            <section className="pw-start-sheet__part" aria-labelledby="group-what">
              <h3 id="group-what" className="pw-start-sheet__title">
                <span className="pw-start-sheet__num">1</span> What
              </h3>
              <div className="pw-table-wrap">
                <table className="pw-table">
                  <caption>Pre-flight — {options.length} selected invoices</caption>
                  <thead>
                    <tr>
                      <th scope="col">Include</th>
                      <th scope="col">Invoice</th>
                      <th scope="col">Customer</th>
                      <th scope="col" className="pw-table__num">
                        Amount
                      </th>
                      <th scope="col">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {options.map((o) => {
                      const isStart = o.outcome === "start";
                      const isOverridden = !isStart && !!override[o.invoiceNo] && o.overridable;
                      const included = isStart ? selected.includes(o.invoiceNo) : isOverridden;
                      return (
                        <tr key={o.invoiceNo} className={cx(!included && "pw-start-sheet__row--off")}>
                          <td>
                            <input
                              type="checkbox"
                              checked={included}
                              disabled={!isStart && !o.overridable}
                              onChange={() => (isStart ? toggleEligible(o.invoiceNo) : toggleOverride(o.invoiceNo))}
                              aria-label={
                                isStart
                                  ? `Include ${o.invoiceNo}`
                                  : o.overridable
                                    ? `${isOverridden ? "Remove override and exclude" : "Include anyway (override)"} ${o.invoiceNo}`
                                    : `${o.invoiceNo} not eligible: ${o.outcomeLabel}`
                              }
                            />
                          </td>
                          <td>
                            <Link className="pw-link pw-amount" href={`/invoices/${o.invoiceNo}`} onClick={onClose}>
                              {o.invoiceNo}
                            </Link>
                          </td>
                          <td>{o.customerName}</td>
                          <td className="pw-table__num pw-amount">{inr(o.outstanding > 0 ? o.outstanding : o.amount)}</td>
                          <td>
                            {isStart ? (
                              <span className={cx("pw-chip", included ? "pw-chip--brand" : "")}>
                                {included ? "Will start" : "Left out — unchecked"}
                              </span>
                            ) : isOverridden ? (
                              <span className="pw-chip pw-chip--attention">Will start — override</span>
                            ) : (
                              <>
                                <span className={cx("pw-chip", o.outcome === "excluded" ? (o.outcomeLabel.startsWith("Excluded — dispute") ? "pw-chip--conflict" : "") : "pw-chip--attention")}>
                                  {o.outcomeLabel}
                                </span>
                                {o.overridable ? <span className="pw-meta pw-start-sheet__override-hint"> Tick to include anyway</span> : null}
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="pw-start-sheet__summary" role="status">
                {summary}
              </p>
            </section>

            {/* 2. How */}
            <section className="pw-start-sheet__part" aria-labelledby="group-how">
              <h3 id="group-how" className="pw-start-sheet__title">
                <span className="pw-start-sheet__num">2</span> How
              </h3>
              <div className="pw-radio-cards" role="radiogroup" aria-label="Playbook">
                {PLAYBOOK_OPTIONS.map((opt) => (
                  <label key={opt.kind} className={cx("pw-radio-card", kind === opt.kind && "pw-radio-card--selected")}>
                    <input
                      type="radio"
                      name="start-playbook"
                      checked={kind === opt.kind}
                      onChange={() => {
                        setKind(opt.kind);
                        setPreviewStep(0);
                      }}
                    />
                    <span className="pw-radio-card__body">
                      <span className="pw-radio-card__label">{opt.label}</span>
                      <span className="pw-radio-card__reason">{opt.summary}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="pw-row">
                <span className="pw-eyebrow">Tone</span>
                <div className="pw-segmented" role="group" aria-label="Tone for this run">
                  {TONES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={cx("pw-segmented__btn", tone === t && "is-selected")}
                      aria-pressed={tone === t}
                      onClick={() => setTone(t)}
                    >
                      {TONE_LABEL[t]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="pw-start-sheet__preview">
                <div className="pw-row">
                  <span className="pw-eyebrow">Email preview</span>
                  <div className="pw-segmented" role="tablist" aria-label="Preview step">
                    {steps.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        role="tab"
                        aria-selected={previewStep === i}
                        className={cx("pw-segmented__btn", previewStep === i && "is-selected")}
                        onClick={() => setPreviewStep(i)}
                      >
                        {s.name} · Day {s.day}
                      </button>
                    ))}
                  </div>
                </div>
                {steps[previewStep] ? (
                  <div className="pw-email pw-email--full">
                    <span className="pw-email__meta">
                      Accounts Receivable &lt;ar@yourcompany.example&gt; →{" "}
                      {firstInvoice ? `${firstInvoice.contactName} <${firstInvoice.contactEmail}>` : "each invoice's AP contact"}
                    </span>
                    <strong className="pw-start-sheet__subject">{renderInline(steps[previewStep].subject, vars)}</strong>
                    <div className="pw-start-sheet__body">{renderInline(steps[previewStep].body, vars)}</div>
                  </div>
                ) : null}
                {firstInvoice ? (
                  <p className="pw-meta">
                    One email per invoice, each rendered with its own customer, amount and due date. Previewed with{" "}
                    {firstInvoice.invoiceNo} · {firstCustomer?.name ?? firstOption?.customerName} · {inr(firstInvoice.amount)} · due{" "}
                    {dateShort(firstInvoice.dueDate)}.
                  </p>
                ) : null}
              </div>
              <p className="pw-meta">
                Sending: I&apos;ll send reminders and follow-ups myself and tell you. Final notices wait for your OK.{" "}
                <Link className="pw-link" href="/settings" onClick={onClose}>
                  Change for this run
                </Link>
              </p>
            </section>

            {/* 3. When */}
            <section className="pw-start-sheet__part" aria-labelledby="group-when">
              <h3 id="group-when" className="pw-start-sheet__title">
                <span className="pw-start-sheet__num">3</span> When
              </h3>
              <div className="pw-segmented" role="group" aria-label="When to start">
                <button
                  type="button"
                  className={cx("pw-segmented__btn", startMode === "now" && "is-selected")}
                  aria-pressed={startMode === "now"}
                  onClick={() => setStartMode("now")}
                >
                  Start now — next send window: today 9:30 am
                </button>
                <button
                  type="button"
                  className={cx("pw-segmented__btn", startMode === "schedule" && "is-selected")}
                  aria-pressed={startMode === "schedule"}
                  onClick={() => setStartMode("schedule")}
                >
                  Schedule for…
                </button>
              </div>
              {startMode === "schedule" ? (
                <div className="pw-field pw-start-sheet__date">
                  <label className="pw-field__label" htmlFor="group-followup-date">
                    First send date
                  </label>
                  <input
                    id="group-followup-date"
                    type="date"
                    className="pw-input"
                    value={scheduleDate}
                    min={NOW_DATE}
                    onChange={(e) => setScheduleDate(e.target.value || NOW_DATE)}
                  />
                  {!isWorkingDay(effectiveStart) ? (
                    <p className="pw-field__hint">
                      {dateShort(effectiveStart)} is not a working day, so the first send rolls forward to{" "}
                      {dateShort(nextWorkingDay(effectiveStart))}.
                    </p>
                  ) : null}
                </div>
              ) : null}
              <ol className="pw-start-sheet__sends">
                {projected.map((p, i) => (
                  <li key={i} className="pw-start-sheet__send">
                    <span className="pw-start-sheet__send-step">{p.name}</span>
                    <span>
                      {p.rolled ? (
                        <>
                          <span className="pw-meta">
                            {dateShort(p.rawDate)} ({rolledReason(p.rawDate)}) →{" "}
                          </span>
                          {sendLabel(p.sendDate)}
                        </>
                      ) : (
                        sendLabel(p.sendDate)
                      )}
                      {p.needsApproval ? <span className="pw-meta"> (needs your OK)</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="pw-meta">Send windows are Mon–Fri, 9:30 am–6 pm IST. Weekends and holidays (25 Dec, 1 Jan) are skipped.</p>
            </section>

            {/* 4. Before you start */}
            <section className="pw-start-sheet__part" aria-labelledby="group-before">
              <h3 id="group-before" className="pw-start-sheet__title">
                <span className="pw-start-sheet__num">4</span> Before you start
              </h3>
              {firstInvoice ? (
                <div className="pw-start-sheet__recipient">
                  <p className="pw-eyebrow">Recipients</p>
                  <p>
                    <strong>
                      {startList.length} {plural(startList.length, "recipient")} across {customersInvolved}{" "}
                      {plural(customersInvolved, "customer")}
                    </strong>{" "}
                    — one email per invoice to each invoice&apos;s AP contact.
                  </p>
                  <p className="pw-meta">
                    First: {firstInvoice.contactName} &lt;{firstInvoice.contactEmail}&gt; for {firstInvoice.invoiceNo} (
                    {firstCustomer?.name ?? firstOption?.customerName}).
                  </p>
                </div>
              ) : null}
              <p className="pw-meta">
                I&apos;ll stop these automatically if the customer replies, pays, disputes, goes on leave or asks us to stop.
              </p>
              {overridden.length > 0 ? (
                overridden.map((o) => (
                  <div key={o.invoiceNo} className="pw-callout pw-callout--amber">
                    <p>
                      <strong>Starting {o.invoiceNo} anyway:</strong> {o.risk}
                    </p>
                  </div>
                ))
              ) : (
                <p className="pw-meta">
                  No overrides. {startList.length > 0 ? `${startList.length} ${plural(startList.length, "invoice")} ready to start.` : "Nothing is ready to start — pick at least one invoice or override an exclusion."}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </Sheet>
  );
}
