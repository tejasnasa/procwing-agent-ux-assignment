/**
 * Follow-up helpers: working-day maths for projected sends, playbook diffs,
 * tone-variant lookup, word-level diffs and the "What changes" impact model.
 *
 * Kept free of store imports so selectors.ts can import from here.
 */

import seedMeta from "@/data/seed/meta.json";
import type { Customer, Invoice, Playbook, PlaybookStep, SequenceRun, Tone } from "@/data/types";
import { addDaysIso, dateShort, inr, plural } from "./format";

export const TONES: Tone[] = ["friendly", "standard", "firm"];
export const TONE_LABEL: Record<Tone, string> = { friendly: "Friendly", standard: "Standard", firm: "Firm" };
export const HOLIDAYS: string[] = seedMeta.holidays;
export const SENDING_WINDOW = seedMeta.sendingWindow;

/** Runtime-only statuses stored in sequences.activeRuns beyond the seed union. */
export type RunStatus = "on_track" | "awaiting_approval" | "completed" | "stopped" | "paused";

export function runStatus(run: SequenceRun): RunStatus {
  return (run.status as string) as RunStatus;
}

export function isLiveRun(run: SequenceRun): boolean {
  const s = runStatus(run);
  return s === "on_track" || s === "awaiting_approval" || s === "paused";
}

export function isWorkingDay(iso: string): boolean {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (day === 0 || day === 6) return false;
  return !HOLIDAYS.includes(iso);
}

export function nextWorkingDay(iso: string): string {
  let cur = iso;
  for (let i = 0; i < 30 && !isWorkingDay(cur); i += 1) cur = addDaysIso(cur, 1);
  return cur;
}

export function holidayLabel(iso: string): string {
  return iso === "2026-12-25" ? "Christmas" : iso === "2027-01-01" ? "New Year's Day" : "Holiday";
}

export interface ProjectedSend {
  step: number;
  name: string;
  day: number;
  /** Start + day offset, before rolling off weekends and holidays. */
  rawDate: string;
  sendDate: string;
  rolled: boolean;
  needsApproval: boolean;
}

export function needsApproval(step: Pick<PlaybookStep, "name">): boolean {
  return /final notice/i.test(step.name);
}

/** Projected send dates for a run starting on `startIso` (Day 0), skipping weekends and holidays. */
export function projectedSends(startIso: string, steps: PlaybookStep[]): ProjectedSend[] {
  const day0 = nextWorkingDay(startIso);
  return steps.map((s) => {
    const rawDate = addDaysIso(day0, Math.max(0, Math.round(s.day || 0)));
    const sendDate = nextWorkingDay(rawDate);
    return {
      step: s.step,
      name: s.name,
      day: s.day,
      rawDate,
      sendDate,
      rolled: sendDate !== rawDate,
      needsApproval: needsApproval(s),
    };
  });
}

export function sendLabel(iso: string): string {
  return `${dateShort(iso)}, 9:30 am`;
}

// ---------------------------------------------------------------------------
// Playbook summaries, variants, validation
// ---------------------------------------------------------------------------

export function stepsSummary(steps: Pick<PlaybookStep, "day">[]): string {
  return steps.map((s) => `Day ${s.day}`).join(" · ");
}

export function toneVariantFor(pb: Pick<Playbook, "toneVariants">, stepIndex: number, tone: Tone) {
  return pb.toneVariants[String(stepIndex + 1)]?.[tone] ?? null;
}

/** True when the step body no longer matches the seeded wording for its tone. */
export function isCustomWording(
  step: PlaybookStep,
  stepIndex: number,
  pb: Pick<Playbook, "toneVariants">,
  savedSteps?: PlaybookStep[],
): boolean {
  const variant = toneVariantFor(pb, stepIndex, step.tone);
  if (variant) return variant.body !== step.body || variant.subject !== step.subject;
  const saved = savedSteps?.[stepIndex];
  if (!saved) return true;
  return saved.body !== step.body || saved.subject !== step.subject;
}

export interface StepIssue {
  error?: string;
  hint?: string;
}

