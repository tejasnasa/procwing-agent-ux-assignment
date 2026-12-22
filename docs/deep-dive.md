# ProcWing Agent — Deep Dive

This is the preparation pack for the next round: a narrative, a timed script, the reasoning behind the main design choices, the trade-offs, and answers to the questions reviewers are most likely to ask. It describes the prototype as built in `prototype/` (see the run instructions at the bottom of the root `README.md`).

---

## 1. The submission in one screen

| What | Where |
|---|---|
| Clickable prototype (Next.js source) | `prototype/` — `npm run dev`, or serve the static export in `prototype/out/`. Hosted copy: https://procwing-agent-ux.vercel.app/today?fresh=1 |
| Plan and reasoning journals | `plan.md` |
| Data decisions, arithmetic and reconciliations | `docs/data-notes.md` (build decisions are §16) |
| Behaviour model, information architecture, design system | `docs/behaviour-model.md`, `docs/information-architecture.md`, `docs/design-system.md` |
| Component gallery (66 seeded states) | `prototype/design/gallery.html` and `/settings/components` in the app |

Everything runs on one scripted day — **Tuesday 22 December 2026, 9:30 am IST** — over 43 invoices, 20 customers, 41 replies, 24 bank credits, 23 promises, 10 learned rules and 5 active sequences.

**The three ideas the prototype argues for**

1. **Meera decides; the agent does the paperwork.** The home screen is a short decision queue, not a dashboard. Routine work — 14 follow-ups and 9 replies handled overnight — appears only as a quiet log.
2. **The agent shows its work.** Every card carries named evidence that links to its source. Confidence is three words (Clear, Needs your call, Not sure), never a percentage.
3. **Corrections are the product.** When Meera overrules the agent, the correction becomes a plain-English, narrowly scoped rule she can see, test, switch off or delete. Broad lessons wait as suggestions.

---

## 2. What to show — the nine-step demo path (12–15 minutes)

Start from a fresh reset (`/today?fresh=1`, or **Reset demo** in the avatar menu).

