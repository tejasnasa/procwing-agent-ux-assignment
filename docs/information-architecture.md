# Information architecture — ProcWing AR workspace

| | |
|---|---|
| Phase | 2 — Information architecture, objects and the story of the day |
| Scripted day | Tuesday, 22 December 2026, 9:30 am IST |
| Model version | `phase2-1.0` |
| Machine-readable twin | `prototype/src/data/ia.json` (single source of truth) |
| TypeScript contract | `prototype/src/data/ia-types.ts`; `prototype/src/data/ia.ts` exports `IA` |
| Validator | `scripts/validate_ia.py` → `docs/ia-verification.md` (96 of 96 checks passed) |
| Seed | `prototype/src/data/seed/*.json` (11 files); contract `prototype/src/data/types.ts` |
| Behaviour model | `prototype/src/data/behaviour.json`; readable twin `docs/behaviour-model.md` |
| Data notes | `docs/data-notes.md` |

**What this is.** Phase 2 of `plan.md`: the fixed skeleton of the ProcWing workspace. It names the objects the product is built around, the shell Meera navigates, every route and how it is exported statically, the cross-links between screens in both directions, the story of the scripted day from 9–21 Dec to the nine-step demo path, and Today's queue exactly as it stands in the seed state on Tuesday 22 December 2026 at 9:30 am IST.

**Who it is for.** Phase 4 (screen-by-screen specification) fills in the screens named here. Phase 5 (the clickable prototype) builds the routes, shell, store slices and cross-links from this map. The Phase 8 deep dive uses §5 as the walkthrough order and §8 as the record of decisions. Every figure, ID and label below is checked against the seed, `behaviour.json`, `plan.md` and `data-notes.md` by `scripts/validate_ia.py` (see §7 and `docs/ia-verification.md`).

**Rule of precedence.** The seed in `prototype/src/data/seed/` is the data and `prototype/src/data/behaviour.json` is the agent behaviour model. Where this document or `ia.json` disagrees with them, they win.

---

## 1. Objects

Thirteen objects from `plan.md` §2.1, in order, plus one supporting object (the pending suggestion) so the 13 plan objects stay intact. `ia.json` `objects` carries the full key-field list, seed path and count note for each.

| Object | id | What it is | Seed mapping (`prototype/src/data/seed/`) | Key fields (seed-backed) | Count | Homes |
|---|---|---|---|---|---|---|
| Customer | `customer` | A company that owes money | `customers.json` → `customers[]` (`id` is the slug) | id, name, aliases, contacts; derived: total outstanding, payment behaviour, memory rules | 20 | `/today`, `/invoices`, `/customers/[slug]`, `/replies`, `/payments/[txnId]`, `/ask` |
| Contact | `contact` | A person or email address at a customer | `customers.json` → `customers[].contacts[]` | id, name, email, phone, role, status, flags, sourceReplyId | 22 | `/customers/[slug]`, `/replies`; start follow-up sheet |
| Invoice | `invoice` | A bill | `invoices.json` → `invoices[]` | invoiceNo, customerId, customerName, invoiceDate, dueDate, amount, currency, contactName, contactEmail | 43 | `/invoices`, `/invoices/[invoiceNo]`, `/replies`, `/payments/[txnId]`, `/today` |
| Playbook | `playbook` | A follow-up sequence definition | `playbook.json` → root object | id, name, isDefault, version, tone, steps, toneVariants, versions, usage | 1 | `/followups`, `/followups/playbooks/[id]` |
| Sequence run | `sequence_run` | A playbook applied to one or more invoices | `sequences.json` → `activeRuns[]` + derived states | invoiceNo, customerId, playbookId, version, startedAt, stepsSent, status, nextStep, nextStepName, nextSendDate, note | 32 | `/invoices/[invoiceNo]`, `/followups`, `/customers/[slug]` |
| Reply | `reply` | An inbound customer email | `replies.json` → `replies[]` | id, number, threadId, customerId, customerName, invoiceNos, receivedAt, subject, body, attachments, intent, intentLabel, band, conflict, state, gist, reading, resolution, draft | 41 | `/replies`, `/invoices/[invoiceNo]`, `/customers/[slug]` |
| Extraction | `extraction` | What the agent read in a reply | `replies.json` → `replies[].reading` (embedded) | intent, band, reading + intent-specific keys (`keyFieldsByIntent`) | 41 | `/replies` ("What I understood" card) |
| Promise | `promise` | A commitment to pay | `promises.json` → `promises[]` | id, customerId, invoiceNos, amount, currency, promisedFor, firmness, status, source, note | 23 | `/today`, `/ask`, `/customers/[slug]`, `/invoices/[invoiceNo]`, `/replies` |
| Payment | `payment` | A bank credit | `payments.json` → `payments[]` | txnId, date, narration, amount, currency, state, band, conflict, proposedCustomerId, proposals, evidence, alternatives, verificationNote, unidentified, ruleHint, applied | 24 | `/payments`, `/payments/[txnId]`, `/customers/[slug]`, `/today` |
| Allocation | `allocation` | A link from a payment to an invoice | `payments.json` → `payments[].proposals[].allocations[]` and `payments[].applied.allocations[]` (embedded) | invoiceNo, amount, type (`settlement` or `partial`) | 39 | `/payments/[txnId]`, `/invoices/[invoiceNo]` |
| Deduction | `deduction` | Money withheld from an invoice | `payments.json` → `payments[].proposals[].deductions[]` and `payments[].applied.deductions[]` (embedded) | type, label, amount, status, note, invoiceNo | 2 | `/payments/[txnId]`, `/invoices/[invoiceNo]` |
| Memory rule | `memory_rule` | Something the agent learned | `rules.json` → `rules[]` | id, category, statement, scope, scopeLabel, status, source, usage, learnedOn, keepPrompt, consequenceNote | 10 | `/memory`, `/followups`, `/customers/[slug]` |
| Activity event | `activity_event` | Something the agent or Meera did | `activity.json` → `events[]` | id, at, actor, type, text, refs | 32 | `/today`, `/customers/[slug]`, `/memory`, `/invoices/[invoiceNo]` |
| Pending suggestion (supporting) | `pending_suggestion` | A company-wide rule waiting for Meera's decision | `rules.json` → `suggestions[]` | id, raisedOn, statement, reason, options, impact | 2 | `/memory` |

