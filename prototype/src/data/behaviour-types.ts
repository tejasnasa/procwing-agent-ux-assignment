/**
 * Behaviour model contract for the ProcWing AR workspace prototype.
 *
 * Authored in behaviour.json (Phase 1) and checked against the seed by
 * scripts/validate_behaviour.py. docs/behaviour-model.md is the readable twin.
 * Later phases import the typed object through behaviour.ts.
 *
 * Everything here applies plan.md §1 to the seed in ./seed/. Where a seed value
 * needed reconciling (for example promise status `likely` or reply state
 * `auto_closed`), the seedStatusMapping in the lifecycle records the bridge.
 */

import type { Band, DeductionType, Firmness, Intent } from "./types";

/** Store action names from plan.md §5.3 that transition lists may point at. */
export type StoreAction =
  | "identifyPayment"
  | "recordPayment"
  | "markNotCustomerPayment"
  | "parkUnidentified"
  | "reversePayment"
  | "resolveReply"
  | "recordPromise"
  | "recordDispute"
  | "closeDispute"
  | "approveExtension"
  | "updateContact"
  | "setDoNotEmail"
  | "sendDraft"
  | "markAcknowledged"
  | "startSequence"
  | "pauseSequence"
  | "resumeSequence"
  | "sendNextStep"
  | "approveFinalNotice"
  | "cancelSequence"
  | "savePlaybook"
  | "restoreVersion"
  | "answerCorrection"
  | "toggleRule"
  | "editRule"
  | "deleteRule"
  | "addRule"
  | "decideSuggestion"
  | "dismissSuggestion"
  | "ask"
  | "snoozeDecision"
  | "undoLast"
  | "resetDemo"
  | "setTourStep";

// ---------------------------------------------------------------------------
// meta
// ---------------------------------------------------------------------------

export interface BehaviourMeta {
  version: string;
  phase: string;
  title: string;
  scriptedDate: string;
  scriptedNow: string;
  authoredBy: string;
  humanDoc: string;
  checkedBy: string;
  note: string;
}

// ---------------------------------------------------------------------------
// autonomy
// ---------------------------------------------------------------------------

export type AutonomyDefault = "act_and_tell" | "ask_first";

export interface AutonomySeedExamples {
  /** Seed IDs showing the default, routine path. Empty when the job is always ask-first. */
  autoHandled: string[];
  /** Seed IDs showing when the job escalates to Meera. */
  escalated: string[];
}

export interface AutonomyJob {
  id: string;
  job: string;
  default: AutonomyDefault;
  /** Present when the row has two halves (for example hold now, ask before changing master data). */
  defaultNote?: string;
  meeraSees: string;
  escalatesWhen: string | string[];
  seedExamples: AutonomySeedExamples;
  seedNote?: string;
}

// ---------------------------------------------------------------------------
// bands and conflict rule
// ---------------------------------------------------------------------------

export type BandAccent = "green" | "amber" | "violet";

export interface ConfidenceBand {
  id: Band;
  name: string;
  voice: string;
  looks: string;
  meeraCan: string;
  /** Phase 3 maps this to a colour token. */
  accent: BandAccent;
  /** Seed records in this band, by object type. Checked by validate_behaviour.py. */
  seed: { replies: number; payments: number };
}

export interface ConflictRule {
  tag: string;
  accent: "red";
  forcedBand: "call";
  rule: string;
  seedCounts: { replies: number; payments: number };
  examples: { replies: string[]; payments: string[] };
  exampleNotes: string[];
}

// ---------------------------------------------------------------------------
// voice (pinned copy rules for Phase 4 and Phase 6)
// ---------------------------------------------------------------------------

export interface VoicePrinciple {
  id: string;
  rule: string;
  bad: string;
  good: string;
}

export interface VoiceGlossaryEntry {
  term: string;
  meaning: string;
  /** Reply that contains the phrase. */
  seedRef: string;
  note: string;
}

export interface VoiceModel {
  audience: string;
  principles: VoicePrinciple[];
  formatting: {
    dates: string[];
    numbers: string[];
    currencyNote: string;
  };
  glossary: VoiceGlossaryEntry[];
}

// ---------------------------------------------------------------------------
// pause reasons
// ---------------------------------------------------------------------------

export interface PauseExample {
  invoiceNo: string;
  /** Reply, payment, promise or rule ID that caused the hold. */
  ref?: string;
  note: string;
}

