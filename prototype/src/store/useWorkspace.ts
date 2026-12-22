/**
 * One module-level Zustand store for the ProcWing demo workspace.
 *
 * Initial state is a deep copy of the verified seed JSON. Mutations are plain
 * immutable updates; derived numbers live in src/lib/selectors.ts. State is
 * persisted to localStorage under `procwing-demo-v1` with skipHydration so the
 * prerendered HTML and the first client render always match; AppShell calls
 * rehydrate() once after mount.
 */

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import seedActivity from "@/data/seed/activity.json";
import seedCustomers from "@/data/seed/customers.json";
import seedInvoices from "@/data/seed/invoices.json";
import seedPayments from "@/data/seed/payments.json";
import seedPlaybook from "@/data/seed/playbook.json";
import seedPromises from "@/data/seed/promises.json";
import seedReplies from "@/data/seed/replies.json";
import seedRules from "@/data/seed/rules.json";
import seedScenarios from "@/data/seed/scenarios.json";
import seedSequences from "@/data/seed/sequences.json";
import type {
  ActivityEvent,
  Allocation,
  AppliedRecord,
  Contact,
  Customer,
  Deduction,
  Invoice,
  Payment,
  Playbook,
  PlaybookStep,
  PromiseRecord,
  Reply,
  Rule,
  RuleCategory,
  RuleScope,
  Scenario,
  SequenceRun,
  SequencesSeed,
  Suggestion,
  Tone,
} from "@/data/types";
import { NOW_DATE, NOW_ISO, addDaysIso, dateFull, dateShort, inr, plural } from "@/lib/format";
import {
  diffPlaybooks,
  isLiveRun,
  needsApproval,
  nextWorkingDay,
  projectedSends,
  runStatus,
  shiftRunForDraft,
  versionSummary,
} from "@/lib/followups";
import { conflictTxnId, getResolution, hasDraftBeenSent, replyContact, type ReplyResolutionType } from "@/lib/replies";
import {
  customerName,
  invoiceTotals,
  type ExcludedReceipt,
  type ParkedReminder,
  type TaskRecord,
  type WorkspaceData,
} from "@/lib/selectors";

export const STORAGE_KEY = "procwing-demo-v1";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Fresh deep copies of the seed. Seed imports are never mutated. */
export function createSeedData(): WorkspaceData {
  return {
    customers: clone(seedCustomers.customers) as Customer[],
    invoices: clone(seedInvoices.invoices) as Invoice[],
    replies: clone(seedReplies.replies) as Reply[],
    payments: clone(seedPayments.payments) as Payment[],
    promises: clone(seedPromises.promises) as PromiseRecord[],
    playbook: clone(seedPlaybook) as unknown as Playbook,
    rules: clone(seedRules.rules) as Rule[],
    suggestions: clone(seedRules.suggestions) as Suggestion[],
    activity: clone(seedActivity.events) as ActivityEvent[],
    sequences: clone(seedSequences) as unknown as SequencesSeed,
    scenarios: clone(seedScenarios.scenarios) as Scenario[],
    snoozed: [],
    excluded: [],
    parked: {},
    tasks: [],
  };
}

export interface ToastLink {
  label: string;
  href?: string;
  action?: "undo" | "undo-rule" | "undo-sequence" | "undo-approval" | "undo-playbook";
  txnId?: string;
  ruleId?: string;
  /** Free-form payload for action links (e.g. invoice numbers for undo-sequence). */
  payload?: string;
}

export interface ToastMessage {
  id: string;
  kind: "success" | "learned" | "info";
  message: string;
  links: ToastLink[];
}

export interface RecordPaymentInput {
  allocations: Allocation[];
  deductions: Deduction[];
  advance: number;
  proposalId?: string;
  /** Optional customer- or company-scoped rule learned from this correction. */
  applyRule?: {
    statement: string;
    scope: "customer" | "all";
    category?: RuleCategory;
    /** Body of the "Got it…" toast shown after recording. */
    toastMessage?: string;
  } | null;
}

export interface RecordPaymentResult {
  ok: boolean;
  closedInvoices: string[];
  ruleId?: string;
}

export interface AskState {
  open: boolean;
  query: string | null;
}

/** One question in the session's Ask conversation (resolved against live state when rendered). */
export interface AskThreadItem {
  id: string;
  query: string;
  at: string;
}

export interface StartSequencesInput {
  /** Omit for a group start: each run takes the customer from its own invoice. */
  customerId?: string;
  invoiceNos: string[];
  playbookId: string;
  playbookName: string;
  version: number;
  /** Effective steps for this run (tone already applied). */
  steps: PlaybookStep[];
  /** Day 0 for the projection (YYYY-MM-DD). */
  startDate: string;
  note?: string;
}

export interface SavePlaybookInput {
  name: string;
  tone: Tone;
  steps: PlaybookStep[];
  /** "future": only new follow-ups use the new version; "active": live runs move too. */
  choice: "future" | "active";
}

interface PlaybookUndoSnapshot {
  playbook: Playbook;
  activeRuns: SequenceRun[];
  activityLength: number;
}

/** What a reply resolution records on the reply (plus optional activity text). */
export interface ReplyResolutionInput {
  type: ReplyResolutionType;
  note?: string;
  activityText?: string;
  outcome?: string;
  txnId?: string;
  by?: "meera" | "procwing";
  auto?: boolean;
  paymentInReview?: boolean;
  chosenOptionId?: string;
  chosenLabel?: string;
  watchUntil?: string;
  contactEmail?: string;
  stop?: "do_not_email" | "keep_emailing";
  forDate?: string;
  [key: string]: unknown;
}

export interface AddRuleInput {
  statement: string;
  category: RuleCategory;
  scope: "all" | "customer";
  customerId?: string;
}

export interface WorkspaceState extends WorkspaceData {
  hydrated: boolean;
  toasts: ToastMessage[];
  ask: AskState;
  /** Ask conversation for this browser session (persisted so a refresh keeps the thread). */
  askThread: AskThreadItem[];
  /** Element to return focus to when the Ask panel closes (not persisted). */
  askTrigger: HTMLElement | null;
  /** Snapshot for undoing the last playbook save (not persisted). */
  lastPlaybookSave: PlaybookUndoSnapshot | null;
  /** Copies created with 'Save as a new playbook' (never the default). */
  playbookCopies: Playbook[];
  hydrate: () => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => string;
  dismissToast: (id: string) => void;
  openAsk: (query?: string | null, trigger?: HTMLElement | null) => void;
  askQuestion: (query: string) => void;
  clearAskThread: () => void;
  closeAsk: () => void;
  startSequences: (input: StartSequencesInput) => string[];
  cancelStartedSequences: (invoiceNos: string[]) => void;
  approveFinalNotice: (invoiceNo: string) => void;
  undoFinalNotice: (invoiceNo: string) => void;
  pauseRun: (invoiceNo: string) => void;
  resumeRun: (invoiceNo: string) => void;
  stopRun: (invoiceNo: string) => void;
  sendNextNow: (invoiceNo: string) => void;
  savePlaybook: (input: SavePlaybookInput) => number;
  /** Save the draft as a separate copy so the default playbook stays untouched. */
  savePlaybookCopy: (input: { baseId: string; name: string; tone: Tone; steps: PlaybookStep[] }) => string;
  updatePlaybookCopy: (id: string, input: { name: string; tone: Tone; steps: PlaybookStep[] }) => number;
  undoPlaybookSave: () => void;
  restorePlaybookVersion: (version: number) => void;
  recordPayment: (txnId: string, input: RecordPaymentInput) => RecordPaymentResult;
  undoLast: () => void;
  reversePayment: (txnId: string) => void;
  snoozeDecision: (cardId: string) => void;
  unsnoozeAll: () => void;
  /** Mark an unidentified (or review) credit as not a customer payment. */
  markNotCustomerPayment: (txnId: string, reason?: string) => void;
  /** Park an unidentified credit with a reminder date and note. */
  parkUnidentified: (txnId: string, input: { remindOn: string; note: string }) => void;
  /** Re-point a credit at another customer and generate a simple oldest-first proposal. */
  assignPaymentToCustomer: (txnId: string, customerId: string) => void;
  createTask: (input: { title: string; dueOn: string; invoiceNo: string; txnId?: string | null; kind?: TaskRecord["kind"] }) => string;
  /** Generic reply resolution: records the reading, leaves Needs review and logs activity. */
  resolveReply: (replyId: string, resolution: ReplyResolutionInput) => boolean;
  recordPromise: (replyId: string) => void;
  recordDispute: (replyId: string) => void;
  closeDispute: (replyId: string, mode: "paid_in_full" | "keep_open") => void;
  recordPaidClaim: (replyId: string) => void;
  markAcknowledged: (replyId: string) => void;
  fileReply: (replyId: string) => void;
  resolveUnclear: (replyId: string, optionId: string) => void;
  sendDraft: (replyId: string, body?: string) => void;
  setDoNotEmail: (replyId: string) => void;
  keepEmailing: (replyId: string) => void;
  updateContact: (replyId: string, mode?: "add_contact" | "call_task" | "keep") => void;
  approveExtension: (replyId: string) => void;
  declineExtension: (replyId: string) => void;
  toggleRule: (ruleId: string) => void;
  decideSuggestion: (suggestionId: string, optionId: string) => void;
  dismissSuggestion: (suggestionId: string) => void;
  addRule: (input: AddRuleInput) => string;
  editRule: (ruleId: string, statement: string) => void;
  deleteRule: (ruleId: string) => void;
  resetDemo: () => void;
}

