/**
 * Information architecture contract for the ProcWing AR workspace prototype.
 *
 * Authored in ia.json (Phase 2) and checked against the seed, behaviour.json,
 * plan.md and docs/information-architecture.md by scripts/validate_ia.py.
 * docs/information-architecture.md is the readable twin.
 * Later phases import the typed object through ia.ts.
 *
 * The seed in ./seed/ is the data and behaviour.json is the agent behaviour
 * model; where this contract and those disagree, the seed and behaviour win.
 */

// ---------------------------------------------------------------------------
// meta
// ---------------------------------------------------------------------------

export interface IAMeta {
  version: "phase2-1.0" | string;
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
// objects and supporting objects
// ---------------------------------------------------------------------------

export type StorageKind = "stored" | "embedded" | "derived";

export interface SeedSource {
  /** File name inside prototype/src/data/seed/. */
  file: string;
  /** Root key inside the file, or "$" when the file itself is the object. */
  rootKey: string;
  /** JSON path expression, e.g. "customers[].contacts[]" or "replies[].reading". */
  path: string;
  /** Additional embedded paths for objects stored in more than one place. */
  alsoPaths?: string[];
}

export interface WorkspaceObject {
  id: string;
  name: string;
  whatItIs: string;
  /** Field names present on every seeded record of this object (or wrapper, for embedded objects). */
  keyFields: string[];
  /** For Extraction: the structured reading fields present on every reading of each reply intent. */
  keyFieldsByIntent?: Record<string, string[]>;
  /** Selector-computed fields that are not stored on the record. */
  derivedFields?: string[];
  optionalFields?: string[];
  relatedRules?: string;
  /** Routes from routes.map where this object appears. */
  livesOn: string[];
  livesOnNote?: string;
  seedSource: SeedSource;
  idField: string;
  idFieldNote?: string;
  count: number;
  distinctCount?: number;
  countNote: string;
  storage: StorageKind;
}

// ---------------------------------------------------------------------------
// shell
// ---------------------------------------------------------------------------

export type SidebarId = "today" | "replies" | "payments" | "invoices" | "followups" | "memory";

export interface SidebarDestination {
  id: SidebarId | string;
  label: string;
  icon: string;
  question: string;
  route: string;
  landingView: string;
  /** behaviour.json attention.badgeRules.sidebar id, or null when the destination has no badge. */
  badgeSourceId: string | null;
}

export type TopBarItemId = "page-title" | "ask-input" | "sync-chip" | "date-chip" | "avatar";

export interface SyncPopover {
  lastRefresh: string;
  action: string;
  refreshMs: number;
  result: string;
}

export interface TopBarItem {
  id: TopBarItemId | string;
  name: string;
  description?: string;
  placeholder?: string;
  behaviour?: string;
  text?: string;
  opens?: string;
  popover?: SyncPopover;
  linksTo?: string;
}

export interface AskConfig {
  placeholder: string;
  inputLocations: string[];
  enterBehaviour: string;
  /** id of the declared overlay that opens on Enter. */
  panel: string;
  openFullView: { label: string; to: string };
  fullViewRoute: string;
  deepLink: { example: string; note: string };
  suggestedQuestions: string[];
  urlState: string;
}

export interface SettingsItem {
  id: string;
  label: string;
  note: string;
}

export interface SettingsConfig {
  behind: string;
  isWorkDestination: boolean;
  inSidebar: boolean;
  route: string;
  menu: string;
  items: SettingsItem[];
  finalNoticeConfirmation: {
    setting: string;
    default: string;
    confirmation: string;
    seedAffectedCount: number;
  };
  componentGallery: {
    route: string;
    linkedFrom: string;
    inNavigation: boolean;
  };
}

export interface SidebarBadgeRule {
  destination: string;
  badgeSourceId: string;
  counts: string;
  seedCount: number;
  seedItems?: string[];
}

export interface BadgeRules {
  source: string;
  sidebar: SidebarBadgeRule[];
  topBarRef: string;
  rule: string;
}

export interface ShellConfig {
  sidebar: SidebarDestination[];
  topBar: TopBarItem[];
  ask: AskConfig;
  settings: SettingsConfig;
  badgeRules: BadgeRules;
}

// ---------------------------------------------------------------------------
// routes
// ---------------------------------------------------------------------------

export type RouteKind = "redirect" | "static" | "dynamic";

export interface GenerateStaticParams {
  seedFile: string;
  rootKey: string;
  idField: string;
  count: number;
  example: string;
}

export interface RouteEntry {
  path: string;
  /** File path relative to prototype/src/app/. */
  file: string;
  screen: string;
  kind: RouteKind;
  params: string[];
  redirectTo?: string;
  generateStaticParams?: GenerateStaticParams;
  notes: string;
}

export interface UnknownIdState {
  text: string;
  behaviour: string;
}

export interface QueryFlag {
  flag: "fresh" | "presenter" | string;
  query: string;
  purpose: string;
  appliesTo: string;
}

export interface UrlStateEntry {
  id: string;
  example: string;
  keys: string[];
  note: string;
}

export interface StaticExportRule {
  id: string;
  rule: string;
}

export interface RouteMap {
  base: string;
  map: RouteEntry[];
  unknownIdState: UnknownIdState;
  queryFlags: QueryFlag[];
  urlState: UrlStateEntry[];
  urlStateWrittenWith: "router.replace" | string;
  staticExportRules: StaticExportRule[];
}

// ---------------------------------------------------------------------------
// overlays
// ---------------------------------------------------------------------------

export type OverlayKind = "side-panel" | "sheet" | "toast" | "popover" | "menu" | "drawer";

export interface Overlay {
  id: string;
  kind: OverlayKind;
  name: string;
  note: string;
}

// ---------------------------------------------------------------------------
// cross-links
// ---------------------------------------------------------------------------

export type CrossLinkTargetKind = "route" | "overlay";

export interface ReverseCut {
  reason: string;
}

export interface CrossLink {
  id: string;
  /** Row number in plan.md §2.4 (1-10), or omitted for supplementary links. */
  planRow?: number;
  from: string;
  click: string;
  /** Route path (may include a query string) or overlay id. */
  to: string;
  toKind: CrossLinkTargetKind;
  toQuery?: string;
  /** Overlay shown on the way to the target (e.g. a toast). */
  viaOverlay?: string;
  carries: string;
  /** Seed/behaviour IDs cited by the link; checked by validate_ia.py. */
  seedRefs: string[];
  reverseLinkId?: string;
  reverseCut?: ReverseCut;
}

// ---------------------------------------------------------------------------
// story of the scripted day
// ---------------------------------------------------------------------------

export interface BeforeToday {
  period: string;
  summary: string;
  paymentsApplied: { count: number; total: number; items: string[] };
  followupsSent: { count: number; invoices: number; invoicesList: string[] };
  repliesStillInNeedsReview: { count: number; autoClosed: number; total: number };
  paymentsWaitingInNeedsReview: { count: number; total: number; items: string[] };
  unidentifiedCredits: { count: number; total: number; items: string[] };
  brokenPromises: { count: number; total: number; items: string[] };
  sequenceStates: {
    active: number;
    onTrack: number;
    awaitingApproval: number;
    paused: number;
    stopped: number;
    openInvoices: number;
  };
  activityEvents: number;
}

export interface YesterdayPayment {
  txnId: string;
  customer: string | null;
  amount: number;
  state: string;
}

export interface YesterdayReply {
  replyId: string;
  customer: string;
  receivedAt: string;
  intent: string;
  invoiceNo: string;
}

export interface YesterdayFollowup {
  eventId: string;
  invoiceNo: string;
  customer: string;
  step: string;
}

export interface Yesterday {
  date: string;
  weekday: string;
  summary: string;
  paymentsIn: { count: number; total: number; items: YesterdayPayment[] };
  repliesIn: { count: number; items: YesterdayReply[] };
  followupsDelivered: { count: number; items: YesterdayFollowup[] };
  rulesLearned: { count: number; items: string[]; detail: string };
  suggestionsRaised: { count: number; items: string[]; detail: string };
  promises: string;
}

export interface OutlookFigures {
  inBank: number;
  inReview: number;
  promisedBy31Dec: number;
  likelyBy31Dec: number;
  atRisk: number;
  atRiskPendingDeduction: number;
  atRiskIncludingPendingDeduction: number;
  notCustomerReceipt: number;
  januaryFirmPromises: number;
  brokenPromises: number;
  afterReviewCleared: number;
  withPromisedBalance: number;
  totalBook: number;
  outsideThisMonth: number;
}

export interface SlippedPromise {
  promiseId: string;
  customer: string;
  invoiceNo: string;
  amount: number;
  promisedFor: string;
  daysLate: number;
  note: string;
}

export interface ChangedSinceYesterdayItem {
  id: string;
  text: string;
  items: string[];
}

export interface ThisMorning {
  date: string;
  time: string;
  greeting: string;
  brief: string;
  headline: string;
  headlineTotal: number;
  headlineTotalLabel: string;
  headlineBasis: string;
  outlookCard: {
    title: string;
    headline: string;
    figures: OutlookFigures;
    headlineBridge: string;
    howWorkedOutLink: string;
  };
  slippedPromises: SlippedPromise[];
  changedSinceYesterday: ChangedSinceYesterdayItem[];
}

export interface BeforeAfter {
  before: number;
  after: number;
}

export interface TodayCountTotal {
  countBefore: number;
  countAfter: number;
  totalBefore: number;
  totalAfter: number;
}

export interface OutlookMovement {
  inBank: BeforeAfter;
  inReview: BeforeAfter;
}

/** Per-step state change; shapes vary by step and are checked by scripts/validate_ia.py. */
export interface DemoPostState {
  toast?: string;
  recordToast?: string;
  invoices?: Record<string, Record<string, unknown>>;
  today?: TodayCountTotal;
  outlook?: OutlookMovement | Record<string, { inBank: number; inReview: number }>;
  payment?: { txnId: string; stateBefore: string; stateAfter: string };
  ruleLearned?: { scope: string; source: string; statement: string; note: string };
  task?: string;
  excluded?: string[];
  unidentified?: string[];
  r3Usage?: BeforeAfter;
  upiReminder?: string;
  resolved?: string[];
  softFollowup?: { invoiceNo: string; date: string };
  deccanInstallments?: { promiseId: string; amount: number; date: string }[];
  indusConflict?: { replyId: string; txnId: string; invoiceNo: string };
  kaveriThread?: { replyIds: string[]; txnId: string; invoiceNo: string };
  playbook?: { id: string; versionBefore: number; versionAfter: number; changes: string; saveMode: string };
  affectedSequences?: { invoiceNo: string; customer: string; amount: number; oldNextSendDate: string }[];
  startedSequence?: { invoiceNo: string; customerId: string; excluded: string[]; vaguePromiseWarning: string };
  newRule?: { scope: string; source: string };
  pendingSuggestion?: string;
  toggledOff?: { ruleId: string; consequenceNote: string };
  testedRule?: { input: string; result: string; ruleId: string };
  answersAfterTridentSplit?: { tridentOutstanding: number; outlookInBank: number; outlookInReview: number };
  seededFigures?: {
    dueNextWeekFirm: number;
    openDisputesTotal: number;
    brokenPromisesTotal: number;
    outlookBridge: {
      inBank: number;
      afterReviewCleared: number;
      withPromisedBalance: number;
      outsideThisMonth: number;
    };
  };
  todayCards?: { seed: number; afterTrident: number; afterGangaAndBharatGlass: number };
  todayTotal?: { seed: number; afterTrident: number; afterGangaAndBharatGlass: number };
  handledForYou?: string;
  [key: string]: unknown;
}

export interface DemoStep {
  step: number;
  name: string;
  route: string;
  alsoRoutes?: string[];
  whatMeeraDoes: string;
  whatHappens: string;
  entities: string[];
  scenarioRefs: string[];
  postState?: DemoPostState;
}

export interface Story {
  scriptedDate: string;
  scriptedNow: string;
  beforeToday: BeforeToday;
  yesterday: Yesterday;
  thisMorning: ThisMorning;
  demoPath: DemoStep[];
}

// ---------------------------------------------------------------------------
// Today's queue in the seed state (must equal behaviour.json attention.seedStateCheck)
// ---------------------------------------------------------------------------

export interface TodayCard {
  slot: number;
  cardId: string;
  title: string;
  type: string;
  primaryAction: string;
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

export interface TodayQueue {
  date: string;
  headline: string;
  greeting?: string;
  headlineTotal: number;
  headlineTotalLabel: string;
  maxIndividualCards: number;
  decideNow: TodayCard[];
  groups: TodayGroup[];
  headlineBasis?: string;
}

// ---------------------------------------------------------------------------
// decisions
// ---------------------------------------------------------------------------

export interface IADecision {
  id: string;
  decision: string;
  why: string;
}

// ---------------------------------------------------------------------------
// root
// ---------------------------------------------------------------------------

export interface InformationArchitecture {
  meta: IAMeta;
  /** The 13 objects of plan.md §2.1, in order. */
  objects: WorkspaceObject[];
  /** Extra objects that support the 13 (currently the 2 pending suggestions). */
  supportingObjects: WorkspaceObject[];
  shell: ShellConfig;
  routes: RouteMap;
  overlays: Overlay[];
  crossLinks: CrossLink[];
  story: Story;
  todayQueue: TodayQueue;
  decisions: IADecision[];
}