export function stepIssues(steps: PlaybookStep[]): Record<number, StepIssue> {
  const out: Record<number, StepIssue> = {};
  steps.forEach((s, i) => {
    const issue: StepIssue = {};
    if (!Number.isFinite(s.day) || s.day < 0) issue.error = "Use a whole number of days, 0 or more.";
    if (i > 0) {
      const prev = steps[i - 1];
      if (Number.isFinite(s.day) && Number.isFinite(prev.day) && s.day <= prev.day) {
        issue.error = `Day offsets must increase — this step is on Day ${s.day}, at or before ${prev.name || `step ${i}`} on Day ${prev.day}.`;
      } else if (s.day - prev.day < 2 && s.day > prev.day) {
        issue.hint = "Two emails within 24 hours can feel like pressure — and hurts deliverability.";
      }
    }
    if (!s.name.trim()) issue.error = issue.error ?? "Give this step a name.";
    if (!s.subject.trim()) issue.error = issue.error ?? "Add a subject line.";
    if (!s.body.trim()) issue.error = issue.error ?? "Add a message body.";
    else if (!/\{invoice_no\}/.test(s.body)) {
      issue.hint = issue.hint ?? "This step doesn't mention {invoice_no}, so the customer may not know which invoice it's about.";
    }
    out[i] = issue;
  });
  return out;
}

export function hasBlockingIssue(steps: PlaybookStep[]): boolean {
  return Object.values(stepIssues(steps)).some((i) => !!i.error);
}

// ---------------------------------------------------------------------------
// Tone rewriting: word-level diff and template rendering
// ---------------------------------------------------------------------------

export interface DiffToken {
  t: "same" | "del" | "ins";
  text: string;
}

/** Word-level diff (LCS) between two pieces of text. */
export function diffWords(before: string, after: string): DiffToken[] {
  const a = before.split(/(\s+)/).filter((x) => x.length > 0);
  const b = after.split(/(\s+)/).filter((x) => x.length > 0);
  const n = a.length;
  const m = b.length;
  // LCS table; bodies are short (well under 200 tokens), so O(n*m) is fine.
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ t: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ t: "del", text: a[i] });
      i += 1;
    } else {
      raw.push({ t: "ins", text: b[j] });
      j += 1;
    }
  }
  while (i < n) raw.push({ t: "del", text: a[i++] });
  while (j < m) raw.push({ t: "ins", text: b[j++] });
  // Merge adjacent tokens of the same type.
  const merged: DiffToken[] = [];
  for (const tok of raw) {
    const last = merged[merged.length - 1];
    if (last && last.t === tok.t) last.text += tok.text;
    else merged.push({ ...tok });
  }
  return merged;
}

export function countWordChanges(before: string, after: string): number {
  return diffWords(before, after).filter((t) => t.t !== "same").length;
}

export interface TemplateVars {
  contact_name: string;
  invoice_no: string;
  amount_inr: string;
  due_date: string;
}

export const KNOWN_VARS = ["contact_name", "invoice_no", "amount_inr", "due_date"] as const;

/** Indian digit grouping without the rupee sign: 379700 -> "3,79,700". */
export function groupedAmount(n: number): string {
  return inr(n).replace("₹", "");
}

export function templateVars(invoice: Invoice, customer: Customer | undefined): TemplateVars {
  const contact = customer?.contacts.find((c) => c.name === invoice.contactName);
  return {
    contact_name: invoice.contactName,
    invoice_no: invoice.invoiceNo,
    amount_inr: groupedAmount(invoice.amount),
    due_date: `${invoice.dueDate.slice(8, 10)} ${monthShort(invoice.dueDate)} ${invoice.dueDate.slice(0, 4)}`,
  };
}

function monthShort(iso: string): string {
  return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(iso.slice(5, 7)) - 1];
}

export type TemplatePart =
  | { kind: "text"; text: string }
  | { kind: "var"; key: string; value: string | null; unknown: boolean };