let toastSeq = 0;
function nextToastId(): string {
  toastSeq += 1;
  return `toast-${Date.now()}-${toastSeq}`;
}

function nextActivityId(events: ActivityEvent[]): string {
  const max = events.reduce((m, e) => {
    const n = Number(e.id.replace(/^A-/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `A-${String(max + 1).padStart(2, "0")}`;
}

function nextRuleId(rules: Rule[]): string {
  const max = rules.reduce((m, r) => {
    const n = Number(r.id.replace(/^R/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `R${max + 1}`;
}

function nextTaskId(tasks: TaskRecord[]): string {
  const max = tasks.reduce((m, t) => {
    const n = Number(t.id.replace(/^T-/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `T-${max + 1}`;
}

function nextPromiseId(promises: PromiseRecord[]): string {
  const max = promises.reduce((m, p) => {
    const n = Number(p.id.replace(/^P/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `P${max + 1}`;
}

/** Build the persisted resolution record from a store input (strips transient fields). */
function buildResolution(input: ReplyResolutionInput): Reply["resolution"] {
  const { activityText: _activityText, ...rest } = input;
  return { ...rest, closedAt: NOW_ISO } as unknown as Reply["resolution"];
}

function nextEvent(events: ActivityEvent[], event: Omit<ActivityEvent, "id" | "at">): ActivityEvent {
  return { id: nextActivityId(events), at: NOW_ISO, ...event };
}

let threadSeq = 0;
/** Append a question to the Ask thread, collapsing an immediate repeat. */
function appendThread(thread: AskThreadItem[], query: string): AskThreadItem[] {
  const last = thread[thread.length - 1];
  if (last && last.query.trim().toLowerCase() === query.toLowerCase()) return thread;
  threadSeq += 1;
  return [...thread, { id: `ask-${Date.now()}-${threadSeq}`, query, at: NOW_ISO }];
}

function runWithStatus(run: SequenceRun, patch: Record<string, unknown>): SequenceRun {
  return { ...run, ...patch } as unknown as SequenceRun;
}

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      ...createSeedData(),
      hydrated: false,
      toasts: [],
      ask: { open: false, query: null },
      askThread: [],
      askTrigger: null,
      lastPlaybookSave: null,
      playbookCopies: [],

      hydrate: () => set({ hydrated: true }),

      pushToast: (toast) => {
        const id = nextToastId();
        const full: ToastMessage = { ...toast, id };
        set((s) => ({ toasts: [...s.toasts, full].slice(-2) }));
        return id;
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      openAsk: (query = null, trigger = null) => {
        const state = get();
        const fallback =
          trigger ??
          (typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null);
        const thread =
          query && query.trim()
            ? appendThread(state.askThread ?? [], query.trim())
            : state.askThread ?? [];
        set({
          ask: { open: true, query },
          askThread: thread,
          askTrigger: state.ask.open ? state.askTrigger ?? fallback : fallback,
        });
      },
      askQuestion: (query) => {
        const text = query.trim();
        if (!text) return;
        set((s) => ({ askThread: appendThread(s.askThread ?? [], text) }));
      },
      clearAskThread: () => set({ askThread: [] }),
      closeAsk: () => set({ ask: { open: false, query: null }, askTrigger: null }),

      recordPayment: (txnId, input) => {
        const state = get();
        const payment = state.payments.find((p) => p.txnId === txnId);
        if (!payment || payment.state !== "needs_review") {
          return { ok: false, closedInvoices: [] };
        }

        let rules = state.rules;
        let ruleId: string | null = null;
        let newRule: Rule | null = null;
        if (input.applyRule && input.applyRule.statement.trim()) {
          ruleId = nextRuleId(state.rules);
          const customer = state.customers.find((c) => c.id === payment.proposedCustomerId);
          const scoped = input.applyRule.scope === "customer" && !!customer;
          newRule = {
            id: ruleId,
            category: input.applyRule.category ?? "payment_matching",
            statement: input.applyRule.statement.trim(),
            scope: scoped && customer ? { type: "customer", customerId: customer.id } : { type: "all" },
            scopeLabel: scoped && customer ? `${customer.name.split(" ")[0]} only` : "All customers",
            status: "on",
            source: { type: "correction", label: `From your correction on 22 Dec (${txnId})` },
            usage: { count: 0, lastUsed: null },
            learnedOn: NOW_DATE,
            keepPrompt: false,
            consequenceNote: null,
          };
          rules = [newRule, ...state.rules];
        }

        const applied: AppliedRecord = {
          by: "meera",
          at: NOW_ISO,
          ruleId,
          note: input.proposalId ? `Recorded by Meera (proposal: ${input.proposalId}).` : "Recorded by Meera.",
          allocations: clone(input.allocations),
          deductions: clone(input.deductions),
          advance: input.advance,
        };

        const payments = state.payments.map((p) => (p.txnId === txnId ? { ...p, state: "applied" as const, applied } : p));

        const touched = Array.from(
          new Set([...input.allocations.map((a) => a.invoiceNo), ...input.deductions.map((d) => d.invoiceNo)]),
        );
        const closedInvoices = touched.filter((invoiceNo) => {
          const inv = state.invoices.find((i) => i.invoiceNo === invoiceNo);
          if (!inv) return false;
          const after = invoiceTotals(inv, payments).status;
          return after === "paid" || after === "paid_with_deduction";
        });

        const custName = customerName(state, payment.proposedCustomerId);

        // Auto-close replies on the invoices this payment settles: promises,
        // acknowledgements and "already paid" claims close by match, and a
        // dispute closes when a credit-note deduction settles its invoice
        // (Bharat Glass). Open disputes with no deduction stay for Meera.
        const deductionInvoiceNos = new Set(input.deductions.map((d) => d.invoiceNo));
        const autoCloseIntents = new Set(["promise", "acknowledgement", "already_paid"]);
        const autoClosed = state.replies.filter((r) => {
          if (r.state !== "needs_review") return false;
          const hit = r.invoiceNos.filter((no) => closedInvoices.includes(no));
          if (hit.length === 0) return false;
          if (autoCloseIntents.has(r.intent)) return true;
          if (r.intent === "dispute" && r.invoiceNos.some((no) => deductionInvoiceNos.has(no))) return true;
          return false;
        });
        const autoClosedNote = (r: Reply): string => {
          const hit = r.invoiceNos.filter((no) => closedInvoices.includes(no));
          const ded = input.deductions.find((d) => hit.includes(d.invoiceNo));
          const dedText = ded
            ? ` (with the ${inr(ded.amount)} ${ded.type === "credit_note" ? "credit note" : ded.label.toLowerCase()} deduction${ded.status === "pending_document" ? ", document pending" : ""})`
            : "";
          return `Payment ${txnId} settled ${hit.join(" and ")} in full${dedText}.`;
        };
        const replies = autoClosed.length
          ? state.replies.map((r) =>
              autoClosed.some((a) => a.id === r.id)
                ? {
                    ...r,
                    state: "auto_closed" as const,
                    resolution: buildResolution({
                      type: "closed_by_match",
                      outcome: "auto",
                      txnId,
                      by: "procwing",
                      auto: true,
                      note: autoClosedNote(r),
                    }),
                  }
                : r,
            )
          : state.replies;

        // Pending-document deductions (e.g. a credit note not yet raised) create a task.
        const newTasks: TaskRecord[] = [];
        let tasks = state.tasks ?? [];
        for (const d of input.deductions) {
          if (d.status !== "pending_document") continue;
          const taskId = nextTaskId([...tasks, ...newTasks]);
          const what = d.type === "credit_note" ? "credit note" : d.label.toLowerCase();
          newTasks.push({
            id: taskId,
            title: `Raise ${what} for ${inr(d.amount)} on ${d.invoiceNo} (${custName})${d.note ? ` — ${d.note}` : ""}`,
            dueOn: "2026-12-29",
            invoiceNo: d.invoiceNo,
            txnId,
            kind: d.type === "credit_note" ? "credit_note" : "other",
            status: "open",
            createdAt: NOW_ISO,
          });
        }
        if (newTasks.length > 0) tasks = [...tasks, ...newTasks];

        const eventId = nextActivityId(state.activity);
        const newEvents: ActivityEvent[] = [
          {
            id: eventId,
            at: NOW_ISO,
            actor: "meera",
            type: "payment_applied",
            text:
              touched.length > 0
                ? `Applied ${inr(payment.amount)} from ${custName} to ${touched.join(" and ")}.`
                : `Held ${inr(payment.amount)} from ${custName} as an advance on account.`,
            refs: { txnId, invoiceNo: touched[0] },
          },
        ];
        for (const t of newTasks) {
          newEvents.push({
            id: nextActivityId([...state.activity, ...newEvents]),
            at: NOW_ISO,
            actor: "procwing",
            type: "task_created" as unknown as ActivityEvent["type"],
            text: `Created task ${t.id}: ${t.title}. Due ${dateShort(t.dueOn)}.`,
            refs: { txnId, invoiceNo: t.invoiceNo },
          });
        }
        if (newRule) {
          newEvents.push({
            id: nextActivityId([...state.activity, ...newEvents]),
            at: NOW_ISO,
            actor: "meera",
            type: "rule_learned",
            text: `Rule ${newRule.id} added from your correction: ${newRule.statement.charAt(0).toLowerCase()}${newRule.statement.slice(1)}`,
            refs: { ruleId: newRule.id },
          });
        }
        for (const r of autoClosed) {
          const hit = r.invoiceNos.filter((no) => closedInvoices.includes(no));
          newEvents.push({
            id: nextActivityId([...state.activity, ...newEvents]),
            at: NOW_ISO,
            actor: "procwing",
            type: "reply_recorded",
            text: `Auto-closed ${r.id} (${r.customerName}, ${r.intentLabel}): ${txnId} settled ${hit.join(" and ")} in full.`,
            refs: { replyId: r.id, txnId, invoiceNo: hit[0] },
          });
        }

        const amountText =
          touched.length > 0
            ? `${inr(payment.amount)} recorded.${closedInvoices.length > 0 ? ` ${closedInvoices.length} ${plural(closedInvoices.length, "invoice")} closed.` : ""}`
            : `${inr(payment.amount)} recorded from ${custName} as an advance on account.`;
        const viewInvoice = closedInvoices[0] ?? touched[0] ?? null;

        set({
          payments,
          replies,
          rules,
          activity: [...state.activity, ...newEvents],
          tasks,
        });

        get().pushToast({
          kind: "success",
          message: amountText,
          links: [
            ...(viewInvoice ? [{ label: `View ${viewInvoice}`, href: `/invoices/${viewInvoice}` }] : []),
            { label: "Undo", action: "undo" as const, txnId },
          ].slice(0, 2),
        });

        if (newRule) {
          const first = custName.split(" ")[0];
          get().pushToast({
            kind: "learned",
            message: input.applyRule?.toastMessage ?? `Got it. For ${first}, I'll remember that.`,
            links: [{ label: "See what I learned", href: `/memory?highlight=${newRule.id}` }],
          });
        }

        return { ok: true, closedInvoices, ruleId: ruleId ?? undefined };
      },

      reversePayment: (txnId) => {
        const state = get();
        const payment = state.payments.find((p) => p.txnId === txnId);
        if (!payment || payment.state !== "applied" || !payment.applied) return;

        const ruleId = payment.applied.ruleId;
        const rule = ruleId ? state.rules.find((r) => r.id === ruleId) : undefined;
        // Only rules learned in this session (created by recordPayment) are removed;
        // seeded rules cited by an applied payment stay.
        const removeRule =
          rule && rule.source.type === "correction" && rule.source.label.startsWith("From your correction on 22 Dec (")
            ? rule
            : undefined;
        const payments = state.payments.map((p) =>
          p.txnId === txnId ? { ...p, state: "needs_review" as const, applied: null } : p,
        );
        const rules = removeRule ? state.rules.filter((r) => r.id !== removeRule.id) : state.rules;
        // Replies auto-closed by this payment go back to Needs review.
        const reopenedIds = new Set(
          state.replies
            .filter((r) => {
              const res = getResolution(r);
              return !!res && res.txnId === txnId && res.auto === true;
            })
            .map((r) => r.id),
        );
        const replies = reopenedIds.size
          ? state.replies.map((r) => (reopenedIds.has(r.id) ? { ...r, state: "needs_review" as const, resolution: null } : r))
          : state.replies;
        const activity = state.activity.filter((e) => {
          if (e.refs.txnId === txnId && e.type === ("payment_applied" as ActivityEvent["type"]) && e.actor === "meera") return false;
          if (e.refs.txnId === txnId && (e.type as string) === "task_created") return false;
          if (e.refs.txnId === txnId && (e.type as string) === "reply_recorded" && e.text.startsWith("Auto-closed ")) return false;
          if (removeRule && e.type === "rule_learned" && e.refs.ruleId === removeRule.id) return false;
          return true;
        });
        const tasks = (state.tasks ?? []).filter((t) => t.txnId !== txnId);

        set({ payments, replies, rules, activity, tasks });
        get().pushToast({
          kind: "info",
          message:
            `Reversed. ${inr(payment.amount)} (${txnId}) is back in Payments to review.` +
            (reopenedIds.size > 0 ? ` ${reopenedIds.size} ${plural(reopenedIds.size, "reply")} reopened.` : ""),
          links: [{ label: "Open Payments", href: "/payments" }],
        });
      },

      undoLast: () => {
        const state = get();
        const last = [...state.payments]
          .reverse()
          .find((p) => p.state === "applied" && p.applied?.by === "meera");
        if (last) get().reversePayment(last.txnId);
      },

      snoozeDecision: (cardId) => {
        const state = get();
        if (state.snoozed.includes(cardId)) return;
        set({ snoozed: [...state.snoozed, cardId] });
        get().pushToast({
          kind: "info",
          message: "Not today. I've put that aside and will bring it back tomorrow.",
          links: [],
        });
      },

      unsnoozeAll: () => set({ snoozed: [] }),

      markNotCustomerPayment: (txnId, reason) => {
        const state = get();
        const payment = state.payments.find((p) => p.txnId === txnId);
        if (!payment || payment.state === "applied") return;
        if ((state.excluded ?? []).some((e) => e.txnId === txnId)) return;

        const label = reason ?? payment.unidentified?.label ?? "Not a customer payment";
        const excluded: ExcludedReceipt[] = [...(state.excluded ?? []), { txnId, reason: label, at: NOW_ISO }];

        // Using the matching rule on this credit bumps its usage count (e.g. R3 → 2).
        const hintRuleId = payment.ruleHint?.ruleId ?? (payment.unidentified?.suggestedReason === "cash_deposit" ? "R3" : undefined);
        let rules = state.rules;
        if (hintRuleId) {
          rules = state.rules.map((r) =>
            r.id === hintRuleId ? { ...r, usage: { count: r.usage.count + 1, lastUsed: NOW_DATE } } : r,
          );
        }

        const event: ActivityEvent = {
          id: nextActivityId(state.activity),
          at: NOW_ISO,
          actor: "meera",
          type: "payment_excluded" as unknown as ActivityEvent["type"],
          text: `Marked ${txnId} (${inr(payment.amount)}) as not a customer payment (${label.toLowerCase()}). It won't count in receivables or December's outlook.`,
          refs: { txnId, ...(hintRuleId ? { ruleId: hintRuleId } : {}) },
        };

        set({ excluded, rules, activity: [...state.activity, event] });

        get().pushToast({
          kind: "info",
          message: `Marked as not a customer payment. ${inr(payment.amount)} won't be counted in receivables or December's outlook.`,
          links: hintRuleId ? [{ label: `Rule ${hintRuleId} used`, href: `/memory?highlight=${hintRuleId}` }] : [],
        });
      },

      parkUnidentified: (txnId, input) => {
        const state = get();
        const payment = state.payments.find((p) => p.txnId === txnId);
        if (!payment) return;
        const remindOn = input.remindOn || "2026-12-29";
        const note = input.note.trim();
        const parked: Record<string, ParkedReminder> = {
          ...(state.parked ?? {}),
          [txnId]: { remindOn, note, at: NOW_ISO },
        };
        const event: ActivityEvent = {
          id: nextActivityId(state.activity),
          at: NOW_ISO,
          actor: "meera",
          type: "payment_parked" as unknown as ActivityEvent["type"],
          text: `Left ${txnId} (${inr(payment.amount)}) unidentified. Reminder set for ${dateShort(remindOn)}.${note ? ` Note: ${note}` : ""}`,
          refs: { txnId },
        };
        set({ parked, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message: `Parked. I'll remind you about ${txnId} on ${dateShort(remindOn)}.`,
          links: [],
        });
      },

      assignPaymentToCustomer: (txnId, customerId) => {
        const state = get();
        const payment = state.payments.find((p) => p.txnId === txnId);
        const customer = state.customers.find((c) => c.id === customerId);
        if (!payment || !customer || payment.state === "applied") return;

        const openInvoices = state.invoices
          .filter((i) => i.customerId === customerId && invoiceTotals(i, state.payments).outstanding > 0)
          .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.invoiceNo < b.invoiceNo ? -1 : 1));

        let remaining = payment.amount;
        const allocations: Allocation[] = [];
        for (const inv of openInvoices) {
          if (remaining <= 0) break;
          const outstanding = invoiceTotals(inv, state.payments).outstanding;
          const take = Math.min(remaining, outstanding);
          allocations.push({ invoiceNo: inv.invoiceNo, amount: take, type: take >= outstanding ? "settlement" : "partial" });
          remaining -= take;
        }
        const proposal = {
          id: "assigned",
          label: `Assign to ${customer.name}`,
          recommended: true,
          summary:
            allocations.length > 0
              ? `${allocations.map((a) => `${a.invoiceNo} ${inr(a.amount)}`).join(" + ")}${remaining > 0 ? `; ${inr(remaining)} held as advance` : ""}.`
              : `No open invoices; ${inr(remaining)} held as advance on account.`,
          allocations,
          deductions: [],
          advance: remaining,
        };
        const payments = state.payments.map((p) =>
          p.txnId === txnId
            ? {
                ...p,
                state: "needs_review" as const,
                band: "call" as const,
                conflict: false,
                proposedCustomerId: customerId,
                proposals: [proposal],
                alternatives: [],
                unidentified: null,
              }
            : p,
        );
        set({ payments });
        get().pushToast({
          kind: "info",
          message: `Assigned to ${customer.name}. Check the allocation and record it.`,
          links: [],
        });
      },

      createTask: (input) => {
        const state = get();
        const tasks = state.tasks ?? [];
        const id = nextTaskId(tasks);
        const task: TaskRecord = {
          id,
          title: input.title,
          dueOn: input.dueOn,
          invoiceNo: input.invoiceNo,
          txnId: input.txnId ?? null,
          kind: input.kind ?? "other",
          status: "open",
          createdAt: NOW_ISO,
        };
        set({ tasks: [...tasks, task] });
        return id;
      },

      // ---- Replies inbox actions -------------------------------------------

      resolveReply: (replyId, resolution) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return false;
        const text =
          resolution.activityText ??
          `Recorded ${reply.customerName}'s reply ${reply.id} (${reply.intentLabel}) as resolved.`;
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "reply_recorded",
          text,
          refs: {
            replyId: reply.id,
            invoiceNo: reply.invoiceNos[0],
            ...(resolution.txnId ? { txnId: resolution.txnId } : {}),
          },
        });
        const replies = state.replies.map((r) =>
          r.id === replyId ? { ...r, state: "auto_closed" as const, resolution: buildResolution(resolution) } : r,
        );
        set({ replies, activity: [...state.activity, event] });
        return true;
      },

      recordPromise: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const pids = Array.isArray(reply.reading.promiseIds) ? (reply.reading.promiseIds as string[]) : [];
        const related = state.promises.filter((p) => pids.includes(p.id));
        const detail = related.length
          ? related
              .map(
                (p) =>
                  `${p.id} ${inr(p.amount)}${
                    p.promisedFor ? ` on ${dateFull(p.promisedFor)}` : p.weekOf ? ` (week of ${p.weekOf})` : " (no date)"
                  }`,
              )
              .join("; ")
          : typeof reply.reading.summary === "string"
            ? reply.reading.summary
            : "";
        get().resolveReply(replyId, {
          type: "promise",
          outcome: "promise_recorded",
          txnId: related.find((p) => p.txnId)?.txnId,
          note: detail ? `Promise confirmed: ${detail}.` : "Promise confirmed.",
          activityText: `Confirmed ${reply.customerName}'s promise (${reply.id}): ${detail || reply.gist}`,
        });
        const inv = reply.invoiceNos[0];
        get().pushToast({
          kind: "success",
          message: `Promise recorded${detail ? `: ${detail}` : ""}.`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      recordDispute: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const label =
          typeof reply.reading.disputeTypeLabel === "string" ? reply.reading.disputeTypeLabel : reply.intentLabel;
        const inv = reply.invoiceNos[0];
        get().resolveReply(replyId, {
          type: "dispute",
          outcome: "dispute_open",
          note: `Dispute recorded (${label}). Reminders paused while it is open.`,
          activityText: `Recorded ${reply.customerName}'s dispute on ${reply.invoiceNos.join(", ")} (${label}). Reminders paused.`,
        });
        get().pushToast({
          kind: "success",
          message: `Dispute recorded on ${reply.invoiceNos.join(", ")}. Reminders are paused while it's open.`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      closeDispute: (replyId, mode) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const txnId = conflictTxnId(state, reply);
        const payment = txnId ? state.payments.find((p) => p.txnId === txnId) : undefined;
        const inReview = payment?.state === "needs_review";
        const invs = reply.invoiceNos;
        const siblings = state.replies.filter(
          (r) => r.id !== reply.id && r.state === "needs_review" && r.threadId === reply.threadId,
        );
        let replies = state.replies;
        let activity = state.activity;
        const closeOne = (r: Reply, resolution: ReplyResolutionInput, text: string) => {
          replies = replies.map((x) =>
            x.id === r.id ? { ...x, state: "auto_closed" as const, resolution: buildResolution(resolution) } : x,
          );
          activity = [
            ...activity,
            nextEvent(activity, {
              actor: "meera",
              type: "reply_recorded",
              text,
              refs: { replyId: r.id, invoiceNo: r.invoiceNos[0], ...(txnId ? { txnId } : {}) },
            }),
          ];
        };

        if (mode === "paid_in_full") {
          const note = `Closed as paid in full${txnId ? ` against ${txnId}` : ""}${
            inReview && txnId ? ` (${txnId} is still in Payments to review)` : ""
          }.`;
          closeOne(
            reply,
            { type: "closed_by_match", outcome: "paid_in_full", txnId: txnId ?? undefined, paymentInReview: inReview, note },
            `${reply.customerName}: closed the dispute on ${invs.join(", ")} as paid in full${txnId ? ` (${txnId})` : ""}.`,
          );
          for (const s of siblings) {
            if (s.intent === "already_paid" || s.intent === "promise" || s.intent === "acknowledgement") {
              closeOne(
                s,
                {
                  type: "closed_by_match",
                  outcome: "paid_in_full",
                  txnId: txnId ?? undefined,
                  paymentInReview: inReview,
                  note: `Closed with the thread: paid in full${txnId ? ` against ${txnId}` : ""}.`,
                },
                `Closed ${s.id} (${s.customerName}) with the thread as paid in full.`,
              );
            }
          }
        } else {
          closeOne(
            reply,
            {
              type: "dispute_kept_open",
              outcome: "keep_open",
              txnId: txnId ?? undefined,
              paymentInReview: inReview,
              note: `Dispute kept open${txnId ? `; ${txnId} is still in review` : ""}.`,
            },
            `${reply.customerName}: kept the dispute on ${invs.join(", ")} open.`,
          );
          for (const s of siblings) {
            if (s.intent === "already_paid") {
              const sibNote = `Confirmed as paid${txnId ? ` against ${txnId}` : ""}${inReview && txnId ? " (still in review)" : ""}. Dispute kept open.`;
              closeOne(
                s,
                { type: "closed_by_match", outcome: "confirmed", txnId: txnId ?? undefined, paymentInReview: inReview, note: sibNote },
                `Confirmed ${s.id} (${s.customerName}) as paid${txnId ? ` against ${txnId}` : ""}; dispute kept open.`,
              );
            }
          }
        }
        set({ replies, activity });
        if (mode === "paid_in_full") {
          get().pushToast({
            kind: "success",
            message: `${invs.join(", ")} closed as paid in full.${inReview && txnId ? ` ${txnId} is still in Payments to review.` : ""}`,
            links: [
              ...(txnId ? [{ label: `View ${txnId}`, href: `/payments/${txnId}` }] : []),
              ...(invs[0] ? [{ label: `View ${invs[0]}`, href: `/invoices/${invs[0]}` }] : []),
            ].slice(0, 2),
          });
        } else {
          get().pushToast({
            kind: "info",
            message: `Dispute kept open on ${invs.join(", ")}. The reply is resolved; the invoice stays paused.`,
            links: invs[0] ? [{ label: `View ${invs[0]}`, href: `/invoices/${invs[0]}` }] : [],
          });
        }
      },

      recordPaidClaim: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const bm = reply.reading.bankMatch as { txnId: string | null; status: "matched" | "none" } | undefined;
        const inv = reply.invoiceNos[0];
        if (bm?.status === "matched" && bm.txnId) {
          const txnId = bm.txnId;
          const payment = state.payments.find((p) => p.txnId === txnId);
          const inReview = payment?.state === "needs_review";
          get().resolveReply(replyId, {
            type: "closed_by_match",
            outcome: "confirmed",
            txnId,
            paymentInReview: inReview,
            note: `Confirmed as paid against ${txnId}${inReview ? " (still in Payments to review)" : ""}.`,
            activityText: `Confirmed ${reply.customerName}'s “already paid” reply ${reply.id} against ${txnId}.`,
          });
          get().pushToast({
            kind: "success",
            message: `Confirmed as paid against ${txnId}.${inReview ? ` ${txnId} is still in Payments to review.` : ""}`,
            links: [
              { label: `View ${txnId}`, href: `/payments/${txnId}` },
              ...(inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : []),
            ].slice(0, 2),
          });
          return;
        }
        const watch = typeof reply.reading.watchUntil === "string" ? reply.reading.watchUntil : "2026-12-24";
        get().resolveReply(replyId, {
          type: "claim",
          outcome: "watching",
          watchUntil: watch,
          note: `Recorded as a paid claim; watching the bank feed until ${dateFull(watch)}.`,
          activityText: `Recorded ${reply.customerName}'s paid claim on ${reply.invoiceNos.join(", ")}. Watching the bank feed until ${dateFull(watch)}.`,
        });
        get().pushToast({
          kind: "success",
          message: `Recorded as a paid claim. I'll keep watching the bank feed until ${dateFull(watch)}.`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      markAcknowledged: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const wait = typeof reply.reading.waitDays === "number" ? reply.reading.waitDays : 3;
        const inv = reply.invoiceNos[0];
        get().resolveReply(replyId, {
          type: "acknowledgement",
          outcome: "acknowledged",
          note: `Acknowledged. No date or amount promised; wait ${wait} ${plural(wait, "day")} before following up.`,
          activityText: `Filed ${reply.customerName}'s acknowledgement (${reply.id}). Sequence continues; follow up in ${wait} ${plural(wait, "day")}.`,
        });
        get().pushToast({
          kind: "success",
          message: `Acknowledged. I'll keep the sequence running and follow up in ${wait} ${plural(wait, "day")}.`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      fileReply: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const isOoo = reply.intent === "out_of_office";
        const note = isOoo
          ? `Filed as out of office${typeof reply.reading.until === "string" ? ` until ${dateFull(reply.reading.until)}` : ""}. Not counted as a customer reply.`
          : `Filed as an auto-reply. Not counted as a customer reply.`;
        get().resolveReply(replyId, {
          type: "not_a_human_reply",
          outcome: "filed",
          note,
          activityText: `Filed ${reply.customerName}'s ${isOoo ? "out-of-office message" : "auto-reply"} (${reply.id}) — not a human reply.`,
        });
        get().pushToast({
          kind: "info",
          message: "Filed. It's tagged Not a human reply, so it doesn't count as a customer response.",
          links: [],
        });
      },

      resolveUnclear: (replyId, optionId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const options = reply.reading.options ?? [];
        const option = options.find((o) => o.id === optionId);
        if (!option) return;
        const inv = reply.invoiceNos[0];
        let tasks = state.tasks ?? [];
        let activity = [...state.activity];
        let taskNote = "";
        const pushTask = (title: string, dueOn: string) => {
          const id = nextTaskId(tasks);
          const task: TaskRecord = {
            id,
            title,
            dueOn,
            invoiceNo: inv,
            txnId: null,
            kind: "follow_up",
            status: "open",
            createdAt: NOW_ISO,
          };
          tasks = [...tasks, task];
          activity = [
            ...activity,
            nextEvent(activity, {
              actor: "procwing",
              type: "task_created" as unknown as ActivityEvent["type"],
              text: `Created task ${id}: ${title}. Due ${dateShort(dueOn)}.`,
              refs: { invoiceNo: inv, replyId },
            }),
          ];
          taskNote = ` Soft follow-up set for ${dateShort(dueOn)} on ${inv}.`;
        };

        if (reply.id === "R-27") {
          if (optionId === "agrees_no_date") {
            pushTask("Soft follow-up on INV-127: ask when Konkan Seafoods will pay (no final notice)", "2026-12-28");
          } else if (optionId === "ack_only") {
            pushTask("Check in on INV-127 with Konkan Seafoods (no final notice)", "2026-12-28");
          } else if (optionId === "annoyed") {
            pushTask("Call Konkan Seafoods about INV-126 and INV-127", "2026-12-23");
          }
        } else if (reply.id === "R-18") {
          if (optionId === "promise_no_date") {
            pushTask("Ask Vardhman Auto Components for the payment date on INV-118", "2026-12-23");
          } else if (optionId === "refusal") {
            pushTask("Call Vardhman Auto Components about INV-118", "2026-12-23");
          }
        }

        const replies = state.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                state: "auto_closed" as const,
                resolution: buildResolution({
                  type: "unclear",
                  outcome: "unclear_resolved",
                  chosenOptionId: optionId,
                  chosenLabel: option.label,
                  note: `Read as “${option.label}”. ${option.consequence}`,
                }),
              }
            : r,
        );
        activity = [
          ...activity,
          nextEvent(activity, {
            actor: "meera",
            type: "reply_recorded",
            text: `Recorded ${reply.customerName}'s reply ${reply.id} as “${option.label}”.${taskNote}`,
            refs: { replyId: reply.id, invoiceNo: inv },
          }),
        ];
        set({ replies, tasks, activity });
        get().pushToast({
          kind: "success",
          message: `Recorded: ${option.label}.${taskNote}`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      sendDraft: (replyId, body) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || !reply.draft) return;
        if (hasDraftBeenSent(state.activity, replyId)) return;
        const text = (body ?? reply.draft.body).trim();
        if (!text) return;
        let activity = [
          ...state.activity,
          nextEvent(state.activity, {
            actor: "meera",
            type: "draft_sent" as unknown as ActivityEvent["type"],
            text: `Sent reply to ${reply.draft.to} — “${reply.draft.subject}”: ${text.slice(0, 180)}${text.length > 180 ? "…" : ""}`,
            refs: { replyId: reply.id, invoiceNo: reply.invoiceNos[0] },
          }),
        ];
        let replies = state.replies;
        let resolvedNote = "";
        if (reply.intent === "request" && reply.state === "needs_review") {
          replies = state.replies.map((r) =>
            r.id === replyId
              ? {
                  ...r,
                  state: "auto_closed" as const,
                  resolution: buildResolution({
                    type: "request",
                    outcome: "draft_sent",
                    note: "Draft reply sent (simulated).",
                  }),
                }
              : r,
          );
          activity = [
            ...activity,
            nextEvent(activity, {
              actor: "procwing",
              type: "reply_recorded",
              text: `Marked ${reply.id} as handled: the drafted reply was sent.`,
              refs: { replyId: reply.id, invoiceNo: reply.invoiceNos[0] },
            }),
          ];
          resolvedNote = " Request marked handled.";
        }
        set({ replies, activity });
        get().pushToast({
          kind: "success",
          message: `Draft sent (simulated). I'll watch for a reply.${resolvedNote}`,
          links: reply.invoiceNos[0] ? [{ label: `View ${reply.invoiceNos[0]}`, href: `/invoices/${reply.invoiceNos[0]}` }] : [],
        });
      },

      setDoNotEmail: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const email =
          typeof reply.reading.contactEmail === "string" ? reply.reading.contactEmail : replyContact(state, reply).email;
        let customers = state.customers;
        if (email) {
          customers = state.customers.map((c) => {
            if (c.id !== reply.customerId) return c;
            let touched = false;
            const contacts = c.contacts.map((k) => {
              if (k.email && k.email.toLowerCase() === email.toLowerCase()) {
                touched = true;
                return { ...k, flags: k.flags.includes("do_not_email") ? k.flags : [...k.flags, "do_not_email"] };
              }
              return k;
            });
            if (!touched && contacts.length > 0) {
              const idx = Math.max(0, contacts.findIndex((k) => k.role === "primary"));
              contacts[idx] = {
                ...contacts[idx],
                flags: contacts[idx].flags.includes("do_not_email")
                  ? contacts[idx].flags
                  : [...contacts[idx].flags, "do_not_email"],
              };
            }
            return { ...c, contacts };
          });
        }
        const invs = Array.isArray(reply.reading.affectedInvoices)
          ? (reply.reading.affectedInvoices as string[])
          : reply.invoiceNos;
        const replies = state.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                state: "auto_closed" as const,
                resolution: buildResolution({
                  type: "request",
                  outcome: "stop",
                  stop: "do_not_email",
                  contactEmail: email ?? undefined,
                  note: `Emails to ${email ?? "this contact"} stopped. Follow up by phone on ${invs.join(", ")}.`,
                }),
              }
            : r,
        );
        const activity = [
          ...state.activity,
          nextEvent(state.activity, {
            actor: "meera",
            type: "reply_recorded",
            text: `Stopped emails to ${email ?? reply.customerName} (${reply.id}). ${invs.join(" and ")} will be followed up by phone only.`,
            refs: { replyId: reply.id, invoiceNo: invs[0] ?? reply.invoiceNos[0] },
          }),
        ];
        set({ customers, replies, activity });
        get().pushToast({
          kind: "success",
          message: `Emails to ${email ?? "this contact"} stopped. The contact is flagged Do not email.`,
          links: [{ label: `${reply.customerName} position`, href: `/customers/${reply.customerId}` }],
        });
      },

      keepEmailing: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const email =
          typeof reply.reading.contactEmail === "string" ? reply.reading.contactEmail : replyContact(state, reply).email;
        let customers = state.customers;
        if (email) {
          customers = state.customers.map((c) => {
            if (c.id !== reply.customerId) return c;
            const contacts = c.contacts.map((k) =>
              k.email && k.email.toLowerCase() === email.toLowerCase() && k.flags.includes("do_not_email")
                ? { ...k, flags: k.flags.filter((f) => f !== "do_not_email") }
                : k,
            );
            return { ...c, contacts };
          });
        }
        const replies = state.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                state: "auto_closed" as const,
                resolution: buildResolution({
                  type: "request",
                  outcome: "stop",
                  stop: "keep_emailing",
                  contactEmail: email ?? undefined,
                  note: `Meera chose to keep emailing ${email ?? "this contact"}.`,
                }),
              }
            : r,
        );
        const activity = [
          ...state.activity,
          nextEvent(state.activity, {
            actor: "meera",
            type: "reply_recorded",
            text: `Kept emailing ${email ?? reply.customerName} (${reply.id}) — override recorded.`,
            refs: { replyId: reply.id, invoiceNo: reply.invoiceNos[0] },
          }),
        ];
        set({ customers, replies, activity });
        get().pushToast({
          kind: "info",
          message: `Override recorded. Emails to ${email ?? "this contact"} continue. Check Memory if a rule says otherwise.`,
          links: [{ label: `${reply.customerName} position`, href: `/customers/${reply.customerId}` }],
        });
      },

      updateContact: (replyId, mode = "add_contact") => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const nc = reply.reading.newContact as
          | { name: string; email: string | null; phone?: string; role: string }
          | undefined;
        const inv = reply.invoiceNos[0];

        if (reply.id === "R-29" && mode === "call_task") {
          const id = get().createTask({
            title: "Call Mr. Verma (98xxxxxx21) about payments on INV-129 — Rajdhani Electricals",
            dueOn: "2026-12-23",
            invoiceNo: inv ?? "INV-129",
            kind: "follow_up",
          });
          get().resolveReply(replyId, {
            type: "request",
            outcome: "contact_updated",
            chosenLabel: "Call task created",
            note: `Created call task ${id} for Mr. Verma (98xxxxxx21). Sequence continues to Sanjay Gupta.`,
            activityText: `Recorded ${reply.id}: created call task ${id} for Mr. Verma (Rajdhani Electricals).`,
          });
          get().pushToast({
            kind: "success",
            message: `Call task ${id} created for Mr. Verma.`,
            links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
          });
          return;
        }
        if (reply.id === "R-29" && mode === "keep") {
          get().resolveReply(replyId, {
            type: "request",
            outcome: "contact_updated",
            chosenLabel: "Kept emailing Sanjay Gupta",
            note: "Kept emailing Sanjay Gupta; no contact changed.",
            activityText: `Recorded ${reply.id}: kept emailing Sanjay Gupta on INV-129.`,
          });
          get().pushToast({
            kind: "info",
            message: "Kept emailing Sanjay Gupta. No contact changed.",
            links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
          });
          return;
        }

        let customers = state.customers;
        if (nc) {
          customers = state.customers.map((c) => {
            if (c.id !== reply.customerId) return c;
            const contacts: Contact[] = [...c.contacts];
            const idx = nc.email
              ? contacts.findIndex((k) => !!k.email && k.email.toLowerCase() === (nc.email as string).toLowerCase())
              : contacts.findIndex((k) => k.name === nc.name);
            if (idx >= 0) {
              contacts[idx] = {
                ...contacts[idx],
                name: nc.name,
                email: nc.email,
                phone: nc.phone ?? contacts[idx].phone,
                status: "active",
                flags: contacts[idx].flags.filter((f) => f !== "requested_in_reply"),
              };
            } else {
              contacts.push({
                id: `C-${reply.customerId.toUpperCase()}-${contacts.length + 1}`,
                name: nc.name,
                email: nc.email,
                phone: nc.phone ?? null,
                role: (nc.role as Contact["role"]) ?? "ap",
                status: "active",
                flags: nc.email ? [] : ["phone_only"],
                sourceReplyId: reply.id,
              });
            }
            if (reply.id === "R-15") {
              const pi = contacts.findIndex((k) => k.role === "primary");
              if (pi >= 0 && !contacts[pi].flags.includes("not_monitored")) {
                contacts[pi] = { ...contacts[pi], flags: [...contacts[pi].flags, "not_monitored"] };
              }
            }
            return { ...c, contacts };
          });
        }
        const label = nc ? `${nc.name}${nc.email ? ` <${nc.email}>` : nc.phone ? ` (${nc.phone})` : ""}` : "New contact";
        const emailNote = nc?.email
          ? `${nc.email} is now an active contact. I'll resend the last reminder there.`
          : `${nc?.name ?? "New contact"} added as a phone-only contact.`;
        const replies = state.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                state: "auto_closed" as const,
                resolution: buildResolution({
                  type: "request",
                  outcome: "contact_updated",
                  chosenLabel: nc?.email ? "Contact updated" : "Phone-only contact added",
                  contactEmail: nc?.email ?? undefined,
                  note: `${label} is now an active contact.`,
                }),
              }
            : r,
        );
        const activity = [
          ...state.activity,
          nextEvent(state.activity, {
            actor: "meera",
            type: "reply_recorded",
            text: `Updated ${reply.customerName}'s contacts from reply ${reply.id}: ${label}.`,
            refs: { replyId: reply.id, invoiceNo: inv },
          }),
        ];
        set({ customers, replies, activity });
        get().pushToast({
          kind: "success",
          message: `Contact updated. ${emailNote}`,
          links: [{ label: `${reply.customerName} position`, href: `/customers/${reply.customerId}` }],
        });
      },

      approveExtension: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const proposed =
          typeof reply.reading.proposedNewDate === "string" ? reply.reading.proposedNewDate : "2027-01-06";
        const amount = typeof reply.reading.amount === "number" ? reply.reading.amount : 0;
        const inv = reply.invoiceNos[0];
        const existing = state.promises.find(
          (p) => p.source.type === "reply" && p.source.replyId === replyId && p.promisedFor === proposed,
        );
        let promises = state.promises;
        let activity = [...state.activity];
        if (!existing && amount > 0 && inv) {
          const promise: PromiseRecord = {
            id: nextPromiseId(state.promises),
            customerId: reply.customerId,
            invoiceNos: [inv],
            amount,
            currency: "INR",
            promisedFor: proposed,
            firmness: "firm",
            status: "active",
            source: { type: "reply", replyId },
            note: `Extension approved from reply ${replyId}. Reminders paused to ${dateFull(proposed)}.`,
          };
          promises = [...state.promises, promise];
          activity = [
            ...activity,
            nextEvent(activity, {
              actor: "meera",
              type: "reply_recorded",
              text: `Approved extension on ${inv} to ${dateFull(proposed)} (${promise.id}, ${inr(amount)}). Reminders paused until then.`,
              refs: { replyId, invoiceNo: inv },
            }),
          ];
        }
        const replies = state.replies.map((r) =>
          r.id === replyId
            ? {
                ...r,
                state: "auto_closed" as const,
                resolution: buildResolution({
                  type: "request",
                  outcome: "extension_approved",
                  forDate: proposed,
                  note: `Extension approved to ${dateFull(proposed)}. Reminders pause until then; ${inr(amount)} moves out of December.`,
                }),
              }
            : r,
        );
        set({ promises, replies, activity });
        get().pushToast({
          kind: "success",
          message: `Extension approved to ${dateFull(proposed)}. Reminders pause until then; ${inr(amount)} moves out of December's outlook.`,
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      declineExtension: (replyId) => {
        const state = get();
        const reply = state.replies.find((r) => r.id === replyId);
        if (!reply || reply.state !== "needs_review") return;
        const inv = reply.invoiceNos[0];
        get().resolveReply(replyId, {
          type: "request",
          outcome: "extension_declined",
          note: "Extension declined. Reminders continue as scheduled.",
          activityText: `Declined ${reply.customerName}'s extension request (${reply.id}). Reminders continue.`,
        });
        get().pushToast({
          kind: "info",
          message: "Extension declined. Reminders continue as scheduled.",
          links: inv ? [{ label: `View ${inv}`, href: `/invoices/${inv}` }] : [],
        });
      },

      // ---- Memory actions ---------------------------------------------------

      toggleRule: (ruleId) => {
        const state = get();
        const rule = state.rules.find((r) => r.id === ruleId);
        if (!rule) return;
        const next: Rule["status"] = rule.status === "on" ? "off" : "on";
        const rules = state.rules.map((r) => (r.id === ruleId ? { ...r, status: next } : r));
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "rule_toggled" as unknown as ActivityEvent["type"],
          text: next === "off" ? `Turned off rule ${rule.id}: ${rule.statement}` : `Turned on rule ${rule.id}: ${rule.statement}`,
          refs: { ruleId: rule.id },
        });
        set({ rules, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message:
            next === "off"
              ? "Rule off. I'll go back to asking you about narrations like this."
              : `Rule ${rule.id} is on again. I'll use it when it applies.`,
          links: [{ label: "Undo", action: "undo-rule", ruleId: rule.id }],
        });
      },

      decideSuggestion: (suggestionId, optionId) => {
        const state = get();
        const sug = state.suggestions.find((s) => s.id === suggestionId);
        if (!sug) return;
        const option = sug.options.find((o) => o.id === optionId);
        const accepted = optionId !== "no";
        const suggestions = state.suggestions.filter((s) => s.id !== suggestionId);
        if (accepted) {
          const id = nextRuleId(state.rules);
          let statement: string;
          let scope: RuleScope;
          let scopeLabel: string;
          if (suggestionId === "SUG-1") {
            if (optionId === "customer") {
              statement =
                "For Trident Hardware Mart, prefer exact-amount matches over oldest-first when an amount matches open invoices to the rupee.";
              scope = { type: "customer", customerId: "trident-hardware-mart" };
              scopeLabel = "Trident only";
            } else {
              statement =
                "Try exact invoice-amount matches before oldest-first whenever an amount fits two or more invoices to the rupee.";
              scope = { type: "all" };
              scopeLabel = "All customers";
            }
          } else {
            statement =
              "Whenever a customer says an invoice is already paid, add a line to the reply draft asking for the payment date and UTR.";
            scope = { type: "all" };
            scopeLabel = "All customers";
          }
          const newRule: Rule = {
            id,
            category: suggestionId === "SUG-1" ? "payment_matching" : "replies",
            statement,
            scope,
            scopeLabel,
            status: "on",
            source: { type: "note", label: `From suggestion ${suggestionId} · 22 Dec` },
            usage: { count: 0, lastUsed: null },
            learnedOn: NOW_DATE,
            keepPrompt: false,
            consequenceNote: null,
          };
          const event = nextEvent(state.activity, {
            actor: "meera",
            type: "rule_learned",
            text: `Rule ${id} added from suggestion ${suggestionId} (${option?.label ?? optionId}): ${statement.charAt(0).toLowerCase()}${statement.slice(1)}`,
            refs: { ruleId: id, suggestionId },
          });
          set({ suggestions, rules: [newRule, ...state.rules], activity: [...state.activity, event] });
          get().pushToast({
            kind: "learned",
            message: `Got it. Rule ${id} added — ${scopeLabel.toLowerCase()}.`,
            links: [{ label: "See what I learned", href: `/memory?highlight=${id}` }],
          });
        } else {
          const event = nextEvent(state.activity, {
            actor: "meera",
            type: "suggestion_dismissed" as unknown as ActivityEvent["type"],
            text: `Dismissed suggestion ${suggestionId}: ${sug.statement}`,
            refs: { suggestionId },
          });
          set({ suggestions, activity: [...state.activity, event] });
          get().pushToast({
            kind: "info",
            message: "Dismissed. I won't ask again unless the pattern repeats.",
            links: [],
          });
        }
      },

      dismissSuggestion: (suggestionId) => {
        get().decideSuggestion(suggestionId, "no");
      },

      addRule: (input) => {
        const state = get();
        const text = input.statement.trim();
        if (!text) return "";
        const id = nextRuleId(state.rules);
        const customer =
          input.scope === "customer" && input.customerId ? state.customers.find((c) => c.id === input.customerId) : undefined;
        const rule: Rule = {
          id,
          category: input.category,
          statement: text,
          scope: customer ? { type: "customer", customerId: customer.id } : { type: "all" },
          scopeLabel: customer ? `${customer.name.split(" ")[0]} only` : "All customers",
          status: "on",
          source: { type: "note", label: "From your note on 22 Dec" },
          usage: { count: 0, lastUsed: null },
          learnedOn: NOW_DATE,
          keepPrompt: false,
          consequenceNote: null,
        };
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "rule_learned",
          text: `Rule ${id} added: ${text.charAt(0).toLowerCase()}${text.slice(1)}`,
          refs: { ruleId: id },
        });
        set({ rules: [rule, ...state.rules], activity: [...state.activity, event] });
        get().pushToast({
          kind: "learned",
          message: `Rule ${id} saved. I'll use it from now on.`,
          links: [{ label: "See what I learned", href: `/memory?highlight=${id}` }],
        });
        return id;
      },

      editRule: (ruleId, statement) => {
        const state = get();
        const rule = state.rules.find((r) => r.id === ruleId);
        const text = statement.trim();
        if (!rule || !text || text === rule.statement) return;
        const rules = state.rules.map((r) => (r.id === ruleId ? { ...r, statement: text } : r));
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "rule_edited" as unknown as ActivityEvent["type"],
          text: `Edited rule ${ruleId}: “${rule.statement}” → “${text}”`,
          refs: { ruleId },
        });
        set({ rules, activity: [...state.activity, event] });
        get().pushToast({ kind: "info", message: `Rule ${ruleId} updated.`, links: [] });
      },

      deleteRule: (ruleId) => {
        const state = get();
        const rule = state.rules.find((r) => r.id === ruleId);
        if (!rule) return;
        const rules = state.rules.filter((r) => r.id !== ruleId);
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "rule_deleted" as unknown as ActivityEvent["type"],
          text: `Deleted rule ${ruleId}: ${rule.statement}`,
          refs: { ruleId },
        });
        set({ rules, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message: `Rule ${ruleId} deleted. I'll ask you next time instead.`,
          links: [],
        });
      },

      // ---- Follow-ups: sequences and playbook ---------------------------------

      startSequences: (input) => {
        const state = get();
        if (input.steps.length === 0) return [];
        const existing = new Set(
          state.sequences.activeRuns.filter((r) => isLiveRun(r)).map((r) => r.invoiceNo),
        );
        const newRuns: SequenceRun[] = [];
        const started: string[] = [];
        const events: ActivityEvent[] = [];
        for (const invoiceNo of input.invoiceNos) {
          const inv = state.invoices.find((i) => i.invoiceNo === invoiceNo);
          if (!inv || existing.has(invoiceNo)) continue;
          const projected = projectedSends(input.startDate, input.steps);
          const first = projected[0];
          if (!first) continue;
          const awaiting = needsApproval(first);
          const run = {
            invoiceNo,
            customerId: input.customerId ?? inv.customerId,
            playbookId: input.playbookId,
            version: input.version,
            startedAt: first.sendDate,
            stepsSent: [],
            status: awaiting ? "awaiting_approval" : "on_track",
            nextStep: 1,
            nextStepName: first.name,
            nextSendDate: first.sendDate,
            ...(awaiting ? { approvalDueDate: first.sendDate } : {}),
            note: input.note ?? `Started by Meera on ${dateShort(NOW_DATE)}.`,
          } as unknown as SequenceRun;
          newRuns.push(run);
          started.push(invoiceNo);
          events.push({
            id: nextActivityId([...state.activity, ...events]),
            at: NOW_ISO,
            actor: "meera",
            type: "followup_scheduled" as unknown as ActivityEvent["type"],
            text: `Started ${input.playbookName} (v${input.version}) for ${invoiceNo} — ${first.name} ${awaiting ? "drafted, waiting for your OK" : `scheduled for ${dateShort(first.sendDate)}, 9:30 am`}.`,
            refs: { invoiceNo },
          });
        }
        if (newRuns.length === 0) return [];
        set({
          sequences: { ...state.sequences, activeRuns: [...newRuns, ...state.sequences.activeRuns] },
          activity: [...state.activity, ...events],
        });
        const firstRun = newRuns[0];
        const n = newRuns.length;
        const awaiting = runStatus(firstRun) === "awaiting_approval";
        const message = awaiting
          ? `Started for ${n} ${plural(n, "invoice")}. I'll draft the ${firstRun.nextStepName.toLowerCase()} — it won't send until you approve it.`
          : `Started for ${n} ${plural(n, "invoice")}. ${n === 1 ? `First ${firstRun.nextStepName.toLowerCase()} goes out` : "First reminders go out"} ${
              firstRun.nextSendDate === NOW_DATE ? "at 9:30 am today" : `on ${dateShort(firstRun.nextSendDate)}, 9:30 am`
            }. I'll tell you when there's a reply or a payment.`;
        get().pushToast({
          kind: "success",
          message,
          links: [
            { label: "Undo", action: "undo-sequence" as const, payload: started.join(",") },
            { label: "View Follow-ups", href: "/followups" },
          ],
        });
        return started;
      },

      cancelStartedSequences: (invoiceNos) => {
        const state = get();
        const setOf = new Set(invoiceNos);
        const activeRuns = state.sequences.activeRuns.filter(
          (r) => !(setOf.has(r.invoiceNo) && r.stepsSent.length === 0 && runStatus(r) !== "completed"),
        );
        const activity = state.activity.filter(
          (e) => !((e.type as string) === "followup_scheduled" && setOf.has(e.refs.invoiceNo ?? "")),
        );
        set({ sequences: { ...state.sequences, activeRuns }, activity });
        get().pushToast({
          kind: "info",
          message: "Cancelled. Nothing has been sent for those invoices.",
          links: [],
        });
      },

      approveFinalNotice: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || runStatus(run) !== "awaiting_approval") return;
        const custName = customerName(state, run.customerId);
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo
            ? runWithStatus(r, {
                status: "completed",
                stepsSent: [...r.stepsSent, { step: r.nextStep, name: r.nextStepName, sentAt: NOW_DATE }],
                note: `${r.nextStepName} approved by Meera and sent on ${dateShort(NOW_DATE)}.`,
              })
            : r,
        );
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "followup_sent",
          text: `Approved and sent ${run.nextStepName} for ${invoiceNo} (${custName}).`,
          refs: { invoiceNo },
        });
        set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
        get().pushToast({
          kind: "success",
          message: `${run.nextStepName} sent to ${custName} for ${invoiceNo}. I'll tell you if they reply or pay.`,
          links: [
            { label: `View ${invoiceNo}`, href: `/invoices/${invoiceNo}` },
            { label: "Undo", action: "undo-approval", payload: invoiceNo },
          ],
        });
      },

      undoFinalNotice: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || runStatus(run) !== "completed") return;
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo
            ? runWithStatus(r, {
                status: "awaiting_approval",
                stepsSent: r.stepsSent.slice(0, -1),
                note: `${r.nextStepName} drafted. Waiting for your OK since ${dateShort(r.approvalDueDate ?? r.nextSendDate)}.`,
              })
            : r,
        );
        const activity = state.activity.filter(
          (e) => !(e.actor === "meera" && e.type === "followup_sent" && e.refs.invoiceNo === invoiceNo),
        );
        set({ sequences: { ...state.sequences, activeRuns }, activity });
        get().pushToast({
          kind: "info",
          message: `Recalled. The final notice for ${invoiceNo} is waiting for your OK again.`,
          links: [],
        });
      },

      pauseRun: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || runStatus(run) !== "on_track") return;
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo ? runWithStatus(r, { status: "paused", pausedFrom: "on_track" }) : r,
        );
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "sequence_paused" as unknown as ActivityEvent["type"],
          text: `Paused the follow-up sequence for ${invoiceNo}.`,
          refs: { invoiceNo },
        });
        set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message: `Paused ${invoiceNo}. I won't send anything until you resume.`,
          links: [],
        });
      },

      resumeRun: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || runStatus(run) !== "paused") return;
        const nextDate = run.nextSendDate < NOW_DATE ? nextWorkingDay(NOW_DATE) : run.nextSendDate;
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo
            ? runWithStatus(r, { status: "on_track", nextSendDate: nextDate, pausedFrom: undefined })
            : r,
        );
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "sequence_resumed" as unknown as ActivityEvent["type"],
          text: `Resumed the follow-up sequence for ${invoiceNo}. Next step: ${run.nextStepName} on ${dateShort(nextDate)}.`,
          refs: { invoiceNo },
        });
        set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message: `Resumed ${invoiceNo}. Next step: ${run.nextStepName} on ${dateShort(nextDate)}.`,
          links: [],
        });
      },

      stopRun: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || !isLiveRun(run)) return;
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo ? runWithStatus(r, { status: "stopped", pausedFrom: undefined }) : r,
        );
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "sequence_stopped" as unknown as ActivityEvent["type"],
          text: `Stopped the follow-up sequence for ${invoiceNo}.`,
          refs: { invoiceNo },
        });
        set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
        get().pushToast({
          kind: "info",
          message: `Stopped the sequence for ${invoiceNo}. Nothing more will be sent.`,
          links: [],
        });
      },

      sendNextNow: (invoiceNo) => {
        const state = get();
        const run = state.sequences.activeRuns.find((r) => r.invoiceNo === invoiceNo);
        if (!run || runStatus(run) !== "on_track") return;
        const pb = state.playbook;
        const steps = pb.versions.find((v) => v.version === run.version)?.steps ?? pb.steps;
        const idx = run.nextStep - 1;
        const step = steps[idx];
        if (!step) return;
        if (needsApproval(step)) {
          const activeRuns = state.sequences.activeRuns.map((r) =>
            r.invoiceNo === invoiceNo
              ? runWithStatus(r, { status: "awaiting_approval", approvalDueDate: NOW_DATE, nextSendDate: NOW_DATE })
              : r,
          );
          const event = nextEvent(state.activity, {
            actor: "meera",
            type: "followup_drafted" as unknown as ActivityEvent["type"],
            text: `Drafted ${step.name} for ${invoiceNo}. Waiting for approval before sending.`,
            refs: { invoiceNo },
          });
          set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
          get().pushToast({
            kind: "info",
            message: `${step.name} drafted for ${invoiceNo}. It won't send until you approve it.`,
            links: [{ label: "View Follow-ups", href: "/followups" }],
          });
          return;
        }
        const sent = [...run.stepsSent, { step: step.step, name: step.name, sentAt: NOW_DATE }];
        const next = steps[idx + 1];
        const nextDate = next ? nextWorkingDay(addDaysIso(NOW_DATE, Math.max(1, next.day - step.day))) : null;
        const activeRuns = state.sequences.activeRuns.map((r) =>
          r.invoiceNo === invoiceNo
            ? runWithStatus(
                r,
                next
                  ? { stepsSent: sent, nextStep: next.step, nextStepName: next.name, nextSendDate: nextDate }
                  : { stepsSent: sent, status: "completed" },
              )
            : r,
        );
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "followup_sent",
          text: `Sent ${step.name.toLowerCase()} for ${invoiceNo} (sent now by Meera).`,
          refs: { invoiceNo },
        });
        set({ sequences: { ...state.sequences, activeRuns }, activity: [...state.activity, event] });
        get().pushToast({
          kind: "success",
          message: `${step.name} sent for ${invoiceNo}.${next && nextDate ? ` Next: ${next.name} on ${dateShort(nextDate)}.` : ""}`,
          links: [],
        });
      },

      savePlaybook: (input) => {
        const state = get();
        const pb = state.playbook;
        const changes = diffPlaybooks(pb.steps, input.steps);
        const version = pb.version + 1;
        const name = input.name.trim() || "Untitled playbook";
        const summary = versionSummary(changes);
        const steps: PlaybookStep[] = input.steps.map((s, i) => ({ ...s, step: i + 1 }));
        const snapshot: PlaybookUndoSnapshot = {
          playbook: clone(pb),
          activeRuns: clone(state.sequences.activeRuns),
          activityLength: state.activity.length,
        };
        const nextPlaybook: Playbook = {
          ...pb,
          name,
          tone: input.tone,
          version,
          steps,
          versions: [...pb.versions, { version, savedAt: NOW_ISO, savedBy: "Meera", summary, steps: clone(steps) }],
        };
        let activeRuns = state.sequences.activeRuns;
        if (input.choice === "active") {
          activeRuns = activeRuns.map((r) => {
            if (!isLiveRun(r) || runStatus(r) === "paused") return r;
            return runWithStatus(shiftRunForDraft(r, pb, steps), { version });
          });
        }
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "playbook_updated" as unknown as ActivityEvent["type"],
          text: `Saved ${name} v${version}: ${summary}. ${
            input.choice === "active"
              ? "Active sequences moved to the new version."
              : `Future steps only; active sequences finish on v${pb.version}.`
          }`,
          refs: {},
        });
        set({
          playbook: nextPlaybook,
          sequences: { ...state.sequences, activeRuns },
          activity: [...state.activity, event],
          lastPlaybookSave: snapshot,
        });
        get().pushToast({
          kind: "success",
          message: `Saved ${name} v${version}. ${
            input.choice === "active"
              ? `Active sequences moved to v${version}.`
              : `New follow-ups use v${version}; active sequences finish on v${pb.version}.`
          }`,
          links: [{ label: "Undo", action: "undo-playbook" as const }],
        });
        return version;
      },

      savePlaybookCopy: ({ baseId, name, tone, steps }) => {
        const state = get();
        const base = state.playbook;
        const copies = state.playbookCopies ?? [];
        let n = copies.length + 1;
        let id = `${baseId}-copy-${n}`;
        while (copies.some((c) => c.id === id)) {
          n += 1;
          id = `${baseId}-copy-${n}`;
        }
        const cleanName = name.trim() || `${base.name} copy`;
        const cleanSteps: PlaybookStep[] = steps.map((s, i) => ({ ...s, step: i + 1 }));
        const copy: Playbook = {
          ...clone(base),
          id,
          name: cleanName === base.name ? `${base.name} copy` : cleanName,
          isDefault: false,
          version: 1,
          tone,
          steps: cleanSteps,
          versions: [
            {
              version: 1,
              savedAt: NOW_ISO,
              savedBy: "Meera",
              summary: `New playbook from ${base.name} v${base.version}`,
              steps: clone(cleanSteps),
            },
          ],
          usage: { activeRuns: 0, onTrack: 0, awaitingApproval: 0, pausedRuns: 0, stoppedRuns: 0 },
        };
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "playbook_updated" as unknown as ActivityEvent["type"],
          text: `Saved new playbook ${copy.name} (v1) from ${base.name} v${base.version}. The default is untouched.`,
          refs: {},
        });
        set({ playbookCopies: [...copies, copy], activity: [...state.activity, event] });
        get().pushToast({
          kind: "success",
          message: `Saved as ${copy.name}. ${base.name} v${base.version} is untouched.`,
          links: [],
        });
        return id;
      },

      updatePlaybookCopy: (id, input) => {
        const state = get();
        const copies = state.playbookCopies ?? [];
        const copy = copies.find((c) => c.id === id);
        if (!copy) return 0;
        const version = copy.version + 1;
        const name = input.name.trim() || copy.name;
        const steps: PlaybookStep[] = input.steps.map((s, i) => ({ ...s, step: i + 1 }));
        const changes = diffPlaybooks(copy.steps, steps);
        const summary = versionSummary(changes);
        const next: Playbook = {
          ...copy,
          name,
          tone: input.tone,
          version,
          steps,
          versions: [...copy.versions, { version, savedAt: NOW_ISO, savedBy: "Meera", summary, steps: clone(steps) }],
        };
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "playbook_updated" as unknown as ActivityEvent["type"],
          text: `Saved ${name} v${version}: ${summary}.`,
          refs: {},
        });
        set({
          playbookCopies: copies.map((c) => (c.id === id ? next : c)),
          activity: [...state.activity, event],
        });
        get().pushToast({ kind: "success", message: `Saved ${name} v${version}.`, links: [] });
        return version;
      },

      undoPlaybookSave: () => {
        const state = get();
        const snap = state.lastPlaybookSave;
        if (!snap) return;
        set({
          playbook: snap.playbook,
          sequences: { ...state.sequences, activeRuns: snap.activeRuns },
          activity: state.activity.slice(0, snap.activityLength),
          lastPlaybookSave: null,
        });
        get().pushToast({
          kind: "info",
          message: `Undone. Back to ${snap.playbook.name} v${snap.playbook.version}.`,
          links: [],
        });
      },

      restorePlaybookVersion: (version) => {
        const state = get();
        const pb = state.playbook;
        const old = pb.versions.find((v) => v.version === version);
        if (!old || version === pb.version) return;
        const newVersion = pb.version + 1;
        const summary = `Restored wording and timing from v${version}`;
        const steps: PlaybookStep[] = clone(old.steps).map((s, i) => ({ ...s, step: i + 1 }));
        const snapshot: PlaybookUndoSnapshot = {
          playbook: clone(pb),
          activeRuns: clone(state.sequences.activeRuns),
          activityLength: state.activity.length,
        };
        const event = nextEvent(state.activity, {
          actor: "meera",
          type: "playbook_updated" as unknown as ActivityEvent["type"],
          text: `Saved ${pb.name} v${newVersion}: ${summary}. Active sequences finish on v${pb.version}.`,
          refs: {},
        });
        set({
          playbook: {
            ...pb,
            version: newVersion,
            tone: old.steps[0]?.tone ?? pb.tone,
            steps,
            versions: [...pb.versions, { version: newVersion, savedAt: NOW_ISO, savedBy: "Meera", summary, steps: clone(steps) }],
          },
          activity: [...state.activity, event],
          lastPlaybookSave: snapshot,
        });
        get().pushToast({
          kind: "success",
          message: `Restored v${version} as v${newVersion}. Active sequences finish on v${pb.version}.`,
          links: [{ label: "Undo", action: "undo-playbook" as const }],
        });
      },

      resetDemo: () => {
        useWorkspace.persist.clearStorage();
        set({
          ...createSeedData(),
          hydrated: true,
          toasts: [],
          ask: { open: false, query: null },
          askThread: [],
          askTrigger: null,
          lastPlaybookSave: null,
          playbookCopies: [],
        });
        get().pushToast({
          kind: "info",
          message: "Demo reset to the morning of Tue 22 Dec.",
          links: [],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 4,
      skipHydration: true,
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<WorkspaceState>;
        if (version < 2) {
          return {
            ...s,
            excluded: s.excluded ?? [],
            parked: s.parked ?? {},
            tasks: s.tasks ?? [],
            askThread: s.askThread ?? [],
          } as WorkspaceState;
        }
        if (version < 4) {
          return { ...s, askThread: s.askThread ?? [], playbookCopies: s.playbookCopies ?? [] } as WorkspaceState;
        }
        return s as WorkspaceState;
      },
      partialize: (s) => ({
        customers: s.customers,
        invoices: s.invoices,
        replies: s.replies,
        payments: s.payments,
        promises: s.promises,
        playbook: s.playbook,
        rules: s.rules,
        suggestions: s.suggestions,
        activity: s.activity,
        sequences: s.sequences,
        scenarios: s.scenarios,
        snoozed: s.snoozed,
        excluded: s.excluded,
        parked: s.parked,
        tasks: s.tasks,
        askThread: s.askThread,
        playbookCopies: s.playbookCopies,
      }),
    },
  ),
);