| # | Time | Where | Do | Numbers to say out loud |
|---|---|---|---|---|
| 0 | 0:00–1:30 | **Today** (background) | Frame Meera's morning: "6 things need you today, worth ₹6,97,470 in payments and promises." | 6 cards; 7 more payments (₹8,77,470), 3 unidentified credits (₹1,22,500), 10 disputes and requests, 3 final notices awaiting OK; handled 14 follow-ups and 9 replies. |
| 1 | 1:30–3:30 | **Today → Trident** | Open *Review split*. Step 1 Identify shows the evidence table; continue to Step 2 Allocate. Two proposals: exact match INV-133 + INV-134 (recommended) and oldest-first all to INV-132. Record the recommended split. | ₹1,67,610 = ₹35,950 (INV-133) + ₹1,31,660 (INV-134). Their email mentions all three invoices; the sum only covers two. |
| 2 | 3:30–5:00 | **Payments → Ganga, Bharat Glass** | Record Ganga's ₹40,670 with a ₹830 TDS deduction; record Bharat Glass's ₹3,85,180 with a ₹35,000 credit-note deduction *pending document* (a task is created to raise it). | ₹40,670 + ₹830 TDS = ₹41,500; ₹3,85,180 + ₹35,000 = ₹4,20,180. |
| 3 | 5:00–5:30 | **Payments › Unidentified** | Show the three credits that are not obviously customer receipts: Shree Enterprises ₹75,000, a cash deposit ₹35,000, a UPI credit ₹12,500. Mark the cash deposit as not a customer receipt (rule R3 applies). | ₹1,22,500 total; excluding one moves it out of receivables and December's outlook. |
| 4 | 5:30–7:00 | **Replies** | Konkan's "Ok" is the *Not sure* card: three ranked readings, choose "acknowledgement" and record it (a soft follow-up lands on 28 Dec for INV-127). Then Deccan (two installments), Indus (payment vs dispute conflict: close as paid in full or keep open), Kaveri (dispute thread with a same-day "Already paid" and bank credit). | P3 ₹20,000 on 25 Dec, P4 ₹18,470 on 15 Jan; TXN90024 ₹54,010 vs a ₹4,321 short-shipment claim; INV-103 ₹78,110. |
| 5 | 7:00–8:30 | **Follow-ups** | From **Ganga Fertilisers'** page, *Start follow-up*: INV-119 is excluded (already paid), INV-120 is selected with the vague-promise warning for P10 — show the projected dates (Mon 4 Jan unless overridden) and the real-value email preview, then start. For a **group**, go to **Invoices**, tick five rows (e.g. INV-106, INV-108, INV-115, INV-120, INV-142 — or the header checkbox for all matching) and open *Start follow-up (5)*: the pre-flight table shows Will start / Excluded with reason / Paused, ticking an overridable row ("Include anyway") swaps it to "Will start — override" with a one-line risk confirmation, and the summary updates; start the batch and note each invoice gets its own run under its own customer (Undo cancels the batch). Next open the **playbook editor**: move Final notice from Day 7 to Day 5, switch its tone to Firm and review the diff ("Use this wording"), watch the *What changes* panel name the three affected sequences, save v4 with **Update future steps only**. | Impact names Vardhman INV-118 ₹2,09,070, Eastern Jute INV-137 ₹2,35,980 and Bharat Glass INV-136 ₹63,890 — 2 days earlier. Active runs stay on v3. On the fresh seed every open invoice is already in a run or paused by a flag, so a fresh group start uses one or two overrides; after recording Konkan's ₹3,00,000 (TXN90019), INV-126 becomes a clean "Will start". |
| 6 | 8:30–9:30 | **Memory** | Show the rule learned from the Trident correction, the pending suggestions SUG-1/SUG-2, toggle R7 (Konkan: no final notice) to read the consequence note, and run **Test a rule** with "CCC LOGISTICS" (R5). | R7 off: "2 active Konkan sequences would become eligible for a final notice once their replies are resolved." |
| 7 | 9:30–10:30 | **Ask** | Top-bar Ask: "What's due next week?" (clarifies the ambiguity, ₹4,50,670 firm), "Show open disputes" (₹14,39,050, with ₹35,000 credit note), "What's Trident's full position?" then "How much will we collect this month?" — note the outlook reflects the payments just recorded. | Next week: Nilgiri ₹1,70,900 (31 Dec) + Mysore ₹2,79,770 (2 Jan); Ganga's ₹3,79,700 is vague. In the bank: ₹19.4L → ₹34.6L → ₹36.3L at seed; moves up after the three records. |
| 8 | 10:30–11:30 | **Back to Today** | The queue is shorter, the brief and outlook updated, the handled log longer. | 6 cards → 3 cards after the three payments are recorded. |
| 9 | 11:30–13:00 | **Reflection** | Talk through the trade-offs below and what production would need. | — |

**A note on the Trident rule.** Following the recommended exact match records no rule — the agent was right. To show the learning loop live, choose the non-recommended allocation once (oldest-first): the workspace offers to remember "For Trident, prefer exact amount matches over oldest-first", and **See what I learned** opens Memory with the new rule highlighted.

### Five-minute version

Today → Trident split (record) → Konkan "Ok" in Replies → Follow-ups playbook editor (Day 7 → Day 5, Firm tone, impact panel) → Memory toggle R7 → Ask "How much will we collect this month?".

---

## 3. Why it is designed this way

- **Decision queue instead of a dashboard.** Meera's problem is not a lack of data; it is choosing which of forty things to look at. Exception-based triage with value and urgency visible shrinks the morning to five minutes of decisions, while routine work sits in a quiet log.
- **Three confidence bands with evidence, not scores.** Percentages are uncalibrated and invite blind trust or blanket distrust. Bands change behaviour — Clear means confirm, Needs your call means choose, Not sure means interpret — and every band links to the evidence that produced it.
- **Risk-tiered autonomy.** The agent acts alone where an action is routine and reversible inside an approved playbook (reminders, follow-ups, exact-sum matching), and asks where money or relationships are at stake (final notices, partial payments, deductions, conflicts, advances).
- **Conflicts are surfaced, never averaged.** Kaveri and Indus each wrote one thing and the bank said another on the same day. The product shows both and asks one question; those are the moments Meera's judgement is worth the most.
- **Corrections are the product.** Each correction is one click, produces a plain-English rule, is scoped narrowly by default, and is visible, testable and reversible in Memory. Wider lessons wait as suggestions she approves.
- **Playbook changes show blast radius.** Editing a live playbook is like editing a running campaign. The editor names the exact customers, invoices and amounts before saving, the tone rewrite is a visible diff, and saving offers three explicit choices about who the new version applies to.
- **Ask clarifies instead of guessing.** "What's due next week?" gets a clarifying answer because every invoice is already overdue; answers cite sources, link to the underlying invoice, reply or payment, and update when the workspace changes. Unknown questions get an honest "I can only answer from what's in this workspace".
- **Indian AR specifics are first-class.** TDS, credit notes, lump-sum payments, on-account advances, cheques, UTRs, Hinglish ("kal tak") and monthly payment runs are modelled and named in the copy.