/** Split a template into literal text and {variable} parts; unknown variables have value null. */
export function renderTemplate(text: string, vars: TemplateVars | null): TemplatePart[] {
  const parts: TemplatePart[] = [];
  const re = /\{([a-z_][a-z0-9_]*)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push({ kind: "text", text: text.slice(last, m.index) });
    const key = m[1];
    const known = (KNOWN_VARS as readonly string[]).includes(key);
    const value = known && vars ? vars[key as keyof TemplateVars] : null;
    parts.push({ kind: "var", key, value, unknown: !known });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

// ---------------------------------------------------------------------------
// Playbook changes and impact
// ---------------------------------------------------------------------------

export interface PlaybookChange {
  kind: "day" | "tone" | "name" | "subject" | "body" | "added" | "removed";
  stepIndex: number;
  text: string;
}

/** Human-readable list of what changed between the saved steps and the draft. */
export function diffPlaybooks(saved: PlaybookStep[], draft: PlaybookStep[]): PlaybookChange[] {
  const changes: PlaybookChange[] = [];
  const max = Math.max(saved.length, draft.length);
  for (let i = 0; i < max; i += 1) {
    const s = saved[i];
    const d = draft[i];
    if (s && !d) {
      changes.push({ kind: "removed", stepIndex: i, text: `"${s.name}" (Day ${s.day}) removed` });
      continue;
    }
    if (!s && d) {
      changes.push({ kind: "added", stepIndex: i, text: `New step "${d.name || `Step ${i + 1}`}" added at Day ${d.day}` });
      continue;
    }
    if (!s || !d) continue;
    if ((d.name || `Step ${i + 1}`) !== (s.name || `Step ${i + 1}`)) {
      changes.push({ kind: "name", stepIndex: i, text: `${s.name} renamed to "${d.name}"` });
    }
    const label = d.name || s.name;
    if (d.day !== s.day) {
      changes.push({ kind: "day", stepIndex: i, text: `${label} moves from Day ${s.day} to Day ${d.day}` });
    }
    if (d.tone !== s.tone) {
      changes.push({ kind: "tone", stepIndex: i, text: `${label} tone ${TONE_LABEL[s.tone]} → ${TONE_LABEL[d.tone]}` });
    }
    if (d.subject !== s.subject) {
      changes.push({ kind: "subject", stepIndex: i, text: `${label} subject updated` });
    }
    if (d.body !== s.body) {
      changes.push({ kind: "body", stepIndex: i, text: `${label} wording updated` });
    }
  }
  return changes;
}

export interface ImpactRun {
  invoiceNo: string;
  customerName: string;
  amount: number;
  run: SequenceRun;
  direction: "earlier" | "later";
  deltaDays: number;
  stepIndex: number;
  stepName: string;
  fromDay: number;
  toDay: number;
}

export interface PlaybookImpact {
  hasChanges: boolean;
  changes: PlaybookChange[];
  affected: ImpactRun[];
  /** Paragraphs for the "What changes" panel. */
  lines: string[];
  /** One-line summary for the header. */
  summary: string;
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

export function playbookImpact(
  saved: Playbook,
  draftSteps: PlaybookStep[],
  runs: SequenceRun[],
  invoices: Invoice[],
  customers: Customer[],
): PlaybookImpact {
  const changes = diffPlaybooks(saved.steps, draftSteps);
  const affected: ImpactRun[] = [];
  for (const run of runs) {
    if (!isLiveRun(run)) continue;
    const idx = run.nextStep - 1;
    const oldStep = saved.steps[idx];
    const newStep = draftSteps[idx];
    if (!oldStep || !newStep) continue;
    if (newStep.day === oldStep.day) continue;
    const inv = invoices.find((i) => i.invoiceNo === run.invoiceNo);
    if (!inv) continue;
    const cust = customers.find((c) => c.id === inv.customerId);
    affected.push({
      invoiceNo: run.invoiceNo,
      customerName: cust?.name ?? inv.customerName,
      amount: inv.amount,
      run,
      direction: newStep.day < oldStep.day ? "earlier" : "later",
      deltaDays: Math.abs(newStep.day - oldStep.day),
      stepIndex: idx,
      stepName: newStep.name || oldStep.name,
      fromDay: oldStep.day,
      toDay: newStep.day,
    });
  }

  const lines: string[] = [];
  if (changes.length === 0) {
    return { hasChanges: false, changes, affected, lines, summary: "No changes yet." };
  }
  const dayChanges = changes.filter((c) => c.kind === "day");
  if (dayChanges.length > 0) {
    lines.push(dayChanges.map((c) => `${c.text}.`).join(" "));
  }
  if (affected.length > 0) {
    const first = affected[0];
    const when = first.direction === "earlier" ? "earlier" : "later";
    const items = affected.map((a) => {
      const timing =
        runStatus(a.run) === "awaiting_approval"
          ? `waiting for your OK, was due ${dateShort(a.run.approvalDueDate ?? a.run.nextSendDate)}`
          : runStatus(a.run) === "paused"
            ? "paused by you"
            : `next on ${dateShort(a.run.nextSendDate)}`;
      return `${a.customerName} ${a.invoiceNo} ${inr(a.amount)} (${timing})`;
    });
    lines.push(
      `${affected.length} active ${plural(affected.length, "sequence")} will send ${lowerFirst(first.stepName)} ${first.deltaDays} ${plural(first.deltaDays, "day")} ${when} than planned — ${items.join("; ")}.`,
    );
  } else {
    lines.push("No active sequences are affected. This applies to new follow-ups only.");
  }
  const wordingChanged = changes.some((c) => c.kind === "tone" || c.kind === "body" || c.kind === "subject");
  if (wordingChanged) {
    lines.push(
      "Tone and wording changes never overwrite hand-edited steps silently, and active sequences finish on the wording they started with unless you also update them.",
    );
  }

  const daySummary = dayChanges.map((c) => c.text).join("; ");
  const otherCount = changes.length - dayChanges.length;
  const summary =
    daySummary +
    (otherCount > 0 ? `${daySummary ? " · " : ""}${otherCount} more ${plural(otherCount, "change")}` : "");

  return { hasChanges: true, changes, affected, lines, summary };
}

/** Shift a run's pending dates when the playbook it runs on is updated to the draft. */
export function shiftRunForDraft(run: SequenceRun, saved: Playbook, draftSteps: PlaybookStep[]): SequenceRun {
  const idx = run.nextStep - 1;
  const oldStep = saved.steps[idx];
  const newStep = draftSteps[idx];
  if (!oldStep || !newStep) return run;
  const delta = oldStep.day - newStep.day; // positive = move earlier
  const shift = (iso: string | undefined) => {
    if (!iso) return iso;
    if (delta === 0) return iso;
    return nextWorkingDay(addDaysIso(iso, -delta));
  };
  return {
    ...run,
    nextStepName: newStep.name || oldStep.name,
    nextSendDate: shift(run.nextSendDate) ?? run.nextSendDate,
    ...(run.approvalDueDate ? { approvalDueDate: shift(run.approvalDueDate) } : {}),
  };
}

/** "Final notice Day 7 → Day 5, tone Standard → Firm" style summary for version history. */
export function versionSummary(changes: PlaybookChange[]): string {
  const parts: string[] = [];
  const daySteps = new Set<string>();
  for (const c of changes) {
    if (c.kind === "day") {
      parts.push(c.text.replace(" moves from ", " ").replace(" to ", " → "));
      const m = c.text.match(/^(.*?) moves from /);
      if (m) daySteps.add(m[1]);
    }
  }
  const toneSteps = new Set<string>();
  for (const c of changes) {
    if (c.kind === "tone") {
      const m = c.text.match(/^(.*?) tone (.*)$/);
      if (m) {
        toneSteps.add(m[1]);
        parts.push(daySteps.has(m[1]) ? `tone ${m[2]}` : c.text);
      } else {
        parts.push(c.text);
      }
    }
  }
  // A wording/subject rewrite that came with a tone change is implied by "tone …".
  const rest = changes.filter((c) => {
    if (c.kind === "day" || c.kind === "tone") return false;
    if (c.kind === "body" || c.kind === "subject") {
      const stepName = c.text.replace(/ (wording updated|subject updated)$/, "");
      if (toneSteps.has(stepName)) return false;
    }
    return true;
  });
  if (rest.length > 0) parts.push(rest.map((c) => c.text).join("; "));
  return parts.join(", ") || "Updated playbook";
}

/** Inline sample data for the editor's preview picker: default to Ganga's INV-120 as in the plan. */
export const PREVIEW_INVOICE = "INV-120";