export interface PauseReason {
  id: string;
  label: string;
  trigger: string;
  resumes: string;
  autoResume: boolean;
  needsMeera: boolean;
  /**
   * Derived sequence state key from docs/data-notes.md §5.4, or null when the
   * reason does not map to a stored derived state (generic reply, payment
   * matched, auto-reply hold).
   */
  sequenceState: string | null;
  /** For the generic `reply_received` umbrella: the specific reasons that refine it. */
  refinedBy?: string[];
  seedExamples: PauseExample[];
}

// ---------------------------------------------------------------------------
// lifecycles
// ---------------------------------------------------------------------------

export interface LifecycleState {
  id: string;
  label: string;
  terminal?: boolean;
}

export interface LifecycleTransition {
  id: string;
  from: string;
  event: string;
  guard: string;
  to: string;
  effects: string[];
  /** Store action that performs the transition, or null for agent/clock-driven steps. */
  storeAction: StoreAction | null;
  /** Reply lifecycle only: the resolution recorded when a reply reaches `resolved`. */
  resolution?: string;
}

export interface Lifecycle {
  label: string;
  description: string;
  initial: string;
  states: LifecycleState[];
  transitions: LifecycleTransition[];
}

/** Seed-status bridges: seed field -> lifecycle state, with counts checked against the seed. */
export interface SeedStatusMapping {
  field: string;
  map: Record<string, string>;
  resolutionMap?: Record<string, string>;
  reasonMap?: Record<string, string>;
  qualifiers?: Record<string, { firmness: Firmness; displayLabel: string; outlookBucket: string | null }>;
  derivedStateMap?: Record<string, { sequenceState: string; pauseReasonId: string }>;
  counts: Record<string, number>;
  notes: string[];
}

// ---- invoice --------------------------------------------------------------

export type InvoiceStatus = "unpaid" | "part_paid" | "paid" | "paid_with_deduction";

export interface InvoiceFlag {
  id: string;
  label: string;
  derivation: string;
  seedInvoices: string[];
}

export interface InvoicePostReviewExample {
  invoiceNo: string;
  statusAfterRecommendedApplied: InvoiceStatus;
  note: string;
}

export interface InvoiceLifecycle extends Lifecycle {
  statusDerivation: { status: InvoiceStatus; rule: string }[];
  derivationNote: string;
  seedStatusCounts: Record<InvoiceStatus, number>;
  postReviewExamples: InvoicePostReviewExample[];
  flags: InvoiceFlag[];
  flagNote: string;
}

// ---- reply ----------------------------------------------------------------

export type ReplyResolutionKind =
  | "promise"
  | "dispute"
  | "claim"
  | "request"
  | "acknowledgement"
  | "unclear"
  | "not_a_human_reply"
  | "superseded"
  | "closed_by_match";

export interface ReplyIntentMapping {
  intent: Intent;
  label: string;
  resolution: ReplyResolutionKind;
  notAHumanReply: boolean;
}

export interface ReplyLifecycle extends Lifecycle {
  resolutionKinds: ReplyResolutionKind[];
  intents: ReplyIntentMapping[];
  seedStatusMapping: SeedStatusMapping;
}

// ---- payment --------------------------------------------------------------

export type PaymentLifecycleState = "new" | "proposed" | "needs_review" | "applied" | "unidentified" | "excluded";

export interface PaymentLifecycle extends Lifecycle {
  seedStatusMapping: SeedStatusMapping;
}

// ---- promise --------------------------------------------------------------

export type PromiseLifecycleState =
  | "active"
  | "received"
  | "partly_kept"
  | "kept"
  | "kept_early"
  | "kept_late"
  | "broken"
  | "superseded"
  | "cancelled";

export interface PromiseFirmnessRule {
  id: Firmness;
  label: string;
  outlookTreatment: string;
}

export interface PromiseLifecycle extends Lifecycle {
  firmness: PromiseFirmnessRule[];
  outcomeRules: { keptEarly: string; kept: string; keptLate: string; broken: string };
  seedStatusMapping: SeedStatusMapping;
}

// ---- sequence run ---------------------------------------------------------

export type SequenceRunState = "not_started" | "on_track" | "awaiting_approval" | "paused" | "stopped" | "completed" | "cancelled";

export interface SequenceRunLifecycle extends Lifecycle {
  seedStatusMapping: SeedStatusMapping;
}