---

## 4. Trade-offs and alternatives considered

| Choice made | Alternative rejected | Why |
|---|---|---|
| Workspace-first with Ask available everywhere | Chat-first assistant | Most of Meera's work is reviewing structured things (invoices, allocations, replies). Chat is a powerful second surface, not the primary one. |
| Exception queue with grouped rows | Every agent action as a card | Prevents approval fatigue; the "Handled for you" log keeps transparency without demanding attention. |
| Words and linked evidence for confidence | Percentage scores, or no confidence at all | Honest and actionable; the band tells Meera what to do next. |
| Exact-amount match recommended when the evidence is strong | Always oldest-first (FIFO) | FIFO stays as an explicit alternative, but the reply and the exact sum are real evidence. She sees both and decides. |
| Plain-English, scoped, editable rules | Opaque model that "just learns" | A rule she can read is a rule she can correct. |
| Final notices need approval by default | Full automation | Relationship-critical; automation can be opted into later. |
| "Update future steps only" is the recommended save option | Silently updating live sequences | Existing sequences finish on the wording they started with; switching them is one explicit click away. |
| Light, warm ledger aesthetic | Generic dark SaaS or chat UI | Feels like a tool for finance work and supports dense reading. |
| Clickable code prototype | Static Figma screens | Splits, tone diffs and live Ask answers are interactive by nature. |
| Desktop-first | Mobile-first | Meera's job happens at a desk with a bank statement beside her; the layout still collapses cleanly to one column. |

---

## 5. What is real and what is simulated

- **Real in the browser:** every state change — splitting and recording payments, deductions and advances, resolving replies, auto-closing replies when a payment settles the invoice, starting a follow-up for an invoice, a customer or a ledger-selected group (with exclusions, overrides and projected dates), editing and saving the playbook, toggling/testing/teaching rules, the Ask thread and all Ask answers. State persists in `localStorage`; **Reset demo** restores the seed.
- **Seeded, not inferred:** confidence bands, reply readings, evidence tables, promise records, rule test results, and the "changed since yesterday" history. Nothing is generated by a model at runtime.
- **Simulated and labelled as such:** emails are never sent; bank sync is a simulated refresh; "Approve & send" marks a final notice sent inside the workspace. The UI says so in the reply composer, the follow-up sheet and the Ask footer.
- **Sourced from the brief:** invoices, bank transactions, replies, the playbook and `examples.xlsx`. The promise ledger, reply timestamps, learned rules, activity history and two synthetic broken promises are the documented seed layer in `docs/data-notes.md`.

---

## 6. Anticipated questions

