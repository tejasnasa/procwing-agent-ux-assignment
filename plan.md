# ProcWing Agent Experience — Design and Delivery Plan

| | |
|---|---|
| Assignment | Designing the ProcWing Agent (`README.md`) |
| Deliverable | A clickable mockup of the experience, plus a deep-dive walkthrough in the next round |
| Scripted day inside the prototype | Tuesday, 22 December 2026 |
| Plan version | 1.0 |
| Status | Ready to execute |

---

## Part I — Orientation

### 1. What is actually happening in this plan

**The short version.** This is a plan to turn a written brief into one clickable product prototype and one well-rehearsed walkthrough. We are not building software for ProcWing. We are designing the working relationship between one accounts receivable executive, Meera, and an AI agent, and then making that relationship tangible enough that a reviewer can click through a realistic day and see it work.

**What the assignment is really asking.** The brief describes Meera's job, lists what the ProcWing agent does, and names eight things the experience must cover. It also says the mockup does not need to work and any tool is fine. That sentence is the key to the whole task. When a mockup does not need to function, the reviewer is not judging code. They are judging judgment: whether we understood Meera's real problems (part payments, TDS, lump sums, "kal tak", "Ok", a cheque that may or may not be in the bank), whether we handled the agent's uncertainty honestly, whether Meera stays in control of anything that touches money or a customer relationship, and whether the screens would actually reduce her work instead of giving her a new dashboard to babysit. The "Next round" section confirms this: we have to walk through the experience and explain why we designed it this way. Every screen therefore needs a reason we can say out loud.