// ---------------------------------------------------------------------------
// outlook
// ---------------------------------------------------------------------------

export type OutlookBucketId =
  | "in_bank"
  | "in_review"
  | "promised_by_31_dec"
  | "likely_by_31_dec"
  | "at_risk"
  | "not_customer_receipt"
  | "january_firm_promises"
  | "broken_promises";

export interface OutlookPendingDeduction {
  label: string;
  definition: string;
  figure: number;
  count: number;
  items: string[];
  derivation: string;
}

export interface OutlookBucket {
  id: OutlookBucketId;
  label: string;
  definition: string;
  figure: number;
  count: number;
  items: string[];
  derivation: string;
  notes?: string;
  /** Only on `at_risk`: the pending credit-note deduction shown beside the open disputes. */
  pendingDeduction?: OutlookPendingDeduction;
  totalIncludingPendingDeduction?: number;
}

export interface OutlookBridge {
  inBank: number;
  afterReviewCleared: number;
  withPromisedBalance: number;
  totalBook: number;
  outsideThisMonth: number;
  headline: string;
  explanation: string;
}

export interface AllIdentifiedApplied {
  definition: string;
  cash: number;
  outstandingBeforeDeductions: number;
  deductions: number;
  deductionItems: { type: DeductionType; label: string; amount: number; invoiceNo: string }[];
  outstandingAfterDeductions: number;
  closedInvoices: number;
  partPaidInvoices: string[];
  untouchedInvoices: number;
}

export interface LikelySettledItem {
  replyId: string;
  invoiceNo: string;
  amount: number;
  txnId: string;
}

export interface OutlookExclusion {
  id: string;
  label: string;
  rule: string;
  items: (LikelySettledItem | string)[];
}

export interface OutlookDefinition {
  question: string;
  asOf: string;
  monthEnd: string;
  buckets: OutlookBucket[];
  bridge: OutlookBridge;
  allIdentifiedApplied: AllIdentifiedApplied;
  exclusions: OutlookExclusion[];
}

// ---------------------------------------------------------------------------
// attention
// ---------------------------------------------------------------------------

export interface BadgeSource {
  id: string;
  label: string;
  /** True when the badge opens decisions that block money moving. */
  blocksMoney: boolean;
  derivation: string;
  seedCount: number;
  seedItems: string[];
}

export interface SidebarBadge {
  id: string;
  destination: string;
  counts: string;
  derivation: string;
  seedCount: number;
  seedItems?: string[];
}

export interface DecideNowCard {
  slot: number;
  cardId: string;
  title: string;
  type: string;
  primaryAction: string;
  /** Whole rupees at stake, or null when the card is a judgement with no amount. */
  valueAtStake: number | null;
  refs: string[];
  invoiceNo?: string;
  invoiceValue?: number;
}

export interface TodayGroup {
  id: string;
  label: string;
  count: number;
  total?: number;
  items: string[];
}

export interface SeedStateCheck {
  date: string;
  headline: string;
  headlineTotalLabel: string;
  headlineTotal: number;
  decideNow: DecideNowCard[];
  groups: TodayGroup[];
}

export interface AttentionModel {
  maxIndividualCards: number;
  rankingFormula: string;
  rankingNote: string;
  badgeRules: {
    topBarSources: BadgeSource[];
    sidebar: SidebarBadge[];
    rules: string[];
  };
  handledLog: {
    rule: string;
    seedSummary: string;
  };
  seedStateCheck: SeedStateCheck;
}

// ---------------------------------------------------------------------------
// metrics
// ---------------------------------------------------------------------------

export interface SuccessMetric {
  id: string;
  metric: string;
  why: string;
  direction: string;
}

// ---------------------------------------------------------------------------
// root
// ---------------------------------------------------------------------------

export interface BehaviourModel {
  meta: BehaviourMeta;
  autonomy: AutonomyJob[];
  bands: ConfidenceBand[];
  conflictRule: ConflictRule;
  voice: VoiceModel;
  pauseReasons: PauseReason[];
  lifecycles: {
    invoice: InvoiceLifecycle;
    reply: ReplyLifecycle;
    payment: PaymentLifecycle;
    promise: PromiseLifecycle;
    sequenceRun: SequenceRunLifecycle;
  };
  outlook: OutlookDefinition;
  attention: AttentionModel;
  metrics: SuccessMetric[];
}