| Question | Short answer |
|---|---|
| How does the agent know how confident it is? | Three bands map to explicit evidence patterns. In production the bands would be calibrated against Meera's override rate per band, and a band that is overridden often is treated as miscalibrated. |
| Won't Meera still face a long approval queue every morning? | The queue is capped at six cards and four grouped rows, routine work is pre-handled, and it shrinks as rules accumulate. The metrics are time in the workspace and how long decisions sit. |
| What if it learns the wrong thing? | Rules are visible with their source, scoped narrowly by default, toggleable, editable, deletable and testable. Company-wide rules wait as suggestions. |
| Why not auto-match everything? | Partial payments, TDS, credit notes, advances and conflicts change what a customer owes or what the forecast can claim. The agent applies only what is unambiguous and reversible. |
| Why doesn't the Trident card just apply the exact match? | It is a multi-invoice allocation of a large sum that contradicts the customer's own email ("all three invoices"). It is the textbook case for one-click confirmation with a recommendation. |
| Why does a fresh ledger selection show only excluded or paused invoices? | On 22 Dec at 9:30 every open invoice is already accounted for: 11 paid, 5 in an active run, 25 paused by a specific reason (payment in review, promise, dispute, out of office, …) and 2 stopped. That is honest state, not a bug: the pre-flight names each reason and lets Meera override the soft ones with one tick and a named-risk confirmation. Once she records payments, clean invoices appear — e.g. INV-126 becomes "Will start" after Konkan's ₹3,00,000 (TXN90019) is recorded. |
| Where does the data come from and what did you invent? | Invoices, replies, bank feed and playbook are the assignment files. Reply timestamps, the promise ledger, ten learned rules and the activity history are a documented seed layer (`docs/data-notes.md` §9–§12). |
| What happens when I save the playbook? | A new version is appended with a plain summary ("Final notice Day 7 → Day 5, tone Standard → Firm"). Active runs stay on v3 under the recommended option; Undo is offered in the toast; **Restore vN** appends a new version rather than rolling back. |
| Why does the impact panel say "2 days earlier" rather than a date? | The seed's run dates and day offsets do not produce one unambiguous new calendar date. The panel names the seeded due dates and the shift, and the "Also update active sequences" option actually moves each pending date. |
| How does "What's due next week?" work when everything is overdue? | The agent notices that no invoice falls due next week and clarifies: it shows what customers have promised for Mon 28 Dec–Sun 3 Jan, separating firm promises (₹4,50,670) from Ganga's vague cheque. |
| What happens when I record a payment against an open reply? | Open promises, acknowledgements and already-paid replies on the settled invoices auto-close with a note naming the bank credit; reversing the payment reopens them. A dispute reply closes automatically only when the payment carries a deduction on its invoice. |
| How would this connect to a real bank and ERP? | Out of scope for the mockup. In production: bank feed or MT940/CSV import, ERP for invoice master and posting, mailbox integration for replies. |
| What about replies on WhatsApp or phone calls? | The reply object and intent cards are channel-agnostic; a call note would create the same promise or dispute record. Call tasks already exist. |
| How do you handle multiple users or a manager's view? | Designed for one AR executive. The outlook card and Ask already serve the manager's question; formal multi-user views are roadmap. |
| What metrics would show it works? | Morning time in the workspace, decisions aging, auto-applied share, correction rate per rule, promise kept rate, forecast accuracy, override rate on "Looks clear", DSO. |
| What would you do with two more weeks? | Usability-test with practising AR executives, calibrate confidence, add more reply/rule cases, group follow-up at scale, bulk actions on the ledger, and a manager view. |

---

## 7. Known gaps (honest list)

- **Adding another customer's invoice inside the single-customer start sheet**, and editing the sending window or holidays (shown read-only in Follow-ups › Rules and Settings).
- **A second editor-only path for new playbooks.** "Save as a new playbook" creates a copy that opens in the same editor (`?copy=…`); there is no blank-playbook builder.
- **"Send next step now" on an awaiting-approval run.** Final notices are approved (or the sequence stopped) rather than sent on demand.
- **Guided tour and presenter mode.** The demo path in this document and the `?fresh=1` link stand in for them. The hosted copy (https://procwing-agent-ux.vercel.app) is a static export of `prototype/` and stores state in each visitor's browser only.

---

## 8. Demo-day checklist

- [ ] Fresh reset immediately before the session (`/today?fresh=1`), browser zoom checked, notifications silenced.
- [ ] One-page cue card: nine clicks and the numbers to quote — ₹1,67,610; ₹830 TDS; ₹35,000 credit note; ₹19.4L → ₹34.6L → ₹36.3L; ₹4,50,670; ₹14,39,050.
- [ ] Run the nine-step path once end to end on the build being shown.
- [ ] Backup: the local build (`prototype/out/`) and a short screen recording of the Trident flow and three Ask answers in case hosting or network fails.
- [ ] Each question in §6 answered once out loud.