**What we are going to build.** A desktop-first, high-fidelity clickable web prototype called *ProcWing — Meera's workspace*. It is seeded with the assignment's own invoices, customer replies, bank transactions and follow-up playbook, plus a thin, clearly documented layer of agent-generated records (the day's reply threads, a promise ledger, and the rules the agent has already learned) so the workspace feels lived-in rather than empty. Clicking should really work: confirming a payment updates the invoice, the customer's position, Today's queue, the month's outlook and the answers the agent gives when Meera asks a question. All eight required areas are set on one scripted day, Tuesday 22 December 2026, so the reviewer experiences a single coherent morning rather than eight disconnected feature demos.

**What happens, phase by phase.** The plan moves from understanding to making to defending:

| Phase | What actually happens | Output you can show |
|---|---|---|
| 0 | We decode the data, pick the scripted day, and list the concrete situations the prototype must handle | Scenario pack (16 golden scenarios, verified numbers) |
| 1 | We decide how the agent behaves when it is sure, unsure, wrong, or contradicted | Agent behaviour model (autonomy, confidence, lifecycles) |
| 2 | We map navigation, objects, routes and the story of the day | Sitemap, route map, click path for the demo |
| 3 | We set the visual and interaction language | Design tokens and component specs |
| 4 | We write the detailed experience spec for each of the eight areas plus supporting screens | Screen-by-screen spec with states, copy and acceptance checks |
| 5 | We build the clickable prototype in a walking-skeleton order | Working web app, seeded and clickable |
| 6 | We write the content the prototype needs and the guided tour inside it | Microcopy, sample emails, demo mode |
| 7 | We test with tasks, check the numbers, fix the friction | Signed-off build and issue log |
| 8 | We package the submission and rehearse the deep-dive | README, demo script, Q&A notes, walkthrough outline |

**The idea every screen has to prove.** Three sentences carry the whole design:

1. *Meera decides, ProcWing does.* Her home screen is a short queue of decisions, not a wall of everything the agent can see.
2. *Every proposal shows its work and says how sure it is.* No bare percentages and no black-box answers: evidence chips, plain words, and a visible "not sure" state.
3. *Every correction makes ProcWing better, visibly and reversibly.* Correcting the agent is one click, what it learned appears as a plain-English rule Meera can edit or delete, and the correction shows up again in the very next interaction.

If a screen cannot be traced to one of those three ideas, it does not belong in the build.

**What we will have at the end.** A prototype that runs from a single command or a static URL and can be reset to the start of the day; a README explaining how to open it and which paths to click; a one-page data notes appendix so nobody is surprised that reply timestamps were seeded; a guided tour inside the product; and a deep-dive pack containing a 12–15 minute demo script, the rationale for each major decision, the trade-offs we rejected, and answers to the questions a reviewer is likely to ask.

**What this plan deliberately does not do.** It does not build a real AI pipeline, a backend, a bank integration, an ERP connector, login, multi-user permissions, a mobile app, or a full accounting engine for credit notes and TDS returns. Those are out of scope for a clickable mockup and are covered only as roadmap notes. It also does not try to make every pixel configurable. The prototype needs to be right on the scripted paths and graceful on the obvious adjacent ones.

**How to use this plan.** Phases run in order, and each one has a goal, the work to do, the outputs to save, and an exit checklist. Check the boxes as you go. Effort is estimated in focused hours; the schedule at the end packs them into twelve working days. A few choices are marked **Decision** with a recommended default. They are listed together in the decision log so they can be changed once, at the start, instead of drifting mid-build.

---

### 2. Scope

| In scope (must work on the scripted paths) | Out of scope (roadmap notes only) |
|---|---|
| Today brief with the decision queue, outlook and "what changed" | Real LLM, OCR or ML models |
| Starting follow-ups for an invoice, a customer or a group | Live email, WhatsApp or telephony sending |
| Playbook editor: steps, timing, tone, pausing rules, versions | Bank statement ingestion and ERP sync |
| Replies inbox with structured readings for every intent type | Actual TDS filing, credit note accounting or GST |
| Payment match workspace with evidence and confidence | Authentication, roles, multi-user approvals |
| Split allocator: part payments, TDS, credit notes, advances | Native mobile app (the layout must merely survive a narrow window) |
| Memory page with learned rules, suggestions and provenance | Dark mode (stretch goal only if time remains) |
| Ask ProcWing with rich answers for all seven question types | Real-time collaboration or notifications |
| Supporting screens: invoice detail, customer position, ledger, settings-lite | Payment gateway or customer-facing portal |

---

## Part II — Phases

### Phase 0 — Decode the brief and the data

**Goal.** Know exactly what we are designing with and for. By the end of this phase there is one canonical dataset, one scripted day, and a numbered list of situations the prototype has to get right.

**Inputs.** `README.md`, `playbook.json`, `invoices.csv`, `bank_transactions.csv`, `sample_replies.md`, `examples.xlsx`.

**Estimated effort.** 4 focused hours.

#### 0.1 Translate the brief into Meera's questions

Every requirement in the brief becomes a question Meera is asking at that moment. These questions drive the screen titles, the empty states and the acceptance checks later.

| # | Brief requirement | Meera's actual question | Phase 4 spec |
|---|---|---|---|
| 1 | Starting her day | "What needs me today, and what can I safely ignore?" | 4.1 |
| 2 | Starting follow-ups for an invoice, customer or group | "Who should I chase, with which sequence, starting when?" | 4.2 |
| 3 | Changing how follow-ups go | "How do I change the steps, timing and tone without breaking live sequences?" | 4.3 |
| 4 | Seeing what customers replied | "What did they actually say, and what should I do about it?" | 4.4 |
| 5 | Working out whose payment came into the bank | "Whose money is this, and how sure can I be?" | 4.5 |
| 6 | Splitting a payment across invoices | "How does this amount map to invoices, shortfalls and advances?" | 4.6 |
| 7 | Seeing and managing what the agent learned | "What has it learned from me, and how do I fix a wrong lesson?" | 4.7 |
| 8 | Asking the agent questions | "Can I just ask, and trust the answer enough to act on it?" | 4.8 |

#### 0.2 Inventory the source data

| Source | What it contains | Numbers that matter |
|---|---|---|
| `invoices.csv` | 43 invoices, 20 customers, one contact per customer | Total book ₹98,88,360. Due dates run 23 Oct – 10 Dec 2026, so on 22 Dec every invoice is past due. Customer sizes range from ₹78,110 (Kaveri) to ₹12,72,240 (Annapurna). |
| `playbook.json` | Three steps: Reminder (day 0), Follow-up (day 3), Final notice (day 7) | Templates use `{contact_name}`, `{invoice_no}`, `{amount_inr}`, `{due_date}`. This is the starting state of the playbook editor. |
| `sample_replies.md` | 41 customer replies across 20 customers | Covers promises, disputes, "already paid", document requests, contact changes, extension requests, out-of-office, auto-replies, wrong-address complaints and plain unclear ("Ok", "Noted."). |
| `bank_transactions.csv` | 24 credits, 9–21 Dec 2026 | Total ₹35,84,600. 10 are unambiguous and already applied (₹19,37,160), 11 need Meera's review (₹15,24,940), 3 cannot be identified (₹1,22,500). |
| `examples.xlsx` | Invoices, customer replies and bank payments sheets | The invoices and replies match the CSV and Markdown files. The bank sheet is a different extract: see decision below. |

#### 0.3 Decisions that lock the dataset

**Decision D1 — Scripted day is Tuesday, 22 December 2026.** The bank feed ends on 21 Dec and several replies refer to "today", so 22 Dec is the first morning where everything in the files is already in the past. A Tuesday also makes "next week" and "this Friday" unambiguous for the date-parsing examples. Consequence: every invoice is overdue; "payments due next week" must be answered from promises, not due dates, and that becomes a deliberate moment in Ask ProcWing (4.8).

**Decision D2 — Primary seed is `invoices.csv` + `bank_transactions.csv` + `sample_replies.md` + `playbook.json`.** The "Bank payments" sheet in `examples.xlsx` is not merged into the main feed, because it disagrees with `bank_transactions.csv` on the same events (for example, Konkan shows ₹5,95,500 there versus ₹3,00,000 on account in the CSV; Coastal shows "CCC LOGISTICS PVT LTD" on 8 Dec versus "COASTAL COLD CHAIN" on 17 Dec; the CSV has three unidentified credits the sheet does not). Mixing them would double-count money and break the ledger-integrity checks in Phase 7. Its useful edge cases (a cheque deposit for the exact amount of an invoice the customer says is not yet signed, a bank interest credit, a look-alike payer name) are kept as *patterns* and applied to the CSV's unidentified credits where they fit. A "Data notes" link in the prototype's help menu states this in one line.

**Decision D3 — Currency format.** Amounts display as `₹1,67,610` using Indian digit grouping, with lakh/crore shorthand (`₹15.2L`, `₹98.9L`) only in headlines and summaries. Source files write "Rs"; the prototype uses the rupee symbol for scannability. Dates show as `Tue 22 Dec` and, where a year matters, `2 Jan 2027`.

#### 0.4 Arithmetic we must get right

These figures are checked once here and locked into the seed. They reappear in tests (Phase 7).

| Check | Calculation | Result |
|---|---|---|
| Trident payment | INV-133 ₹35,950 + INV-134 ₹1,31,660 | ₹1,67,610 exactly. INV-132 (₹5,84,590) is not covered, although the reply says "all three invoices". |
| Sharma lump sum | INV-101 ₹75,090 + INV-102 ₹99,040 | ₹1,74,130 exactly. |
| Ganga TDS | 2% of ₹41,500 = ₹830; ₹41,500 − ₹830 | ₹40,670 received. Invoice closes in full with ₹830 booked as TDS receivable. |
| Bharat Glass net | INV-135 ₹4,20,180 − credit note ₹35,000 | ₹3,85,180 received, narration "NET OF CN". No credit note exists in the ledger yet. |
| Nilgiri part payment | ₹3,70,900 − ₹2,00,000 | ₹1,70,900 balance, promised by 31 Dec. |
| Deccan part payment | INV-107 ₹38,470 − ₹20,000 | ₹18,470 balance, promised by mid-January (15 Jan 2027). |
| Konkan on account | INV-126 ₹5,95,500 − ₹3,00,000 | ₹2,95,500 if applied oldest-first. |
| Indus short shipment | ₹54,010 ÷ 500 units = ₹108.02/unit; 460 units = ₹49,689.20 | Requested reduction ₹4,320.80, but the customer paid the full ₹54,010 on 21 Dec. |
| Shree Balaji | INV-109 + INV-110 + INV-111 | ₹9,55,330 promised for 5 Jan; ₹1,26,100 (exactly INV-110) arrived on 11 Dec. |
| Bank feed split | Applied ₹19,37,160 + review ₹15,24,940 + unidentified ₹1,22,500 | ₹35,84,600 = 24 credits. |
| Book after everything identified is applied | ₹98,88,360 − ₹34,62,100 cash, less ₹35,830 approved deductions (TDS ₹830 + CN ₹35,000) | ₹64,26,260 cash-applied outstanding; ₹63,90,430 gross invoice balance. 19 invoices closed, 4 part-paid, 20 untouched. |

#### 0.5 The sixteen golden scenarios

Every feature decision should be traceable to at least one of these. They are written from the source files; anything synthetic is marked.

| ID | Scenario | Source | Where it shows up |
|---|---|---|---|
| S1 | Trident's ₹1,67,610 covers INV-133 + INV-134 exactly, while the reply mentions all three invoices | Reply 32, TXN90006 | Today, Payments, Split allocator, Customer, Ask "Trident's position", Memory suggestion |
| S2 | Ganga paid ₹40,670 after 2% TDS on ₹41,500 | Reply 19, TXN90004 | Today, Payments, Split allocator (deduction line), Ask |
| S3 | Bharat Glass paid ₹3,85,180 "net of CN" against a ₹35,000 credit note that is not on record | Reply 33, TXN90020 | Today, Payments, Split allocator, Ask "open disputes" |
| S4 | Nilgiri paid ₹2,00,000 part against INV-121 and promised the balance by month end | Reply 21, TXN90005 | Payments, Split allocator, Ask "next week" |
| S5 | Deccan paid ₹20,000 with narration "ADVANCE"; reply says ₹20,000 this Friday against INV-107 and the rest by mid-January | Reply 8, TXN90012 | Payments, Split allocator (apply vs park as advance) |
| S6 | Konkan paid ₹3,00,000 "ON A/C"; reply on INV-126 is a conditional promise ("once our Dubai buyer pays"), and "Ok" on INV-127 | Replies 26–27, TXN90019 | Ask "broken/at-risk promises", Replies "Not sure", Split allocator |
| S7 | Highway promised ₹50,000 on 28 Dec and the balance on 10 Jan; ₹50,000 arrived on 19 Dec; separate "Unsubscribe" on INV-142 | Replies 40–41, TXN90018 | Payments, Split allocator (INV-143 vs FIFO INV-142), Replies |
| S8 | Shree Balaji promised all three invoices for 5 Jan; ₹1,26,100 arrived 11 Dec, exactly INV-110 | Reply 11, TXN90003 | Today "Also waiting", Payments conflict, Ask forecast |
| S9 | Mysore says INV-130 was settled against an October advance; no advance exists in the ledger; ₹1,03,260 arrived 17 Dec | Reply 30, TXN90014 | Payments conflict, Memory (check ledger first), Ask customer position |
| S10 | Indus asked for a short-shipment correction (500 → 460 units) and 15 more days, then paid INV-123 in full | Replies 23, 25, TXN90024 | Today conflict card, Replies extension request, Ask "open disputes" |
| S11 | Kaveri disputed damaged coils and asked for a credit note, then wrote "Already paid"; ₹78,110 arrived 21 Dec | Replies 3–4, TXN90022 | Today "changed since yesterday", Replies thread, Payments conflict |
| S12 | Three unidentified credits: "SHREE ENTERPRISES" ₹75,000, a UPI transfer of ₹12,500 from `9876543210@ybl`, and a ₹35,000 cash deposit | TXN90009, TXN90016, TXN90023 | Payments "Not sure", Ask |
| S13 | Four open disputes with distinct reasons: Coastal (temperature breach), Deccan (PO rate), Vardhman (no GRN or proof of delivery), Annapurna (freight charges) | Replies 13, 7, 16, 37 | Replies, Ask "open disputes", Today "Also waiting" |
| S14 | Annapurna wrote "Paid." for INV-141; no matching credit exists in the bank feed | Reply 39 | Replies "claimed paid, not in bank", Ask "open disputes" / "what changed" |
| S15 | Contact and channel changes: Sai Krishna's new AP email, Rajdhani's Mr. Verma, Nilgiri "stop emailing this address", Highway "Unsubscribe" | Replies 15, 29, 22, 40 | Replies, follow-up suppression, Memory |
| S16 | Language and vagueness: "Payment kal tak ho jayega", "Ok", "Noted.", "Paying this week", an auto-reply with a ticket number, "Will clear this along with the other one" | Replies 14, 27, 18, 38, 35, 2 | Replies "Not sure"/auto-reply, Ask, Memory |

#### 0.6 The synthetic layer we add on top

The source files are snapshots, not a running system. To make a day feel real, the seed adds the following. Everything here is listed in Appendix A.4 and in the prototype's data notes so it is never mistaken for source data.

1. **Reply dates and threads.** Each reply gets a received timestamp between 8 and 21 Dec 2026, chosen so the story is consistent: Patel's UTR reply arrives 11 Dec (a day after the 10 Dec credit); Trident's reply arrives 12 Dec, the same day as the credit, which is why it has waited ten days for a decision; Kaveri's "Already paid" arrives 20 Dec, a day before the credit.
2. **Promise ledger.** Extracted promises with amounts, dates, status and reliability. It includes two broken promises that the sample replies alone do not contain: Mehta Logistics (₹50,000 by 15 Dec, logged from a 4 Dec call with Priya before she went out of office) and Vardhman Auto INV-118 (₹2,09,070 by 19 Dec, logged from an 8 Dec call with Gurpreet, followed by his "Noted." reply on 15 Dec). Without these, "broken promises" and the nudge-drafting flow have nothing to demonstrate.
3. **Agent history.** A record of what ProcWing did between 9 and 21 Dec: sequences sent, replies recorded, the ten payments it applied, two rules it proposed.
4. **Learned rules.** Ten memory rules (listed in Appendix A.5), each with a source, usage count and status.
5. **Attachments.** A placeholder screenshot on Coastal's reply and a placeholder invoice PDF used by the "resend invoice" action and the playbook preview.

#### 0.7 Outputs and exit checklist

- [x] `docs/data-notes.md` written (dataset choice, arithmetic, synthetic layer, reply and payment tables from Appendix A)
- [x] Seed data structure agreed and built: `prototype/src/data/types.ts` plus 11 JSON files in `prototype/src/data/seed/`, generated by `scripts/build_seed.py`
- [x] Scripted-day storyline agreed: what happened 9–21 Dec, what is new on 22 Dec
- [x] Every one of the 16 scenarios has a named home in the prototype (`seed/scenarios.json`)
- [x] No figure in the plan or seed contradicts the source files: 77 of 77 checks pass in `docs/phase0-verification.md`

---

### Phase 1 — Agent behaviour model and product principles

**Goal.** Decide once how the agent behaves, so the eight areas feel like one product. Most of this phase goes into tables that later become component props and copy rules.

**Estimated effort.** 4 focused hours.

#### 1.1 Autonomy: what ProcWing may do without asking

Meera should never approve routine work one item at a time, and never discover after the fact that the agent wrote off money. The dividing line is *reversibility and relationship risk*, not how confident the agent feels. The default is "act and tell" for routine steps inside an approved playbook, and "ask first" for anything that changes what a customer owes, who is contacted, or how firmly.

| Job | Default | What Meera sees | Escalates to "ask first" when |
|---|---|---|---|
| Send Reminder (day 0) and Follow-up (day 3) from an approved playbook | Act and tell | A line in Today's "Handled for you" log, and the sequence timeline on the invoice | The invoice has any pause flag (dispute, active promise, payment claimed or matched, OOO, do-not-contact); the customer is new; the playbook was edited today and active runs were updated |
| Send Final notice (day 7) | Ask first | A decision card with the rendered email and one-line reason | Never auto-sends unless Meera turns on "Send final notices automatically" in settings. Turning it on requires a confirmation that names the count of affected sequences. |
| Send an invoice copy or delivery challan in response to a request | Act and tell | Logged on the reply and invoice | Any other attachment, or a revised invoice (always requires Meera because it changes the amount) |
| Record what a reply means | Act and tell for Clear readings | Reply leaves the "Needs review" queue | The reading is "Needs your call" or "Not sure"; anything that changes money (extension, write-off, credit note) always asks |
| Apply a bank payment in full — to one invoice, or the exact sum of the customer's open invoices | Act and tell when the evidence is strong (name or UTR plus exact amount) | A matched entry with an Undo link for 24 hours | Partial, a split where the amount could go more than one way (for example oldest-first against an exact match), deduction, advance, conflicting evidence, or the customer is unknown |
| Update contact details or mark "do not email" | Pause the sequence immediately and tell Meera; ask before changing master data | A decision card "Update AP contact for Sai Krishna?" | Every change to a contact record |
| Change the playbook, its tone, or global rules | Ask first (it is always Meera's own action) | The editor and a "what changes" impact preview | n/a |
| Learn a rule | Customer-scoped corrections are saved automatically; company-wide rules are proposed as pending suggestions | Toast "Got it, I'll remember…" with Edit; suggestions sit in Memory | Any rule that applies to all customers |

#### 1.2 Confidence: three bands, in words

Bare percentages like "87% confident" are false precision and make people either over-trust or ignore the number. The prototype uses three bands, each with a fixed visual treatment and a fixed set of available actions. Confidence values are seed data per object; the prototype does not compute them.

| Band | Agent's voice | How it looks | What Meera can do |
|---|---|---|---|
| **Looks clear** | "I'm confident this is…" | Solid green dot, quiet card, primary action is "Confirm" | Confirm in one click, or change it; changing teaches a rule |
| **Needs your call** | "I think this is… Here's why. It's your call because…" | Amber dot, recommendation shown first, alternatives behind "Not this?" | Accept the recommendation, pick an alternative, or edit manually |
| **Not sure** | "I'm not sure what this means. Here's what I think it could be." | Violet outline, two or three interpretations as radio options ranked by fit, each with a reason | Pick an interpretation, type a correction, leave it for later, or ask the customer a drafted question |

**Conflict rule.** When two pieces of evidence disagree (the customer says "already settled", the bank shows a fresh credit; the customer promised 5 Jan, money arrived 11 Dec), the agent never averages them into a confident answer. It uses *Needs your call*, shows both pieces of evidence side by side, and asks one specific question. Conflicts get a red "Conflicting signals" tag so they stand out in a list.

#### 1.3 Agent voice

- First person, short sentences, no exclamation marks. "I think this is Patel Packaging. The UTR in their email matches the bank narration."
- Says what it does not know: "I don't know if 'Ok' means they'll pay or just that they read it."
- Explains the consequence of each choice before Meera makes it: "If you record this as a promise, I'll pause reminders until 5 Jan and include ₹9,55,330 in January's outlook, not December's."
- Never blames the customer or the user. "The amount doesn't match" rather than "the customer paid wrongly".
- Indian English, Indian date and number conventions. Translates Hinglish with a note: "'Kal tak' means by tomorrow. I've read this as 12 Dec, the day after the email arrived."
- Uses "I'll" for its own future actions and "you" for decisions: "I'll draft the nudge. You decide whether it goes to finance today or waits until Priya is back on 2 Jan."

#### 1.4 What pauses a follow-up sequence

A sequence is a state machine, not a schedule. Any of these events pauses it, and each pause shows a plain reason on the invoice timeline. Resume is automatic when the reason clears (for example, the end of an OOO period) unless the reason needs Meera — do-not-contact, dispute, stop request, extension, unclear reply and payment in review all wait for her. The IDs and `sequenceState` keys below match `behaviour.json` and `docs/behaviour-model.md` §4.

| Pause reason | ID | Trigger | Resumes | Sequence state | Auto-resume |
|---|---|---|---|---|---|
| Reply received | `reply_received` | Any non-automated reply (the specific reading below decides which hold applies) | Only after Meera resolves the reply, or the agent records a Clear promise and schedules the next follow-up for after the promised date | — (umbrella) | No |
| Payment matched | `payment_matched` | A payment is applied to the invoice and settles it in full | Never; sequence ends as "Paid" | — (ends sequence) | No |
| Payment in review | `payment_in_review` | A bank credit for the invoice is waiting in Payments › Needs review (the recommended proposal touches the invoice) | When Meera records the payment (ends as Paid, or continues if partial) or sets the proposal aside | `paused_payment_review` | No — Meera |
| Payment claimed | `payment_claimed` | "Already paid" reply without a bank match | Auto-resumes after 3 working days if no credit appears, with a decision card for Meera | `paused_claimed_paid` | Yes |
| Dispute open | `dispute_open` | A dispute reply is recorded on the invoice | Only when Meera closes the dispute | `paused_dispute` | No — Meera |
| Active promise | `active_promise` | Firm promise date is in the future | The day after the promised date if unpaid, as a "promise missed" card | `paused_promise` | Yes |
| Vague or conditional promise | `vague_promise` | Vague or conditional promise with no firm date ("next week", "when our buyer pays") | Automatically on the hold date (4 Jan 2027 for INV-120) unless a firm date or reply arrives first | `paused_vague_promise` | Yes |
| Out of office | `out_of_office` | OOO reply with a return date | On the return date | `paused_ooo` | Yes |
| Extension requested or approved | `extension` | Customer asks for more time, or Meera approves a new date | If approved, the day after the new date; if declined, the normal cadence | `paused_extension` | No — Meera |
| Reply needs interpretation | `unclear_reply` | Unclear reply (band Not sure) waiting for Meera | When Meera picks an interpretation, corrects it or sends the drafted question | `paused_unclear_reply` | No — Meera |
| Stop request awaiting Meera | `stop_request` | Reply asks us to stop emailing this address or says it is the wrong contact | Never automatically; Meera fixes the contact and resumes, or sets do not email and stops the sequence | `paused_stop_request` | No — Meera |
| Do not contact | `do_not_contact` | "Unsubscribe", "stop emailing", wrong-address complaint on the contact written to | Never by email; only a call task can be suggested. A stopped run is final | `stopped` | Never |
| Auto-reply | `auto_reply` | Ticket or no-reply autoresponder | After 2 working days | — (holds sends without changing the run state) | Yes |

#### 1.5 Lifecycles

**Invoice.** Payment status: `Unpaid` → `Part-paid` → `Paid` or `Paid with deduction`. Relationship flags, which can coexist: `Promised (date)`, `Disputed (reason)`, `Payment claimed`, `Sequence active (step n of 3, next date)`, `Paused (reason)`, `Do not email`. An invoice can be both Part-paid and Disputed.

**Reply.** `New` → `Unread` → `Needs review` → `Resolved` in one of these ways: recorded as a promise, dispute, claim, request, acknowledgement or unclear; superseded by a later reply in the same thread; or closed automatically when a matched payment settles what the reply was about. Auto-replies and OOO are tagged `Not a human reply` and never counted as a response.

**Payment.** `New` → `Proposed` (customer + invoices suggested) → `Needs review` → `Applied` (allocations and deductions recorded) or `Unidentified` (parked with a reason: not a customer payment, or waiting for information). Applied payments can be reversed with Undo for 24 hours, then only by an explicit "Reverse application" action that creates an audit entry.

**Promise.** `Active` → `Received` (a payment that looks like it settles the promise has arrived and is waiting in Payments review) → `Kept` (paid on the promised date or up to 5 days before), `Kept early` (paid 6 or more days ahead), `Kept late` (paid after the date) or `Broken` (date passed with balance open); also `Partly kept` (some installments paid), `Superseded` (newer promise or payment) and `Cancelled`. A broken promise paid later becomes `Kept late`. Conditional and vague promises carry a `firmness` label: Firm, Vague, Conditional. Only Firm promises count toward the "Promised" part of the outlook; Vague promises that point at a date show as "Likely" and Conditional promises show as "At risk", never counted in Promised. The full transition lists, with seed mappings for `received`, `likely` and `at_risk`, are in `docs/behaviour-model.md` §5.4.

#### 1.6 Outlook definitions

The manager's question ("how much will we collect this month?") gets one consistent answer everywhere: the Today card, the Ask answer, and the customer page.

| Bucket | Definition | 22 Dec figure |
|---|---|---|
| In the bank | Identified payments already applied to invoices | ₹19,37,160 (10 payments) |
| In review | Identified credits awaiting Meera's confirmation | ₹15,24,940 (11 payments) |
| Promised by 31 Dec | Firm promise dates on or before 31 Dec, not yet paid | ₹1,70,900 (Nilgiri balance, 31 Dec) |
| Likely by 31 Dec | Vague promises that point at December, history-based expectations | ₹3,79,700 shown separately (Ganga cheque, week of 28 Dec) |
| At risk | Open disputed amounts | ₹14,04,050 across four disputes, plus ₹35,000 credit note pending |
| Not a customer receipt | Unidentified credits that are probably not receivables | ₹1,22,500 (three credits) |

#### 1.7 Notification and attention philosophy

- The Today queue shows at most six individual decision cards, ranked by `value at stake × urgency × age`, then collapses the rest into grouped rows with a count and total.
- Nothing routine interrupts Meera. It lands in "Handled for you" with a count; expanding shows each action and an Undo where relevant.
- The only things allowed to appear as a top-bar badge are: decisions that block money moving (payments to review, final notices awaiting approval) and replies the agent marked Not sure.
- Every badge number matches the number of items in the list it opens. No vanity counters.

#### 1.8 How success would be measured in a real deployment

These are for the deep-dive discussion, not for the prototype.

| Metric | Why it matters | Direction |
|---|---|---|
| Time Meera spends in the workspace each morning | The point is to reduce her routine work | Down over weeks |
| Decisions left after 24 hours | Queue is not becoming a bottleneck | Down |
| Share of payments applied with no correction | Agent is learning the company's patterns | Up |
| Correction rate per learned rule | A rule that keeps getting overridden is a bad rule | Down per rule |
| Promise kept rate and broken-promise recovery time | Quality of follow-up and forecasting | Up, down |
| Forecast accuracy: promised vs actually collected by month end | Answers the manager's question credibly | Within ±10% |
| Override rate on "Looks clear" proposals | Calibration of the highest-confidence band | Should stay low; if high, the band is wrong |
| Days sales outstanding | The business outcome | Down |

#### 1.9 Outputs and exit checklist

- [x] Autonomy matrix written and agreed (1.1) — `docs/behaviour-model.md` §1, `prototype/src/data/behaviour.json` `autonomy`
- [x] Confidence bands and conflict rule written (1.2) — `docs/behaviour-model.md` §2, `behaviour.json` `bands` and `conflictRule`
- [x] Pause reasons table complete (1.4) — `docs/behaviour-model.md` §4, `behaviour.json` `pauseReasons` (13 reasons, reconciled with data-notes §5.4)
- [x] Lifecycles written as transition lists usable in the store (1.5) — `docs/behaviour-model.md` §5, `behaviour.json` `lifecycles` (invoice, reply, payment, promise, sequenceRun)
- [x] Outlook definitions and 22 Dec figures match Phase 0 arithmetic (1.6) — `docs/behaviour-model.md` §6, `behaviour.json` `outlook`; checked by `scripts/validate_behaviour.py`
- [x] Voice rules printed or pinned for Phase 4 and Phase 6 copywriting — `docs/behaviour-model.md` §3, `behaviour.json` `voice`

Machine-readable twin: `prototype/src/data/behaviour.json`, typed by `prototype/src/data/behaviour-types.ts` and exported as `BEHAVIOUR` by `prototype/src/data/behaviour.ts`. Verification: `python -I -X utf8 scripts/validate_behaviour.py` (110 checks) writes `docs/phase1-verification.md`.

---

### Phase 2 — Information architecture, objects and the story of the day

**Goal.** Fix the skeleton of the product: what objects exist, where they live, how a person moves between them, and what happens on the scripted day from morning to end. Once this is settled, screens are fill-in work rather than structural decisions.

**Estimated effort.** 8 focused hours.

#### 2.1 Objects the workspace is built around

| Object | What it is | Key fields | Lives on |
|---|---|---|---|
| Customer | A company that owes money | Name, contacts, total outstanding, payment behaviour summary, memory rules | Customers list, customer page, everywhere a name appears |
| Contact | A person or email address at a customer | Name, email, phone, role, flags (`do not email`, `new AP contact`, `unverified`) | Customer page, reply header, start follow-up review |
| Invoice | A bill | Number, dates, amount, outstanding, payment status, flags, sequence state | Ledger, invoice page, reply context, allocation table |
| Playbook | A follow-up sequence definition | Name, version, steps (day offset, subject, body, tone), rules | Follow-ups, start follow-up, preview |
| Sequence run | A playbook applied to one or more invoices | Current step, next send date, status, pause reason, history | Invoice timeline, Follow-ups > Active |
| Reply | An inbound customer email | Thread, body, attachments, received time, intent, extraction, confidence, resolution | Replies inbox, invoice and customer activity |
| Extraction | What the agent read in a reply | One of promise, dispute, claim, request, acknowledgement, OOO/auto, stop, unclear, plus structured fields | "What I understood" card |
| Promise | A commitment to pay | Amount, date, firmness, installments, invoice links, status | Outlook, Ask, customer page, Today |
| Payment | A bank credit | Date, narration, reference, amount, status, proposed customer, evidence list | Payments, split allocator, customer page |
| Allocation | A link from a payment to an invoice | Amount, invoice, type (settlement, part payment, advance) | Split allocator, invoice paid history |
| Deduction | Money withheld from an invoice | Type (TDS, credit note, short payment, other), amount, status | Split allocator, invoice page |
| Memory rule | Something the agent learned | Plain-English statement, category, scope, source, usage count, status | Memory page, toasts after corrections |
| Activity event | Something the agent or Meera did | Actor, verb, object link, timestamp | Today "Handled" and "Changed", customer timeline, audit trail |

#### 2.2 Navigation and global shell

Six destinations in a left sidebar, labelled with the words Meera uses, plus a question bar that is never more than one click away.

| Sidebar item | Icon idea | What it answers | Landing view |
|---|---|---|---|
| Today | Sun | What needs me today? | Decision queue, outlook, what changed, handled |
| Replies | Inbox | What did customers say? | Inbox filtered to Needs review |
| Payments | Banknote | Whose money is this? | Payments filtered to Needs review |
| Invoices | File text | What is owed, by whom, since when? | All invoices; tabs for Invoices and Customers |
| Follow-ups | Send | What is being chased, and how? | Active runs; tabs for Playbooks and Rules |
| Memory | Sparkle/brain | What has ProcWing learned? | All rules, with pending suggestions badge |

**Ask ProcWing** sits as a persistent input in the top bar on every screen ("Ask ProcWing or search… ⌘K"). Pressing Enter opens the Ask side panel with the answer; "Open full view" goes to the Ask page for long answers. It can also be raised from the sidebar foot with the same icon. Settings (autonomy defaults, notification preferences, reset demo, data notes) live behind the avatar in the top-right corner, not as a seventh work destination.

**Top bar, left to right:** current page title (or breadcrumb when inside a detail view such as Customers › Trident Hardware Mart), the Ask input, a quiet sync chip ("Bank feed updated 21 Dec, 11:59 pm"), the date chip ("Tue 22 Dec"), and the avatar. The sync chip opens a small popover with the last refresh time and a "Refresh now" button that plays a 600 ms refresh then reports "No new transactions".

**Sidebar badges:** Replies shows the count of replies in `Needs review`; Payments shows credits in `Needs review`; Memory shows pending suggestions only. Badges use the same query that builds the destination list, so the number always matches what is inside.

#### 2.3 Route map

Routes are Next.js App Router paths, one folder per screen under `prototype/src/app/`.

| Route | File | Screen | Notes |
|---|---|---|---|
| `/` | `app/page.tsx` | Redirect to `/today` | Client-side `router.replace("/today")`; static export has no server redirects |
| `/today` | `app/today/page.tsx` | Today | Default landing |
| `/replies` | `app/replies/page.tsx` | Replies inbox | Filter and selected reply kept in query, e.g. `/replies?filter=needs-review&id=R-27` |
| `/payments` | `app/payments/page.tsx` | Payments | Tabs: Needs review, Applied, Unidentified, All; selection in query |
| `/payments/[txnId]` | `app/payments/[txnId]/page.tsx` | Match workspace (e.g. `/payments/TXN90006`) | Step 1 Identify → Step 2 Allocate → Step 3 Confirm; step kept in state, not URL |
| `/invoices` | `app/invoices/page.tsx` | Ledger | Tabs: Invoices, Customers; filters mirror columns |
| `/invoices/[invoiceNo]` | `app/invoices/[invoiceNo]/page.tsx` | Invoice detail (e.g. `/invoices/INV-134`) | Timeline of replies, sequence, payments |
| `/customers/[slug]` | `app/customers/[slug]/page.tsx` | Customer position (e.g. `/customers/trident-hardware-mart`) | Also opens the Ask answer for "full position" |
| `/followups` | `app/followups/page.tsx` | Follow-ups | Tabs: Active, Playbooks, Rules |
| `/followups/playbooks/[id]` | `app/followups/playbooks/[id]/page.tsx` | Playbook editor (e.g. `/followups/playbooks/standard-3-step`) | Steps, tone variants, impact panel, versions |
| `/memory` | `app/memory/page.tsx` | Memory | Tabs: All, Payment matching, Customers and contacts, Replies, Follow-ups, Suggestions, Activity |
| `/ask` | `app/ask/page.tsx` | Ask ProcWing, full view | Suggested prompts, conversation, rich answers; `/ask?q=outlook` deep-links a seeded answer |
| `/settings` | `app/settings/page.tsx` | Settings | Autonomy defaults, sending window, reset demo, data notes |
| `/settings/components` | `app/settings/components/page.tsx` | Component gallery | Not linked in navigation |

The four dynamic segments (`txnId`, `invoiceNo`, `slug`, `id`) export `generateStaticParams()` built from the seed (24 payments, 43 invoices, 20 customers, 1 playbook), so every detail page exists as a static file in the export. Unknown IDs render a small "not in this workspace" state rather than failing the build. Query flags `?fresh=1` (clean demo start) and `?presenter=1` (presenter mode) work on any route. Sections in this plan that name a screen by its route use these paths, e.g. `/followups/playbooks/standard-3-step`, `/ask?q=…` and `/settings/components`.

#### 2.4 How the screens connect

The prototype should never dead-end. Every entity name, invoice chip, evidence citation and customer mention is a link. The important cross-links to wire explicitly:

| From | Click | To | What should carry over |
|---|---|---|---|
| Today decision card | "Review split" | Payments › Trident › Step 2 Allocate | Payment already selected |
| Today outlook card | "How I worked this out" | Ask with the outlook answer open | Same figures |
| Invoice detail | "Start follow-up" | Start follow-up sheet | Invoice pre-selected |
| Reply "What I understood" | Invoice chip | Invoice detail | Invoice selected |
| Reply already-paid card | "View bank credit" | Payments › TXN90002 applied view | Transaction selected |
| Payments step 1 | "Continue to allocation" | Step 2 | Payment + chosen customer |
| Split allocator | "Record payment" | Step 3 summary → invoice detail | Toast with "View invoice" and "Undo" |
| Memory rule source | "Where this came from" | The reply, payment or correction that created it | Highlighted event |
| Any Ask answer table row | Row or citation | That invoice, customer or payment | Entity selected |
| Toast after correction | "See what I learned" | Memory, with the new rule highlighted | Rule highlighted for 2 s |

#### 2.5 The story of the scripted day

**Before today (9–21 Dec).** Bank credits have been arriving for two weeks. ProcWing has been chasing on the default playbook, reading replies and applying the easy payments on its own (ten of them, listed in Appendix A.2). It has paused sequences where customers promised, disputed, went on leave or asked it to stop. Eleven credits are sitting in "Needs review" because each one involves a judgement: a split, a deduction, a partial payment or a conflict. Three more credits cannot be identified at all. Thirty replies are still open; some need a decision and others only need to be read and filed. Two promises have slipped. Meera has been out or busy; this is her first proper session with the workspace in a few days.

**Yesterday, Monday 21 Dec.** Three credits landed: Kaveri Steel ₹78,110, Indus Pharma ₹54,010 and an unidentified UPI transfer of ₹12,500. Five replies arrived: Kaveri's "Already paid, please check your account", Eastern Jute's auto-reply for INV-137, Indus's short-shipment email, Mehta Logistics' out-of-office reply and Annapurna's "Paid." for INV-141. Four follow-up emails went out in the morning (Ganga INV-120, Bharat Glass INV-136, Eastern Jute INV-137, Mehta INV-108). ProcWing added one rule from a correction that morning, raised two suggestions for Meera, and recorded the five replies for review.

**This morning, Tuesday 22 Dec.** The brief on Today opens with: "Good morning, Meera. 6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away." The outlook card sits to the right, and underneath it the two promises that have slipped.

**The demo click path (also the deep-dive walkthrough order):**

1. **Today.** Read the brief, open the top card, see what changed since yesterday, glance at the outlook.
2. **Trident split.** Today → Trident card → Step 1 shows the evidence (narration, reply, exact amount match) → Step 2 offers two allocations, exact-match (INV-133 + INV-134) recommended over oldest-first → Meera confirms → toast "Got it. For Trident, I'll prefer exact amount matches over oldest-first." → invoice INV-133 shows Paid, INV-134 shows Paid, INV-132 stays open with the promise for the balance. The scripted demo records the new customer-scoped Trident rule (source TXN90006, scope "Trident only") in Memory — the optional new rule in §5.5 and Appendix B step 4; §4.6's "following the recommendation creates no rule" remains the default for routine confirmations.
3. **Ganga TDS and Bharat Glass credit note.** Two more payments from Today: accept the ₹830 TDS deduction so INV-119 closes in full; for Bharat Glass, see the ₹35,000 credit note that is not on record and record it as a deduction pending credit note, which creates a task.
4. **Payments "Not sure".** Open the Unidentified tab, see the three unknown credits, search a customer list for "Shree Enterprises", mark the cash deposit as not a customer payment, leave the UPI credit for later with a note.
5. **Replies.** Open Konkan's "Ok" (Not sure, choose an interpretation and see the drafted follow-up question), then Deccan's two-installment promise, then a conflict (Indus paid in full after a short-shipment claim), then the Kaveri thread showing both replies and the new payment.
6. **Follow-ups.** Open Follow-ups → Playbooks, move the Final notice from Day 7 to Day 5, review the tone rewrite diff, see the impact panel name three customers and their new send dates, save as v4 with "update future steps only". Then start a follow-up for a customer from the customer page and watch the pre-flight exclusions.
7. **Memory.** See the Trident rule just learned, a pending company-wide suggestion about exact-amount matching, toggle a rule off and watch its usage example, test a rule with a pasted narration.
8. **Ask ProcWing.** Ask "What's due next week?", "Show open disputes", "Which promises are broken?", "What's Trident's full position?", "What changed since yesterday?", "What should I focus on today?", "How much will we collect this month?"
9. **Return to Today.** The queue is shorter; the outlook has moved by the amounts just confirmed; "Handled for you" includes the actions from this session.

#### 2.6 Today's queue in the seed state

| Slot | Card | Type | Primary action |
|---|---|---|---|
| Decide now 1 | "Which invoices does Trident's ₹1,67,610 cover?" | Payment · split | Review split |
| Decide now 2 | "Bharat Glass paid ₹3,85,180 after a ₹35,000 credit note. You have no credit note on record." | Payment · deduction | Review payment |
| Decide now 3 | "Accept ₹830 TDS deduction on Ganga Fertilisers' ₹40,670?" | Payment · deduction | Review payment |
| Decide now 4 | "Indus Pharma paid ₹54,010 in full after asking you to reduce INV-123 for short shipment. Close the dispute or hold it?" | Conflict · reply + payment | Open reply |
| Decide now 5 | "Mehta Logistics promised ₹50,000 by 15 Dec. It hasn't arrived, and Priya is out until 2 Jan." | Broken promise | Review draft nudge |
| Decide now 6 | "Konkan Seafoods replied 'Ok' to our follow-up on INV-127. I'm not sure what they meant." | Reply · Not sure | Choose interpretation |
| Also waiting | 7 more payments to review · ₹8,77,470 | Group | Opens Payments › Needs review minus the featured three |
| Also waiting | 3 unidentified credits · ₹1,22,500 | Group | Opens Payments › Unidentified |
| Also waiting | 10 disputes and requests (7 disputes, 3 requests, including 1 extension request — Indus, INV-125) | Group | Opens Replies filtered |
| Also waiting | 3 follow-up drafts awaiting your OK (final notices) | Group | Opens approval list |

Headline: "6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away." Total at stake across the five money cards: **₹6,97,470**; total label: "6 things need you today, worth ₹6,97,470 in payments and promises".

#### 2.7 Outputs and exit checklist

- [x] Entity list agreed (2.1) — `docs/information-architecture.md` §1, `prototype/src/data/ia.json` `objects`
- [x] Shell, sidebar and top bar specified (2.2) — `docs/information-architecture.md` §2, `ia.json` `shell`
- [x] Every route in the route map exists in the build plan (2.3) — `docs/information-architecture.md` §3, `ia.json` `routes`; route files listed in §5.2
- [x] Cross-links listed in 2.4 work in both directions, or the reverse link is consciously cut — `docs/information-architecture.md` §4, `ia.json` `crossLinks` (10 plan rows + 8 reverse pairs + 1 Ask input link; 3 cuts in all — plan rows 1 and 2 plus the persistent Ask input)
- [x] Story of the day and the nine-step demo path written and agreed — `docs/information-architecture.md` §5, `ia.json` `story`
- [x] Seed state of Today's queue fixed (2.6) — `docs/information-architecture.md` §6, `ia.json` `todayQueue`; matches `behaviour.json` `attention.seedStateCheck`

Machine-readable twin: `prototype/src/data/ia.json`, typed by `prototype/src/data/ia-types.ts` and exported as `IA` by `prototype/src/data/ia.ts`. Verification: `python -I -X utf8 scripts/validate_ia.py` writes `docs/ia-verification.md`.

---

### Phase 3 — Visual design system and interaction patterns

**Goal.** Give the prototype a distinct, calm, legible look and a small set of reusable components, so Phase 5 is assembly rather than invention.

**Estimated effort.** 8 focused hours (including building the token file and a component gallery page at `/settings/components`, which is not linked in navigation).

#### 3.1 Visual direction

The reference feeling is a well-kept ledger on warm paper with a calm, precise assistant sitting beside it. It should not look like a generic analytics dashboard, a consumer chat app, or a sci-fi "AI" product. Because Meera lives in spreadsheets and bank statements, the workspace borrows their virtues (density, alignment, tabular numbers) and removes their vices (no status, no explanation, everything equally loud).

- **Desktop-first:** designed at 1440 × 900, usable down to 1024 px wide. Below 1024 the sidebar collapses to icons and the context rail in Replies moves below the thread. No phone layout is promised.
- **Density:** 14 px base text; table rows 48 px; card padding 20 px. Comfortable enough for reading emails, tight enough for a ledger.
- **Tone of surfaces:** flat surfaces with 1 px warm-grey borders, radius 12 px on cards, 8 px on inputs and buttons. Shadow appears only on overlays, popovers and the active decision card. No gradients, no glassmorphism, no neon.
- **Hero of every screen is the decision or the number**, set in a serif display face; everything else stays quiet.

#### 3.2 Colour tokens

Colour carries meaning and is always paired with a word or icon. Green means money confirmed or received; amber means Meera's call; violet means the agent is unsure; red means conflict, overdue or at risk. Brand colour is a deep ink green, not purple.

| Token | Hex | Used for |
|---|---|---|
| `--canvas` | `#FAF8F4` | App background, warm paper |
| `--surface` | `#FFFFFF` | Cards, tables, reading pane |
| `--surface-sunk` | `#F4F0E8` | Grouped rows, inset panels, code-like narration |
| `--ink` | `#1C1917` | Headings, amounts, primary text |
| `--ink-muted` | `#6B655D` | Metadata, labels, secondary text |
| `--line` | `#E7E1D8` | Borders and dividers |
| `--brand` | `#0E5E45` | Primary buttons, selected nav, confirmed money |
| `--brand-tint` | `#E6F1EC` | Confirmed chips, success toasts |
| `--attention` | `#A85508` | Needs your call, vague promises, soon-due |
| `--attention-tint` | `#FBF0DD` | Needs-review backgrounds and chips |
| `--conflict` | `#B42318` | Conflicting signals, overdue, broken promise |
| `--conflict-tint` | `#FCEBE8` | Conflict cards and tags |
| `--unsure` | `#5B4BD6` | Not sure band, unclear replies, pending suggestions |
| `--unsure-tint` | `#EEEBFA` | Not-sure panels and chips |
| `--info` | `#1D5FA8` | Links, informational chips, ask answers citing sources |
| `--info-tint` | `#E7F0FA` | Source chips on hover |

Contrast: body text combinations must reach WCAG AA (4.5:1). Amber and violet tints are backgrounds only, never text colours on white.

#### 3.3 Typography and numbers

| Role | Face | Size / weight | Notes |
|---|---|---|---|
| Display and page titles | Fraunces (variable serif) | 26–30 px / 600, greeting 24 px | Used once per screen |
| Section and card titles | Inter | 15–16 px / 600 | Sentence case, no all-caps |
| Body and UI | Inter | 14 px / 400, labels 13 px / 500 | Line height 1.5 for body, 1.35 for UI |
| Metadata and eyebrows | Inter | 12–12.5 px / 500 | Muted ink; eyebrows can be uppercase 11 px with 0.04em tracking |
| Amounts | Inter with `font-variant-numeric: tabular-nums` | inherits size, weight 600 for totals | Right-aligned in tables |
| Bank narration, UTRs, references | IBM Plex Mono | 12.5 px | Shown in `--surface-sunk` pills for copyability |
| Email body | Inter | 14.5 px, line height 1.6 | Rendered as a quoted message, not in a speech bubble |

Fallback stacks: Fraunces → Georgia → serif; Inter → system-ui → sans-serif; IBM Plex Mono → Consolas → monospace. Fonts are loaded with `next/font/google`, which self-hosts all three at build time and exposes them as CSS variables (`--font-display`, `--font-sans`, `--font-mono`). There is no request to Google at runtime, no layout shift, and the app works fully offline; the fallback stacks above still apply if a font file fails to load.

#### 3.4 Layout, spacing and motion

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48 px.
- Main content max width 1320 px with 32 px side padding; 12-column grid with 24 px gutters. Today uses 8 + 4 columns; Payments uses 4 + 8; Replies uses 3.5 + 5.5 + 3; Follow-ups editor uses 6 + 6.
- Sticky page headers on detail pages; sticky table headers in ledgers with more than 12 rows.
- Motion: 150–220 ms ease-out for hovers, sheets and toasts; 300 ms for the evidence highlight when jumping from a citation to its source. Respect `prefers-reduced-motion` by removing transforms and keeping opacity only. No looping decorative animation; the "agent thinking" shimmer runs at most 600 ms on Ask answers.

#### 3.5 Core components

These are the only bespoke components the build needs beyond layout primitives. Each is specified once here and reused everywhere.

| Component | Anatomy | Behaviour rules |
|---|---|---|
| `ConfidencePill` | Dot + label: "Looks clear" (green), "Needs your call" (amber), "Not sure" (violet); optional red tag "Conflicting signals" | Label is always text, never colour alone. Hover/focus shows a tooltip: what the band means and what happens on confirm. |
| `EvidenceChip` | Small icon + one fact, e.g. "Bank narration · TRIDENT HW MART", "Reply · 12 Dec", "₹1,67,610 = INV-133 + INV-134" | Clicking a chip jumps to its source. Max three chips visible; "+2 more" expands a full evidence list. |
| `AgentNote` | Left border in band colour, small "ProcWing" mark, 1–2 sentences in first person | Always states what the agent thinks and why; never used for marketing or empty praise. |
| `DecisionCard` | Eyebrow (category · urgency), serif headline as a question, amount, agent note, evidence chips, primary + secondary actions, overflow "Not today" / "Why am I seeing this?" | Whole card is clickable to open; the primary button stops propagation and goes straight to the action. Resolved cards animate out and the queue count drops by one. |
| `SourceLink` | Inline link with entity type and identifier, e.g. "INV-134", "TXN90006 · 12 Dec", "Email · 12 Dec" | Opens the entity in a side peek when one is available; otherwise navigates. |
| `MoneyInput` | Right-aligned rupee input with Indian grouping on blur, tabular numerals | Select-all on focus. Live remainder updates. Never lets allocation exceed the payment; shows inline error "₹2,000 more than the payment". |
| `AllocationBar` | Horizontal stacked bar of the payment: Allocated (green) · Unallocated (hatched). Deductions settle an invoice on top of cash and appear as an amber line beneath, e.g. "+ ₹830 TDS → ₹41,500 settled on INV-119" | Labels under the bar show each amount. Turns green with a check when Unallocated is ₹0. Deductions never consume part of the payment. |
| `DeductionLine` | Type select, amount, note, status tag ("Pending credit note") | Types: TDS, Credit note, Short payment or damage, Bank charge, Round-off, Other. |
| `Timeline` | Vertical list of events with icon, actor ("ProcWing" or "Meera"), text, time, optional link | Used on invoice, customer and reply threads. Auto events are muted; Meera's decisions carry her avatar dot. |
| `DiffView` | Two-column or inline red/green word diff | Used for tone rewrites in the playbook editor; each change has "Keep original". |
| `RuleCard` | Statement in plain English, scope chip ("Trident only" / "All customers"), source link, "Used 6 times · last 2 days ago", toggle, Edit, Delete | Toggle off keeps the rule visible with a muted style so Meera can turn it back on. |
| `Toast` | Bottom-left, 6 s auto-dismiss, one line plus up to two links ("Undo", "See what I learned") | Never stacks more than two; the newest replaces the oldest. Announced via `aria-live="polite"`. |
| `EmptyState` | Serif one-liner, one sentence of what the agent is doing instead, up to two suggested actions | No illustrations of sad robots. A small line drawing of a ticked ledger is enough. |
| `AnswerBlock` | Direct answer sentence, structured table or cards, "How I got this" sources, action buttons, follow-up chips | Used in Ask panel and full page. Every figure traces to a source link. |

#### 3.6 Accessibility and keyboard

- Focus ring: 2 px `--brand` outline with 2 px offset on every interactive element; never removed.
- Full keyboard paths for the three most-used flows: Today queue (J/K move, Enter open, S snooze), Replies (J/K next/previous, R mark reviewed, Cmd/Ctrl+Enter send draft), Split allocator (Tab through invoice amounts, Enter applies suggestion).
- `Esc` closes sheets, popovers and the Ask panel. `⌘K` / `Ctrl+K` focuses Ask from anywhere.
- Tables use real `<table>` semantics with `<th scope="col">`. Status is text plus colour. Icon-only buttons carry `aria-label`.
- Touch and click targets at least 32 × 32 px, even on a desktop-first product.

#### 3.7 Outputs and exit checklist

- [x] Token file (CSS variables) and Tailwind theme written — `prototype/src/styles/tokens.css` and `prototype/src/styles/globals.css` (`@theme inline`, Tailwind v4 CSS-first), modelled in `prototype/src/data/design.json` and checked by `scripts/validate_design.py` → `docs/design-verification.md`
- [x] Component gallery page renders every component in all states, including empty, loading, error and disabled — static stand-in `prototype/design/gallery.html` (+ `gallery.css`, `gallery.js`, `keyboard.js`): 14 components, 66 rendered states, primitives and an interactive keyboard demo; becomes `/settings/components` in Phase 5
- [x] Colour contrast spot-checked on the five band/tint pairs — recomputed independently from the plan hexes in `scripts/validate_design.py`; all five pass AA (brand 6.71, attention 4.69, conflict 5.69, unsure 5.23, info 5.61) and are printed in `docs/design-system.md`
- [x] Fonts are self-hosted by `next/font`, with no runtime request to Google Fonts — configured in `prototype/src/styles/fonts.ts` (Fraunces, Inter, IBM Plex Mono via `next/font/google`, variables `--font-display`, `--font-sans`, `--font-mono`). The Phase 3 static gallery makes no external request and renders in the fallback stacks (Georgia, system-ui, Consolas); self-hosting takes effect when the Phase 5 build applies the font variables in `app/layout.tsx`
- [x] Keyboard map implemented and tested for the three primary flows — `prototype/src/data/design.json` `keyboard`, resolver `prototype/design/keyboard.js`, test `scripts/test_gallery_keyboard.cjs` (87/87 keyboard assertions passed)

---

## Part III — Detailed experience specification

Phase 4 is the heart of the plan. Each section below describes one area from the brief (plus supporting screens) using the same structure: the job, the seeded situation, layout, key interactions, states and edge cases, copy, and acceptance checks. Where a number or entity appears, it comes from Phase 0 and Appendix A.

### Phase 4 — Screen-by-screen specification

**Estimated effort.** 14 focused hours for writing and refining the spec; the build in Phase 5 consumes it directly.

#### 4.1 Today — starting her day

**Job.** In under two minutes Meera should know what needs her, what it is worth, what the agent has already handled, and how the month is shaping up. The screen answers "what should I focus on today" before she has to ask.

**Seeded situation.** 6 items in "Decide now", 4 grouped rows in "Also waiting", an outlook card, a "Changed since yesterday" list, and a collapsed "Handled for you" log. Exact seed state is in 2.6.

**Layout (top to bottom).**

1. **Greeting and brief.** "Good morning, Meera." in Fraunces, with "Tuesday, 22 December" beside it in muted text. One sentence underneath: "6 things need you today, worth ₹6,97,470 in payments and promises. I've handled 14 follow-ups while you were away." The sentence is generated from the queue, so the count and total update as cards are cleared ("5 things need you today…").
2. **Needs you today** (main column, 8 of 12). Six `DecisionCard`s in seed order. Each card's primary button goes straight to the right step of the right workspace: Trident → split allocator step 2; Bharat Glass → split allocator step 2 with the deduction pre-opened; Ganga → confirm step with TDS line; Indus → reply detail; Mehta → draft nudge preview; Konkan → reply detail with interpretations open.
3. **Also waiting on you** (below the cards). Four compact rows with icon, label, count, total and chevron: the grouped items from 2.6. Each opens the matching filtered list. The rows expand in place to show the first three items, with "See all" going to the list.
4. **Handled for you while you were away** (bottom of main column, collapsed by default). One summary line, e.g. "14 follow-ups sent · 12 replies read and recorded · 10 payments applied · 1 rule learned", expanding into a timeline grouped by day. Each autonomous action has a link to its object; payment applications and rule changes carry Undo.
5. **Right rail (4 of 12).** Three stacked cards:
   - **December outlook.** Headline "₹19.4L in the bank so far." Rows: In review +₹15.2L (11 payments, link to Payments); Promised by 31 Dec ₹1.7L (Nilgiri); Likely ₹3.8L (Ganga cheque, tagged Vague); At risk ₹14.0L (4 disputes, link to Ask answer). Footer link "How I worked this out" opens the Ask answer in the side panel.
   - **Changed since yesterday.** Five or six lines, each with a SourceLink: "3 payments came in · ₹1,44,620" (Kaveri, Indus, UPI), "5 replies arrived · Kaveri, Eastern Jute (auto-reply), Indus, Mehta (out of office), Annapurna", "4 follow-ups delivered", "Rule learned · 'Cash deposits and interest credits are not customer payments'", "1 promise is 3 days late · Vardhman INV-118".
   - **Coming up.** The next promises and next scheduled sequence steps, so nothing surprises her: "3 final notices await your OK: Vardhman INV-118 (was due 21 Dec), Bharat Glass INV-136 and Eastern Jute INV-137 (both due Thu 24 Dec)", "Deccan's ₹20,000 installment (promised Fri 25 Dec) already arrived on 16 Dec and is waiting in Payments".

**Interactions.**

- Clicking a card opens its workspace; resolving the decision returns to Today with a toast and a wiped-out card row. Returning focus lands on the next card.
- "Not today" opens a small menu: Tomorrow, Next week, Pick a date, with optional note. Snoozed cards leave the queue and reappear on the chosen date at the top with a "Snoozed from 22 Dec" tag.
- "Why am I seeing this?" popover explains the ranking inputs in one line: "Shown because ₹1,67,610 has waited 10 days and the allocation is not obvious."
- Clearing all six cards changes the header to the all-clear state and collapses "Needs you today" into a short "You're clear for now" panel with Ask suggestions.
- Badge counts in the sidebar update live with the list counts.

**States and edge cases.**

- *All clear:* "Nothing needs you right now. I'm watching 5 active follow-ups, 25 paused ones and 6 open promises. Ask me anything, or see what I handled." Buttons: "See what I handled", "Ask about this month".
- *Loading:* skeleton cards retaining layout; sync chip shows "Checking the bank feed…".
- *Bank sync failure:* banner under the header "I couldn't refresh the bank feed at 9:30 am. Figures below are as of 21 Dec, 11:59 pm." with Retry.
- *Snoozed everything:* grouped link "6 items snoozed until later · Show them".
- *Large queue (future):* cap at six cards; the header says "6 of 19" with "Show all".

**Copy examples.**

- Trident card: eyebrow "Payment · Waiting 10 days"; headline "Which invoices does Trident's ₹1,67,610 cover?"; note "I think it's INV-133 and INV-134: the amount matches to the rupee. Their email also mentions INV-132, but ₹1,67,610 doesn't cover it."; chips "Bank · TRIDENT HW MART", "Reply · 12 Dec", "₹35,950 + ₹1,31,660 = ₹1,67,610"; buttons "Review split" (primary), "See why" (secondary).
- Mehta card: eyebrow "Broken promise · 7 days late"; headline "Mehta Logistics promised ₹50,000 by 15 Dec. It hasn't arrived."; note "Priya is out of office until 2 Jan. I've drafted a short nudge to their finance team. You can send it today or wait until she's back."; buttons "Review draft", "Wait until 2 Jan".

**Acceptance checks.**

- [ ] Every card shows evidence and a confidence band
- [ ] The brief sentence and sidebar badges update when cards are resolved
- [ ] Outlook figures reconcile with 1.6 before and after any confirmation
- [ ] "Changed since yesterday" contains only events dated 21 Dec or the overnight sync
- [ ] All-clear, loading and sync-failure states exist

#### 4.2 Starting follow-ups for an invoice, a customer or a group

**Job.** Let Meera start the right sequence on the right invoices with as few choices as possible, while showing her exactly who will be emailed, when, and what would stop it.

**Seed scenarios.** Start a single follow-up on Vardhman INV-118; a customer-level follow-up for Ganga Fertilisers (INV-119 paid with TDS, INV-120 open — only INV-120 is eligible, with a note); and a group follow-up from the ledger filter "Overdue, no reply to the last two steps", which returns five invoices of which two are excluded automatically.

**Entry points.**

- Invoice detail header: primary button "Start follow-up" (becomes "View sequence" when a run is active).
- Customer page header: "Start follow-up" opens the sheet with all open invoices checked, paid ones disabled.
- Ledger: selecting rows raises a bulk bar, "Start follow-up (n)". Filter-based selection ("Select all 23 overdue with no promise") shows the count before opening.
- Follow-ups › Active: "Start new" button with the same sheet, invoice picker empty.

**The sheet (right-side drawer, 600 px).** One scrollable form with four numbered parts and a sticky footer.

1. **What.** Invoice chips with remove buttons and an "Add invoice" search. For each chip a small state line: "Overdue 24 days · no reply yet". If opened from a customer or group, this is a checklist table (invoice, due date, amount, status, include). Ineligible invoices are shown but disabled with the reason on the row: "Already paid on 20 Dec", "Dispute open — reminders paused", "Do not email this address".
2. **How.** Playbook radio cards with a one-line summary: "Standard 3-step · Reminder now, Follow-up in 3 days, Final notice in 7 days" (default, from `playbook.json`), "Single reminder", "Final notice only", "Custom (opens the editor)". Tone segmented control: Friendly · Standard · Firm. Under it, a scrollable email preview rendered with the first selected invoice's real values, toggle between steps. An autonomy line: "Sending: I'll send reminders and follow-ups myself and tell you. Final notices wait for your OK. Change for this run."
3. **When.** "Start now (next send window: today 9:30 am)" or "Schedule for…" with date and time. The sheet shows the projected send dates for every step, skipping weekends and the holiday list (25 Dec, 1 Jan), e.g. "Reminder · Tue 22 Dec, 9:30 am · Follow-up · Fri 25 Dec → Mon 28 Dec, 9:30 am · Final notice · Tue 29 Dec, 9:30 am (needs your OK)".
4. **Before you start.** Recipient block (contact name, email, with a warning if the contact is unverified or flagged). Automatic pause summary: "I'll stop these automatically if the customer replies, pays, disputes, goes on leave or asks us to stop." Any warning cards, e.g. "Ganga Fertilisers has a vague promise for INV-120: cheque in the week of 28 Dec. I'll hold reminders until 4 Jan unless you turn that off." Toggle "Start despite this" where allowed.

**Group pre-flight.** When several invoices are selected, a table lists every candidate with an outcome column: "Will start", "Excluded — dispute open (INV-113)", "Excluded — do not email (INV-122)", "Paused until 2 Jan — out of office (INV-108)". A summary line: "4 sequences will start. 2 invoices were left out, and 1 is paused until 2 Jan — here's why." Excluded rows can be included with an explicit override and a one-line confirmation that names the risk.

**After starting.** The sheet closes, a toast appears: "Started for 1 invoice. First reminder goes out at 9:30 am. I'll tell you when there's a reply or a payment." The invoice shows a `Sequence active` flag and the timeline's first event is scheduled. Undo on the toast cancels the run if nothing has been sent yet.

**States and edge cases.**

- Invoice already in an active run: the primary button becomes "View sequence"; inside the sheet the invoice is disabled with "Follow-up in progress · next step Fri 25 Dec" and an option "Send next step now" or "Restart".
- No open invoices for a customer: sheet opens in an empty state "Nothing to chase for Kaveri Steel Works. All invoices are paid or disputed." with a link to the disputes.
- Do-not-contact only: sheet explains "Highway Freight Carriers asked us to stop emailing billing@…. I can create a call task instead." Primary becomes "Create call task".
- Final-notice-only playbook: because final notices need approval by default, the footer reads "I'll draft the final notice. It won't send until you approve it."
- Future-dated schedule on a holiday rolls forward to the next send window and says so.

**Copy examples.**

- Footer button: "Start follow-up · 1 invoice" / "Start follow-ups · 4 invoices".
- Pre-flight exclusion: "INV-113 is in dispute (temperature breach, 20 days). I've left it out so we don't chase a disputed invoice."
- Vague promise warning: "Ganga says the cheque will be signed when their MD is back next week. That isn't a firm date, so I'll still pause reminders if you record it. Start now anyway?"

**Acceptance checks.**

- [ ] Single, customer and group starts all work from their entry points
- [ ] Ineligible invoices are disabled or excluded with a visible reason
- [ ] Projected dates skip weekends and listed holidays
- [ ] Starting changes the invoice, the Active runs tab and the customer timeline
- [ ] Final notices never send without approval under default settings

#### 4.3 Changing how follow-ups go: steps, timing and tone

**Job.** Let Meera shape the company's follow-up playbook the way she would edit a document, while making the blast radius of a change to live sequences completely visible before she saves.

**Seed state.** Default playbook from `playbook.json`, version 3, used by the 5 active sequences (paused sequences resume on the current version). The demo edit moves Final notice from Day 7 to Day 5 and switches its tone from Standard to Firm.

**Follow-ups page.**

- **Active runs tab.** Table of every invoice in a sequence: customer, invoice, amount, current step sent, next step and date, status (`On track`, `Waiting for your OK`, `Paused — OOO until 2 Jan`, `Paused — promise until 5 Jan`), row actions (Pause, Resume, Send next now, Stop). Filter chips by playbook, status and next-send window. Header stat: "5 active · 2 on track · 3 final notices waiting for your OK", with a second line "25 paused · 2 stopped (do not email)" and a link to the paused list grouped by reason. The paused and stopped rows are derived from invoice flags (see docs/data-notes.md §5), not seeded one by one.
- **Playbooks tab.** Cards for each playbook: name, steps summary ("Day 0 · Day 3 · Day 7"), tone, "Default" badge, version, active users count, last edited. "New playbook" duplicates the default.
- **Rules tab.** Company-wide settings that bound every playbook: pause conditions (all on by default, matching 1.4), sending window (Mon–Fri, 9:30 am–6 pm IST), holiday list, weekend behaviour (skip or next working day), escalation after final notice ("Create a call task for Meera" on by default; "Notify manager" off), and per-customer exceptions list (e.g., "Shree Balaji Polymers: never send reminders before the 5th payment run" — links to the memory rule that created it).

**Playbook editor (`/followups/playbooks/standard-3-step`).**

- **Header:** editable name, "Default" badge, "v3 · edited 2 Dec by Meera", summary of impact, buttons "Save changes" (disabled until dirty) and "Preview as customer".
- **Left column: the step timeline.** Vertical rail with day markers. Each step is a card with drag handle, step number, name input, day-offset input ("Day 0", "Day 3", "Day 7"), tone tag, subject line, body textarea (auto-growing, monospaced variable chips rendered inline as pills for `{contact_name}`, `{invoice_no}`, `{amount_inr}`, `{due_date}`), and row actions: Duplicate, Delete (disabled when only one step remains), "Insert step after". "Add step" button at the bottom. Validation is inline and gentle: day offsets must increase; a gap under two days shows an amber hint, not a block ("Two emails within 24 hours can feel like pressure — and hurts deliverability"); a body missing `{invoice_no}` shows a hint, not an error.
- **Right column: preview and impact.**
  - *Live preview:* an email-style card rendered with a real invoice, with a picker "Preview with: INV-120 · Ganga Fertilisers · ₹3,79,700 · due 8 Dec", sender "Accounts Receivable <ar@yourcompany.example>", subject and body with values substituted. Toggle "Show unresolved variables" highlights any placeholder that has no data for the chosen invoice.
  - *What changes:* appears as soon as the draft is dirty. It lists concrete effects: "Final notice moves from Day 7 to Day 5. 3 active sequences will send their final notice 2 days earlier than planned — the next one on Thu 24 Dec: Vardhman Auto Components INV-118 ₹2,09,070, Eastern Jute Mills INV-137 ₹2,35,980, Bharat Glass Industries INV-136 ₹63,890." If nothing live is affected: "No active sequences are affected. This applies to new follow-ups only."
- **Tone rewriting.** Changing a step's tone (or the playbook's tone preset) rewrites the body from seeded variants for that step and tone. The body area switches to a `DiffView`: removed phrases struck in red, added phrases in green. Two buttons: "Use this wording" and "Keep my wording". If Meera has hand-edited a step and then changes tone, a confirm asks "Rewrite this step? Your edits will be replaced." — tone never silently destroys custom text.
- **Save flow.** Clicking Save opens a modal with three choices: "Update future steps only (recommended) — 3 active sequences finish on v3; new follow-ups use v4"; "Also update active sequences — 5 active sequences move to v4 (paused sequences pick up v4 when they resume); 3 final notices shift earlier"; "Save as a new playbook — keep the default untouched". Each choice shows the affected count live. Saving creates v4, shows a toast with Undo for 24 hours, and the playbook header history shows "v4 · 22 Dec, 10:14 · updated by Meera — Final notice Day 7 → Day 5, tone Standard → Firm" with a "Restore v3" link.

**States and edge cases.**

- First edit ever: no version history beyond v3 and a "Reset to original playbook" link.
- Restoring an old version creates a new version with the old content (no destructive rollback).
- Deleting a step that is the "waiting for approval" step removes those items from the approval list after a confirm.
- A playbook can be renamed to anything; if the name is blank it falls back to "Untitled playbook" and blocks saving.
- Variable check: unknown placeholders like `{po_number}` render as an amber chip "Unknown field — will be left blank".

**Copy examples.**

- Impact empty state: "No live follow-ups use the final notice right now. Your change will apply to the next sequence you start."
- Save modal title: "Save v4 of Standard 3-step?"
- Version line: "v4 · just now · Meera · Final notice Day 7 → Day 5"

**Acceptance checks.**

- [ ] Steps can be reordered, added, duplicated, deleted and retimed with validation hints
- [ ] Email preview uses real invoice data and updates live
- [ ] Tone change shows a diff and never overwrites custom text without asking
- [ ] Impact panel names affected customers, invoices, amounts and new dates
- [ ] Active runs update according to the chosen save option, and version history shows the change

#### 4.4 Seeing what customers replied: promises, disputes, "already paid", and the unsure ones

**Job.** Turn forty-one messy customer emails into a short list of decisions. For each reply Meera should see what the customer said, what the agent understood, how sure it is, and the one or two actions that resolve it.

**Seed state.** 41 replies. 11 are already closed automatically because a matching bank credit arrived (Sharma ×2, Patel INV-104, Patel's INV-105 invoice-copy request, Coastal INV-112, Sai Krishna INV-114, Vardhman INV-117, Indus INV-124, Rajdhani INV-128, Eastern Jute INV-138, Annapurna INV-140). The other 30 sit in `Needs review`: some are informational and only need filing, the rest need a decision. Counts by intent: promises 15, disputes 7, already-paid claims 7, requests 4, acknowledgements 2, OOO 1, auto-reply 1, unclear 2, stop or wrong contact 2. Time to reconcile numbers: 15 + 7 + 7 + 4 + 2 + 1 + 1 + 2 + 2 = 41.

**Layout.**

- **Filter chips row** under the page title: All, Needs review, Promises, Disputes, Already paid, Requests, Unclear, Auto-replies and OOO, Stopped. Each chip shows a count. A search field filters by customer, invoice, or words from the email.
- **List column (340 px).** Rows grouped by "Needs review" then "Handled", sorted newest first within each. Row anatomy: customer name and contact, intent badge with icon, invoice chips, agent's one-line gist in quotes or plain text, received time, and a confidence dot or state label ("Resolved · matched to TXN90002"). Selected row has a left green bar and tinted background.
- **Reading pane (flex).** Header: customer name, contact email, invoice chips, state ("Needs review" / "Resolved"), and a primary resolve action on the right. Then the email thread: each message as a quoted card with sender, time, body and attachments (Coastal's screenshot shows as a small image thumbnail with a filename). Below the thread, the **What I understood** card. Below that, any previous activity on these invoices (reminders sent, payments applied) collapsed to one line each, and a **Reply** area with a drafted response where relevant.
- **Context rail (300 px, moves below the thread under 1280 px).** Invoice cards for the invoices in the thread: number, amount, due date, days overdue, flags, outstanding. Customer mini-profile: total outstanding, average days late, and the rules that apply to them (e.g., "Konkan: never send a final notice — link to rule").

**What I understood card, by intent.** All cards share the same header: band pill, one-sentence reading in the agent's voice, and a "Show original email" link (the thread is always visible; the link highlights the relevant sentence in the original).

| Intent | Fields shown | Primary and secondary actions | Seed example |
|---|---|---|---|
| Promise | Installment rows: amount, date (resolved date with basis tooltip, e.g., "Friday = Fri 25 Dec"), firmness (Firm, Vague, Conditional). "Include in outlook" auto-set: Firm and on or before 31 Dec → Promised; Vague → Likely; Conditional → not counted. | **Record promise** · Edit date or amount · Not a promise | Deccan INV-107: ₹20,000 Fri 25 Dec (Firm) + ₹18,470 by 15 Jan 2027 (Firm, "mid-January" assumed). Shree Balaji: one payment of ₹9,55,330 on 5 Jan 2027 across INV-109 to 111. Ganga INV-120: ₹3,79,700, "week of 28 Dec", Vague. Konkan INV-126: Conditional, no date. Trident: ₹1,67,610 received, balance ₹5,84,590 by 31 Jan 2027. |
| Dispute | Type (damaged goods, pricing or PO mismatch, short shipment, no GRN or delivery proof, freight or charges, pending credit note, service or quality, other), what the customer says, amount disputed (stated or estimated, with a note when estimated), what they are asking for, suggested next step and owner. | **Record dispute and pause reminders** · Ask a colleague (creates task) · Not a dispute | Coastal INV-113: temperature above −18 °C for 6 hours; holding payment; ₹4,00,050. Deccan INV-106: PO ₹48/kg vs invoice ₹52/kg; wants revised invoice; ₹78,730. Vardhman INV-116: no GRN or signed challan; ₹5,09,820. Annapurna INV-139: freight charges; ₹4,15,450. Bharat Glass INV-135: ₹35,000 credit note pending (also tied to a payment). Indus INV-123: short shipment 460 of 500, asked for ₹49,689 invoice. Kaveri INV-103: damaged coils, asked for credit note. |
| Already paid | Claimed date, amount, reference or UTR, attachment. Bank match box: either "Matched to TXN90002 · ₹1,30,280 · 10 Dec" with a link, or "No matching credit yet · I'll watch the feed and check again on [date]". | **Confirm and link** (when matched) · Mark as claimed and watch bank · Draft a reply asking for UTR and date | Patel INV-104: UTR HDFCN52026122104471 matches TXN90002. Rajdhani INV-128: reply quotes UTR ICICR52026120998812; narration on TXN90001 names the customer and "INV 128" (the CSV feed has no reference column, so the UTR itself isn't cross-checked). Ganga INV-119: paid ₹40,670 on 15 Dec after 2% TDS, bank credit dated 11 Dec. Coastal INV-112: "paid 18 Nov", credit arrived 17 Dec. Annapurna INV-141: "Paid." — no credit found. Mysore INV-130: "settled against October advance" — no advance on record, credit arrived 17 Dec. Kaveri INV-103: "Already paid" — credit arrived next day. |
| Request | Subtype: resend document, revised invoice, contact change, extension request, other. Sub-fields vary: document type; proposed new date for extensions; old and new contact for contact changes. | Varies: **Send invoice copy** (auto-send allowed); **Verify and send revised invoice**; **Approve extension to [date]** / Decline / Suggest another date; **Update contact** | Patel INV-105: resend invoice (agent sent it next morning; INV-105 was paid on 16 Dec). Sai Krishna INV-115: new AP email `payables@saikrishnatex.example.com`, old unmonitored — agent proposes updating the contact and re-sending the last reminder. Rajdhani INV-129: Mr. Verma handles payments, phone `98xxxxxx21` — no email; options "Add contact with phone", "Create call task", "Keep emailing Sanjay". Indus INV-125: asks 15 more days; INV-125 was due 21 Nov, so agent reads it as 15 days from today = Wed 6 Jan 2027 and asks Meera to confirm; approving pauses reminders to that date and shows "₹97,880 moves out of December outlook". |
| Acknowledgement, OOO | OOO: return date, "pause until" date. Acknowledgement: no commitment; wait window suggested. | OOO: **Pause until 2 Jan** · Ignore. Ack: **Keep following up** · Snooze 3 days | Mehta INV-108 OOO until 2 Jan 2027 (pauses sequence; separately the broken-promise card notes the conflict). Mehta INV-108 "forwarding to finance": wait 3 days. Bharat Glass INV-136 "will check and revert": no date; keep sequence running; follow up in 3 days. Vardhman INV-118 "Noted." is routed to Unclear, not acknowledgement, because an open promise was already missed. |
| Stop or wrong contact | Which contact or address is affected, how many active sequences will pause, whether other invoices for this customer use the same address. | **Stop emails to this address** · Keep emailing (override) · Create call task | Nilgiri INV-122: "Who is this? Please stop emailing this address." → flags finance.nilgiritea@example.com; pauses both Nilgiri sequences; asks Meera to confirm a working contact. Highway INV-142: "Unsubscribe" → flags billing.highwayfreight@example.com; pauses sequence; offers call task. Copy under the button: "You'll need to phone them about INV-142 and INV-143 (₹3,02,860 outstanding after the 19 Dec credit, once applied)." |
| Auto-reply | Ticket number, detected pattern, "not counted as a reply". | **Pause 2 days, then continue** (default) · Stop sequence | Eastern Jute INV-137: automated ticket EJM-44817. |
| Unclear | Two or three ranked interpretations with a one-line reason each and an "expected consequence" line; "Something else…" free-text; optional "Ask the customer" drafted question. | **Use selected interpretation** · Ask the customer · Leave for later | Konkan INV-127: "Ok". Options: (1) Agrees to pay, no date [recommended] — "I'll ask when, and set a soft follow-up for 28 Dec"; (2) Acknowledges the reminder only — "I'll keep the sequence running and check in on 28 Dec"; (3) Annoyed or refusing — "I'll pause reminders and flag for a call". Vardhman INV-118: "Noted." — options: acknowledgement only [recommended], promise with no date, refusal to engage. |

**Thread behaviour.** Replies are grouped by customer and invoice. A customer writing twice on the same invoice (Kaveri, Mehta) shows one thread with both messages. When two messages conflict, a red `Conflicting signals` banner sits above the What I understood card: "On 14 Dec Kaveri asked for a credit note for damaged coils. On 20 Dec they wrote 'Already paid'. A credit of ₹78,110 arrived on 21 Dec. I think the payment settles INV-103 in full — but the damage claim may still need a credit note. Close the dispute or keep it open?" Two buttons: "Close as paid in full" and "Keep dispute open for credit note". This is recorded as a resolution note on the thread.

**Cross-invoice links.** A reply that mentions another invoice ("Will clear this along with the other one", "all three invoices") links the related invoices as chips on the reading pane, and the extraction spans them. For Trident the promise is one payment of ₹1,67,610 with two installments (₹1,67,610 received, ₹5,84,590 by 31 Jan 2027) attached to a set of three invoices, with a note "Allocation of the received amount is waiting in Payments."

**Bulk handling.** When two or more replies share a Clear reading and no open questions, the list header offers "Confirm all n" (for example, recorded promises that only need an acknowledgement). In the seed state there is at most one such group, so bulk is a low-priority build item.

**States and edge cases.**

- Empty filter: "No replies in Unclear. When I'm not sure what a customer means, they'll wait here for you."
- Reply arrives while reading (simulated by Refresh): new row slides in at the top with a "New" pill; reading pane does not jump.
- Attachment preview missing: shows filename chip "screenshot.png · 240 KB" with "Preview not available in this prototype".
- Very long email: thread body clamps at 12 lines with "Show full email".
- Reply on a paid invoice: "INV-104 is already paid. This reply may not need an action." with "Mark as read" and "Still record something".
- Composer draft: seeded per reply; Send changes state to "Sent · waiting for reply" and adds a Timeline event; no real email is sent, and a small footer in the composer says "Prototype: replies are simulated".

**Copy examples.**

- Not sure header: "I'm not sure what 'Ok' means here."
- Already paid, no match: "Annapurna wrote 'Paid.' for INV-141. I haven't seen a credit of ₹5,63,460 in the bank feed up to 21 Dec. I'll keep checking for 3 working days. If nothing arrives, I'll ask them for the date and UTR."
- Extension: "INV-125 was due on 21 Nov. I think Indus means 15 days from today, which is Wed 6 Jan 2027. If you approve, reminders pause until then and ₹97,880 moves out of December's outlook."

**Acceptance checks.**

- [ ] All eight intent types render their own structured card with the correct fields and actions
- [ ] Each seed reply in Appendix A.1 produces the reading described there
- [ ] Resolving a reply updates the invoice flag, pause state, outlook and sidebar badge
- [ ] Conflict banner appears for Kaveri, Indus, Mysore and Shree Balaji threads
- [ ] Unclear card requires a choice before the reply can be resolved, and choosing records a memory candidate where appropriate

#### 4.5 Working out whose payment came into the bank

**Job.** For each bank credit, give Meera a payer, the evidence, and a confidence band in under thirty seconds, and make it safe to say "I don't know" when the money carries no identity.

**Seed state.** 24 credits totalling ₹35,84,600. Tabs: Needs review 11 (₹15,24,940), Applied 10 (₹19,37,160), Unidentified 3 (₹1,22,500), All 24. The full transaction-by-transaction reading is in Appendix A.2.

**Layout.** Page title "Payments" with the four tabs as large filters, each showing count and total. Below, a master–detail split: list column 380 px on the left, workspace on the right.

- **List rows:** date, amount in tabular numerals, narration in mono truncated to two lines, the agent's proposal ("Trident Hardware Mart", "Not a customer payment", "I don't know whose this is"), and a state marker: band dot for review items, green tick for applied, violet question mark for unidentified.
- **Workspace header:** a three-step indicator, "1 Identify → 2 Allocate → 3 Confirm". Simple single-invoice payments skip step 2 visually; the indicator shows step 2 as "Prefilled".
- **Step 1 — Identify.** Three blocks:
  1. *The credit:* amount as the hero number, date and time received, full narration in a mono block with a copy button, bank reference and transaction ID. A "View in bank feed" link opens a small statement-style table with the three rows around it, so the narration never feels invented.
  2. *What I think:* `AgentNote` + `ConfidencePill`. "I think this is Trident Hardware Mart." / "I'm not sure whose this is." Then an **evidence table** with columns Signal, What I found, Strength. Signals the prototype supports: name in narration, contact name in IMPS or UPI narration, UTR or reference match to a customer reply, exact invoice amount, exact sum of two or three invoices, amount equals invoice minus a stated deduction, reply that announces the payment, payer history from memory, explicit invoice number in narration. Negative signals are shown too: "Shree Enterprises is not a customer", "Cash deposit has no payer name".
  3. *Not them?* A collapsible "Other possibilities" list with up to three scored alternatives and why they scored lower, then a customer search box. Choosing another customer updates the evidence table (signals that fail turn grey with a red "doesn't fit" tag) and records a correction for the learning loop.
- **Actions under step 1:** primary "Continue to allocation" (or "Confirm and close INV-128" for a clean single-invoice match); secondary "Change customer"; tertiary menu "Not a customer payment…", "Leave unidentified for now".
- **Step 2** is the split allocator, specified in 4.6.
- **Step 3 — Confirm.** "What will change" list written in plain sentences, then the primary button "Record payment". After recording: success panel with the same list now in past tense, links to the invoice, customer and activity log, an Undo button, and "Next payment in review →".

**The evidence-to-band rules used in the seed.**

| Situation | Band | Example |
|---|---|---|
| Name or UTR matches and amount equals one invoice exactly, no contradicting reply | Looks clear | Rajdhani TXN90001; Patel TXN90002; Annapurna TXN90010 |
| Two or three strong signals point to the same customer and the allocation is exact | Looks clear (allocation may still show alternatives) | Trident TXN90006 on payer; Sharma TXN90021 |
| Payer is clear but the amount needs interpretation (partial, deduction, split with a competing reading) | Needs your call | Ganga, Bharat Glass, Nilgiri, Konkan, Highway |
| Credit fits a customer and an invoice but a customer reply contradicts it | Needs your call + Conflicting signals | Shree Balaji, Mysore, Kaveri, Indus |
| No customer match, or a non-AR credit | Not sure | Shree Enterprises, UPI 12,500, cash deposit |

**Unidentified items get real screens, not an error.**

- **Shree Enterprises ₹75,000, 14 Dec, "NEFT CR-BARB0VJANDH-SHREE ENTERPRISES-".** Note: "There's no customer called Shree Enterprises. The closest name is Shree Balaji Polymers, but they pay as 'MANOJ AGARWAL/BALAJI' and none of their invoices is ₹75,000. I don't think this is theirs." Evidence table shows the name similarity as Weak and the amount as No match. Actions: search and assign to a customer (opens the allocator with this payment), "Create a new customer" (disabled with tooltip "Not available in this prototype"), "Not a customer payment", "Leave unidentified". Memory proposal if marked not a customer: "Treat 'SHREE ENTERPRISES' narrations as not a customer payment."
- **Cash deposit ₹35,000, 18 Dec, "CASH DEPOSIT-BRANCH 0451-".** Note: "A cash deposit at branch 0451. No payer name and no matching invoice. This is probably not a customer payment." Primary action "Mark as not a customer payment"; reason preselected "Cash deposit or bank credit". Completing this applies the existing rule R3 and shows the rule link.
- **UPI ₹12,500, 21 Dec, "UPI/CR/635011223344/9876543210@ybl/NA".** Note: "A UPI transfer from 9876543210@ybl. No name, no reference, and no invoice is ₹12,500. It could be a part payment from any customer with a small balance." Actions: search customer, or "Leave unidentified and remind me on 29 Dec" with a note field. The row shows the reminder date after saving.

**Applied tab.** Table of 10 applied payments: date, payer, amount, invoices settled, how ("Applied by ProcWing · Looks clear" or "Confirmed by Meera"), and row menu "View", "Reverse application". Reversing restores invoice status, sequence state, and outlook, records an activity event, and asks for a reason.

**Edge cases.**

- One credit covering two invoices (Sharma, Trident): the list row reads "Sharma Traders · 2 invoices".
- Narration contains an invoice number that belongs to a different customer than the name (simulated only in tests): name wins, conflict tag shown.
- Credit larger than total outstanding: after allocation, remainder is offered as advance on account in step 2.
- Payment arrives for a customer with no open invoices: payer identified, step 2 shows "No open invoices. Hold ₹X as advance on account?" with the advance option selected.
- Refresh with no new rows: sync popover says "No new transactions since 21 Dec, 11:59 pm."

**Copy examples.**

- Header note on Needs review: "11 payments need you. I've matched each one to a customer and an invoice where I can; where the money could go more than one way, I've said so."
- Not sure: "I can't tell whose this is yet. Here's what the bank gave us and what I checked."
- Not a customer payment confirm: "Marked as not a customer payment. It won't be counted in receivables or December's outlook."

**Acceptance checks.**

- [ ] Each of the 24 seed credits appears in the right tab with the reading from Appendix A.2
- [ ] Evidence tables show real seed values and at least one negative or weak signal for every Not sure item
- [ ] Changing the customer updates the evidence view and records a correction candidate
- [ ] Recording a payment moves it to Applied, updates totals, and offers Undo
- [ ] Unidentified items can be parked with a reminder date or excluded with a reason

#### 4.6 Splitting a payment across invoices: part payments, TDS, advances

**Job.** Let Meera map one bank credit to one or more invoices, with deductions and advances when the money is short for a reason, and never let the arithmetic stop balancing.

**Seed scenarios (also used in the demo).**

| Payment | Amount | The puzzle | What good looks like |
|---|---|---|---|
| Trident TXN90006 | ₹1,67,610 | Reply mentions three invoices; amount equals INV-133 + INV-134 exactly | One click to apply the exact-match proposal; INV-132 stays open with its promise |
| Ganga TXN90004 | ₹40,670 | Exactly 2% less than INV-119 | Allocate ₹40,670 + TDS deduction ₹830; INV-119 closes in full; TDS receivable tracked |
| Bharat Glass TXN90020 | ₹3,85,180 | INV-135 minus ₹35,000 credit note mentioned in the reply; no credit note on record | Meera chooses to record a pending credit-note deduction; task created; INV-135 closes with ₹35,000 tagged pending |
| Nilgiri TXN90005 | ₹2,00,000 | Part payment against INV-121; balance promised by 31 Dec | Partial allocation; INV-121 becomes Part-paid with ₹1,70,900 outstanding; promise confirmed |
| Deccan TXN90012 | ₹20,000 | Narration says ADVANCE, reply says ₹20,000 this Friday against INV-107 | Agent recommends INV-107 (reply evidence beats the word "advance"); advance option available |
| Konkan TXN90019 | ₹3,00,000 | "ON A/C", no amount in the reply; two open invoices | Agent recommends oldest-first (INV-126); an alternative to INV-127 is one click away |
| Highway TXN90018 | ₹50,000 | Reply on INV-143 promised ₹50,000 on 28 Dec; money came 19 Dec | Agent recommends INV-143 because the reply names it, and shows FIFO INV-142 as the alternative with a note that it arrived 9 days early |

**Layout of step 2 — Allocate.**

1. **Payment strip (sticky top).** Payer, amount, date, narration reference. On the right, the `AllocationBar` and the balance equation: `₹1,67,610 = ₹1,67,610 allocated + ₹0 unallocated`. When deductions are added, a second line shows what they settle on top of cash, e.g. `+ ₹830 TDS = ₹41,500 settled on INV-119`. The bar turns green with a tick when unallocated is zero.
2. **Proposal banner.** When there is more than one sensible reading, two or three proposal chips: "Exact match · INV-133 + INV-134 (recommended)" and "Oldest first · all to INV-132". Each chip carries a one-line consequence: "Closes 2 invoices; INV-132 stays open. Their email also mentioned INV-132, so I'd ask them to confirm." vs "Closes nothing; INV-133 and INV-134 stay overdue." Clicking a chip fills the allocation. The recommended chip is preselected by default so the common path is one click.
3. **Open invoices table.** Columns: include checkbox, invoice number (link), due date and age, invoice amount, already paid, outstanding, flags (Disputed, Promised 31 Jan, Sequence paused, Do not email), and an Apply `MoneyInput` with quick links "Full" and "Balance". Rows belonging to another customer never appear. Invoices with flags show a small inline note where it matters, e.g., "INV-113 is disputed — applying this payment may settle the dispute."
4. **Deductions.** Inside an invoice row, "Add deduction" expands a `DeductionLine`: type, amount, reference or note, and status. Two statuses exist: "Approved now" (TDS and bank charges) and "Pending document" (credit note, damage claim). Adding TDS to Ganga's row turns the row into: invoice ₹41,500 = cash ₹40,670 + TDS ₹830 → "Closes in full". Adding a pending credit note to Bharat Glass shows an amber callout: "There is no credit note for ₹35,000 on record. If you record this deduction, I'll create a task to raise it by Tue 29 Dec and show ₹35,000 as 'deduction pending credit note' until it exists." Radio alternative: "Apply only ₹3,85,180 and leave ₹35,000 open as part-paid", with the consequence spelled out.
5. **Advance / unallocated.** Any amount not applied can be handled explicitly with a segmented choice: "Hold as advance on account" (default when nothing is allocated) or "Leave unallocated" (only allowed when the user confirms; shown hatched on the bar). Advances appear on the customer page under "Unapplied advances" and are auto-suggested against the customer's next new invoice. The Deccan case shows the advance path: if Meera believes the narration over the reply, she chooses "Hold ₹20,000 as advance on account" and the customer page shows it waiting.
6. **Footer.** Secondary "Back to identify"; primary "Review and record" enabled only when unallocated is zero or explicitly parked.

**Validation rules.**

- No invoice row can receive more than its outstanding. Typing more clamps the value and shows "INV-133 has only ₹35,950 outstanding."
- Total allocated plus advance cannot exceed the payment. The excess stays visible in the bar and the primary button stays disabled until it is resolved.
- Deductions do not use cash. They are non-cash credits (TDS, credit note) settled against an invoice on top of the cash applied to it, and cash plus deductions on an invoice cannot exceed that invoice's outstanding.
- All amounts are whole rupees; entering paise is rounded with a tooltip.
- "Auto-allocate" button in the table header refills the currently selected proposal, so Meera can experiment freely and reset.

**Step 3 — Confirm.** Summary card titled "Record ₹1,67,610 from Trident Hardware Mart?" with three groups: invoices (INV-133 ₹35,950 → Paid; INV-134 ₹1,31,660 → Paid), what stays open (INV-132 ₹5,84,590, promised by 31 Jan 2027), and what ProcWing will do next (stop follow-ups on INV-133 and INV-134; keep INV-132 paused until 1 Feb; update Trident's position). Button "Record payment". On success: toast "₹1,67,610 recorded. 2 invoices closed." with "View INV-133", "Undo", and where relevant "See what I learned".

**The learning moment.** If Meera picks an allocation different from the agent's recommendation (for example, chooses oldest-first where the agent recommended exact match, or applies Deccan's ₹20,000 to INV-106 instead of INV-107), a toast offers a customer-scoped rule: "Got it. For Trident Hardware Mart, I'll put exact-amount matches before oldest-first." Buttons "Edit rule" and "That's not right". If she leaves it, the rule is saved on and visible in Memory. If she follows the recommendation, no rule is created. This is the main place where corrections turn into learning.

**Edge cases.**

- Payment already applied: step 2 opens read-only with a "Reverse application" action.
- Customer has no open invoices: table replaced by an empty state; advance option is the only way forward.
- Paying a disputed invoice in full: banner in step 3 "You're recording full payment against INV-113, which is disputed for temperature breach. This will close the invoice. The dispute will be marked 'resolved by payment'." Confirmation required.
- Paying against an invoice with an active promise: promise status updates to Partly kept and the remaining installment stays active.
- Two open invoices with identical outstanding (rare, synthetic test): the proposal marks both as "Oldest first" alternatives and does not pretend to know.

**Copy examples.**

- Trident proposal: "₹1,67,610 is exactly INV-133 + INV-134. Their email said all three invoices, so I'd confirm the allocation with them — I've drafted a one-line note you can send after recording."
- Bharat Glass callout: "Bharat Glass said they paid 'net of CN' for a ₹35,000 credit note for broken sheets in September. I can't find that credit note in the ledger."
- Advance: "If you hold this as an advance, it sits on Deccan's account and I'll suggest it against their next invoice."

**Acceptance checks.**

- [ ] Allocation bar and equation are always correct and update on every keystroke
- [ ] Over-allocation and over-deduction are impossible through the UI
- [ ] TDS, credit note pending, part payment and advance paths each reach a balanced confirm step
- [ ] Recording updates invoices, promises, sequences, customer position, outlook and Today
- [ ] Overriding a proposal offers a rule that then appears in Memory and changes the next matching run

#### 4.7 Seeing and managing what the agent has learned

**Job.** Make the agent's learning legible, specific and editable. Meera should be able to see why the agent did something, correct it, and trust that a wrong lesson can be removed without calling support.

**Seed state.** Ten active rules across four categories (Appendix A.5), two pending company-wide suggestions, and an activity log of 32 events from 9–21 Dec (including 1 rule learned and 2 suggestions raised on 21 Dec).

**Layout.** Page title "Memory" with the subtitle "What I've learned from you and your team. Turn anything off, change it, or teach me something new." Top-right buttons: "Teach ProcWing" (primary) and "Test a rule". Below, filter chips: All, Payment matching, Customers and contacts, Replies, Follow-ups, Suggestions (2), Activity. A search field. Then the list of `RuleCard`s grouped by category when All is selected.

**Rule card anatomy.** Each card is a white panel with:

- The rule statement in the agent's first-person, plain English, 15 px, one or two lines. Example: "When a bank narration mentions 'TRIDENT HW' or 'TRIDENT HARDWARE MART', it's Trident Hardware Mart."
- A row of metadata chips: category, scope ("Trident only", "All customers", "This contact"), and status ("On" green, "Off" grey, "Waiting for your approval" violet).
- A provenance line: "Learned from your correction on TXN90006 · 12 Dec" with a SourceLink; or "From 6 confirmed matches · last 2 weeks". Clicking opens the source with a highlight.
- Usage: "Used 2 times · last 4 days ago" with a "See where" link that lists the payments or replies where the rule fired.
- Controls on the right: an on/off switch with an accessible label ("Turn off rule: Trident narration"), an overflow menu with Edit, Delete, "Where this came from".

**The ten seeded rules and what each is for.**

| ID | Category | Statement | Scope | Why it is in the seed |
|---|---|---|---|---|
| R1 | Payment matching | When a narration mentions "TRIDENT HW" or "TRIDENT HARDWARE MART", it's Trident Hardware Mart. | Trident only | Shows a simple alias rule; the demo creates an extension of it |
| R2 | Payment matching | Shree Balaji Polymers pays from "MANOJ AGARWAL/BALAJI" — match on the contact name when the amount fits. | Shree Balaji only | Explains TXN90003 |
| R3 | Payment matching | Cash deposits and interest credits are not customer payments. | All customers | Learned 21 Dec from a correction; keeps cash deposit out of AR |
| R4 | Payment matching | Cheque deposits (CHQ DEP … CLG) only count as customer payments once cleared and identified. | All customers | Negative rule; shows the agent knows a tempting false positive |
| R5 | Payment matching | "CCC LOGISTICS" is a different company from Coastal Cold Chain. Do not match on similar names alone. | All customers | Negative rule with a named look-alike |
| R6 | Replies | Sai Krishna Textiles writes in Hinglish: "kal" means tomorrow, so "payment kal tak" means by tomorrow. | This customer | Explains reply 14 |
| R7 | Follow-ups | Never send Konkan Seafoods a final notice. They pay after their Dubai buyer remits; flag for a call instead. | Konkan only | Explains why no final notice is queued for INV-126 or INV-127 |
| R8 | Replies | Eastern Jute Mills auto-replies contain a ticket number. Don't count them as a reply; wait 2 working days and continue. | This contact | Explains reply 35 |
| R9 | Follow-ups | Shree Balaji Polymers pays all invoices together in their payment run on the 5th. Hold reminders until the 6th. | Shree Balaji only | Explains why their sequences are quiet in December |
| R10 | Customers and contacts | Highway Freight Carriers asked us to stop emailing billing.highwayfreight@example.com. Use phone only. | This contact | Explains why both Highway invoices (INV-142 and INV-143) are stopped for email |

**Pending suggestions (Suggestions tab).** These are broader lessons the agent noticed but will not apply until Meera agrees.

1. "You changed Trident's allocation from oldest-first to an exact-amount match on 12 Dec (INV-133 + INV-134). Should I try exact invoice-amount matches before oldest-first whenever an amount fits two or more invoices to the rupee?" Buttons: "Yes, for all customers" (turns into an active global rule), "Only for Trident" (customer-scoped rule), "No thanks" (dismissed, logged). Each answer shows what would have changed: "Trident is the only payment in review today where this applies."
2. "Three customers wrote that an invoice was already paid before we could find the credit in the bank (Coastal, Kaveri, Mysore). Should I add a line to your reply drafts asking for the payment date and UTR whenever someone says 'paid'?" Buttons: "Yes, update drafts", "No thanks". Impact line: "Affects drafts for 'already paid' replies such as Annapurna INV-141 (open now)."

**Teach ProcWing.** A right-side drawer with a small sentence builder: "When [a bank narration contains / a customer / an email from a contact says] [text], then [match it to customer / don't count it as a payment / pause reminders / flag for a call / …]." Scope defaults to the most specific sensible choice; a "Apply to all customers" switch makes it global after an explicit warning. Saving shows the rule card at the top of the list highlighted for two seconds.

**Test a rule.** A drawer with a text area and sample chips ("NEFT CR-KKBK0000555-KAVERI STEEL-", "Payment kal tak ho jayega", "CASH DEPOSIT-BRANCH 0451-", "IMPS/P2A/634512298811/MANOJ AGARWAL/BALAJI"). Result card shows two worked readings: for "NEFT CR-KKBK0000555-KAVERI STEEL-", "I'd read this as Kaveri Steel Works. Name match on 'KAVERI STEEL'. Rules that fired: none."; for "CASH DEPOSIT-BRANCH 0451-", "I'd read this as not a customer payment. Rule that fired: R3." This makes the rule system tangible without pretending to be a live model. Results for the four sample chips are seeded in the prototype, since the rules are not evaluated by a live model.

**Turning a rule off or deleting it.** Toggling off is instant, with a toast "Rule off. I'll go back to asking you about narrations like this." and an Undo. The card stays in place, muted, with "Off since today". Deleting opens a confirm that names the behaviour being lost: "Forget the rule about cash deposits? I'll ask you about credits like the ₹35,000 cash deposit on 18 Dec." Delete is soft (moves to Activity log as "Rule deleted") for the session, which supports the deep dive.

**Activity tab.** A chronological list of learning events: rules created, edited, toggled, deleted; suggestions approved or dismissed; corrections that did not become rules. Each row names the actor (Meera or ProcWing) and links to the object.

**Edge cases.**

- Search with no results: "No rules match 'TDS'. You can teach me one."
- A rule that was never used after 60 days shows a gentle suggestion chip: "Not used since October. Keep?" (one synthetic example, R4, can show this).
- Turning off R10 (phone only for Highway) does not re-enable emails by itself; the contact flag and the rule are shown as linked, with a note "This contact is also marked Do not email in Contacts. Change that on the customer page."

**Copy examples.**

- Page empty state (if all rules removed): "I haven't learned anything yet. When you correct me — a different customer, a different allocation, a reply I misread — I'll write the lesson here so you can see it."
- Toast after Trident correction: "Got it. For Trident Hardware Mart, I'll prefer exact-amount matches over oldest-first. See what I learned."

**Acceptance checks.**

- [ ] All ten rules render with the correct scope, source, usage and toggle state
- [ ] A new rule created in the split allocator appears at the top of Memory with the right source link
- [ ] Suggestions can be approved globally, narrowed to one customer, or dismissed, and each outcome changes the rule list
- [ ] Test a rule returns the seeded readings for the four sample inputs
- [ ] Toggle, edit and delete all work, show Undo or confirmation, and append to Activity

#### 4.8 Asking ProcWing questions

**Job.** Let Meera ask anything about what the agent has seen or done, in her own words, and get an answer she can check, trust and act on in one place.

**Entry and layout.** The top-bar input is always available. Typing a question and pressing Enter opens the Ask panel from the right (520 px, overlay on wide screens, full-screen on narrow). `/ask` is the full-page version: a centred conversation column 760 px wide, with suggested prompt chips above the input on an empty conversation:

- "What's due next week?"
- "Show open disputes"
- "Which promises are broken?"
- "What's Trident's full position?"
- "What changed since yesterday?"
- "What should I focus on today?"
- "How much will we collect this month?"

Each suggested question maps to a seeded answer. Free-text questions are matched by keyword to the closest seeded answer; if nothing matches, the agent replies honestly: "I can only answer from what's in this workspace right now — invoices, replies, payments and what I've learned. Try one of these," followed by the prompt chips. It never invents an answer outside the data.

**Anatomy of every answer** (the `AnswerBlock` component):

1. **Direct answer first**, one or two sentences with the headline number, in the agent's voice.
2. **Structure**, a table, cards or a short timeline, depending on the question.
3. **How I got this**, a collapsed line: "From 43 invoices, 41 replies, 24 bank credits and 6 recorded promises · as of 21 Dec, 11:59 pm", plus per-row SourceLinks in the table itself.
4. **What you can do next**, one to three buttons that either navigate or perform the action in the workspace (and change the relevant state).
5. **Follow-up chips**, two or three related questions.

**The seven seeded answers.**

**A. "What's due next week?"** The agent notices the ambiguity rather than guessing: "All 43 invoices are already past due, so nothing falls due next week by date. I think you mean what customers have promised for next week (Mon 28 Dec – Sun 3 Jan). Here's that:"

| Customer | Invoice | Amount | Promised for | Firmness | Source |
|---|---|---|---|---|---|
| Nilgiri Tea Estates | INV-121 balance | ₹1,70,900 | Thu 31 Dec | Firm | Reply 21 · 12 Dec |
| Mysore Spices Co | INV-131 | ₹2,79,770 | Sat 2 Jan | Firm | Reply 31 · 16 Dec |
| Ganga Fertilisers | INV-120 | ₹3,79,700 | Week of 28 Dec | Vague (likely, not counted as firm) | Reply 20 · 15 Dec |

Direct answer: "Firm promises for next week add up to ₹4,50,670 from two customers. Ganga's ₹3,79,700 cheque is probably coming that week too, but they haven't given a date. Just after: Shree Balaji Polymers ₹9,55,330 on Tue 5 Jan." Footer note: "Nothing firm is due this week (23–27 Dec). Deccan's ₹20,000 installment for Fri 25 Dec already arrived on 16 Dec and is waiting in Payments for your review." Follow-up chips: "What about January?", "Show me Ganga's position", "What's broken?".

**B. "Show open disputes."** Direct answer: "Five open disputes worth ₹14,39,050, including a ₹35,000 credit note that hasn't been raised yet. Two more look settled by payments this week and need your confirmation."

Table columns: Customer, Invoice, What they say, Amount in question, Days overdue, Next step, Action.

| Customer | Invoice | What they say | Amount | Days overdue | Next step | Action |
|---|---|---|---|---|---|---|
| Coastal Cold Chain | INV-113 | Reefer above −18 °C for 6 hours in transit; holding payment | ₹4,00,050 | 20 | Get temperature logs from ops before replying | Create task · Open reply |
| Deccan Agro Exports | INV-106 | PO rate ₹48/kg, invoice ₹52/kg; wants a revised invoice | ₹78,730 | 31 | Check the PO copy; if correct, revised invoice is about ₹72,674 | Open reply · Open invoice |
| Vardhman Auto Components | INV-116 | No GRN received; wants signed delivery challan | ₹5,09,820 | 55 | Send signed challan from dispatch records | Create task · Draft reply |
| Annapurna Foods | INV-139 | Disputing freight charges; says freight is on our account | ₹4,15,450 | 12 | Check the agreement before responding | Open invoice · Snooze 3 days |
| Bharat Glass Industries | INV-135 | ₹35,000 credit note pending since September for broken sheets | ₹35,000 | 61 | Raise the credit note; ₹3,85,180 already received net of it | Create credit note task |

Below the table, a quieter group: "Probably settled — confirm to close": Kaveri Steel Works INV-103 (₹78,110 paid in full on 21 Dec after a damaged-coils claim) and Indus Pharma INV-123 (₹54,010 paid in full on 21 Dec after a short-shipment claim for ₹4,321). Buttons: "Close both", "Review each". Follow-up chips: "Which of these is oldest?", "Draft a reply to Vardhman", "What's Trident's position?".

**C. "Which promises are broken?"** Direct answer: "Two promises are broken, worth ₹2,59,070. One was kept late and two are at risk."

Table: Customer, Invoice, Promised, Amount, Status, What I suggest.

| Customer | Invoice | Promised | Amount | Status | Suggestion |
|---|---|---|---|---|---|
| Mehta Logistics | INV-108 | ₹50,000 by 15 Dec (call with Priya, 4 Dec) | ₹50,000 | Broken · 7 days | Priya is out until 2 Jan. I drafted a short nudge to their finance team — send today or wait until 2 Jan. |
| Vardhman Auto Components | INV-118 | ₹2,09,070 by 19 Dec (call with Gurpreet, 8 Dec; "Noted." on 15 Dec) | ₹2,09,070 | Broken · 3 days | No dispute on INV-118 (their dispute is on INV-116). Draft a firm follow-up; a final notice would need your OK. |

Below: "Kept late: Sai Krishna Textiles INV-114, ₹5,05,760 promised for 12 Dec, paid 13 Dec." "At risk: Konkan Seafoods INV-126, ₹5,95,500 — conditional on their Dubai buyer (no date). Ganga Fertilisers INV-120, ₹3,79,700 — cheque promised in the week of 28 Dec (vague)." Buttons: "Review both drafts", "Call task for Vardhman". Follow-up chips: "Show me Mehta's position", "What's due next week?".

**D. "What's Trident's full position?"** A customer-position answer that reuses the customer page components. Header: Trident Hardware Mart · contact Imran Shaikh · 3 invoices, ₹7,52,200 outstanding before today's payment is applied.

Narrative in the agent's voice: "Trident owes ₹7,52,200 across three invoices, all past due. On 12 Dec they released ₹1,67,610 and said the rest would come by the end of January. That amount is exactly INV-133 plus INV-134, so if you apply it there (it's waiting in Payments), only INV-132's ₹5,84,590 stays open, promised for 31 Jan 2027."

Tables: invoices (number, due date, days overdue, amount, flag); money received (TXN90006, 12 Dec, ₹1,67,610, "waiting for your review"); promises (₹1,67,610 received per reply, ₹5,84,590 by 31 Jan 2027, Firm); replies (one, 12 Dec, the full sentence); follow-up state ("Reminders paused: payment received and promise active"); rules in play (R1). Actions: "Review the split", "Open customer page", "Draft a confirmation email". Follow-up chips: "What else is due in January?", "Show me Konkan's position".

**E. "What changed since yesterday?"** A grouped list, each line with a count and expandable rows.

- Payments in: 3 credits, ₹1,44,620. Kaveri Steel ₹78,110 → proposed for INV-103 (needs your OK, conflict with damage claim). Indus Pharma ₹54,010 → proposed for INV-123 (needs your OK, conflict with short-shipment request). UPI ₹12,500 → unidentified.
- Replies: 5. Kaveri Steel "Already paid, please check your account." Eastern Jute Mills auto-reply on INV-137 (ticket EJM-44817, not counted as a reply). Indus Pharma short-shipment email. Mehta Logistics out of office until 2 Jan 2027. Annapurna Foods "Paid." for INV-141 (no bank credit yet).
- Follow-ups delivered: 4 — Ganga Fertilisers INV-120 follow-up, Bharat Glass INV-136 follow-up, Eastern Jute INV-137 follow-up, and a reminder to Mehta Logistics INV-108 sent before Priya's out-of-office reply arrived that day.
- Rules: 1 added — R3, cash deposits and interest credits are not customer payments.
- Promises: none kept or broken yesterday; two older promises are still broken (Mehta, Vardhman).
- Summary line: "If you clear the two identified payments, ₹1,32,120 moves from 'in review' to 'in the bank' and December's collected figure rises to ₹20,69,280."

**F. "What should I focus on today?"** Direct answer: "These six, in this order. It should take about 15 minutes; it moves ₹6,97,470 and clears the one reply I couldn't read." Numbered list mirroring Today's cards, each with one line on why it is ranked there and a rough time ("Trident · 2 min · ₹1,67,610 waiting 10 days"), then: "Then, when you have another 20 minutes: the 7 remaining payments (₹8,77,470). Nothing breaks if they wait until after lunch." Button "Start with Trident" goes to the split allocator.

**G. "How much will we collect this month?"** Direct answer: "As of this morning, ₹19.4L is in the bank for December. If you clear the 11 payments waiting in review, that becomes ₹34.6L. With firm promises due by 31 Dec, ₹36.3L." Then the outlook table from 1.6, a short "What would change it" list (clear 11 payments +₹15.2L; Nilgiri keeps 31 Dec promise +₹1.7L included; Ganga cheque arrives before 1 Jan +₹3.8L upside; any dispute resolved + up to ₹14.0L), and a quiet line: "The full book is ₹98.9L, so ₹62.6L sits outside this month's figure — some promised for January, some in dispute, and most with no promise at all. January already has ₹18.7L in firm promises." Button "See how I worked this out" not needed here; buttons: "Open Payments", "Show January promises". Follow-up chips: "Which promises are broken?", "What's at risk?".

**Edge cases and behaviours.**

- Ask keeps conversation history within the session; closing and reopening the panel keeps the thread. "New question" clears the thread back to the chips.
- Answers reflect state changes. After Trident is recorded, asking "What's Trident's full position?" shows ₹5,84,590 outstanding and the answer to "How much will we collect this month?" shows the higher collected figure. This is the clearest proof that the prototype is one connected system.
- Long answers in the side panel are clamped at two blocks with "Open full answer" leading to `/ask?q=…`.
- The panel has a visible disclaimer in the footer: "Answers come only from this workspace's data."
- Asking a customer name directly ("Kaveri") resolves to the full-position answer for that customer.

**Acceptance checks.**

- [ ] All seven suggested questions return the specified answer with the exact figures
- [ ] Every row or citation in an answer links to the underlying entity
- [ ] At least three actions inside answers change workspace state (draft nudges, close disputes, open split)
- [ ] Answers update after state changes
- [ ] Unknown questions get the honest fallback, not a fabricated answer

#### 4.9 Supporting screens

These are not separate requirements in the brief, but the eight areas constantly link into them. Each is specified once here.

**Invoice detail (`/invoices/[invoiceNo]`).**

- Header: invoice number, customer link, amount as hero, due date and days overdue, payment status and flags as chips, and buttons "Start follow-up" (or "View sequence"), "Record payment" (goes to Payments filtered to that invoice), "Ask about this invoice".
- Position strip: invoice amount, received, deductions, outstanding. Example after Ganga is recorded: ₹41,500 invoice, ₹40,670 received, ₹830 TDS, ₹0 outstanding, closed in full.
- Timeline: sequence events (scheduled, sent, awaiting approval, paused with reason), replies with intent badge and gist (links into Replies), payments and allocations (links into Payments), promise events, notes. Upcoming scheduled steps appear muted below a "Coming up" divider.
- Right rail: customer mini card (outstanding, contact, next promise), the memory rules that applied to this invoice, related invoices from the same reply thread.
- Representative states in the seed: INV-132 (open, promised 31 Jan, sequence paused), INV-119 (TDS), INV-113 (disputed, 20 days), INV-103 (paid in full with dispute left open), INV-122 (do-not-email).

**Customer position page (`/customers/[slug]`).**

- Header: customer name, contacts (with flags such as `AP contact updated`, `Do not email`), total outstanding, and buttons "Start follow-up", "Ask about this customer", overflow "Log a call" and "Add note".
- Agent summary: two or three sentences generated from state. For Trident: "Trident owes ₹7,52,200 across 3 invoices, all past due. ₹1,67,610 arrived on 12 Dec — exactly INV-133 + INV-134 — and is waiting for your review. They said the rest would come by the end of January; I've recorded ₹5,84,590 against 31 Jan 2027." After the split is recorded, the first number changes to ₹5,84,590 and the text reflects it.
- Stat strip: Outstanding · Overdue · Promised (amount and nearest date) · In dispute · Unapplied advances.
- Sections in tabs or stacked cards: Invoices (same table component as the ledger, filtered to the customer, with allocation shortcuts), Payments (applied and pending), Promises (including kept and broken), Replies (threads), Follow-up state (active sequences and pauses), Memory rules that mention this customer, Activity.
- Seed examples: Trident (the richest, also used in Ask), Ganga (TDS and vague cheque promise), Kaveri (dispute then payment), Konkan (conditional promise, no final notice), Highway (unsubscribe).

**Ledger (`/invoices`).**

- Tabs: Invoices (43) and Customers (20).
- Invoices table columns: invoice number, customer, due date, age bucket (1–15, 16–30, 31–60, 60+ days), amount, outstanding, flags as small chips (Disputed, Promised, Part-paid, Do not email, In sequence), next step ("Follow-up Fri 25 Dec", "Final notice awaiting OK", "Paused — promise until 5 Jan", "—").
- Saved filters above the table: All, Needs chasing (overdue, no promise, no dispute, sequence not active), Promised, Disputed, No reply yet, Paid this month. Column header sorting. Search by customer or invoice.
- Selecting rows raises the bulk bar: "4 invoices selected · ₹6,12,400" with "Start follow-up", "Ask about these", "Clear". Select-all respects the current filter and says so ("Select all 23 matching").
- Customers table columns: customer, primary contact, open invoices, outstanding, oldest due, promise summary, next step. Rows link to the customer page.
- The ledger is a view over the same store, so an invoice paid from Payments shows its new status here immediately. 43 rows is small enough to render without virtualisation.

**Settings-lite (`/settings`, from the avatar menu).**

- *Autonomy defaults:* the rows from 1.1 as switches with consequence copy ("Final notices wait for your approval. 3 are waiting now."). Turning one on or off shows a confirm naming affected counts.
- *Sending window and holidays:* weekdays, start and end time, holiday list (25 Dec, 1 Jan). Shared with Follow-ups › Rules; editing here changes the same source.
- *Notifications:* which events earn a sidebar badge; digest time.
- *Data and demo:* "Reset demo to the start of 22 Dec" (confirm), "Data notes" (opens the appendix summary), "Prototype disclaimer".
- The component gallery lives at `/settings/components` and is linked only from here.

#### 4.10 Cross-cutting behaviours

- **One clock.** `NOW` is fixed at 22 Dec 2026, 9:30 am IST. Every "today", "yesterday", "days late" and "in 3 days" is computed from it. The real system clock is never read.
- **One source of numbers.** All totals, counts, outstanding amounts, outlook buckets and queue sizes come from selectors over the store. Components never hard-code a figure that can be derived. Copy strings inside seeded Ask answers that must contain numbers are generated from the same selectors.
- **Undo.** Reversible actions (record payment, start sequence, toggle rule, save playbook, close dispute) show a toast with Undo for 6 seconds. Undo applies the inverse action and appends an activity event. Reversing an applied payment later lives in the Applied tab and asks for a reason.
- **Persistence.** State is saved to `localStorage` under `procwing-demo-v1` so a refresh does not lose the demo; "Reset demo" clears it and reloads the seed. A query flag `?fresh=1` forces a clean start for reviewers.
- **Prototype honesty.** The top bar carries a small "Demo" chip with a menu (Guided tour, Reset demo, Data notes). Footer of the Ask panel, the reply composer and the follow-up sheet each say in one quiet line that sending is simulated. No screen pretends to have sent a real email.
- **Focus and announcements.** Opening a sheet moves focus to its first field or heading; closing returns focus to the trigger. Toasts and async answer reveals use polite live regions. Page titles update per route.

---

## Part IV — Build, content, test and prepare

### Phase 5 — Build the clickable prototype

**Goal.** A working, seeded, static web app where every path in 2.5 works by clicking and the state changes are real.

**Estimated effort.** 46 focused hours (six build days, see the schedule).

#### 5.1 Stack and why

**Decision D4 — Next.js (App Router) + TypeScript + Tailwind CSS, with Zustand for state and lucide-react for icons.** The prototype is a client-side app built with Next.js and exported as plain static files (`output: "export"`): no Node server at runtime, no database, no API routes, no server actions, no middleware. Next.js gives file-system routing that mirrors the route map in 2.3 one file per screen, typed route params, `next/font` self-hosting of the three fonts, and a static `out/` folder that runs anywhere and deploys to Vercel or any static host without rework. Component reuse across the many similar cards and tables works as in any React app, and hot reload keeps iteration fast. Interactive screens are Client Components; route files stay thin (metadata, params, `generateStaticParams`) and render the client screens from `src/screens/`. State lives in a single module-level Zustand store persisted to `localStorage`, so client-side navigation through `next/link` keeps the demo state without page reloads. Charts (only the small outlook bar and allocation bar) are hand-built with divs and SVG, so no chart library is needed. Playwright is optional and used only for a smoke script.

**Next.js rules the build must respect** (a static export has no server at runtime):

- `next.config.ts` sets `output: "export"`, `trailingSlash: true` (so a static host serves `/payments/TXN90006/` from `index.html` without rewrite rules) and `images: { unoptimized: true }`.
- No server-only features: no route handlers, server actions, `cookies()`, `headers()`, middleware, ISR, or `redirects`/`rewrites` in config. `app/page.tsx` is a tiny client component that calls `router.replace("/today")` on mount.
- Each dynamic route (`[txnId]`, `[invoiceNo]`, `[slug]`, `[id]`) exports `generateStaticParams()` from the seed, one entry per ID, and renders a small "not in this workspace" state for an ID that is not in the seed instead of throwing.
- Any component that reads `useSearchParams()` (inbox filters, selected reply, `/ask?q=`) sits inside a `<Suspense>` boundary, which static export requires. URL state is written with `router.replace()` so the back button is not filled with filter changes.
- Hydration: the store persists to `localStorage` with `skipHydration: true`. A client `AppShell` calls `rehydrate()` once after mount and shows a skeleton shell until `hydrated` is true, so the prerendered HTML and the first client render always match. `?fresh=1` clears the saved state before hydrating.
- Fonts come only from `next/font/google`; there is no `<link>` to fonts.googleapis.com and no other external request at runtime.

Fallback if the build environment cannot run Node: a single self-contained `index.html` with vanilla JavaScript modules, built last-in, first-out from the same seed and the same route paths. This is a contingency, not a plan.

#### 5.2 Project layout

The prototype lives in `prototype/` inside the assignment folder, so `plan.md`, the source files and the mockup travel together.

```text
procwing-agent-ux-assignment/
  README.md, plan.md, invoices.csv, bank_transactions.csv, sample_replies.md, playbook.json, examples.xlsx
  scripts/
    build_seed.py          (Phase 0: builds the JSON seed from source files + curated metadata)
    validate_seed.py       (Phase 0: 77 independent checks, writes docs/phase0-verification.md)
    check_docs_consistency.py (Phase 0: checks docs/data-notes.md tables against the seed)
    validate_behaviour.py  (Phase 1: checks the behaviour model against the seed, writes docs/phase1-verification.md)
    validate_ia.py         (Phase 2: checks the information architecture against the seed, behaviour and docs, writes docs/ia-verification.md)
    validate_design.py     (Phase 3: checks the design system against plan §3, CSS, fonts, gallery and keyboard; writes docs/design-verification.md)
    test_gallery_keyboard.cjs (Phase 3: Node test for prototype/design/keyboard.js — 87 assertions)
  docs/
    data-notes.md          (Phase 0 output, also summarised as Appendix A)
    phase0-verification.md (generated report from validate_seed.py)
    behaviour-model.md     (Phase 1 output: autonomy, bands, voice, pause reasons, lifecycles, outlook, attention)
    phase1-verification.md (generated report from validate_behaviour.py)
    information-architecture.md (Phase 2 output: objects, shell, routes, cross-links, story of the day, Today's seed state)
    ia-verification.md     (generated report from validate_ia.py)
    design-system.md       (Phase 3 output: visual direction, colour, typography, layout, motion, components, primitives, accessibility, keyboard map, gallery)
    design-verification.md (generated report from validate_design.py)
    deep-dive.md           (Phase 8 output: demo script, rationale, Q&A)
    issues.md              (Phase 7 bug and feedback log)
  prototype/
    package.json
    next.config.ts         (output: "export", trailingSlash: true, images.unoptimized)
    tsconfig.json
    postcss.config.mjs
    public/                (placeholder payment screenshot, placeholder invoice PDF)
    src/
      app/                 Next.js App Router: one folder per route (see 2.3)
        layout.tsx         (next/font, globals.css, AppShell: sidebar, top bar, Ask panel, toasts)
        page.tsx           (client redirect to /today)
        today/page.tsx
        replies/page.tsx
        payments/page.tsx
        payments/[txnId]/page.tsx
        invoices/page.tsx
        invoices/[invoiceNo]/page.tsx
        customers/[slug]/page.tsx
        followups/page.tsx
        followups/playbooks/[id]/page.tsx
        memory/page.tsx
        ask/page.tsx
        settings/page.tsx
        settings/components/page.tsx
      styles/            tokens.css (design tokens), globals.css (Tailwind v4 entry + @theme inline + base layer),
                         components.css (14 components + 7 primitives), fonts.ts (next/font/google config)
      lib/               format.ts (inr, dates, plural), selectors.ts, proposals.ts, answers.ts
      data/
        types.ts         (seed data contract; written in Phase 0)
        behaviour.json   (Phase 1 behaviour model: authored rules applied to the seed)
        behaviour-types.ts (TypeScript contract for behaviour.json)
        behaviour.ts     (typed export BEHAVIOUR)
        ia.json          (Phase 2 information architecture: objects, shell, routes, cross-links, story, Today's queue)
        ia-types.ts      (TypeScript contract for ia.json)
        ia.ts            (typed export IA)
        design.json      (Phase 3 design system: tokens, typography, layout, motion, components, keyboard, gallery map)
        design-types.ts  (TypeScript contract for design.json)
        design.ts        (typed export DESIGN)
        seed/            meta.json, customers.json, invoices.json, replies.json, payments.json,
                         promises.json, playbook.json, rules.json, activity.json, sequences.json,
                         scenarios.json (all generated by scripts/build_seed.py in Phase 0)
      store/             useWorkspace.ts (state, actions, persist, reset)
      components/
        ui/              Button, Card, Sheet, Modal, Toast, Tabs, Chip, MoneyInput, Popover, EmptyState
        domain/          ConfidencePill, EvidenceChip, EvidenceTable, AgentNote, DecisionCard,
                         AllocationBar, DeductionLine, Timeline, DiffView, RuleCard, AnswerBlock,
                         SequenceTimeline, InvoiceTable, ReplyRow
        shell/           AppShell.tsx, Sidebar.tsx, TopBar.tsx, AskPanel.tsx, DemoChip.tsx
      screens/           client screens ("use client") rendered by the route files:
        Today.tsx, Replies.tsx, ReplyReader.tsx, Payments.tsx, PaymentWorkspace.tsx,
        Invoices.tsx, InvoiceDetail.tsx, Customer.tsx, Followups.tsx, PlaybookEditor.tsx,
        Memory.tsx, Ask.tsx, Settings.tsx, Gallery.tsx
      demo/              GuidedTour.tsx, tourSteps.ts
    design/              Phase 3 static component gallery, opened from file:// (not built, no network):
                         gallery.html, gallery.css, keyboard.js (UMD keyboard map + resolver), gallery.js (demos)
    tests/smoke.spec.ts   (optional)
```

Route files stay thin: each `page.tsx` is a server component that exports `metadata` and, for dynamic segments, `generateStaticParams()` computed from the seed, then renders the matching client screen from `src/screens/` with the route params (for example `app/payments/[txnId]/page.tsx` renders `<PaymentWorkspace txnId={params.txnId} />`). Fonts and the persistent shell live in `src/app/layout.tsx`. Nothing under `app/` touches the filesystem, environment variables or the network.

#### 5.3 Seed, store and derived state

The JSON files in `data/seed/` hold typed records keyed by stable IDs (`INV-101`, `R-14`, `TXN90006`, `P17`, `R1`); `data/types.ts` is the contract and the seed is the single file set to edit when a number changes. Next.js imports the JSON directly (TypeScript `resolveJsonModule`), and `generateStaticParams()` in the dynamic route files reads the same IDs.

The store exposes state slices (customers, contacts, invoices, replies, payments, promises, playbooks, rules, suggestions, activity, ui) and a flat list of actions. Actions are the only way state changes; components dispatch them and read through selectors.

| Action family | Examples |
|---|---|
| Payments | `identifyPayment`, `recordPayment(txnId, {allocations, deductions, advance})`, `markNotCustomerPayment`, `parkUnidentified`, `reversePayment` |
| Replies | `resolveReply(replyId, resolution)`, `recordPromise(replyId, installments)`, `recordDispute`, `closeDispute`, `approveExtension`, `updateContact`, `setDoNotEmail`, `sendDraft`, `markAcknowledged` |
| Follow-ups | `startSequence(invoiceIds, playbookId, options)`, `pauseSequence`, `resumeSequence`, `sendNextStep`, `approveFinalNotice`, `cancelSequence`, `savePlaybook(playbookId, draft, applyMode)`, `restoreVersion` |
| Memory | `answerCorrection(context)` (creates toast rule), `toggleRule`, `editRule`, `deleteRule`, `addRule`, `decideSuggestion(id, choice)`, `dismissSuggestion` |
| Ask and UI | `ask(question)`, `snoozeDecision`, `undoLast`, `resetDemo`, `setTourStep` |

Derived selectors compute everything the screens display: `outstanding(invoice)`, `invoiceFlags(invoice)`, `reviewQueue()`, `todayQueue()`, `outlook()`, `customerPosition(slug)`, `openDisputes()`, `promises(state)` (with derived status), `memoryUsage(ruleId)`, `askAnswer(questionId, state)`. Because `askAnswer` reads current state, the Ask answers stay truthful after actions.

**Next.js store wiring.** `useWorkspace.ts` creates one module-level Zustand store, not one per component, so state survives client-side navigation between routes. It persists to `localStorage` under `procwing-demo-v1` with `skipHydration: true`; `AppShell` rehydrates once after mount and shows a skeleton until `hydrated` is true, which prevents hydration mismatches with the prerendered page. A `?fresh=1` query flag clears the saved key before hydrating and is then stripped with `router.replace()`. Filters, the selected reply or payment, and the Ask question are read from the URL with `useSearchParams()` inside `<Suspense>` and written with `router.replace()`. Nothing in the store talks to a server: every read comes from the seed or from `localStorage`.

The matching logic in `proposals.ts` is deterministic and small: it scores candidates from seed evidence plus live state (for example, once Trident is applied, TXN90006 leaves the review list). It is not an algorithm showcase; it exists so the UI can recompute the same recommendation after a correction.

#### 5.4 Build order: walking skeleton first

The first build day produces one complete story end to end, even if most other cards are inert. Each later block widens coverage. "Done when" is the test to run before moving on.

| Block | Hours | Scope | Done when |
|---|---|---|---|
| B0 Walking skeleton | 5 | Next.js scaffold (App Router, static export, `next/font`, Tailwind tokens), shell, seed, store with rehydration, Today with the real queue in read-only form, Payments list and workspace step 1–3 for Trident, invoice and customer pages reflecting allocations, reset demo | Clicking Today → Trident card → exact-match proposal → Record payment turns INV-133 and INV-134 to Paid, changes Trident's page, drops the Today count from 6 to 5, and moves ₹1,67,610 from "In review" to "In the bank" in the outlook |
| B1 Ledger and pages | 5 | Full invoices table with filters and bulk bar, customers tab, invoice detail, customer page with all sections, sample states | All 43 invoices and 20 customers are reachable; INV-119, INV-113 and INV-103 show their expected states from the seed |
| B2 Replies | 8 | Inbox filters and list, reading pane, thread view, all eight intent cards, conflict banners, composer with drafts, bulk confirm if time | Every seeded reply in Appendix A.1 opens with the right card; resolving Konkan's "Ok" updates INV-127 and its sequence; composing a reply adds a timeline event |
| B3 Payments complete | 8 | All 24 credits, evidence tables, alternatives, unidentified flows, TDS, credit-note pending, partial payments, advances, proposal chips, memory toast on override, Applied tab with reverse | Each of the 11 review payments reaches a balanced confirm step with the expected outcome; cash deposit becomes not-a-customer-payment; Shree Enterprises and UPI can be searched and parked |
| B4 Follow-ups | 8 | Active runs table with pause/resume/stop/send, playbook editor with steps, preview, tone diff, impact panel, save modal and versions, rules tab, start sheet for invoice, customer and group with pre-flight exclusions | Moving final notice to Day 5 and saving "future steps only" creates v4 and changes the Active runs projections for the named invoices; starting from Ganga's page excludes INV-119 with a reason and passes the vague-promise warning |
| B5 Memory and Ask | 8 | Memory tabs, rule cards, toggle/edit/delete, suggestions, teach, test a rule, activity; Ask panel and page, seven seeded answers, state-reactive figures, answer actions, unknown fallback | Asking the seven questions returns the figures in 4.8; after recording Trident's split, "Trident's full position" reports ₹5,84,590 outstanding and the outlook answer reflects the new collected total |
| B6 Polish and demo | 4 | Guided tour, data notes drawer, keyboard shortcuts, empty and loading states, narrow-width pass, accessibility pass, copy QA, build and deploy | A first-time viewer can follow the nine-step demo path without help; all checks in Phase 7 pass |

#### 5.5 What "clickable" means here: state-change contract

The prototype does not need a backend, but every scripted action must visibly change state. This table is the checklist for B0–B6.

| Action | Must update |
|---|---|
| Record Trident split (INV-133 + INV-134) | Invoices to Paid; TXN90006 to Applied; Trident position and summary; Today queue (card removed, brief count and total drop by ₹1,67,610); outlook (In review −₹1,67,610, In the bank +₹1,67,610); sequences on INV-133/134 end; activity log; optional new rule in Memory |
| Accept Ganga TDS | INV-119 closes in full; TDS receivable ₹830 recorded; reply 19 resolves; outlook moves by ₹40,670; deduction visible on invoice and customer page |
| Record Bharat Glass pending credit note | INV-135 closes with ₹35,000 tagged "deduction pending credit note"; task created; outlook moves by ₹3,85,180; Ask open disputes shows the credit-note task |
| Mark cash deposit as not a customer payment | TXN90016 moves to Unidentified with reason; excluded from AR totals; activity event; rule R3 "used 2 times" |
| Resolve Konkan "Ok" as "agrees to pay, no date" | Reply resolves; draft question added to composer or sent; soft follow-up scheduled 28 Dec; INV-127 timeline updates; memory not changed |
| Approve extension for Indus INV-125 | New promise or extension date 6 Jan 2027; reminders paused to 6 Jan; ₹97,880 shown as moving to January in the impact copy; reply resolves |
| Close Indus dispute as paid in full | Dispute flag removed from INV-123 with resolution note; reply resolves; Ask open disputes list drops the item |
| Update Sai Krishna AP contact | New contact active; old contact flagged; sequence continues to the new address; reply 15 resolves |
| Save playbook v4 (final notice Day 5, Firm) | Version history v4; Active runs projections and "awaiting OK" dates change for affected sequences; Rules unaffected |
| Start follow-up from Ganga customer page | INV-120 gets sequence active; Active runs gains a row; Vague-promise warning acknowledged in timeline |
| Turn R7 off | Rule muted with an amber consequence note ("2 active Konkan sequences would become eligible for a final notice once their replies are resolved"), toast Undo, and Activity entry |
| Ask any question | Answers read live state; at least "What's Trident's full position", "What should I focus on today", "What changed since yesterday" and "How much will we collect this month" change after the actions above |

#### 5.6 Demo reliability

- No network calls at runtime; fonts are self-hosted by `next/font`, so nothing is fetched from outside the built app.
- No randomness, no real clock. Every animated timing (toast, shimmer, highlight) is cosmetic only.
- One reset path: the Demo chip → Reset demo, which clears `localStorage`, reloads the seed, and returns to `/today`. The `?fresh=1` query flag does the same on first load.
- The app is a static Next.js export (`out/`), tested in current Chrome and Edge on Windows and in Safari if available. A `README.md` at the root gives four commands: `npm install`, `npm run dev` (serves on `localhost:3000`), `npm run build` (writes the static export to `out/`), and `npx serve out` to preview the export exactly as a static host would. Deploying `out/` to Vercel, Netlify or GitHub Pages is a stretch step in Phase 8; a zipped `out/` folder plus the source is an acceptable submission if hosting is not possible.
- A "presenter" query flag (`?presenter=1`) hides the demo chip and enlarges the cursor highlight if needed during the deep dive.

#### 5.7 If time runs short: the cut line

Priorities are fixed so the build can stop gracefully.

- **P0, never cut:** shell and tokens; Today queue; Trident, Ganga and Bharat Glass payment paths; Nilgiri partial and one advance/choice case; Konkan "Ok", Deccan promise and Indus conflict in Replies; unidentified credits; playbook editor with impact panel and save choice; start follow-up for a customer with exclusions; Memory list with toggle and the toast-to-rule loop; all seven Ask answers; reset demo.
- **P1, cut only after P0 is polished:** Kaveri and Mysore conflicts; extension request; contact-change and do-not-email flows; group start; test a rule; teach a rule; versions restore; reverse payment; guided tour.
- **P2, first to cut:** bulk reply confirm, edit-rule form (toggle and delete stay), Activity tab detail, component gallery polish, presenter mode, hosted deployment, charts beyond the outlook card.

#### 5.8 Outputs and exit checklist

- [ ] `prototype/` runs locally with `npm run dev` and `npm run build` writes a static export to `out/` that also works when served by `npx serve out`
- [ ] Walking skeleton path works end to end (B0 test)
- [ ] Every row of the state-change contract (5.5) passes by hand
- [ ] Reset demo returns to the exact seed state, and `?fresh=1` does too
- [ ] No console errors or hydration warnings on any route; zero runtime network requests (fonts self-hosted by `next/font`); every route in 2.3 exists as a static page in `out/`
- [ ] README run instructions tested on a clean checkout or copy

---

### Phase 6 — Content, microcopy and the guided tour

**Goal.** Give the prototype finished language and a built-in way to be shown. Most copy is specified alongside components in Phase 4; this phase produces the remaining generated content and the tour.

**Estimated effort.** 4 focused hours, overlapping the second half of the build.

#### 6.1 Microcopy rules

- Buttons say what happens: "Record payment", "Start follow-up · 4 invoices", "Close as paid in full", "Send invoice copy". Never "Submit" or "OK".
- The agent is "I"; the product is "ProcWing"; Meera is "you". The company is never named beyond "your team".
- Headlines on decision cards are questions when a decision is needed, statements when information is being reported.
- Errors say what happened, why, and the next step: "INV-133 has only ₹35,950 outstanding. Reduce the amount or add a deduction."
- Avoid AI clichés: no "intelligent", "seamless", "empower", "revolutionise", "supercharge". The agent proves its intelligence through specifics.
- Numbers in copy use Indian grouping and the same words as the UI: "₹1,67,610", "₹14.0L", "31 Jan 2027". A lakh figure is used only above ₹1,00,000 and always in headlines or summaries, never in tables.
- Never say "failed" about a customer; say "the amount doesn't match" or "they haven't replied".

#### 6.2 Email variants for the playbook editor

The three steps and their Standard wording come from `playbook.json`. Friendly and Firm variants are written for each step so tone switching produces a real diff. Friendly reminder example:

> Dear {contact_name},
> Just a gentle nudge that invoice {invoice_no} for Rs {amount_inr}, due on {due_date}, is still open. Whenever you get a moment, could you let us know the likely payment date?
> Warm regards,
> Accounts Receivable

Firm final notice example:

> Dear {contact_name},
> Invoice {invoice_no} for Rs {amount_inr}, due on {due_date}, remains unpaid and is now significantly overdue. Please arrange payment within three working days, or reply today with the payment date and reference. If we do not hear from you, we will escalate the matter internally.
> Regards,
> Accounts Receivable

The Firm variant of the final notice is the one used in the demo diff when the tone is switched. Subject lines remain as in the playbook for Standard; Friendly uses "A gentle reminder: {invoice_no}" and Firm keeps "Final notice: {invoice_no} overdue".

#### 6.3 Drafted replies the agent offers

| Trigger | Draft (first lines) |
|---|---|
| Konkan "Ok" resolved as "agrees to pay" | "Thank you for confirming, {contact_name}. Could you share the expected payment date for INV-127 (Rs 4,74,070)? We'll mark it on our side and follow up only if we don't hear back." |
| Annapurna "Paid." with no bank credit | "Thanks for letting us know, {contact_name}. We can't trace the credit for INV-141 (Rs 5,63,460) yet. Could you share the payment date, mode and UTR so we can find it quickly?" |
| Nilgiri wrong address | "Apologies for the trouble. We've stopped emails to this address. Could you confirm the right contact for invoices INV-121 and INV-122?" |
| Vardhman dispute on INV-116 | "Thank you for flagging this. We're checking the signed delivery challan for INV-116 and will share it shortly. If you can send the PO or GRN reference you have, that will help us match it faster." |
| Trident allocation confirmation (after recording) | "Thank you for the payment of Rs 1,67,610. We've applied it to INV-133 and INV-134, which closes both. The balance on INV-132 is Rs 5,84,590, which we've noted for end of January — please confirm that works." |
| Mehta nudge to finance (seeded broken promise) | "Hello, Priya mentioned on 4 Dec that Rs 50,000 against INV-108 would be released by 15 Dec. We haven't received it yet. Since she is away until 2 Jan, could your finance team let us know the status?" |
| Vardhman INV-118 broken-promise follow-up | "Dear Gurpreet, you mentioned on 8 Dec that INV-118 (Rs 2,09,070) would be paid by 19 Dec. We haven't received it yet. Please share the payment date and reference so we can update our records." |

#### 6.4 Seeded activity and attachments

- The Activity log contains roughly 30 events between 9 and 21 Dec that match the story: 10 auto-applied payments, 14 follow-ups sent, 3 replies recorded without a match yet, 3 payments parked, 1 rule learned on 21 Dec and 2 suggestions raised. These are generated from the seed rather than hand-written twice.
- Coastal's reply carries an attachment card named `payment-screenshot.png`; clicking opens a simple placeholder image with the text "Screenshot preview (prototype)". Invoice detail offers "View invoice PDF" which opens the same kind of placeholder.
- The notification bell is intentionally absent; badges and the Today queue are the notification model.

#### 6.5 Guided tour

A "Demo" chip in the top bar opens a menu with "Start guided tour". The tour is a 9-step overlay (one step per stage of the demo path in 2.5). Each step shows a small card anchored near the relevant control: a title, one sentence of what to notice, and buttons "Next" and "Skip tour". The tour never auto-clicks anything; it highlights and waits. Steps:

1. Today: "This is the whole morning: six decisions, what I handled, and the month's outlook."
2. Trident: "I can identify the payer, but the money could go to two different places. Try the recommended split."
3. Ganga and Bharat Glass: "Two deductions with different risk: TDS is routine, the credit note isn't on record."
4. Unidentified credits: "I can't identify these. It's fine to say so."
5. Replies: "Read Konkan's 'Ok', Deccan's two installments and Indus's conflict."
6. Playbook: "Move the final notice to Day 5 and see who it touches before you save."
7. Start a follow-up: "Start one from Ganga's page and see what gets left out."
8. Memory: "Everything I learned from your corrections is here, and you can switch it off."
9. Ask: "Ask what's due next week, then look at Today again."

#### 6.6 Outputs and exit checklist

- [ ] Every button, header, empty state and toast in the spec has final copy in the build (no lorem ipsum, no "TODO")
- [ ] Tone variants for all three steps exist and produce clean diffs
- [ ] Seven reply drafts written and wired to their triggers
- [ ] Tour works on all nine steps and can be skipped at any point
- [ ] Data notes text reviewed for accuracy against Appendix A

---

### Phase 7 — QA, usability testing and polish

**Goal.** Prove the prototype is internally consistent and understandable before it is shown, fix what the tests surface, and freeze the build.

**Estimated effort.** 6–8 focused hours.

#### 7.1 Data and ledger integrity checks

Run these after every build block that touches state. They can be a small test file or a manual checklist on a fresh reset.

| Check | Expected |
|---|---|
| Seed totals | 43 invoices · ₹98,88,360 · 20 customers · 41 replies · 24 credits · ₹35,84,600 |
| Tabs on Payments | Needs review 11 (₹15,24,940) · Applied 10 (₹19,37,160) · Unidentified 3 (₹1,22,500) · All 24 |
| Today queue | 6 cards + 4 grouped rows; "Also waiting" payments total ₹8,77,470 |
| Outlook | In the bank ₹19,37,160 · In review ₹15,24,940 · Promised by 31 Dec ₹1,70,900 · Likely ₹3,79,700 · At risk ₹14,04,050 (+₹35,000 CN pending) · Not a customer receipt ₹1,22,500 |
| Trident | ₹35,950 + ₹1,31,660 = ₹1,67,610; INV-132 untouched at ₹5,84,590 |
| Ganga | ₹41,500 − 2% (₹830) = ₹40,670; INV-119 closes only when the TDS line is added |
| Bharat Glass | ₹4,20,180 − ₹35,000 = ₹3,85,180; invoice does not close as plain part-paid when the CN deduction is added |
| After every identified payment is cleared | 19 invoices closed, 4 part-paid (INV-121, INV-107, one of INV-126/127, one of INV-142/143), 20 untouched; cash-applied outstanding ₹64,26,260; with ₹35,830 deductions, gross invoice balance ₹63,90,430 |
| Outlook after Trident split only | In the bank ₹21,04,770 · In review ₹13,57,330 |
| Outlook after all 11 review items confirmed sensibly | In the bank ₹34,62,100 · In review ₹0 · Promised by 31 Dec ₹1,70,900 → ₹36,33,000 |
| Ask cross-check | "How much will we collect this month?" matches the Today outlook card in every state |
| Search for hard-coded money | No component contains a literal rupee figure that a selector could produce |
| Reset | After reset, every figure above returns to the seed value |

#### 7.2 Heuristic review, adapted for agent UX

Review each screen against these questions and log findings with severity.

1. **Visibility of what the agent is doing.** Can Meera tell what ProcWing has already done, what it will do next, and what is waiting on her?
2. **Match to her world.** Does the language sound like receivables (invoice, UTR, TDS, credit note, on account, advance, payment run), not like software (entity, score, pipeline, classification)?
3. **Control and freedom.** Can she undo, snooze, edit, turn off, override, go back? Is every irreversible or money-changing action confirmed with its consequences named?
4. **Trust calibration.** Is every "Looks clear" backed by visible evidence? Does any "Not sure" screen nudge her toward a guess or preselect an interpretation in a misleading way? (For Not sure, the recommended option may be marked, but "Ask the customer" and "Leave for later" are equally visible.)
5. **Consistency.** Do the same concepts look and behave the same everywhere (confidence pills, amounts, dates, flags, chips)?
6. **Recognition over recall.** Are the figures she needs to decide visible in the place she decides, rather than on another page?
7. **Error prevention and recovery.** Are over-allocation, over-deduction, double application, or emailing a do-not-contact address impossible or clearly warned?
8. **Quiet by default.** Is anything shouting that is not urgent? Do routine actions stay in the log rather than the queue?
9. **No dark patterns.** Is the agent's preferred answer ever styled to make the honest alternative hard to find? Are "Not today" and "Change" always available?
10. **First-time clarity.** Would someone who has never seen the product understand the three confidence bands within the first screen?

#### 7.3 Task-based usability test

Five participants who are comfortable with business software but not necessarily in receivables. Each session is 30 minutes, think-aloud, on a fresh reset. The moderator reads the task and does not help unless the participant is stuck for 60 seconds.

| # | Task | Success looks like | What to watch for |
|---|---|---|---|
| T1 | "It's 9:30 on Tuesday morning. Open the workspace and tell me what needs you today and what you'd do first." | Reads the queue, identifies top items and why, notices outlook or handled log | Does the brief sentence make sense? Is "Looks clear / Needs your call / Not sure" understood? |
| T2 | "Trident's payment has been sitting for 10 days. Record it correctly and tell me what is still open afterwards." | Picks or accepts exact-match proposal (INV-133 + INV-134), records, correctly says INV-132 ₹5,84,590 stays open | Does anyone blindly accept oldest-first? Is the consequence line read? |
| T3 | "Ganga Fertilisers paid less than the invoice. Close INV-119 properly." | Adds TDS deduction of ₹830, sees invoice close in full | Is "deduction" discoverable? Is TDS understood? |
| T4 | "A customer replied 'Ok'. Decide what to do without guessing." | Opens Konkan reply, sees Not sure options, chooses an interpretation or "Ask the customer", reads consequence | Does the Not sure card feel honest rather than broken? |
| T5 | "Change the final notice so it goes out on Day 5, and tell me which customers are affected." | Moves the step, reads impact panel, names at least two affected customers or their invoices, saves future-only | Is the impact panel noticed before Save? Is the save-choice modal understood? |
| T6 | "Last week you corrected the agent on how it reads bank narrations. Find what it learned and stop one rule from applying." | Finds Memory, locates a rule, toggles it off, explains what changes | Is provenance clear? Is turning off discoverable? |
| T7 | "Your manager asks: how much will we collect this month? Get an answer and explain what's included." | Uses Today outlook or Ask; distinguishes in bank, in review, promised, at risk | Does she trust the number? Can she explain the difference between in review and promised? |

Record for each: completed (yes/partial/no), time, confidence rating (1–5), quotes, and friction points. Also run a five-second test on the Today screenshot: show it for five seconds, then ask "What does this product help this person do?" and "What needs attention first?"

#### 7.4 Accessibility, compatibility and robustness pass

- Keyboard-only run of T2, T4 and T5. Focus order follows visual order; no traps inside sheets or modals.
- Contrast check on all text and chip combinations; status never conveyed by colour alone.
- Zoom to 125% and 150% at 1440 width; check at 1024 width that no action is clipped and the Replies context rail stacks properly.
- Chrome and Edge on Windows; Safari or Firefox if available. Load the static export with the network set to offline in DevTools: the app and its self-hosted fonts must render with no failed requests. Reload a deep link such as `/payments/TXN90006/` directly to confirm the export resolves it. Check the browser console and Next.js build output for hydration warnings.
- `prefers-reduced-motion` emulation in DevTools: no transforms, no lost information.
- Console clean on all routes; refresh mid-flow restores state; reset works from any route.

#### 7.5 Triage and freeze

Log every issue in `docs/issues.md` with severity: P0 (broken flow, wrong number, dead end on a scripted path), P1 (copy or comprehension problem that a participant hit), P2 (polish). Fix all P0 and P1; leave P2 unless it takes under ten minutes. After the freeze, only P0 fixes are allowed, each re-tested against 7.1.

#### 7.6 Outputs and exit checklist

- [ ] Integrity table (7.1) passes on a fresh reset and after the full demo path
- [ ] Heuristic review completed and logged
- [ ] Five usability sessions run; findings summary written; P0/P1 fixes verified
- [ ] Keyboard, contrast, zoom, width and offline checks done
- [ ] Build frozen and tagged (e.g., `v1.0-demo`)

---

### Phase 8 — Deep-dive preparation and submission package

**Goal.** Make the submission easy to open and easy to judge, and make the walkthrough compelling and defensible.

**Estimated effort.** 8 focused hours.

#### 8.1 Submission package

| Item | What it contains | Why the reviewer cares |
|---|---|---|
| `prototype/` (source) and `out/` (static export from `npm run build`) | The clickable mockup | The main deliverable |
| Hosted URL (stretch) | The `out/` export deployed to Vercel (or any static host), with a `?fresh=1` link | One-click access |
| `README.md` | What it is, three commands to run, the nine-step demo path, what is simulated, where the data notes are | Lets a reviewer start without guessing |
| `plan.md` | This plan | Shows the thinking and process |
| `docs/data-notes.md` | Dataset choice, arithmetic, reply and payment tables, synthetic layer | Honesty about what came from the brief and what was added |
| `docs/deep-dive.md` | Narrative, 12–15 minute script, 5-minute version, rationale, trade-offs, Q&A | Preparation for the next round |
| Backup recording (optional) | 3-minute screen capture of the Trident flow and the Ask answers | Insurance if the live demo has technical trouble |

#### 8.2 Walkthrough outline (12–15 minutes)

| Time | Segment | What to show | What to say |
|---|---|---|---|
| 0:00–1:30 | Framing | Today screen in the background | Meera's day, the eight areas, one scripted Tuesday. State the three ideas: she decides, the agent shows its work, corrections are visible and reversible. |
| 1:30–3:30 | Starting the day (req 1) | Today: brief, six cards, grouped rows, outlook, changed since yesterday, handled | Why the home is a decision queue, not a dashboard. Point out what the agent did without her. |
| 3:30–5:30 | Payments and splits (req 5, 6) | Trident evidence → two proposals → record → toast → INV-133/134 paid. Ganga TDS. Bharat Glass pending credit note. | Why confidence is words plus evidence. Why exact match beats oldest-first when evidence says so, and why she still decides. How TDS and missing credit notes are handled without pretending they are part payments. |
| 5:30–7:00 | Replies (req 4) | Konkan "Ok" Not sure card; Deccan two installments; Indus conflict; Kaveri thread | Uncertainty as a designed state. Promises with dates, firmness and outlook effect. Conflicts are never averaged into a confident answer. |
| 7:00–8:30 | Follow-ups (req 2, 3) | Start a follow-up from Ganga's page with exclusions; playbook editor: move final notice to Day 5, tone diff, impact panel, save v4 future-only | Starting is one sheet with the consequences shown. Changing a live playbook names exactly who is affected before saving. |
| 8:30–9:30 | Memory (req 7) | The rule learned from the Trident correction; pending suggestion; toggle a rule; test a rule | Learning is inspectable, scoped, editable and reversible. Company-wide rules need her approval. |
| 9:30–10:30 | Ask (req 8) | "What's due next week?" clarification, "Open disputes", "How much will we collect this month?" after the earlier actions | Answers clarify ambiguous questions, cite sources, and reflect the state we just changed. |
| 10:30–11:30 | Return to Today | Shorter queue, updated brief, updated outlook, handled log | Closing the loop: the day got lighter and the numbers stayed true. |
| 11:30–13:00 | Reflection | Optional slides or just talk | Key decisions and trade-offs, what I would test with real Meeras next, what production would need, roadmap. |

**Five-minute version if time is short:** Today → Trident split → Konkan "Ok" → playbook impact panel → Memory toggle → Ask outlook.

#### 8.3 Rationale talking points by design decision

- **Decision queue instead of a dashboard.** Meera's problem is not lack of data; it is deciding which of forty things to look at. Exception-based triage with value and urgency visible shrinks the morning to a short list. Routine work appears only as a quiet log.
- **Three confidence bands with evidence, not percentage scores.** Percentages are uncalibrated and invite blind trust or blanket distrust. Bands change behaviour: clear means confirm, needs your call means choose, not sure means interpret or ask. Every band is backed by named evidence that links to its source.
- **Risk-tiered autonomy.** The agent acts alone where an action is reversible and routine inside an approved playbook, and asks where money or relationships are at stake. This is how the work actually leaves Meera's plate without her losing control.
- **Conflicts are surfaced, never averaged.** When a customer says one thing and the bank says another, the product shows both and asks one question. These are the moments where an AR executive's judgment is worth the most.
- **Corrections are the product.** Each correction is one click, produces a plain-English rule, is scoped narrowly by default, and is visible and switchable in Memory. Broader lessons wait as suggestions. That is how the agent needs her less over time without becoming unpredictable.
- **Playbook changes show blast radius.** Editing a live sequence is like editing a running campaign. Naming the exact customers, invoices and new dates before saving makes the change safe, and versioning makes it reversible.
- **Ask clarifies instead of hallucinating.** "What's due next week?" is answered with a clarifying distinction because all invoices are overdue. Answers cite sources, reflect live state, and say what the agent cannot answer.
- **Indian AR specifics are first-class.** TDS percentages, credit notes, lump sums, on-account credits, cheques, UTRs, Hinglish and payment runs are in the data model and the copy, not footnotes.

#### 8.4 Trade-offs and alternatives considered

| Choice made | Alternative rejected | Why |
|---|---|---|
| Workspace-first with Ask available everywhere | Chat-first assistant | Most of Meera's work is reviewing structured things (invoices, payments, allocations). Chat is a powerful secondary surface, not the primary one. |
| Exception queue with grouped rows | Show every agent action as a card | Prevents approval fatigue; the "Handled for you" log keeps transparency without demanding attention. |
| Words and evidence for confidence | Percentage scores or no confidence at all | Percentages are misleading without calibration; no confidence hides the agent's uncertainty. |
| Exact-amount match recommended when evidence is strong | Always oldest-first (FIFO) | FIFO is the accounting default and stays as an explicit alternative, but the reply and the exact sum are real evidence. Meera sees both and decides. |
| Plain-English, scoped, editable rules | Opaque model that "just learns" | Trust and debuggability. A rule Meera can read is a rule she can correct. |
| Final notices need approval by default | Full automation | Final notices are relationship-critical; automation is available but opt-in with a named consequence. |
| Light, warm ledger aesthetic | Generic dark SaaS or chat UI | Feels like a tool for finance work; supports density and long reading. |
| Clickable code prototype | Static Figma screens | The split allocator, tone diffs and Ask answers are interactive by nature; code shows states and consequences more convincingly. |
| Desktop-first | Mobile-first | Meera's job is done at a desk with a bank statement and spreadsheet beside her. |

#### 8.5 Anticipated questions and prepared answers

| Question | Answer in brief |
|---|---|
| How does the agent know how confident it is? | Three bands map to explicit evidence patterns (seeded here): exact amount plus name or UTR is clear; ambiguous allocation or deductions need Meera; no reliable signal is not sure. In production the bands would be calibrated against Meera's override rate per band, and a band that gets overridden often is treated as miscalibrated. |
| Won't Meera still face a long approval queue every morning? | The queue is capped and grouped, routine actions are pre-handled, and the goal is for it to shrink as rules accumulate. The metrics to watch are time in the workspace and how long decisions sit. The autonomy switches let her move more work to "act and tell" as trust grows. |
| What if it learns the wrong thing? | Every rule is visible with its source, scoped narrowly by default, toggleable, editable, deletable and testable. Global rules wait as suggestions. She can also see where a rule was used. |
| Why not auto-match everything? | Partial payments, TDS, credit notes, advances and conflicts all change what a customer owes or what the forecast can claim. The agent applies only what is unambiguous and reversible; everything else is a decision. |
| Why does the Trident card not just apply the exact match? | It is a multi-invoice allocation of a large amount that contradicts the customer's own email ("all three invoices"). It is the textbook case for a one-click human confirmation with a recommendation. |
| Where does the data come from and what did you invent? | Invoices, replies, bank feed and playbook are the assignment files. Reply timestamps, the promise ledger (including two broken promises), ten learned rules and the agent's activity history are a documented seed layer listed in Appendix A.4. |
| What is real and what is simulated in the prototype? | All interactions and state changes are real in the browser. Matching and confidence are pre-seeded, not model output. Emails and bank sync are simulated and the UI says so. |
| How would this connect to a real bank and ERP? | Out of scope for the mockup. In production: bank statement feed or MT940/CSV import, ERP for invoice master and posting, mailbox integration for replies. The workspace objects map to those sources. |
| What about replies on WhatsApp or phone calls? | The Reply object and intent cards are channel-agnostic; a call note or WhatsApp thread would create the same promise or dispute record. The prototype is email-first because the sample data is email. Call tasks already exist as an action. |
| How do you handle multiple users or a manager's view? | Designed for one AR executive. The outlook card and Ask answer already serve the manager's question; formal manager dashboards and multi-approver routing are roadmap. |
| What metrics would show it works? | Morning time in the workspace, decisions aging, auto-applied share, correction rate per rule, promise kept rate, forecast accuracy (promised vs collected), override rate on "Looks clear", DSO. |
| Why is "next week" answered with a question? | On 22 Dec no invoice is due next week; the answer shows the agent understands dates and asks what she meant instead of returning an empty list or guessing. |
| What about GST, TDS certificates and actual accounting entries? | The prototype records the deduction and creates the follow-up task (TDS certificate, credit note). Posting entries is downstream accounting. |
| What would you do with two more weeks? | Usability-test with practising AR executives, calibrate confidence, build more reply/rule cases, add call tasks and WhatsApp, add a manager view, and test group follow-up at scale. |

#### 8.6 Rehearsal and demo-day checklist

- [ ] Two timed dry runs of the 12–15 minute script on the build that will be shown
- [ ] A one-page cue card listing the nine clicks and the numbers to quote (₹1,67,610; ₹830 TDS; ₹35,000 CN; ₹19.4L → ₹34.6L → ₹36.3L)
- [ ] Backup: local build and a short screen recording in case hosting or network fails
- [ ] Fresh reset immediately before the session; browser zoom and window size checked; notifications silenced
- [ ] Every question in 8.5 answered once out loud without reading

#### 8.7 Final submission checklist

- [ ] Prototype opens from the README instructions or the hosted link
- [ ] Demo path works from a fresh reset without any dead end
- [ ] `plan.md`, `README.md`, `docs/data-notes.md`, `docs/deep-dive.md` present and consistent with the build
- [ ] No placeholder text, no console errors, no broken links
- [ ] Package zipped with a clear top-level folder name, or link submitted with view access checked

---

## Part V — Schedule, risks and decisions

### 9. Schedule at a glance

The plan assumes twelve working days at roughly 8 focused hours per day. Phase 6 content work runs in parallel with the second half of the build.

| Day | Primary work | Hours | Output at end of day |
|---|---|---|---|
| 1 | Phase 0: decode brief and data · Phase 1: behaviour model | 4 + 4 | Scenario pack, verified arithmetic, autonomy and confidence rules |
| 2 | Phase 2: IA, routes, story of the day | 8 | Sitemap, route map, demo path, seed state of Today |
| 3 | Phase 3: tokens and component gallery | 8 | Token file, gallery page with every component state |
| 4 | Phase 4: specs 4.1–4.4 | 7 | Today, follow-ups start, playbook editor, replies written |
| 5 | Phase 4: specs 4.5–4.10 · project scaffold | 7 + 1 | Payments, split allocator, memory, Ask, supporting screens specified; prototype folder initialised |
| 6 | B0 walking skeleton · B1 start | 5 + 3 | Trident end to end; shell, seed, store |
| 7 | B1 finish · B2 replies start | 2 + 6 | Ledger, invoice and customer pages complete; inbox reading pane started |
| 8 | B2 finish · B3 payments start | 2 + 6 | All reply cards working; evidence tables and unidentified flows started |
| 9 | B3 finish · B4 follow-ups start · Phase 6 copy | 2 + 6 (+2) | All 24 credits handled; active runs, start sheet; tone variants and drafts written |
| 10 | B4 finish · B5 memory and Ask start · Phase 6 tour | 2 + 6 (+1) | Playbook editor and versions complete; Memory and Ask core working |
| 11 | B5 finish · B6 polish · Phase 7 QA and usability tests · final copy | 2 + 4 + 1 (+2) | Ask state-reactive answers complete; tour and polish; test findings logged |
| 12 | P0/P1 fixes · Phase 8 packaging and dry run | 2 + 6 | Frozen build, README, deep-dive pack, two rehearsals |

---

### 10. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Eight required areas plus supporting screens is too much to build well | High | High | Fixed seed, reusable components, P0 cut line (5.7), walking skeleton first, no real backend or model |
| Visual or interaction polish eats build time | Medium | High | Tokens and gallery done on Day 3; B6 time-boxed to four hours; P2 cut first |
| Numbers disagree between screens or after actions | Medium | High | Single selectors, integrity checks (7.1), Ask answers computed from state, reset before every test |
| Source data ambiguity (spreadsheets disagree) confuses the reviewer | Low | Medium | Decision D2 documented in the prototype's data notes; synthetic layer listed in Appendix A.4 |
| Design feels like a generic AI dashboard | Medium | High | Explicit direction in 3.1, design review at end of B0 and B3 against 3.1, no gradients or percent-confidence clichés |
| Too many approvals make the agent look like extra work | Medium | Medium | Most items pre-handled in seed; queue capped at six; grouped rows; routine paths one click |
| Ask feature feels brittle or fake | Medium | Medium | Seven deeply designed answers, honest clarification and fallback, no invented answers |
| Usability testers misread the confidence bands or "deduction" | Medium | Medium | Test on Day 11, adjust labels or helper copy on Day 12, re-test affected task |
| Live demo fails on the day (network, fonts, machine) | Low | High | Static local build, font fallbacks, backup recording, rehearsal on the presentation machine |
| Time is lost to low-value extras (activity details, gallery, presenter mode) | Medium | Medium | Everything beyond P0 is explicitly cuttable; the guided tour stays last |

---

### 11. Decision log

Change any of these before Day 3; after that they are part of the build.

| ID | Decision | Default | Reason | If changed |
|---|---|---|---|---|
| D1 | Scripted day | Tue 22 Dec 2026, 9:30 am IST | Everything in the files is in the past; clean weekdays for date maths | Re-date relative labels and promise statuses |
| D2 | Bank dataset | `bank_transactions.csv`; `examples.xlsx` bank sheet excluded | Avoids double-counting; CSV is the consistent 24-credit feed | Would require rebuilding the payment tables and totals |
| D3 | Money format | `₹1,67,610`; lakh shorthand in headlines | Familiar to Indian users, compact | Global formatter change |
| D4 | Prototype stack | Next.js (App Router) + TS + Tailwind + Zustand, static export (`output: "export"`), in `prototype/` | File-system routes mirror the screens, `next/font` self-hosts fonts for offline demos, static `out/` deploys anywhere | Single-file HTML fallback if Node is unavailable |
| D5 | Agent voice | First person "I", calm, specific | Makes uncertainty and ownership natural | Copy pass across seeded texts |
| D6 | Today queue | Six individual cards plus grouped rows | Short enough to read in two minutes, covers all categories | Re-rank or swap cards in seed |
| D7 | Autonomy defaults | Act and tell for routine steps and clear single-invoice matches; ask for final notices, splits, deductions, conflicts | Risk-tiered control | Toggle defaults and seed "handled" list would shift |
| D8 | Learning scope | Customer-scoped rules saved after a correction; company-wide rules proposed as suggestions | Safe learning without surprises | Adjust 4.7 and toast behaviour |
| D9 | Ask surface | Side panel plus full page; seven seeded intents; honest fallback | Available everywhere, deep when needed | Panel-only would simplify, full-only is slower |
| D10 | Synthetic seed layer | Reply dates, two broken promises, ten rules, activity history; documented | Needed to make the day real; kept honest | Removing it weakens broken promises and memory demos |
| D11 | Theme | Light only | Matches the ledger-on-paper direction; saves time | Dark mode only if all P0 work is done |
| D12 | Hosting | Static build in repo; hosted link is a stretch | Works offline, zero cost | Deploy on Day 12 if time allows |

---

## Part VI — Appendices

### Appendix A — Data pack

This appendix is the working reference for the seed. Appendix A.1–A.3 come directly from the assignment files; A.4–A.6 are derived or synthetic and marked as such.

#### A.1 Reply classification (41 replies)

| # | Customer | Invoice(s) | Intent | What ProcWing reads and does |
|---|---|---|---|---|
| 1 | Sharma Traders | INV-101 | Promise · firm | ₹75,090 by 30 Dec 2026. Closed early: TXN90021 (₹1,74,130, 20 Dec) covers INV-101 and INV-102. |
| 2 | Sharma Traders | INV-102 | Promise · firm, cross-invoice | "Along with the other one" read as ₹99,040 on the same date. Closed early by TXN90021. |
| 3 | Kaveri Steel Works | INV-103 | Dispute · damaged goods | 2 of 10 coils damaged; asks for a credit note for the damaged quantity; amount not stated. Threaded with #4 and TXN90022. |
| 4 | Kaveri Steel Works | INV-103 | Already paid · no reference | "Check your account." Matched to TXN90022 ₹78,110 on 21 Dec. Conflicts with #3; Meera decides whether to close as paid in full or keep the damage claim open. |
| 5 | Patel Packaging | INV-104 | Already paid · UTR | UTR HDFCN52026122104471 ("yesterday"). Matches TXN90002 ₹1,30,280 on 10 Dec. Closed automatically. |
| 6 | Patel Packaging | INV-105 | Request · resend invoice | Agent sent the invoice copy under Act-and-tell; INV-105 was paid on 16 Dec (TXN90013), closing the thread. |
| 7 | Deccan Agro Exports | INV-106 | Dispute · pricing or PO mismatch | PO says ₹48/kg, invoice ₹52/kg; asks for revised invoice. ₹78,730 in question; revised total would be about ₹72,674 if the whole invoice is at ₹52/kg. Needs PO check. |
| 8 | Deccan Agro Exports | INV-107 | Promise · partial, two installments | ₹20,000 on Fri 25 Dec (Firm) + ₹18,470 by 15 Jan 2027 (Firm, "mid-January" assumed). Installment 1 appears to have arrived 16 Dec: TXN90012 ₹20,000, narration "ADVANCE". |
| 9 | Mehta Logistics | INV-108 | Acknowledgement | Forwarded to finance; no commitment. Wait three days. Sits beside the seeded broken promise (₹50,000 by 15 Dec). |
| 10 | Mehta Logistics | INV-108 | Out of office | Away until 2 Jan 2027. Sequence paused until 2 Jan. |
| 11 | Shree Balaji Polymers | INV-109, 110, 111 | Promise · firm, multi-invoice | ₹9,55,330 in the payment run on 5 Jan 2027. Recorded. Conflict: TXN90003 ₹1,26,100 (11 Dec) equals INV-110 exactly; confirm whether INV-110 is already paid. |
| 12 | Coastal Cold Chain | INV-112 | Already paid · claimed 18 Nov, screenshot, no reference | Bank credit TXN90015 ₹90,960 arrived 17 Dec (29 days after the claimed date). Matched automatically; claim logged. |
| 13 | Coastal Cold Chain | INV-113 | Dispute · service or quality | Reefer above −18 °C for 6 hours in transit; holding payment. ₹4,00,050. Reminders paused; task to get logs from ops. |
| 14 | Sai Krishna Textiles | INV-114 | Promise · firm, Hinglish | "Kal tak" = by tomorrow; received 11 Dec, so promised for 12 Dec. Paid 13 Dec (TXN90007 ₹5,05,760): Kept late by one day. |
| 15 | Sai Krishna Textiles | INV-115 | Request · contact change | New AP email payables@saikrishnatex.example.com; old address unmonitored. Needs Meera to update the contact and resend the last reminder there. |
| 16 | Vardhman Auto Components | INV-116 | Dispute · no GRN or delivery proof | Not on their books; no GRN; asks for signed delivery challan. ₹5,09,820. Task for dispatch. |
| 17 | Vardhman Auto Components | INV-117 | Promise · firm | "On 31st" read as 31 Dec 2026, ₹4,92,020. Paid 15 Dec (TXN90011): Kept early. |
| 18 | Vardhman Auto Components | INV-118 | Unclear | "Noted." Not sure: acknowledgement only (recommended), promise without a date, or refusal. A seeded promise on this invoice (₹2,09,070 by 19 Dec) is already broken. |
| 19 | Ganga Fertilisers | INV-119 | Already paid · TDS deduction | 2% TDS (₹830) deducted; ₹40,670 paid 15 Dec. Bank credit TXN90004 is dated 11 Dec (four-day gap noted, no UTR). Allocate ₹40,670 + TDS ₹830 to close INV-119. |
| 20 | Ganga Fertilisers | INV-120 | Promise · vague | Cheque to be signed when MD returns next week → week of 28 Dec; ₹3,79,700. Vague; counts as Likely, not Promised. |
| 21 | Nilgiri Tea Estates | INV-121 | Promise · partial plus balance | ₹2,00,000 paid "today" (12 Dec) + ₹1,70,900 by 31 Dec. Installment 1 matches TXN90005, awaiting allocation. |
| 22 | Nilgiri Tea Estates | INV-122 | Stop · wrong contact | "Who is this? Please stop emailing this address." Flags finance.nilgiritea@example.com as do-not-email, pauses both Nilgiri sequences, asks Meera to confirm a working contact. |
| 23 | Indus Pharma Distributors | INV-123 | Dispute · short shipment | Ordered 500 units, received 460; asks invoice corrected to 460 units. 460 × ₹108.02 = ₹49,689.20; requested reduction ₹4,320.80. Conflict: TXN90024 paid full ₹54,010 on 21 Dec. |
| 24 | Indus Pharma Distributors | INV-124 | Promise · payment processed | "Should reflect in 2–3 working days." TXN90008 arrived 14 Dec: Kept. |
| 25 | Indus Pharma Distributors | INV-125 | Request · extension | Asks for 15 more days. INV-125 was due 21 Nov, so agent reads 15 days from today = Wed 6 Jan 2027. Meera approves or declines; ₹97,880. |
| 26 | Konkan Seafoods | INV-126 | Promise · conditional | Pays when Dubai buyer pays, expected January; no date. ₹5,95,500. Not counted as firm; rule R7 blocks final notices. |
| 27 | Konkan Seafoods | INV-127 | Unclear | "Ok." Not sure: agrees to pay (no date) [recommended], acknowledges reminder only, or annoyed or refusing. |
| 28 | Rajdhani Electricals | INV-128 | Already paid · UTR | UTR ICICR52026120998812. Matches TXN90001 ₹51,140 by exact amount and narration "RAJDHANI ELECTRICALS-INV 128"; the CSV feed carries no reference column, so the UTR itself isn't cross-checked. Closed automatically. |
| 29 | Rajdhani Electricals | INV-129 | Request · contact change | Mr. Verma handles payments now; phone 98xxxxxx21. No email given. Options: add contact with phone, create call task, keep emailing Sanjay. |
| 30 | Mysore Spices Co | INV-130 | Already paid · advance claim | Says settled against an October advance; no advance exists in the ledger. TXN90014 ₹1,03,260 arrived 17 Dec, exact. Conflict: confirm as payment and ask for the advance reference. |
| 31 | Mysore Spices Co | INV-131 | Promise · firm | "On 2nd Jan for sure." ₹2,79,770, 2 Jan 2027. |
| 32 | Trident Hardware Mart | INV-132, 133, 134 | Promise · partial, multi-invoice | Released ₹1,67,610 on 12 Dec; balance by end of January (31 Jan 2027). Links TXN90006. Exact-match allocation leaves INV-132 and ₹5,84,590. |
| 33 | Bharat Glass Industries | INV-135 | Dispute · pending credit note, with deduction | ₹35,000 credit note for broken sheets in September; adjust and pay balance. Links TXN90020 ₹3,85,180 ("NET OF CN") = ₹4,20,180 − ₹35,000. No credit note on record. |
| 34 | Bharat Glass Industries | INV-136 | Acknowledgement | "Will check and revert." No date; keep sequence, follow up in three days. |
| 35 | Eastern Jute Mills | INV-137 | Auto-reply | Ticket EJM-44817. Not counted as a reply; pause two working days then continue. |
| 36 | Eastern Jute Mills | INV-138 | Promise · firm | Scheduled for 24 Dec, ₹1,06,300. Paid 18 Dec (TXN90017): Kept early. |
| 37 | Annapurna Foods | INV-139 | Dispute · freight charges | Freight was meant to be on the seller's account per agreement; disputing the charges. ₹4,15,450. Verify agreement. |
| 38 | Annapurna Foods | INV-140 | Promise · vague | "Paying this week", received 14 Dec (week to Sun 20 Dec). Paid 15 Dec (TXN90010): Kept. |
| 39 | Annapurna Foods | INV-141 | Already paid · no reference | "Paid." No credit of ₹5,63,460 in the bank feed up to 21 Dec. Watch the feed; draft asking for date and UTR. |
| 40 | Highway Freight Carriers | INV-142 | Stop · unsubscribe | Pause billing.highwayfreight@example.com; rule R10 phone only; suggest call task. INV-142 remains open. |
| 41 | Highway Freight Carriers | INV-143 | Promise · two installments | ₹50,000 on 28 Dec + balance ₹36,610 on 10 Jan 2027. The ₹50,000 appears to have arrived early on 19 Dec (TXN90018); awaiting allocation. |

#### A.2 Bank credit decisions (24 transactions)

| Txn | Date | Narration (short) | Amount | ProcWing's reading | State on 22 Dec |
|---|---|---|---|---|---|
| TXN90001 | 9 Dec | NEFT CR-ICIC0000123-RAJDHANI ELECTRICALS-INV 128 | ₹51,140 | INV-128 full; narration names the customer and INV 128 (reply quotes a UTR, not cross-checked) | Applied 9 Dec |
| TXN90002 | 10 Dec | NEFT CR-HDFC0004521-PATEL PACKAGING PVT LTD-HDFCN52026122104471 | ₹1,30,280 | INV-104 full; narration carries UTR HDFCN52026122104471, which matches the reply | Applied 10 Dec |
| TXN90003 | 11 Dec | IMPS/P2A/634512298811/MANOJ AGARWAL/BALAJI | ₹1,26,100 | INV-110 exact via contact name; conflicts with 5 Jan promise | Needs review · conflict |
| TXN90004 | 11 Dec | NEFT CR-SBIN0007788-GANGA FERTILISERS LTD-DEC PAYMENT | ₹40,670 | INV-119 less 2% TDS ₹830 | Needs review · deduction |
| TXN90005 | 12 Dec | RTGS CR-UTIB0000045-NILGIRI TEA ESTATES P LTD-PART PMT | ₹2,00,000 | INV-121 partial; balance ₹1,70,900 promised 31 Dec | Needs review · partial |
| TXN90006 | 12 Dec | NEFT CR-KKBK0000960-TRIDENT HW MART- | ₹1,67,610 | INV-133 + INV-134 exact; reply mentions all three | Needs review · split |
| TXN90007 | 13 Dec | UPI/CR/634719920014/SKT PVT LTD/payment | ₹5,05,760 | INV-114 full; replies as SKT | Applied 13 Dec |
| TXN90008 | 14 Dec | NEFT CR-HDFC0000331-INDUS PHARMA DIST-INVOICE PAYMENT | ₹61,530 | INV-124 full | Applied 14 Dec |
| TXN90009 | 14 Dec | NEFT CR-BARB0VJANDH-SHREE ENTERPRISES- | ₹75,000 | No customer by this name; no amount match | Unidentified |
| TXN90010 | 15 Dec | NEFT CR-ICIC0000456-ANNAPURNA FOODS-INV140 | ₹2,93,330 | INV-140 full | Applied 15 Dec |
| TXN90011 | 15 Dec | RTGS CR-PUNB0123400-VARDHMAN AUTO COMP-NOV BILLS | ₹4,92,020 | INV-117 full | Applied 15 Dec |
| TXN90012 | 16 Dec | NEFT CR-YESB0000012-DECCAN AGRO EXPORTS-ADVANCE | ₹20,000 | INV-107 partial per reply; advance is the alternative | Needs review · partial |
| TXN90013 | 16 Dec | IMPS/P2A/634811122233/HITESH PATEL/ | ₹31,710 | INV-105 full via contact name | Applied 16 Dec |
| TXN90014 | 17 Dec | NEFT CR-CNRB0001122-MYSORE SPICES CO- | ₹1,03,260 | INV-130 exact; customer claims October advance | Needs review · conflict |
| TXN90015 | 17 Dec | NEFT CR-HDFC0004521-COASTAL COLD CHAIN- | ₹90,960 | INV-112 full; resolves "paid 18 Nov" claim | Applied 17 Dec |
| TXN90016 | 18 Dec | CASH DEPOSIT-BRANCH 0451- | ₹35,000 | Not a customer payment | Unidentified · not AR |
| TXN90017 | 18 Dec | NEFT CR-SBIN0004433-EASTERN JUTE MILLS LTD-INV 138 | ₹1,06,300 | INV-138 full, five days before promised date | Applied 18 Dec |
| TXN90018 | 19 Dec | NEFT CR-UBIN0532101-HIGHWAY FREIGHT CARRIERS- | ₹50,000 | INV-143 partial per reply thread; FIFO INV-142 alternative | Needs review · choice |
| TXN90019 | 19 Dec | RTGS CR-HDFC0000876-KONKAN SEAFOODS PVT LTD-ON A/C | ₹3,00,000 | INV-126 partial (oldest first); INV-127 alternative | Needs review · choice |
| TXN90020 | 20 Dec | NEFT CR-ICIC0000789-BHARAT GLASS IND-NET OF CN | ₹3,85,180 | INV-135 with ₹35,000 credit-note deduction pending | Needs review · deduction |
| TXN90021 | 20 Dec | NEFT CR-SBIN0000011-SHARMA TRADERS- | ₹1,74,130 | INV-101 + INV-102, both full | Applied 20 Dec |
| TXN90022 | 21 Dec | NEFT CR-KKBK0000555-KAVERI STEEL- | ₹78,110 | INV-103 full; open damage dispute and "already paid" reply | Needs review · conflict |
| TXN90023 | 21 Dec | UPI/CR/635011223344/9876543210@ybl/NA | ₹12,500 | Unknown payer; no amount match | Unidentified |
| TXN90024 | 21 Dec | NEFT CR-HDFC0000331-INDUS PHARMA DIST- | ₹54,010 | INV-123 full despite short-shipment request | Needs review · conflict |

#### A.3 Promise ledger

"Firm" promises that are Active count as Promised in the outlook when dated on or before 31 Dec 2026. Vague and Conditional sit in Likely or At risk. Status is as of 22 Dec 2026.

| ID | Customer | Invoice(s) | Amount | Promised for | Firmness | Status | Source |
|---|---|---|---|---|---|---|---|
| P1 | Sharma Traders | INV-101 | ₹75,090 | 30 Dec | Firm | Kept early (20 Dec) | Reply 1 |
| P2 | Sharma Traders | INV-102 | ₹99,040 | 30 Dec | Firm | Kept early (20 Dec) | Reply 2 |
| P3 | Deccan Agro Exports | INV-107 | ₹20,000 | Fri 25 Dec | Firm | Received early 16 Dec, awaiting review | Reply 8, TXN90012 |
| P4 | Deccan Agro Exports | INV-107 | ₹18,470 | 15 Jan 2027 | Firm | Active | Reply 8 |
| P5 | Shree Balaji Polymers | INV-109 to 111 | ₹9,55,330 | 5 Jan 2027 | Firm | Active (see TXN90003 conflict) | Reply 11 |
| P6 | Mehta Logistics | INV-108 | ₹50,000 | 15 Dec | Firm | **Broken · 7 days** | Seeded call log, 4 Dec |
| P7 | Vardhman Auto Components | INV-117 | ₹4,92,020 | 31 Dec | Firm | Kept early (15 Dec) | Reply 17, TXN90011 |
| P8 | Vardhman Auto Components | INV-118 | ₹2,09,070 | 19 Dec | Firm | **Broken · 3 days** | Seeded call log, 8 Dec; Reply 18 |
| P9 | Ganga Fertilisers | INV-119 | ₹40,670 | 15 Dec | Firm | Received (TXN90004, awaiting review) | Reply 19 |
| P10 | Ganga Fertilisers | INV-120 | ₹3,79,700 | Week of 28 Dec | Vague | Likely | Reply 20 |
| P11 | Nilgiri Tea Estates | INV-121 | ₹2,00,000 | 12 Dec | Firm | Received (TXN90005, awaiting review) | Reply 21 |
| P12 | Nilgiri Tea Estates | INV-121 | ₹1,70,900 | 31 Dec | Firm | Active | Reply 21 |
| P13 | Indus Pharma Distributors | INV-124 | ₹61,530 | 17 Dec (2–3 working days) | Firm | Kept (14 Dec) | Reply 24, TXN90008 |
| P14 | Konkan Seafoods | INV-126 | ₹5,95,500 | No date | Conditional | At risk | Reply 26 |
| P15 | Rajdhani Electricals | INV-128 | ₹51,140 | n/a | — | Kept (9 Dec) | Reply 28, TXN90001 |
| P16 | Mysore Spices Co | INV-131 | ₹2,79,770 | 2 Jan 2027 | Firm | Active | Reply 31 |
| P17 | Trident Hardware Mart | INV-132 to 134 | ₹1,67,610 | 12 Dec | Firm | Received (TXN90006, awaiting review) | Reply 32 |
| P18 | Trident Hardware Mart | INV-132 to 134 | ₹5,84,590 | 31 Jan 2027 | Firm | Active if exact-match split is applied | Reply 32 |
| P19 | Eastern Jute Mills | INV-138 | ₹1,06,300 | 24 Dec | Firm | Kept early (18 Dec) | Reply 36, TXN90017 |
| P20 | Annapurna Foods | INV-140 | ₹2,93,330 | 20 Dec ("this week") | Vague | Kept (15 Dec) | Reply 38, TXN90010 |
| P21 | Sai Krishna Textiles | INV-114 | ₹5,05,760 | 12 Dec ("kal tak") | Firm | Kept late (13 Dec, 1 day) | Reply 14, TXN90007 |
| P22 | Highway Freight Carriers | INV-143 | ₹50,000 | 28 Dec | Firm | Received early 19 Dec, awaiting review | Reply 41, TXN90018 |
| P23 | Highway Freight Carriers | INV-143 | ₹36,610 | 10 Jan 2027 | Firm | Active if allocated to INV-143 | Reply 41 |

#### A.4 Synthetic seed layer (not in the source files)

| Item | What was added | Why it is safe and needed |
|---|---|---|
| Reply received timestamps | One timestamp per reply, between 30 Oct and 21 Dec 2026 (mostly 9–21 Dec) | Source replies have no dates. The dates are chosen to agree with the bank feed (for example, Patel's UTR reply arrives 11 Dec, the day after the 10 Dec credit; Kaveri's "Already paid" arrives 21 Dec, the same morning as the credit). Only the agent's "assumed date" hints and "what changed since yesterday" depend on them. |
| Broken promise P6 | Mehta Logistics ₹50,000 by 15 Dec, from a 4 Dec call with Priya | Gives "broken promises" and nudge drafting a concrete case that fits replies 9 and 10 (she is away until 2 Jan). |
| Broken promise P8 | Vardhman Auto INV-118 ₹2,09,070 by 19 Dec, from an 8 Dec call with Gurpreet | Second broken promise; fits his "Noted." reply on 15 Dec; his dispute is on a different invoice (INV-116), so it does not pause INV-118. |
| Promise statuses for kept items | Derived from bank matches (P1, P2, P3, P7, P9, P11, P13, P15, P17, P19, P20, P21, P22) | Needed so the inbox can show kept and broken promises rather than only open ones. |
| Ten memory rules R1–R10 | Listed in 4.7 with sources and usage | Demonstrate a system that has already learned; R3 is dated 21 Dec so "what changed since yesterday" can reference it as recent. |
| Two pending suggestions | Exact-match preference; asking for date and UTR on "paid" claims | Show global learning waiting for approval. |
| Agent activity 9–21 Dec | 32 events: 10 payments applied, 14 follow-ups sent, 5 replies recorded (all on 21 Dec), 1 rule learned and 2 suggestions raised (21 Dec) | Populates "Handled for you", timeline histories and "what changed". |
| Sequence runs | 5 active runs seeded (INV-115 and INV-129 on track; INV-118, INV-136, INV-137 awaiting approval of their final notice); the 25 paused and 2 stopped sequences are derived from invoice flags using the rule in docs/data-notes.md §5 | Active runs need dates and history that cannot be derived; the derived ones follow mechanically from replies, promises and payments. |
| Dispute disposition | R-03 and R-23 marked "likely settled by payment"; R-07, R-13, R-16, R-37 open; R-33 open with a ₹35,000 credit-note deduction pending | Lets the outlook and "open disputes" separate ₹14,04,050 of open disputes from two claims that a full payment has probably overtaken. |
| Pending contacts | Sai Krishna's new AP email (from reply 15) and Rajdhani's Mr. Verma, phone only (from reply 29), both marked pending | The replies name them; the contacts exist in the seed so "Update contact" has something to activate. |
| Attachments | `payment-screenshot.png` on reply 12; placeholder invoice PDF | Makes the resend-invoice action and claimed-payment evidence tangible. |
| Rule usage counts and last-used dates | Per rule in 4.7 | Makes "used n times" real and testable. |
| Follow-ups delivered on 21 Dec | 4 follow-ups: Ganga INV-120, Bharat Glass INV-136, Eastern Jute INV-137, and a Mehta INV-108 reminder sent before Priya's out-of-office reply arrived that day | Populates "what changed since yesterday". Each sequence's pause flag is recorded after that delivery, so nothing in the seed contradicts the pause rules in 1.4. |

#### A.5 Memory rule sources and usage

| ID | Source shown on card | Usage shown | Status |
|---|---|---|---|
| R1 | From 6 confirmed matches · last 2 weeks | Used 2 times · last 18 Dec | On |
| R2 | From your correction on 14 Oct | Used 1 time · 11 Dec | On |
| R3 | From your correction on 21 Dec | Used 1 time · 21 Dec (2 times once the cash deposit is excluded today) | On |
| R4 | From your correction on 2 Oct | Not used since 2 Oct (60+ days) | On, with a gentle "Keep?" prompt |
| R5 | From your correction on 14 Aug | Used 0 times since | On |
| R6 | From your confirmation on reply 14 · 11 Dec | Used 2 times · last 11 Dec | On |
| R7 | From your note on 22 Oct | Used 3 times · last 19 Dec | On |
| R8 | From 4 auto-replies in November | Used 2 times · last 21 Dec | On |
| R9 | From 3 payment runs (Oct, Nov, Dec) | Used 3 times · last 1 Dec | On |
| R10 | From reply 40 · 19 Dec | Used 0 times yet | On |

#### A.6 Outlook worked example (seed state)

- In the bank: TXN90001 51,140 + TXN90002 1,30,280 + TXN90007 5,05,760 + TXN90008 61,530 + TXN90010 2,93,330 + TXN90011 4,92,020 + TXN90013 31,710 + TXN90015 90,960 + TXN90017 1,06,300 + TXN90021 1,74,130 = ₹19,37,160.
- In review: TXN90003 1,26,100 + TXN90004 40,670 + TXN90005 2,00,000 + TXN90006 1,67,610 + TXN90012 20,000 + TXN90014 1,03,260 + TXN90018 50,000 + TXN90019 3,00,000 + TXN90020 3,85,180 + TXN90022 78,110 + TXN90024 54,010 = ₹15,24,940.
- Unidentified: 75,000 + 35,000 + 12,500 = ₹1,22,500.
- Promised by 31 Dec: P12 ₹1,70,900. Likely by 31 Dec: P10 ₹3,79,700. At risk: Coastal 4,00,050 + Vardhman 5,09,820 + Annapurna 4,15,450 + Deccan 78,730 = ₹14,04,050, plus Bharat Glass credit note ₹35,000 pending.
- Headline bridge: ₹19.4L in the bank → ₹34.6L after clearing 11 review payments → ₹36.3L including the Nilgiri promise. January firm promises if today's proposals are applied: P4 18,470 + P5 9,55,330 + P16 2,79,770 + P18 5,84,590 + P23 36,610 = ₹18,74,770 (₹18.7L).

---

### Appendix B — End-to-end acceptance script

Use this on a fresh reset before submission and before each rehearsal. Every step names what must be true afterwards.

| Step | Do this | Expect |
|---|---|---|
| 1 | Open `/today` on a fresh reset | Greeting and brief say 6 things, ₹6,97,470; sidebar badges Replies and Payments match list counts; outlook shows ₹19.4L in the bank, ₹15.2L in review, ₹1.7L promised, ₹3.8L likely, ₹14.0L at risk |
| 2 | Open Trident card → step 1 | Confidence "Needs your call"; evidence lists narration TRIDENT HW MART, reply 12 Dec, ₹1,67,610 = INV-133 + INV-134; alternatives show FIFO to INV-132 |
| 3 | Step 2: keep exact-match proposal → step 3 → Record payment | Toast appears with Undo and "See what I learned"; INV-133 and INV-134 read Paid; INV-132 open at ₹5,84,590 with promise P18; Today count 5; outlook In the bank ₹21,04,770, In review ₹13,57,330 |
| 4 | Open the Trident rule from the toast or Memory | New customer-scoped rule at the top of Memory, source TXN90006, scope "Trident only" |
| 5 | Today → Ganga card → add TDS deduction ₹830 → record | INV-119 closes in full with ₹40,670 cash and ₹830 TDS; TDS receivable shown; outlook In the bank rises by ₹40,670 |
| 6 | Today → Bharat Glass card → record with pending credit note deduction ₹35,000 | Callout about missing credit note appears before recording; after recording INV-135 closed with ₹35,000 tagged pending; task created; Ask "open disputes" shows the credit-note task |
| 7 | Payments → Unidentified → cash deposit → mark as not a customer payment | Item leaves receivables totals; R3 usage increases by one; Shree Enterprises and UPI ₹12,500 remain unidentified; UPI can be parked with a 29 Dec reminder |
| 8 | Replies → Konkan "Ok" → choose "Agrees to pay, no date" | Consequence text read; reply resolves; draft question ready or sent; soft follow-up dated 28 Dec on INV-127; no final notice scheduled |
| 9 | Replies → Deccan INV-107 | Two installment rows shown: ₹20,000 Fri 25 Dec and ₹18,470 by 15 Jan 2027; no single netted promise |
| 10 | Replies → Indus INV-123 conflict | Conflicting signals banner; "Close as paid in full" and "Keep dispute open" options; closing removes it from Ask open disputes |
| 11 | Follow-ups → Playbooks → edit Final notice to Day 5 and Firm tone | Diff view appears; impact panel names the affected active sequences with new dates; Save shows three choices; saving future-only creates v4 and leaves old runs on v3 |
| 12 | Invoice detail for Ganga → Start follow-up | INV-119 is disabled as paid; INV-120 is selectable with the vague-promise warning; starting adds a sequence row |
| 13 | Memory → Test a rule with "CASH DEPOSIT-BRANCH 0451-" | Agent reads it as not a customer payment, citing R3 |
| 14 | Ask: all seven suggested questions | Figures match Appendix A.6 and reflect steps 3–10; Trident position now shows ₹5,84,590 outstanding; outlook answer shows ₹34.6L after review is cleared (or the actual current state) |
| 15 | Demo chip → Reset demo | Returns to the exact seed state of step 1 |

---

### Appendix C — Final definition of done

The assignment is ready to submit when all of these are true:

- [ ] All eight brief requirements have a working, clickable path with the seeded scenarios
- [ ] The nine-step demo path completes from a fresh reset with no dead ends or console errors
- [ ] Every agent proposal shows evidence and a confidence band; every Not sure and conflict state is reachable and honest
- [ ] At least five corrections produce a visible rule in Memory, and a rule can be toggled off, edited, tested and deleted
- [ ] Money, counts and dates match Appendix A everywhere and after actions
- [ ] All seven Ask answers exist, cite sources, and update after state changes
- [ ] Five usability sessions are done and P0/P1 findings are fixed
- [ ] `README.md`, `docs/data-notes.md`, `docs/deep-dive.md` and this `plan.md` are complete and consistent with the build
- [ ] Two timed rehearsals done; backup recording exists; fresh reset before the session