**Counts and how they were computed.**

- **20 customers, 22 contacts, 43 invoices, 1 playbook, 41 replies, 23 promises, 24 payments, 10 rules, 32 activity events.** Contacts are 20 primary contacts plus 2 pending contacts from replies R-15 (`C-SAIRISHNA-2`) and R-29 (`C-RAJDHANI-2`). Promises are 21 from replies plus 2 synthetic call-log promises (P6, P8). Activity events are generated by `scripts/build_seed.py` and stored in `activity.json`.
- **Sequence runs: 32 open invoices = 5 seeded active runs + 27 derived states.** The 5 seeded runs in `sequences.json` are 2 on track (INV-115, INV-129) and 3 awaiting approval of the final notice (INV-118, INV-136, INV-137). The other 27 open invoices derive from the priority rule in `docs/data-notes.md` §5.4: 25 paused + 2 stopped. The 11 paid invoices have no run. 32 + 11 = 43.
- **Extractions: 41.** Exactly one `reply.reading` per reply; the record is identified by the owning reply's id. Because the structured fields depend on intent, `keyFieldsByIntent` lists the keys present on every reading of each of the 9 intents (promise 15, dispute 7, already_paid 7, request 4, acknowledgement 2, out_of_office 1, auto_reply 1, stop 2, unclear 2).
- **Allocations: 39 embedded records, 28 distinct.** 28 allocation records sit in the 27 proposals (11 in the 10 applied proposals' `proposals[0]` + 17 across the 17 review proposals; 19 `settlement`, 9 `partial`). Another 11 sit in the 10 applied records' `applied.allocations`, which mirror `proposals[0].allocations` exactly. Excluding that mirror there are 28 distinct allocation lines.
- **Deductions: 2 embedded records.** Both are in recommended proposals: TXN90004 TDS ₹830 (`approved_now`, INV-119) and TXN90020 credit note ₹35,000 (`pending_document`, INV-135). There are 0 in applied records.
- **Pending suggestions: 2.** SUG-1 (prefer exact invoice-amount matches before oldest-first, raised 21 Dec 18:05) and SUG-2 (ask for payment date and UTR on "paid" claims, raised 21 Dec 18:06). They are a supporting object so the 13 plan §2.1 objects remain intact and in order.

---

## 2. Shell

### 2.1 Sidebar

Six destinations in a left sidebar, labelled with the words Meera uses. Badge counts come from `behaviour.json` `attention.badgeRules.sidebar` and use the same query that builds each list.

| id | Label | Icon (lucide) | What it answers | Landing view | Route | Badge source |
|---|---|---|---|---|---|---|
| `today` | Today | Sun | What needs me today? | Decision queue, outlook, what changed, handled | `/today` | — |
| `replies` | Replies | Inbox | What did customers say? | Inbox filtered to Needs review | `/replies` | `sidebar_replies` (30) |
| `payments` | Payments | Banknote | Whose money is this? | Payments filtered to Needs review | `/payments` | `sidebar_payments` (11) |
| `invoices` | Invoices | FileText | What is owed, by whom, since when? | All invoices; tabs for Invoices and Customers | `/invoices` | — |
| `followups` | Follow-ups | Send | What is being chased, and how? | Active runs; tabs for Playbooks and Rules | `/followups` | — |
| `memory` | Memory | Sparkles | What has ProcWing learned? | All rules, with pending suggestions badge | `/memory` | `sidebar_memory` (2: SUG-1, SUG-2) |

### 2.2 Top bar, left to right

| Order | id | Item | Detail |
|---|---|---|---|
| 1 | `page-title` | Page title / breadcrumb | Current page title, or a breadcrumb inside a detail view such as Customers › Trident Hardware Mart |
| 2 | `ask-input` | Ask input | Placeholder: `Ask ProcWing or search… ⌘K`. Pressing Enter opens the Ask side panel (`ask-panel`) with the answer; "Open full view" goes to `/ask` |
| 3 | `sync-chip` | Sync chip | Text: `Bank feed updated 21 Dec, 11:59 pm`. Opens `sync-popover` with last refresh `21 Dec, 11:59 pm` and "Refresh now", which plays a 600 ms refresh then reports `No new transactions` |
| 4 | `date-chip` | Date chip | `Tue 22 Dec` (matches the seed date 2026-12-22) |
| 5 | `avatar` | Avatar / settings | Top-right avatar; opens `avatar-menu`, links to `/settings`. Settings are not a seventh work destination |

### 2.3 Ask ProcWing

- **Input:** persistent in the top bar on every screen, and at the sidebar foot with the same icon.
- **Enter:** opens the side panel overlay `ask-panel` with the answer (520 px overlay on wide screens, full-screen on narrow).
- **Open full view:** `/ask`; `/ask?q=outlook` deep-links the seeded "How much will we collect this month?" answer.
- **Suggested questions (7):** "What's due next week?", "Show open disputes", "Which promises are broken?", "What's Trident's full position?", "What changed since yesterday?", "What should I focus on today?", "How much will we collect this month?"

### 2.4 Settings

Settings sit behind the avatar at `/settings` — not in the sidebar (`inSidebar: false`, `isWorkDestination: false`).

| id | Item | Note |
|---|---|---|
| `autonomy-defaults` | Autonomy defaults | The autonomy rows from `plan.md` §1.1 as switches with consequence copy, including "Send final notices automatically" (off by default) |
| `sending-window` | Sending window and holidays | Weekdays Mon–Fri, 09:30–18:00 IST; holidays 25 Dec and 1 Jan; shared with Follow-ups › Rules |
| `notifications` | Notification preferences | Which events earn a sidebar badge and the digest time |
| `reset-demo` | Reset demo to the start of 22 Dec | Confirm first; clears `localStorage` key `procwing-demo-v1`, reloads the seed and returns to `/today` |
| `data-notes` | Data notes | Opens the appendix summary (`data-notes-drawer`) and the prototype disclaimer |

**Final-notice confirmation.** Turning on "Send final notices automatically" requires a confirmation that names the count of affected sequences. In the seed state 3 active sequences are awaiting approval of a final notice: INV-118, INV-136 and INV-137. The default remains ask-first.

**Component gallery.** `/settings/components` exists as a static route, linked only from Settings and never in navigation or the sidebar.

### 2.5 Badges and overlays

- **Sidebar badges:** Replies 30 (`sidebar_replies`), Payments 11 (`sidebar_payments`), Memory 2 (`sidebar_memory`). These equal the counts recomputed from the seed.
- **Top-bar badges:** a behaviour-model concern, referenced via `behaviour.json` `attention.badgeRules.topBarSources` (`payments_needing_review`, `final_notices_awaiting_approval`, `replies_not_sure`). `ia.json` does not duplicate their counts.
- **Badge rule:** every badge uses the same query that builds the destination list, so the number always matches what is inside; no vanity counters.

| Overlay id | Kind | Name | Used for |
|---|---|---|---|
| `ask-panel` | side-panel | Ask side panel | Enter in the Ask input; "Open full view" → `/ask` |
| `start-followup-sheet` | sheet | Start follow-up sheet | Invoice detail, customer page, ledger bulk bar, Follow-ups › Active |
| `nudge-draft-sheet` | sheet | Draft nudge preview | Mehta broken-promise card; "Which promises are broken?"; P6/P8 `draftNudge` |
| `record-payment-toast` | toast | Payment recorded toast | After Record payment: "View invoice", "Undo", where relevant "See what I learned" |
| `correction-toast` | toast | Rule learned toast | After a correction in the split allocator; "Edit rule", "That's not right" |
| `sync-popover` | popover | Bank sync popover | Sync chip; "Refresh now" → 600 ms → "No new transactions" |
| `avatar-menu` | menu | Avatar settings menu | Avatar; links to `/settings` |
| `data-notes-drawer` | drawer | Data notes drawer | Settings › Data notes |

---

## 3. Route map

Fourteen Next.js App Router routes, one folder per screen under `prototype/src/app/`. The `file` column is relative to `prototype/src/app/` and every file appears in the `plan.md` §5.2 project layout tree.

| Route | File | Screen | Kind | Params | Notes |
|---|---|---|---|---|---|
| `/` | `page.tsx` | Redirect to /today | redirect | — | Client-side `router.replace("/today")`; static export has no server redirects |
| `/today` | `today/page.tsx` | Today | static | — | Default landing |
| `/replies` | `replies/page.tsx` | Replies inbox | static | — | Filter and selected reply in query, e.g. `/replies?filter=needs-review&id=R-27` |
| `/payments` | `payments/page.tsx` | Payments | static | — | Tabs: Needs review, Applied, Unidentified, All; selection in query |
| `/payments/[txnId]` | `payments/[txnId]/page.tsx` | Match workspace (e.g. /payments/TXN90006) | dynamic | `txnId` | Step 1 Identify → Step 2 Allocate → Step 3 Confirm; step kept in state, not URL |
| `/invoices` | `invoices/page.tsx` | Ledger | static | — | Tabs: Invoices, Customers; filters mirror columns |
| `/invoices/[invoiceNo]` | `invoices/[invoiceNo]/page.tsx` | Invoice detail (e.g. /invoices/INV-134) | dynamic | `invoiceNo` | Timeline of replies, sequence, payments |
| `/customers/[slug]` | `customers/[slug]/page.tsx` | Customer position (e.g. /customers/trident-hardware-mart) | dynamic | `slug` | Also opens the Ask answer for "full position" |
| `/followups` | `followups/page.tsx` | Follow-ups | static | — | Tabs: Active, Playbooks, Rules |
| `/followups/playbooks/[id]` | `followups/playbooks/[id]/page.tsx` | Playbook editor (e.g. /followups/playbooks/standard-3-step) | dynamic | `id` | Steps, tone variants, impact panel, versions |
| `/memory` | `memory/page.tsx` | Memory | static | — | Tabs: All, Payment matching, Customers and contacts, Replies, Follow-ups, Suggestions, Activity |
| `/ask` | `ask/page.tsx` | Ask ProcWing, full view | static | — | Suggested prompts, conversation, rich answers; `/ask?q=outlook` deep-links a seeded answer |
| `/settings` | `settings/page.tsx` | Settings | static | — | Autonomy defaults, sending window, reset demo, data notes |
| `/settings/components` | `settings/components/page.tsx` | Component gallery | static | — | Not linked in navigation; linked only from Settings |

### 3.1 Dynamic routes and `generateStaticParams`

Each dynamic route exports `generateStaticParams()` built from the seed, so every detail page exists as a static file in the export.

| Route | Param | Seed file | Records | Example |
|---|---|---|---|---|
| `/payments/[txnId]` | `txnId` | `payments.json` (`payments`) | 24 | `TXN90006` |
| `/invoices/[invoiceNo]` | `invoiceNo` | `invoices.json` (`invoices`) | 43 | `INV-134` |
| `/customers/[slug]` | `slug` | `customers.json` (`customers`, `id` is the slug) | 20 | `trident-hardware-mart` |
| `/followups/playbooks/[id]` | `id` | `playbook.json` (root object) | 1 | `standard-3-step` |

### 3.2 Unknown IDs

A dynamic route param that is not in the seed renders a small **"not in this workspace"** state instead of throwing; the static build never fails because `generateStaticParams` lists every seed ID.

### 3.3 Query flags

| Flag | Query | Purpose | Applies to |
|---|---|---|---|
| `fresh` | `?fresh=1` | Clean demo start: clears the saved state (`localStorage` `procwing-demo-v1`) before hydrating and strips the flag with `router.replace()` | Any route |
| `presenter` | `?presenter=1` | Presenter mode: hides the demo chip and enlarges the cursor highlight if needed during the deep dive | Any route |

### 3.4 URL state

Filters, selection, the Ask question and rule highlighting live in the query string and are written with `router.replace` so the back button is not filled with filter changes. The payment workspace step is store state, not URL.

| State | Example | Keys |
|---|---|---|
| Replies filter + selected reply | `/replies?filter=needs-review&id=R-27` | `filter`, `id` |
| Payments tab + selected payment | `/payments?tab=needs-review&id=TXN90006` | `tab`, `id` |
| Invoices tab + column filter | `/invoices?tab=invoices&filter=promised` | `tab`, `filter` |
| Memory rule highlight | `/memory?highlight=R3` | `highlight` |
| Ask question | `/ask?q=outlook` | `q` |

### 3.5 Static-export rules that constrain routes

- `next.config.ts` sets `output: 'export'`, `trailingSlash: true` (so `/payments/TXN90006/` is served from `index.html` without rewrite rules) and `images: { unoptimized: true }`.
- No server-only features: no route handlers, server actions, `cookies()`, `headers()`, middleware, ISR, or redirects/rewrites in config.
- `app/page.tsx` is a tiny client component that calls `router.replace('/today')` on mount.
- Each dynamic route (`[txnId]`, `[invoiceNo]`, `[slug]`, `[id]`) exports `generateStaticParams()` from the seed, one entry per ID.
- An ID not in the seed renders the "not in this workspace" state instead of throwing.
- Any component that reads `useSearchParams()` (inbox filters, selected reply, `/ask?q=`) sits inside a `<Suspense>` boundary.
- URL state is written with `router.replace()`.
- The store persists to `localStorage` with `skipHydration: true`; `AppShell` calls `rehydrate()` once after mount and shows a skeleton shell until `hydrated` is true; `?fresh=1` clears the saved state before hydrating.
- Fonts come only from `next/font/google`; no `<link>` to `fonts.googleapis.com` and no other external request at runtime.

---

## 4. Cross-links

Nineteen cross-links: the 10 rows of `plan.md` §2.4 (`planRow` 1–10), 8 explicit reverse links forming 8 symmetric pairs, and 1 additional link for the persistent Ask input. Two of the ten plan rows carry a conscious reverse cut, plus the Ask-input link: 3 cuts in all. Every route target exists in the route map (concrete IDs resolve against the `[param]` patterns) and every overlay target is declared in §2.5.

| Cross-link id | Plan row | From | Click | To | Carries | Reverse |
|---|---|---|---|---|---|---|
| `today-card-review-split` | 1 | Today decision card (trident-split) | Review split | `/payments/TXN90006` | TXN90006 already selected; Step 2 Allocate with exact-match proposal INV-133 ₹35,950 + INV-134 ₹1,31,660 preselected | Cut: sidebar Today returns to the queue and the card disappears after recording; a card-level back link would duplicate navigation |
| `today-outlook-how-worked-out` | 2 | Today outlook card footer link | How I worked this out | `ask-panel` (query `q=outlook`) | Ask side panel with the seeded outlook answer and the same 22 Dec figures; "Open full view" → `/ask?q=outlook` | Cut: closing the overlay returns focus to the outlook card trigger; the full Ask page links onward to Payments |
| `invoice-start-followup` | 3 | Invoice detail header button | Start follow-up | `start-followup-sheet` | Invoice pre-selected; customer's open invoices listed with ineligible ones disabled and the reason on the row | `start-followup-sheet-invoice-chip` |
| `reply-understood-invoice-chip` | 4 | Reply "What I understood" card invoice chip | Invoice chip | `/invoices/INV-127` | Invoice selected; its replies, sequence and payments are on the timeline | `invoice-timeline-reply` |
| `reply-already-paid-view-bank-credit` | 5 | Reply "Already paid" card bank-match box (R-05 Patel, INV-104) | View bank credit | `/payments/TXN90002` | TXN90002 selected in the applied view with its allocation to INV-104 | `payment-applied-evidence-reply` |
| `payments-step1-continue-step2` | 6 | Payments workspace Step 1 Identify | Continue to allocation | `/payments/TXN90006` | Payment and chosen customer carried into Step 2 Allocate; step is store state, not URL | `payments-step2-back-step1` |
| `allocator-record-payment` | 7 | Split allocator Step 3 Confirm → toast after Record payment | Record payment, then "View invoice" | `/invoices/INV-133` (via `record-payment-toast`) | Records the payment and shows the toast with "View invoice" and "Undo"; "View invoice" opens INV-133 with the allocation in its paid history | `invoice-paid-history-view-payment` |
| `memory-rule-where-from` | 8 | Memory rule card overflow: "Where this came from" (example R10) | Where this came from | `/replies?filter=all&id=R-40` | Opens the reply that created the rule (R10 from R-40, 19 Dec) with the creating event highlighted | `reply-rule-learned` |
| `ask-answer-entity-row` | 9 | Any Ask answer table row or citation (example: "What's Trident's full position?" → INV-132 row) | Row or citation | `/invoices/INV-132` | Entity selected; the same pattern links customers (`/customers/trident-hardware-mart`) and payments (`/payments/TXN90006`) | `entity-ask-about-this` |
| `correction-toast-see-learned` | 10 | Toast after a correction in the split allocator (`correction-toast`) | See what I learned | `/memory?highlight=<newRuleId>` | Opens Memory with the newly learned rule highlighted for 2 s; the toast also offers "Edit rule" and "That's not right" | `memory-new-rule-where-from` |
| `start-followup-sheet-invoice-chip` | — | Start follow-up sheet invoice chip/row | Invoice chip | `/invoices/[invoiceNo]` | Invoice selected; the sheet closes | `invoice-start-followup` |
| `invoice-timeline-reply` | — | Invoice detail timeline reply event | Reply with intent badge and gist | `/replies?filter=needs-review&id=R-27` | Reply R-27 selected with its "What I understood" card open | `reply-understood-invoice-chip` |
| `payment-applied-evidence-reply` | — | Payments workspace evidence table reply citation (TXN90002 applied view) | Reply 11 Dec citation | `/replies?filter=all&id=R-05` | Reply R-05 selected with its bank-match box linking back to TXN90002 | `reply-already-paid-view-bank-credit` |
| `payments-step2-back-step1` | — | Payments workspace Step 2 Allocate footer | Back to identify | `/payments/TXN90006` | Returns to Step 1 Identify with the payment and chosen customer kept | `payments-step1-continue-step2` |
| `invoice-paid-history-view-payment` | — | Invoice detail paid history / allocation row (INV-133) | View payment | `/payments/TXN90006` | Payment TXN90006 selected in the read-only applied view | `allocator-record-payment` |
| `reply-rule-learned` | — | Reply R-40 "Rule learned" note / memory rule chip | Rule R10 | `/memory?highlight=R10` | Memory opens with R10 highlighted for 2 s | `memory-rule-where-from` |
| `entity-ask-about-this` | — | Invoice detail, customer page or payment workspace "Ask about this invoice/customer" | Ask about this invoice | `ask-panel` | Ask side panel opens with the entity as context; "Open full view" → `/ask?q=<entity>` | `ask-answer-entity-row` |
| `memory-new-rule-where-from` | — | Memory rule card for the rule just learned | Where this came from | `/payments/TXN90006` | Opens the source payment workspace with the correction event highlighted | `correction-toast-see-learned` |
| `ask-input-open-panel` | — | Ask input in the top bar on every screen, or the sidebar foot | Enter | `ask-panel` | Opens the Ask side panel with the answer; "Open full view" goes to `/ask` | Cut: closing the panel returns focus to the input on the current screen, which is always present |

**Conscious cuts.** Two `plan.md` §2.4 rows are one-way by design: the Today Trident card (row 1) and the Today outlook link (row 2), because the sidebar and the overlay close action already provide the return path. The extra persistent Ask input link is also one-way for the same reason. Every other pair is symmetric, and the reverse link is named in the table above.

**Seeded evidence behind the links.** TXN90002 is applied to INV-104 and matches R-05's UTR `HDFCN52026122104471`; R10 was created from reply R-40 (19 Dec); R-27 is on INV-127; TXN90006's recommended exact-match proposal fits INV-133 ₹35,950 + INV-134 ₹1,31,660, leaving INV-132 ₹5,84,590.

---

## 5. Story of the scripted day

Scripted clock: Tuesday 22 December 2026, 09:30 IST. Nothing in the seed is dated today — today's events are whatever Meera does.

### 5.1 Before today (9–21 Dec)

Bank credits arrived for two weeks. ProcWing chased on Standard 3-step v3, applied clear payments on its own (Act-and-tell), parked unknown credits, recorded replies and paused sequences when customers promised, disputed, went on leave or asked it to stop.

| Item | Facts (verified) |
|---|---|
| Payments applied by ProcWing | 10 · ₹19,37,160: TXN90001, TXN90002, TXN90007, TXN90008, TXN90010, TXN90011, TXN90013, TXN90015, TXN90017, TXN90021 |
| Follow-ups sent | 14 across 11 invoices: INV-108, INV-113, INV-115, INV-116, INV-118, INV-120, INV-125, INV-129, INV-131, INV-136, INV-137 |
| Replies still in Needs review | 30 of 41 (11 auto-closed by matched payments) |
| Credits waiting in Needs review | 11 · ₹15,24,940: TXN90003, TXN90004, TXN90005, TXN90006, TXN90012, TXN90014, TXN90018, TXN90019, TXN90020, TXN90022, TXN90024 |
| Unidentified credits | 3 · ₹1,22,500: TXN90009, TXN90016, TXN90023 |
| Broken promises | 2 · ₹2,59,070: P6 Mehta Logistics ₹50,000 by 15 Dec (7 days late), P8 Vardhman Auto Components ₹2,09,070 by 19 Dec (3 days late) |
| Sequence states | 5 active runs (2 on track: INV-115, INV-129; 3 awaiting approval: INV-118, INV-136, INV-137) · 25 paused · 2 stopped · 32 open invoices |
| Activity events | 32 (10 payment_applied, 14 followup_sent, 5 reply_recorded, 1 rule_learned, 2 suggestion_raised) |

### 5.2 Yesterday, Monday 21 Dec

| Item | Facts (verified) |
|---|---|
| Credits in | 3 · ₹1,44,620: TXN90022 Kaveri Steel Works ₹78,110; TXN90024 Indus Pharma Distributors ₹54,010; TXN90023 UPI ₹12,500 (unidentified) |
| Replies in | 5: R-04 Kaveri Steel "Already paid…" (09:15); R-35 Eastern Jute Mills auto-reply, ticket EJM-44817 (09:31); R-23 Indus Pharma short shipment (11:10); R-10 Mehta Logistics out of office (14:15); R-39 Annapurna Foods "Paid." for INV-141 (15:10) |
| Follow-ups delivered | 4 at 09:30: A-22 Ganga Fertilisers INV-120 follow-up; A-23 Bharat Glass INV-136 follow-up; A-24 Eastern Jute INV-137 follow-up; A-25 Mehta Logistics INV-108 reminder |
| Rules learned | 1: R3 "Cash deposits and interest credits are not customer payments." from Meera's correction at 11:05 (A-27) |
| Suggestions raised | 2: SUG-1 at 18:05 (A-31), SUG-2 at 18:06 (A-32) |
| Promises | None kept, none broken yesterday; the two broken promises are older (P6 missed 15 Dec, P8 missed 19 Dec) |

### 5.3 This morning, Tuesday 22 Dec, 09:30

**Brief.** "Good morning, Meera. 6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away."

**Headline and total.** Headline: "6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away." Total label: "6 things need you today, worth ₹6,97,470 in payments and promises" — **₹6,97,470** across the five money cards. The "9 replies" are the 9 replies received 19–21 Dec (R-40 on 19 Dec; R-08, R-25, R-33 on 20 Dec; R-04, R-35, R-23, R-10, R-39 on 21 Dec); the activity log records the 5 replies recorded on 21 Dec.

**December outlook card.** Headline: "₹19.4L in the bank so far." Bridge: ₹19.4L in the bank → ₹34.6L after clearing the 11 review payments → ₹36.3L including the Nilgiri promise. "How I worked this out" opens the Ask answer (`ask-panel` / `/ask?q=outlook`).

| Bucket | Figure | Basis |
|---|---|---|
| In the bank | ₹19,37,160 | 10 applied payments |
| In review | ₹15,24,940 | 11 payments in Needs review |
| Promised by 31 Dec | ₹1,70,900 | P12 Nilgiri balance, 31 Dec |
| Likely by 31 Dec | ₹3,79,700 | P10 Ganga cheque, week of 28 Dec |
| At risk | ₹14,04,050 | R-07, R-13, R-16, R-37 |
| At risk — pending deduction | ₹35,000 | R-33 Bharat Glass credit note; ₹14,39,050 including it |
| Not a customer receipt | ₹1,22,500 | TXN90009, TXN90016, TXN90023 |
| January firm promises | ₹18,74,770 | P4, P5, P16, P18, P23 |
| Broken promises | ₹2,59,070 | P6 (7 days late), P8 (3 days late) |
| After clearing 11 review payments | ₹34,62,100 | In the bank + In review |
| With the Nilgiri promise | ₹36,33,000 | + P12 ₹1,70,900 |
| Full book / outside this month | ₹98,88,360 / ₹62,55,360 | Book total minus the month's figure |

**Two slipped promises.** P6 Mehta Logistics ₹50,000 by 15 Dec (7 days late; Priya is out until 2 Jan) and P8 Vardhman Auto Components ₹2,09,070 by 19 Dec (3 days late; the dispute is on INV-116, not INV-118).

**Changed since yesterday.** 3 payments came in · ₹1,44,620 (TXN90022, TXN90024, TXN90023); 5 replies arrived (R-04, R-35, R-23, R-10, R-39); 4 follow-ups delivered (INV-120, INV-136, INV-137, INV-108); rule learned R3; 2 suggestions raised (SUG-1, SUG-2); 1 promise is 3 days late · Vardhman INV-118 (P8).

### 5.4 The nine-step demo path

Each step below is a `demoPath` entry in `ia.json` with its `route`, `whatMeeraDoes`, `whatHappens`, `entities`, `scenarioRefs` and (for steps 2, 3, 4, 5, 6, 7, 8, 9) a `postState`.

| Step | Name | Route | What Meera does | What happens / state change | Entities | Scenarios |
|---|---|---|---|---|---|---|
| 1 | Today | `/today` | Reads the brief, opens the top card, sees what changed since yesterday and glances at the outlook | Seed state: 6 Decide now cards worth ₹6,97,470, 4 Also waiting rows, outlook card, Changed since yesterday, Handled for you; no state change | TXN90006, TXN90020, R-33, TXN90004, R-19, TXN90024, R-23, P6, R-10, R-27, R3, SUG-1 | S1, S11 |
| 2 | Trident split | `/payments/TXN90006` | Step 1 evidence (narration "NEFT CR-KKBK0000960-TRIDENT HW MART-", reply R-32 of 12 Dec, exact amount match); Step 2 exact-match proposal INV-133 ₹35,950 + INV-134 ₹1,31,660 recommended over oldest-first INV-132; confirms on Step 3 | Toast "Got it. For Trident, I'll prefer exact amount matches over oldest-first." and "₹1,67,610 recorded. 2 invoices closed."; INV-133 and INV-134 Paid; INV-132 open ₹5,84,590 with P18 (31 Jan 2027); TXN90006 Applied; Today 6 → 5 and ₹6,97,470 → ₹5,29,860; In the bank ₹19,37,160 → ₹21,04,770; In review ₹15,24,940 → ₹13,57,330; new customer-scoped Trident rule (source TXN90006, scope Trident only) appears at the top of Memory | TXN90006, R-32, INV-133, INV-134, INV-132, P17, P18 | S1 |
| 3 | Ganga TDS and Bharat Glass credit note | `/payments/TXN90004`, `/payments/TXN90020` | Accepts the ₹830 TDS deduction so INV-119 closes in full (₹40,670 + ₹830 = ₹41,500); records Bharat Glass's ₹35,000 credit note as a deduction pending credit note | INV-119 Paid with deduction (TDS approved_now, R-19 settles P9); TDS receivable ₹830; INV-135 Paid with ₹35,000 pending_document and a task to raise the credit note by Tue 29 Dec; Ask "open disputes" shows the task; Today 5 → 3 and ₹5,29,860 → ₹1,04,010; In the bank ₹25,30,620; In review ₹9,31,480 | TXN90004, R-19, INV-119, P9, TXN90020, R-33, INV-135 | S2, S3 |
| 4 | Payments "Not sure" | `/payments` | Opens Unidentified, searches customers for "Shree Enterprises", marks the cash deposit as not a customer payment, leaves the UPI credit for later with a note | TXN90016 excluded as not a customer payment; R3 usage 1 → 2; TXN90009 and TXN90023 stay unidentified; UPI TXN90023 parked with a 29 Dec reminder; activity event appended | TXN90009, TXN90016, TXN90023, R3, R4, R5 | S12 |
| 5 | Replies | `/replies` | Opens Konkan's "Ok" (R-27), chooses "agrees to pay, no date" and sees the drafted question; then Deccan's two-installment promise (R-08), the Indus conflict (R-23, TXN90024) and the Kaveri thread (R-03, R-04, TXN90022) | R-27 resolves; soft follow-up 28 Dec on INV-127; Deccan shows P3 ₹20,000 Fri 25 Dec and P4 ₹18,470 by 15 Jan 2027; Indus banner offers "Close as paid in full" / "Keep dispute open"; Kaveri shows R-03 damaged coils, R-04 Already paid and TXN90022 ₹78,110 | R-27, INV-127, R-08, INV-107, P3, P4, R-23, TXN90024, INV-123, R-03, R-04, TXN90022, INV-103 | S5, S6, S10, S11, S16 |
| 6 | Follow-ups | `/followups/playbooks/standard-3-step` (also `/followups`, `/customers/ganga-fertilisers`) | Moves Final notice from Day 7 to Day 5, reviews the tone diff (Standard → Firm), sees the impact panel and saves v4 with "Update future steps only"; starts a follow-up for Ganga from the customer page | standard-3-step v3 → v4; 3 awaiting-approval sequences named with amounts and dates: Vardhman INV-118 ₹2,09,070 (was due 21 Dec), Eastern Jute INV-137 ₹2,35,980 and Bharat Glass INV-136 ₹63,890 (both due 24 Dec); Ganga pre-flight disables INV-119 (paid) and offers INV-120 with the vague-promise warning P10 | standard-3-step, INV-118, INV-137, INV-136, INV-120, INV-119, P10, R-20, P8, R-18, ganga-fertilisers | S2 |
| 7 | Memory | `/memory` | Sees the Trident rule just learned and the pending exact-amount suggestion (SUG-1); toggles a rule off; tests a rule with a pasted narration | New Trident rule at the top of Memory (source TXN90006, Trident only); turning R7 off shows "2 active Konkan sequences would become eligible for a final notice once their replies are resolved."; testing "CASH DEPOSIT-BRANCH 0451-" cites R3 as not a customer payment | TXN90006, R7, R3, SUG-1, SUG-2, TXN90016 | S1, S6, S12 |
| 8 | Ask ProcWing | `/ask` | Asks the seven suggested questions | Seed figures: due next week firm ₹4,50,670 (P12 ₹1,70,900 + P16 ₹2,79,770; Ganga P10 ₹3,79,700 likely; P5 ₹9,55,330 on 5 Jan); open disputes ₹14,39,050 (incl. ₹35,000 pending credit note) plus 2 probably settled (INV-103, INV-123); broken promises ₹2,59,070; Trident ₹7,52,200 → ₹5,84,590 after the split; outlook ₹19,37,160 → ₹34,62,100 → ₹36,33,000, ₹62,55,360 outside this month | TXN90006, INV-132, INV-133, INV-134, P6, P8, R-13, R-07, R-16, R-37, R-33, P12, P16, P10, P5, R3, SUG-1 | S1, S3, S4, S10, S11, S13, S14 |
| 9 | Return to Today | `/today` | Checks the shorter queue, moved outlook and updated Handled for you log | 6 → 5 → 3 cards; totals ₹6,97,470 → ₹5,29,860 → ₹1,04,010; In the bank ₹19,37,160 → ₹21,04,770 → ₹25,30,620; In review ₹15,24,940 → ₹13,57,330 → ₹9,31,480; Handled for you includes this session's actions | TXN90006, TXN90004, TXN90020, INV-133, INV-134, INV-119, INV-135 | S1, S2, S3 |

---

## 6. Today's queue seed state

Exact seed state for 22 December 2026, matching `behaviour.json` `attention.seedStateCheck`, `plan.md` §2.6 and `docs/data-notes.md` §5.5.

**Headline:** `6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away.`

**Total label:** `6 things need you today, worth ₹6,97,470 in payments and promises` — **₹6,97,470** (sum of the five money cards; slot 6 carries no value at stake). At most 6 individual decision cards (`maxIndividualCards: 6`); everything else collapses into grouped rows.

### 6.1 Decide now — 6 cards

| Slot | cardId | Title | Type | Primary action | Value at stake | Refs |
|---|---|---|---|---|---|---|
| 1 | `trident-split` | Which invoices does Trident's ₹1,67,610 cover? | Payment · split | Review split | ₹1,67,610 | TXN90006 |
| 2 | `bharat-glass-credit-note` | Bharat Glass paid ₹3,85,180 after a ₹35,000 credit note. You have no credit note on record. | Payment · deduction | Review payment | ₹3,85,180 | TXN90020, R-33 |
| 3 | `ganga-tds` | Accept ₹830 TDS deduction on Ganga Fertilisers' ₹40,670? | Payment · deduction | Review payment | ₹40,670 | TXN90004, R-19 |
| 4 | `indus-conflict` | Indus Pharma paid ₹54,010 in full after asking you to reduce INV-123 for short shipment. Close the dispute or hold it? | Conflict · reply + payment | Open reply | ₹54,010 | TXN90024, R-23 |
| 5 | `mehta-broken-promise` | Mehta Logistics promised ₹50,000 by 15 Dec. It hasn't arrived, and Priya is out until 2 Jan. | Broken promise | Review draft nudge | ₹50,000 | P6, R-10 |
| 6 | `konkan-ok` | Konkan Seafoods replied 'Ok' to our follow-up on INV-127. I'm not sure what they meant. | Reply · Not sure | Choose interpretation | — (INV-127 is ₹4,74,070) | R-27 |

### 6.2 Also waiting — 4 groups

| Group id | Label | Count | Total | Items |
|---|---|---|---|---|
| `more_payments` | 7 more payments to review · ₹8,77,470 | 7 | ₹8,77,470 | TXN90003, TXN90005, TXN90012, TXN90014, TXN90018, TXN90019, TXN90022 |
| `unidentified_credits` | 3 unidentified credits · ₹1,22,500 | 3 | ₹1,22,500 | TXN90009, TXN90016, TXN90023 |
| `disputes_and_requests` | 10 disputes and requests (7 disputes, 3 requests, including 1 extension request — Indus, INV-125) | 10 | — | R-03, R-07, R-13, R-15, R-16, R-23, R-25, R-29, R-33, R-37 |
| `final_notice_drafts` | 3 follow-up drafts awaiting your OK (final notices) | 3 | — | INV-118, INV-136, INV-137 |

---

## 7. Verification

```text
python -I -X utf8 scripts/validate_ia.py
```

Latest run: **96/96 checks passed**; the report is written to `docs/ia-verification.md`. The checker independently re-reads the seed, `behaviour.json`, `docs/data-notes.md`, `plan.md` and this document, recomputes object counts, sequence states, route counts, outlook figures, story facts and the Trident post-state, and compares them with `prototype/src/data/ia.json`.

Sections of the report: (1) IA model files and shape, (2) objects against the seed, (3) shell: sidebar, top bar, Ask, settings and badges, (4) route map and static-export rules, (5) cross-links and reverses, (6) story of the scripted day, (7) Today's queue in the seed state, (8) human doc, plan and data-notes consistency.

---

## 8. Decisions and reconciliations

### 8.1 Decisions recorded in `ia.json`

| id | Decision | Why |
|---|---|---|
| `redirect-file` | `/` is a static client redirect (`page.tsx` calling `router.replace('/today')`); no server redirects | A static Next.js export has no server runtime |
| `unknown-id-handling` | Dynamic routes list every seed ID in `generateStaticParams` and render a small "not in this workspace" state for any other ID | Unknown IDs must never fail the static build or dead-end the reviewer |
| `embedded-object-mapping` | Extraction = `replies[].reading` (id derived from the reply id); Allocation/Deduction read from `proposals[]` and `applied[]` (applied mirrors `proposals[0]`); Sequence run = 5 seeded + 27 derived = 32 open invoices; Activity event stored in `activity.json` but generated from seed events | Mirrors how the seed stores records and keeps counts recomputable |
| `allocation-count` | Allocation count 39 = 28 proposal allocations + 11 applied mirrors; 28 distinct allocation lines; deduction count 2 (0 applied) | Reports the literal embedded records while making the mirror explicit |
| `suggestion-object` | The 2 pending suggestions live in `supportingObjects`, not as a 14th plan object | Keeps the 13 plan §2.1 objects intact and in order while accounting for the Memory badge |
| `reverse-links-cut` | All 10 plan §2.4 rows represented; 8 paired with explicit reverse links; 2 conscious cuts (rows 1 and 2); 1 extra link for the persistent Ask input | Avoids duplicate navigation while keeping every path reversible or consciously cut |
| `headline-variants` | `todayQueue` stores the `behaviour.json` headline and total label verbatim; "9 replies" explained as replies received 19–21 Dec (9), while activity records 5 reply-recorded events on 21 Dec | The seed and `behaviour.json` win; plan §2.5/§4.1 and data-notes §5.5 are both represented without contradiction |
| `trident-rule-demo` | Demo step 2 follows plan §2.5 and Appendix B step 4: confirming Trident's exact-match allocation shows the learning toast and surfaces the new customer-scoped Trident rule (source TXN90006, scope Trident only); §4.6's no-rule default applies to routine confirmations | §2.5 step 7, §5.5 ("optional new rule") and Appendix B step 4 require a Trident rule for the Memory demo step |
| `playbook-demo-dates` | Demo step 6 asserts v3 → v4, the three affected awaiting-approval sequences with seeded amounts/current dates, and Day 7 → Day 5; new send dates are described as two days earlier rather than pinned to exact calendar dates | Plan §4.3 impact copy and the seed's nextSendDate/day offsets do not yield one unambiguous new date; the seed dates stay authoritative |
| `settings-location` | Settings behind the avatar at `/settings`; `/settings/components` linked only from Settings, never navigation | Plan §2.2, §2.3 and §4.9 |
| `url-state` | Filters, selection, Ask question and rule highlight written to the query string with `router.replace`; payment workspace step stays in store state | Matches plan §2.3 and §5.1 so the back button is not filled with filter changes |

### 8.2 Reconciliations applied to `plan.md` (logged in `docs/data-notes.md` §14)

- **Today's queue headline in §2.6.** §2.6 fixed the 6 cards and 4 groups but not the headline sentence or the ₹6,97,470 total fixed in `behaviour.json`. §2.6 now states the headline, total label and ₹6,97,470 total; `ia.json` `todayQueue` matches `behaviour.json` and data-notes §5.5.
- **Trident split rule in the demo path.** §2.5 step 2 showed the learning toast after confirming the recommended exact match while §4.6 says following the recommendation creates no rule; §2.5 step 7 and Appendix B step 4 expect a new Trident rule. §2.5 step 2 now states that the scripted demo records the customer-scoped Trident rule (source TXN90006, scope "Trident only") — the optional new rule in §5.5 — and §4.6's no-rule default remains for routine confirmations.
- **Memory Suggestions chip count.** Plan §4.7 said "Suggestions (1)"; the seed has two pending suggestions (SUG-1, SUG-2), matching the Memory sidebar badge of 2 and data-notes §10.2. Fixed to "Suggestions (2)".
