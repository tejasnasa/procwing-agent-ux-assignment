# Agent behaviour model — ProcWing AR workspace

**What this is.** Phase 1 of `plan.md`: the set of rules that decide how ProcWing behaves — what it does on its own, how it sounds when it is sure or unsure, what pauses a follow-up, how each object moves through its lifecycle, how the month's outlook is defined, and what is allowed to interrupt Meera. It turns `plan.md` §1 into rules that a store, components and copywriters can apply directly to the seed data.

**Who it is for.** Phase 4 (screen copy) and Phase 6 (tone variants and the guided tour) pin the voice rules in §3 of this document. Phase 5 (the store) uses the transition lists in §5 and the action names in §9. The deep dive uses §8.

**Machine-readable twin.** `prototype/src/data/behaviour.json` is the single authored source of truth for everything here; `prototype/src/data/behaviour-types.ts` types it and `prototype/src/data/behaviour.ts` exports it as `BEHAVIOUR`. The seed in `prototype/src/data/seed/` is the data; this model is the rules applied to it. Every figure, ID and label below is checked against the seed and against this document by `scripts/validate_behaviour.py` (see §10 and `docs/phase1-verification.md`).

**Scripted clock.** Tuesday 22 December 2026, 09:30 IST. 41 replies, 24 bank credits, 23 promises, 43 invoices, 20 customers.

---

## 1. Autonomy: what ProcWing may do without asking

Meera should never approve routine work one item at a time, and never discover after the fact that the agent wrote off money. The dividing line is *reversibility and relationship risk*, not how confident the agent feels. The default is **act and tell** (`act_and_tell`) for routine steps inside an approved playbook, and **ask first** (`ask_first`) for anything that changes what a customer owes, who is contacted, or how firmly.

| ID | Job | Default | What Meera sees | Escalates to ask-first when | Seed examples (handled on its own · escalated) |
|---|---|---|---|---|---|
| `send-reminder-and-followup` | Send Reminder (day 0) and Follow-up (day 3) from an approved playbook | `act_and_tell` | A line in Today's "Handled for you" log, and the sequence timeline on the invoice | The invoice has any pause flag (dispute, active promise, payment claimed or matched, out of office, do-not-contact); the customer is new; the playbook was edited today and active runs were updated | 14 sends on 11 invoices: INV-108, INV-113, INV-115, INV-116, INV-118, INV-120, INV-125, INV-129, INV-131, INV-136, INV-137 · INV-142, INV-143, INV-122, INV-108 |
| `send-final-notice` | Send Final notice (day 7) | `ask_first` | A decision card with the rendered email and a one-line reason | Always. Never auto-sends unless Meera turns on "Send final notices automatically" in settings; turning it on requires a confirmation that names the count of affected sequences | — · INV-118, INV-136, INV-137 |
| `send-invoice-copy-or-challan` | Send an invoice copy or delivery challan in response to a request | `act_and_tell` | Logged on the reply and on the invoice timeline | Any other attachment; a revised invoice (always requires Meera because it changes the amount) | R-06 (invoice copy sent 12 Dec; INV-105 paid 16 Dec) · R-07, R-23 (revised invoices), R-16 (delivery challan) |
| `record-reply-meaning` | Record what a reply means | `act_and_tell` | The reading, and the reply leaving the "Needs review" queue | The reading is "Needs your call" or "Not sure"; anything that changes money (extension, write-off, credit note) always asks | 10 Looks-clear replies auto-closed: R-01, R-02, R-05, R-06, R-12, R-14, R-17, R-24, R-28, R-36 · 13 replies whose band is Needs your call or Not sure, waiting for Meera: R-03, R-04, R-11, R-18, R-20, R-23, R-25, R-26, R-27, R-29, R-30, R-33, R-39 |
| `apply-clear-payment` | Apply a bank payment in full — to one invoice, or the exact sum of the customer's open invoices | `act_and_tell` | A matched entry in Payments › Applied with an Undo link for 24 hours and a line in "Handled for you" | Partial payment; a split where the amount could go more than one way (for example oldest-first against an exact match); deduction (TDS, credit note) or advance; conflicting evidence; the customer is unknown | 10 credits: TXN90001, TXN90002, TXN90007, TXN90008, TXN90010, TXN90011, TXN90013, TXN90015, TXN90017, TXN90021 · 11 in review (TXN90003, TXN90004, TXN90005, TXN90006, TXN90012, TXN90014, TXN90018, TXN90019, TXN90020, TXN90022, TXN90024) and 3 unidentified (TXN90009, TXN90016, TXN90023) |
| `update-contact-or-do-not-email` | Update contact details or mark "do not email" | `ask_first` | The sequence held or stopped at once with a plain reason; a decision card such as "Update AP contact for Sai Krishna?" before any record changes | Every change to a contact record | Holds and stops applied at once: INV-142, INV-143, INV-122 · R-15, R-29, C-SAIRISHNA-2, C-RAJDHANI-2, R-40, R-22 |
| `change-playbook-tone-or-rules` | Change the playbook, its tone, or global rules | `ask_first` | The editor, a tone rewrite diff and a "what changes" impact preview before anything is saved | Always. It is never automatic; it is always Meera's own action | — · standard-3-step, SUG-1, SUG-2 |
| `learn-a-rule` | Learn a rule | `act_and_tell` | A toast "Got it, I'll remember…" with Edit for customer-scoped corrections; pending suggestions sit in Memory | Any rule that applies to all customers | R1, R2, R6, R7, R8, R9, R10 (scoped) · SUG-1, SUG-2 (pending company-wide) |

**Notes.**

- **Exact-sum payments are act-and-tell.** `apply-clear-payment` allows one invoice in full *or* the exact sum of the customer's open invoices. TXN90021 Sharma Traders ₹1,74,130 is the exact sum of INV-101 (₹75,090) and INV-102 (₹99,040); ProcWing applied it on 20 Dec and auto-closed replies R-01 and R-02. What escalates is a split where the money could go more than one way — TXN90006 Trident ₹1,67,610 matches INV-133 + INV-134 exactly, but oldest-first would put it on INV-132, so it waits for Meera.
- **The contact job has two halves.** Stops and holds happen immediately (`act_and_tell`): Highway's unsubscribe (R-40) stopped INV-142 and INV-143 the same day through the `do_not_email` contact flag and rule R10; Nilgiri's wrong-contact reply (R-22) paused INV-122. Changing the master record is always `ask_first`: Sai Krishna's new AP email (R-15, contact C-SAIRISHNA-2) and Rajdhani's Mr. Verma (R-29, contact C-RAJDHANI-2) stay pending, so the next follow-ups on INV-115 and INV-129 are held to 28 and 29 Dec. That is why the default is recorded as `ask_first`.
- **Final notices wait.** Three runs are `awaiting_approval`: INV-118 (due 21 Dec, after P8 was missed), INV-136 and INV-137 (due Thu 24 Dec). Rule R7 stops Konkan from ever receiving a final notice.
- **Company-wide rules exist only with Meera's approval.** R3 (cash deposits), R4 (cheque deposits) and R5 (CCC Logistics) are `on` because Meera approved them earlier; the two waiting for her today are SUG-1 (prefer exact-amount matches) and SUG-2 (ask for date and UTR on "paid" claims). Scoped rules R1, R2, R6, R7, R8, R9 and R10 were saved automatically.
- **The playbook is Meera's.** Standard 3-step is at v3 with 5 active runs; a step change goes through the editor, the tone diff, the impact preview and the save modal, never through the agent.

---

## 2. Confidence bands and the conflict rule

Bare percentages like "87% confident" are false precision. The prototype uses three bands (`clear`, `call`, `unsure`), each with a fixed voice, a fixed look and a fixed set of actions. Confidence values are seed data per object; the prototype never computes them.

**Seed counts.** Replies (41): 27 clear · 12 call · 2 unsure. Payments (24): 10 clear · 11 call · 3 unsure.

| ID | Name | Agent's voice | How it looks | What Meera can do |
|---|---|---|---|---|
| `clear` | Looks clear | "I'm confident this is…" | Solid green dot, quiet card, primary action is Confirm | Confirm in one click, or change it; changing teaches a rule |
| `call` | Needs your call | "I think this is… Here's why. It's your call because…" | Amber dot, recommendation shown first, alternatives behind "Not this?" | Accept the recommendation, pick an alternative, or edit manually |
| `unsure` | Not sure | "I'm not sure what this means. Here's what I think it could be." | Violet outline, two or three interpretations as radio options ranked by fit, each with a reason | Pick an interpretation, type a correction, leave it for later, or ask the customer a drafted question |

**Where the bands land in the seed.**

- Every `clear` payment (10) is `applied`; every `call` payment (11) is `needs_review`; every `unsure` payment (3) is `unidentified`.
- The two `unsure` replies are the unclear intents: R-18 Vardhman ("Noted.") and R-27 Konkan ("Ok"). R-18 sits on INV-118, whose seeded run is awaiting approval of the final notice.
- Clear replies need no judgement but may still sit in Needs review until their outcome is recorded; 10 clear replies were auto-closed when their matched payment was applied (R-01, R-02, R-05, R-06, R-12, R-14, R-17, R-24, R-28, R-36). The other 17 clear replies are in Needs review waiting for Meera's outcome action (recording a promise, dispute, request, stop, filing an OOO or auto-reply, or acknowledging): R-07, R-08, R-09, R-10, R-13, R-15, R-16, R-19, R-21, R-22, R-31, R-32, R-34, R-35, R-37, R-40, R-41. The 30 replies in Needs review are therefore 17 clear + 11 call + 2 unsure.

**Conflict rule.** When two pieces of evidence disagree, the agent never averages them into a confident answer. It uses **Needs your call** (`call`), shows both pieces of evidence side by side, and asks one specific question. Conflicts carry the red tag **"Conflicting signals"**. In the seed, 6 replies and 5 payments carry the Conflicting signals tag and every one of them is band `call`:

| Object | Conflict | What the two sides say |
|---|---|---|
| R-03 / R-04 | Kaveri Steel Works · INV-103 | On 12 Dec Kaveri asked for a credit note for damaged coils; on 21 Dec they wrote "Already paid…", and ₹78,110 arrived the same day. |
| R-11 | Shree Balaji Polymers · INV-109–111 | Promises ₹9,55,330 in the 5 Jan 2027 payment run, but ₹1,26,100 — exactly INV-110 — arrived on 11 Dec. |
| R-23 | Indus Pharma · INV-123 | Asks for a 460-unit revised invoice for short shipment, but ₹54,010 (the full invoice) arrived the same day. |
| R-30 | Mysore Spices Co · INV-130 | Claims INV-130 was settled against an October advance that does not exist in the ledger; ₹1,03,260 arrived on 17 Dec. |
| R-33 | Bharat Glass · INV-135 | Asks for a ₹35,000 credit note to be adjusted; ₹3,85,180 arrived "NET OF CN", but no credit note is on record. |
| TXN90003 | Shree Balaji ₹1,26,100 | Contact name "MANOJ AGARWAL/BALAJI" and amount fit INV-110, but reply 11 says all three invoices are approved for 5 Jan. |
| TXN90014 | Mysore Spices ₹1,03,260 | Exact amount for INV-130, but reply 30 claims an October advance not in the ledger. |
| TXN90020 | Bharat Glass ₹3,85,180 | Narration says NET OF CN, but the ledger has no credit note; ₹35,000 is recorded as a pending deduction. |
| TXN90022 | Kaveri Steel ₹78,110 | Matches INV-103 in full, but reply 3 disputes damaged coils five days earlier. |
| TXN90024 | Indus Pharma ₹54,010 | Matches INV-123 in full, but reply 23 asks for a short-shipment reduction the same day. |

---

## 3. Agent voice — copy rules pinned for Phase 4 and Phase 6

Write like a calm, precise assistant sitting beside a well-kept ledger. These eight rules are the copy checklist for every screen string (Phase 4) and every tone variant or tour line (Phase 6).

| ID | Rule | Don't | Do |
|---|---|---|---|
| `first-person-short` | Write in the first person, in short sentences. No exclamation marks. | Great news! Payment successfully matched by the system! | I think this is Patel Packaging. The UTR in their email matches the bank narration. |
| `say-what-you-dont-know` | Say what you do not know instead of guessing. | Customer has confirmed payment. | I don't know if 'Ok' means they'll pay or just that they read it. |
| `state-the-consequence` | Explain the consequence of each choice before Meera makes it. | Record this as a promise? | If you record this as a promise, I'll pause reminders until 5 Jan and include ₹9,55,330 in January's outlook, not December's. |
| `never-blame` | Never blame the customer or the user. Describe what happened. | The customer paid the wrong amount. | The amount doesn't match. It is ₹830 short of ₹41,500, which is 2% TDS. |
| `indian-english-and-numbering` | Use Indian English and Indian date and number conventions: Tue 22 Dec, 5 Jan 2027, ₹9,55,330. | Payment of ₹955,330 is expected on 2027-01-05. | Shree Balaji pays all three invoices together in their payment run on the 5th. I've read that as 5 Jan 2027 for ₹9,55,330. |
| `translate-hinglish` | Translate Hinglish and show how the date was read. | Customer promised to pay tomorrow. | 'Kal tak' means by tomorrow. I've read this as 12 Dec, the day after the email arrived. |
| `ill-vs-you` | Use "I'll" for the agent's own future actions and "you" for Meera's decisions. | We will draft the nudge and decide whether to send it. | I'll draft the nudge. You decide whether it goes to finance today or waits until Priya is back on 2 Jan. |
| `conflict-both-sides` | When evidence conflicts, show both pieces side by side and ask one specific question. | Kaveri has probably paid, but also disputed. | On 12 Dec Kaveri asked for a credit note for damaged coils. On 21 Dec they wrote 'Already paid', and ₹78,110 arrived the same day. Which do you want to record: the dispute or the payment? |

**Formatting.** Dates read "Tue 22 Dec", "Thu 24 Dec", "31 Dec 2026", "5 Jan 2027", "week of 28 Dec", "by month end". Amounts use the rupee sign and Indian digit grouping — "₹9,55,330", "₹1,70,900", "₹830" — everywhere, including inside agent notes and copied email drafts. Percentages read "2% TDS". Steps read "1 of 3".

**Glossary of readings shown to Meera.**

| Phrase | Read as | Reply | Note |
|---|---|---|---|
| kal tak | by tomorrow | R-14 | Reply received 11 Dec 12:10, so promised for 12 Dec; paid 13 Dec (TXN90007), kept late by one day (P21). |
| next week | the week beginning Mon 28 Dec | R-20 | Read from a 15 Dec email; counted as Likely (P10), not Promised. |
| end of January | 31 Jan 2027 | R-32 | The balance ₹5,84,590 on INV-132 after the 12 Dec payment. |
| mid-January | 15 Jan 2027 (assumed) | R-08 | P4, marked assumed on the promise card. |

---

## 4. What pauses a follow-up sequence

A sequence is a state machine, not a schedule. Any of these events pauses it, and each pause shows a plain reason on the invoice timeline. Resume is automatic when the reason clears (for example the end of an out-of-office period) unless the reason needs Meera — do-not-contact, dispute, stop request, extension, unclear reply and payment in review all wait for her.

| ID | Pause reason | Trigger | Resumes | Auto-resume | Needs Meera | Sequence state | Seed examples |
|---|---|---|---|---|---|---|---|
| `reply_received` | Reply received | Any non-automated reply arrives on a sequence. The specific reading decides which hold applies; this is the umbrella reason. | Only after Meera resolves the reply, or when the agent records a Clear promise and schedules the next follow-up for after the promised date | No | Yes | — (refined by the specific reasons below) | R-09 (INV-108), R-34 (INV-136) |
| `payment_matched` | Payment matched | A payment is applied to the invoice and settles it in full | Never. The sequence ends as Paid | No | No | — (ends the sequence as Paid) | TXN90001 (INV-128), TXN90021 (INV-101), TXN90007 (INV-114) |
| `payment_in_review` | Payment in review | A bank credit for this invoice is waiting in Payments › Needs review: its recommended proposal allocates cash to the invoice | When Meera records the payment (then the sequence ends as Paid, or continues if partial) or sets the proposal aside and the invoice stays open | No | Yes | `paused_payment_review` | INV-107 (TXN90012), INV-110 (TXN90003), INV-119 (TXN90004), INV-121 (TXN90005), INV-126 (TXN90019), INV-130 (TXN90014), INV-133 (TXN90006), INV-134 (TXN90006) |
| `payment_claimed` | Payment claimed | An "Already paid" reply arrives and no matching bank credit is found | Automatically after 3 working days if no credit appears, with a decision card for Meera | Yes | No | `paused_claimed_paid` | INV-141 (R-39, watch until 24 Dec) |
| `dispute_open` | Dispute open | A dispute reply is recorded on the invoice (open dispute, likely-settled dispute, or dispute with a payment in review) | Only when Meera closes the dispute (store action `closeDispute`) | No | Yes | `paused_dispute` | INV-103 (R-03), INV-106 (R-07), INV-113 (R-13), INV-116 (R-16), INV-123 (R-23), INV-135 (R-33), INV-139 (R-37) |
| `active_promise` | Active promise | A firm promise dated in the future covers the invoice | The day after the promised date if unpaid, as a "promise missed" card; earlier if the payment is applied | Yes | No | `paused_promise` | INV-109 (P5), INV-111 (P5), INV-131 (P16), INV-132 (P18) |
| `vague_promise` | Vague or conditional promise | A vague or conditional promise has no firm date ("next week", "when our buyer pays") | Automatically on the hold date (4 Jan 2027 for INV-120) unless a firm date is recorded or a reply arrives first | Yes | No | `paused_vague_promise` | INV-120 (P10) |
| `out_of_office` | Out of office | An out-of-office reply gives a return date | On the return date | Yes | No | `paused_ooo` | INV-108 (R-10, until 2 Jan 2027) |
| `extension` | Extension requested or approved | A customer asks for more time (awaiting Meera's decision) or Meera approves a new date | If approved: the day after the new date. If declined: the normal cadence. Meera can resume manually at any time | No | Yes | `paused_extension` | INV-125 (R-25, read as 6 Jan 2027) |
| `unclear_reply` | Reply needs interpretation | An unclear reply (band Not sure) is waiting for Meera's reading | When Meera picks an interpretation, types a correction or sends the drafted question. If recorded as a promise, the next follow-up is set for after the promised date | No | Yes | `paused_unclear_reply` | INV-127 (R-27, "Ok") |
| `stop_request` | Stop request awaiting Meera | A reply asks us to stop emailing this address or says it is the wrong contact; the sequence waits while Meera fixes the contact or stops it | Never automatically. Meera updates the contact and resumes, or sets do not email and stops the sequence | No | Yes | `paused_stop_request` | INV-122 (R-22, Nilgiri) |
| `do_not_contact` | Do not contact | "Unsubscribe", "stop emailing", or a wrong-address complaint on the contact the sequence writes to | Never by email. Only a call task can be suggested. A stopped run is final; after a contact update Meera can start a new run | No | Yes | `stopped` | INV-142 (R-40, rule R10), INV-143 (rule R10) |
| `auto_reply` | Auto-reply | A ticket or no-reply autoresponder; tagged Not a human reply and never counted as a customer response | After 2 working days | Yes | No | — (holds sends without changing the run state) | INV-137 (R-35, ticket EJM-44817; resume 23 Dec, final notice due 24 Dec) |

### Reconciliation with `docs/data-notes.md` §5.4

`docs/data-notes.md` §5.4 derives a state for every open invoice that is not one of the 5 seeded runs, using a first-match-wins priority order. The ten derived state keys map one-to-one to a pause reason above:

| Derived state (data-notes §5.4) | Pause reason | Invoices | Count |
|---|---|---|---|
| `stopped` | `do_not_contact` | INV-142, INV-143 | 2 |
| `paused_dispute` | `dispute_open` | INV-103, INV-106, INV-113, INV-116, INV-123, INV-135, INV-139 | 7 |
| `paused_stop_request` | `stop_request` | INV-122 | 1 |
| `paused_ooo` | `out_of_office` | INV-108 | 1 |
| `paused_claimed_paid` | `payment_claimed` | INV-141 | 1 |
| `paused_payment_review` | `payment_in_review` | INV-107, INV-110, INV-119, INV-121, INV-126, INV-130, INV-133, INV-134 | 8 |
| `paused_extension` | `extension` | INV-125 | 1 |
| `paused_unclear_reply` | `unclear_reply` | INV-127 | 1 |
| `paused_vague_promise` | `vague_promise` | INV-120 | 1 |
| `paused_promise` | `active_promise` | INV-109, INV-111, INV-131, INV-132 | 4 |
| **Derived total** | | **27 open invoices: 25 paused + 2 stopped** | **27** |

Plus the 5 seeded runs (INV-115 and INV-129 on track; INV-118, INV-136 and INV-137 awaiting approval of their final notices) = 32 open invoices. Check: 2 + 7 + 1 + 1 + 1 + 8 + 1 + 1 + 1 + 4 + 5 = 32. The 11 other invoices are paid, so 43 in all.

**Three points where Phase 1 had to tidy Phase 0's prose (the seed was right):**

1. **INV-132 is paused by its promise, not by a payment in review.** TXN90006's recommended proposal is the exact match on INV-133 (₹35,950) and INV-134 (₹1,31,660); the oldest-first alternative is the one that touches INV-132. So `paused_payment_review` covers 8 invoices, not 9, and `paused_promise` covers 4 (adding INV-132 through P18, the balance by 31 Jan 2027), not 3. Counts are unchanged. §5.3 and §5.4 of `docs/data-notes.md` were corrected.
2. **Two dispute replies are "probably settled".** R-03 (Kaveri INV-103) and R-23 (Indus INV-123) carry `outlookTreatment: likely_settled_by_payment`, while R-07, R-13, R-16, R-37 and R-33 are open. They are still dispute replies, so all seven invoices pause under `dispute_open` (§5.4 is right); the "Open dispute" flag in §5.3 lists the five open ones and shows INV-103 and INV-123 as likely settled.
3. **Dispute pausing uses any dispute reply.** §5.4's rule is applied as "a reply with intent dispute touches the invoice", which is what reproduces its seven invoices — including the two likely-settled ones and the dispute-plus-payment cases.

**Non-state holds.** `reply_received` is the umbrella from plan §1.4: every non-automated reply pauses the run, and the specific reading refines it into one of the nine reply-driven reasons. `payment_matched` never creates a paused state — it ends the run as Paid. `auto_reply` holds sends for two working days without moving the run out of `on_track` or `awaiting_approval`: Eastern Jute INV-137 stays a seeded awaiting-approval run with a note that the pause ends Wed 23 Dec. R-18 ("Noted.", unclear) sits on INV-118, which is a seeded awaiting-approval run, so it does not appear in the derived `paused_unclear_reply` set.

---

## 5. Lifecycles

Each lifecycle is written as a transition list the store can implement. Every transition names its **from** and **to** state, the **event**, a **guard** (the condition that must hold), the **effects**, and the **store action** from `plan.md` §5.3 that performs it (or `—` when the agent or the clock drives the step). Store actions used by the model are unchanged from plan §5.3; no new action names are introduced.

### 5.1 Invoice (`lifecycles.invoice`)

Payment status is **derived, never stored**. States: `unpaid` (initial) → `part_paid` → `paid` or `paid_with_deduction` (terminal).

**Derivation.** `cash` is the sum of allocations on applied payments; `deductions` is the sum of deductions on applied payments (TDS `approved_now` and credit notes `pending_document` both settle the invoice on record).

| Status | Rule |
|---|---|
| `paid` | cash == invoice.amount and deductions == 0 |
| `paid_with_deduction` | cash > 0 and cash + deductions == invoice.amount and deductions > 0 |
| `part_paid` | 0 < cash + deductions < invoice.amount |
| `unpaid` | cash == 0 and deductions == 0 |

Pending review proposals preview the next status but do not change it until Meera records the payment. Reversing a payment recomputes the status from the records that remain. Seed counts from applied payments: **32 `unpaid`, 0 `part_paid`, 11 `paid`, 0 `paid_with_deduction`**. After the 11 review payments are applied as recommended: 19 closed, 4 part-paid (INV-107, INV-121, INV-126, INV-143), 20 untouched.

| Example | Status after its recommended proposal is applied | Why |
|---|---|---|
| INV-119 Ganga | `paid_with_deduction` | ₹40,670 cash + ₹830 TDS approved now |
| INV-135 Bharat Glass | `paid_with_deduction` | ₹3,85,180 cash + ₹35,000 credit note pending document |
| INV-107 Deccan | `part_paid` | ₹20,000 of ₹38,470 |
| INV-121 Nilgiri | `part_paid` | ₹2,00,000 of ₹3,70,900 |
| INV-126 Konkan | `part_paid` | ₹3,00,000 of ₹5,95,500 |
| INV-143 Highway | `part_paid` | ₹50,000 of ₹86,610 |
| INV-133 Trident | `paid` | ₹35,950 exact-match allocation closes it |
| INV-134 Trident | `paid` | ₹1,31,660 exact-match allocation closes it |

| ID | From | Event | Guard | To | Effects | Store action |
|---|---|---|---|---|---|---|
| `INV-1` | `unpaid` | partial_payment_recorded | Cash plus deductions recorded on the invoice are more than zero and less than the invoice amount | `part_paid` | balance reduced; invoice shows Part-paid with the balance; cash leaves Payments › Needs review; outlook In review decreases by cash applied | `recordPayment` |
| `INV-2` | `unpaid` | payment_recorded_in_full | Cash allocations from one or more applied payments equal invoice.amount and no deductions are recorded | `paid` | invoice shows Paid; open sequence ends as Paid; replies about this invoice auto-close (`closed_by_match`); outlook moves cash from In review to In the bank | `recordPayment` |
| `INV-3` | `unpaid` | payment_recorded_with_deduction | cash > 0, cash + deductions == invoice.amount and at least one deduction exists (TDS approved_now or credit note pending_document) | `paid_with_deduction` | invoice closes as Paid with deduction; deduction line recorded (TDS receivable, or credit note pending document with a task); open sequence ends as Paid | `recordPayment` |
| `INV-4` | `part_paid` | balance_payment_recorded | New cash total equals invoice.amount and there are no deductions | `paid` | invoice shows Paid; open sequence ends as Paid; replies about this invoice auto-close | `recordPayment` |
| `INV-5` | `part_paid` | balance_settled_with_deduction | New cash + deductions equals invoice.amount and deductions are greater than zero | `paid_with_deduction` | invoice closes as Paid with deduction; deduction line recorded; open sequence ends as Paid | `recordPayment` |

**Relationship flags** are derived selectors too, and they coexist with the payment status and with each other. For example INV-143 is `promised`, `payment_in_review` and `do_not_email` at once, and INV-103 is in a payment review and a likely-settled dispute.

| Flag | Label | Derivation | Seed invoices |
|---|---|---|---|
| `paid` | Paid | cash from applied payments == invoice.amount | 11: INV-101, INV-102, INV-104, INV-105, INV-112, INV-114, INV-117, INV-124, INV-128, INV-138, INV-140 |
| `payment_in_review` | Payment in review | a needs_review payment's recommended proposal allocates cash to the invoice | 12: INV-103, INV-107, INV-110, INV-119, INV-121, INV-123, INV-126, INV-130, INV-133, INV-134, INV-135, INV-143 |
| `promised` | Promised (date) | an active firm promise dated after 22 Dec 2026 covers the invoice | 10: INV-107, INV-109, INV-110, INV-111, INV-121, INV-131, INV-132, INV-133, INV-134, INV-143 |
| `disputed` | Disputed (reason) | a dispute reply whose outlookTreatment is open_dispute or open_dispute_deduction | 5: INV-106, INV-113, INV-116, INV-135, INV-139 |
| `likely_settled_dispute` | Probably settled — confirm to close | a dispute reply whose outlookTreatment is likely_settled_by_payment | 2: INV-103, INV-123 |
| `payment_claimed` | Payment claimed | an already_paid reply whose bankMatch.status is none | 1: INV-141 |
| `promise_broken` | Promise broken | a promise with status broken touches the invoice | 2: INV-108, INV-118 |
| `stop_requested` | Stop requested — awaiting Meera | a stop reply with subtype wrong_contact_stop | 1: INV-122 |
| `do_not_email` | Do not email | the customer's primary contact is flagged do_not_email | 2: INV-142, INV-143 |

### 5.2 Reply (`lifecycles.reply`)

States: `new` (initial) → `unread` → `needs_review` → `resolved` (terminal).

**Intents and resolution kinds.** A reply is resolved in one of these ways: recorded as `promise`, `dispute`, `claim`, `request`, `acknowledgement` or `unclear`; tagged `not_a_human_reply` (out-of-office and auto-replies, which never count as a response); `superseded` by a later reply in the same thread; or `closed_by_match` when a matched payment settles what the reply was about.

| Intent | Label | Resolution kind | Not a human reply |
|---|---|---|---|
| `promise` | Promise to pay | promise | No |
| `dispute` | Dispute | dispute | No |
| `already_paid` | Already paid | claim | No |
| `request` | Request | request | No |
| `acknowledgement` | Acknowledgement | acknowledgement | No |
| `out_of_office` | Out of office | not_a_human_reply | Yes |
| `auto_reply` | Auto-reply | not_a_human_reply | Yes |
| `unclear` | Not sure | unclear | No |
| `stop` | Stop request | request | No |

| ID | From | Event | Guard | To | Resolution | Effects | Store action |
|---|---|---|---|---|---|---|---|
| `REP-1` | `new` | agent_reads_reply | An inbound email arrives and ProcWing reads it | `unread` | — | intent and band assigned; gist written; auto-replies and OOO tagged Not a human reply | — |
| `REP-2` | `unread` | reply_queued_for_review | The reading is not settled on the spot (everything except a reply already closed by a matched payment) | `needs_review` | — | appears in Replies › Needs review; sidebar Replies badge includes it | — |
| `REP-3` | `unread` | agent_handles_clear_request | Band Looks clear and the only action is one the agent may take under Act-and-tell (e.g. sending an invoice copy for a resend request) | `resolved` | request | resolution recorded as request; logged on reply and invoice as Handled for you; never reaches Needs review | `sendDraft` |
| `REP-4` | `needs_review` | promise_recorded | Meera confirms the promise reading; date and amount recorded | `resolved` | promise | promise ledger entry created or updated; sequence held (`active_promise`); outlook Promised or Likely changes | `recordPromise` |
| `REP-5` | `needs_review` | dispute_recorded | Meera records the dispute (reason and disputed amount as far as known) | `resolved` | dispute | invoice shows Disputed (reason); sequence pauses (`dispute_open`); known disputed amount counts in At risk | `recordDispute` |
| `REP-6` | `needs_review` | payment_claim_recorded | An "Already paid" reply is recorded with no matching bank credit yet | `resolved` | claim | invoice shows Payment claimed; sequence pauses (`payment_claimed`) and watches 3 working days; outlook unchanged until a credit appears | `resolveReply` |
| `REP-7` | `needs_review` | extension_approved | A request for more time is approved by Meera with the new date she confirms | `resolved` | request | sequence pauses to the new date (`extension`); forecast moves out of December by the invoice amount; activity entry | `approveExtension` |
| `REP-8` | `needs_review` | contact_updated | Meera accepts a new or changed contact from a reply; contact activated and old one updated | `resolved` | request | contact record updated and pending contact activated; held sequences can resume; memory rule may be offered | `updateContact` |
| `REP-9` | `needs_review` | do_not_email_set | Meera confirms the contact should not be emailed (unsubscribe or wrong address) | `resolved` | request | contact flagged do_not_email; every sequence writing to it stops (`do_not_contact`); call task suggested | `setDoNotEmail` |
| `REP-10` | `needs_review` | request_answered | The request is answered, e.g. by sending a document or the drafted question | `resolved` | request | draft sent and logged; if a promise is recorded the sequence is set to the promised date | `sendDraft` |
| `REP-11` | `needs_review` | acknowledgement_marked | An acknowledgement such as "will check and revert" is filed; no date or amount | `resolved` | acknowledgement | reply leaves Needs review; sequence continues on its cadence (wait 3 days) | `markAcknowledged` |
| `REP-12` | `needs_review` | unclear_resolved | Meera picks an interpretation, types a correction, or the drafted question is answered | `resolved` | unclear | chosen interpretation recorded and applied (e.g. soft follow-up on 28 Dec); correction may teach a rule | `resolveReply` |
| `REP-13` | `needs_review` | not_a_human_reply_filed | An OOO or auto-reply reading has done its job (return date reached, 2-working-day pause over) or Meera files it | `resolved` | not_a_human_reply | tagged Not a human reply; never counted as a customer response | `resolveReply` |
| `REP-14` | `needs_review` | superseded_by_later_reply | A newer reply in the same thread covers the same ground (e.g. a promise followed by "Already paid") | `resolved` | superseded | reply linked to the newer reply; not counted as an open decision | — |
| `REP-15` | `needs_review` | matched_payment_settles_reply | A payment that settles what the reply was about is applied to the invoice | `resolved` | closed_by_match | resolution.type = closed_by_match with txnId, closedAt and note; reply leaves Needs review automatically | `recordPayment` |
| `REP-16` | `unread` | matched_payment_settles_reply | A payment that settles what the reply was about is already applied when the reply is read | `resolved` | closed_by_match | resolution.type = closed_by_match with txnId, closedAt and note; reply never reaches Needs review | `recordPayment` |

**Seed status mapping.** The seed records `needs_review` (30 replies) and `auto_closed` (11 replies, all with `resolution.type = closed_by_match`: R-01, R-02, R-05, R-06, R-12, R-14, R-17, R-24, R-28, R-36, R-38). `needs_review` maps to `needs_review`; `auto_closed` maps to `resolved`. The snapshot is taken after ProcWing has read every reply, so no seeded reply is stored in `new` or `unread`.

### 5.3 Payment (`lifecycles.payment`)

States: `new` (initial) → `proposed` → `needs_review` → `applied`, or `unidentified`, and `excluded` (terminal, "Not a customer payment"). `new` and `proposed` are transient before the 09:30 snapshot. `applied` is not terminal because an application can be reversed.

| ID | From | Event | Guard | To | Effects | Store action |
|---|---|---|---|---|---|---|
| `PAY-1` | `new` | agent_reads_credit | A credit lands in the bank feed | `proposed` | amount, date and narration read; evidence signals collected; confidence band assigned | — |
| `PAY-2` | `proposed` | clear_payment_auto_applied | Band Looks clear: name or UTR plus exact amount; a single invoice in full or the exact sum of the customer's open invoices; no partial, competing allocation, deduction, advance or conflicting reply | `applied` | allocations recorded with applied.by = procwing; invoices Paid; sequences end as Paid; Handled for you entry with Undo for 24 hours; outlook In the bank increases | `recordPayment` |
| `PAY-3` | `proposed` | payment_referred_to_meera | Band Needs your call: a split where more than one allocation fits, a partial payment, a deduction, an advance, or conflicting evidence | `needs_review` | appears in Payments › Needs review and in Today when top-ranked; recommended proposal first, alternatives behind "Not this?" | — |
| `PAY-4` | `proposed` | payer_not_identified | Band Not sure: no customer match, or a credit that is not a customer receipt | `unidentified` | parked with reason unknown_party or not_customer_payment; excluded from AR totals and outlook | `parkUnidentified` |
| `PAY-5` | `needs_review` | payment_recorded | Meera confirms a balanced proposal: sum(allocations) + advance == amount, and cash + deductions <= invoice amount on every invoice | `applied` | invoices update to Paid, Part-paid or Paid with deduction; sequences end as Paid; replies auto-close; outlook cash moves In review → In the bank; activity event and toast with Undo | `recordPayment` |
| `PAY-6` | `applied` | application_reversed | Undo within 24 hours, or "Reverse application" with a reason after 24 hours | `needs_review` | invoice statuses, sequence states and outlook restored; payment returns to Needs review; audit event with the reason | `reversePayment` |
| `PAY-7` | `unidentified` | customer_identified | Meera picks a customer from search or assigns the credit with identifyPayment | `needs_review` | proposal built for the chosen customer and band reassessed; credit leaves Unidentified; correction offered as a rule | `identifyPayment` |
| `PAY-8` | `unidentified` | parked_for_later | Meera leaves the credit unidentified and sets a reminder date and note (e.g. UPI ₹12,500, remind 29 Dec) | `unidentified` | reminder date shown on the row; stays out of AR totals | `parkUnidentified` |
| `PAY-9` | `needs_review` | parked_unidentified_from_review | Meera chooses "Leave unidentified for now" in step 1 | `unidentified` | moves to the Unidentified tab with reason unknown_party; leaves AR totals until identified | `parkUnidentified` |
| `PAY-10` | `unidentified` | marked_not_customer_payment | Meera confirms the credit is not a customer receipt (e.g. cash deposit TXN90016) | `excluded` | excluded from receivables totals and outlook for good; matching rule usage count increases (R3); activity event | `markNotCustomerPayment` |
| `PAY-11` | `needs_review` | marked_not_customer_payment | Meera chooses "Not a customer payment…" from step 1 | `excluded` | excluded from receivables totals and outlook for good; matching rule usage count increases; activity event | `markNotCustomerPayment` |

**Seed status mapping.** `applied` → `applied` (10), `needs_review` → `needs_review` (11). The seed stores `unidentified` for all three parked credits; the reason splits them: `unknown_party` → `unidentified` (TXN90009 Shree Enterprises ₹75,000, TXN90023 UPI ₹12,500) and `not_customer_payment` → `excluded` (TXN90016 cash deposit ₹35,000). Counts: 10 applied, 11 needs review, 2 unidentified, 1 excluded. Band follows the path in the seed: applied = clear (10), needs_review = call (11), unidentified = unsure (3).

### 5.4 Promise (`lifecycles.promise`)

States: `active` (initial), `received`, `partly_kept`, `kept` (terminal), `kept_early` (terminal), `kept_late` (terminal), `broken`, `superseded` (terminal), `cancelled` (terminal).

**Firmness.** Only firm promises count toward Promised. Counts in the seed: 20 firm, 2 vague (P10, P20), 1 conditional (P14).

| Firmness | Label | Outlook treatment |
|---|---|---|
| `firm` | Firm | Counts in Promised by 31 Dec or January firm promises when active and dated |
| `vague` | Vague | Shown as Likely when it points at a date window; never counted in Promised |
| `conditional` | Conditional | Shown as At risk on the promise card; never counted in Promised, Likely or the disputed-amount At risk figure |

**Outcome rules.** Kept early = paid 6 or more days before the promised date (P19 6 days, P1/P2 10 days, P7 16 days). Kept = paid on the date or up to 5 days before it (P15 same day, P13 3 days, P20 5 days). Kept late = paid after the date, `lateDays` = paid date − promised date (P21 1 day). Broken = date passed with the balance open at the 09:30 check, `brokenDays` = 22 Dec − promised date (P6 7 days, P8 3 days).

| ID | From | Event | Guard | To | Effects | Store action |
|---|---|---|---|---|---|---|
| `PROM-1` | `active` | payment_arrives_for_promise | A bank credit that looks like it settles the promise arrives, or a reply claims payment, and sits in Payments review | `received` | promise shows Received with linked txnId; still open until the credit is applied | — |
| `PROM-2` | `active` | installment_paid | Meera applies a payment against an invoice with an active promise and the payment is less than the promised amount | `partly_kept` | status updates to Partly kept; remaining installment stays active with its own date | `recordPayment` |
| `PROM-3` | `active` | paid_on_or_before_date | Payment applied on the promised date or up to 5 days before it | `kept` | outcome Kept; invoice Paid; outlook moves to In the bank | `recordPayment` |
| `PROM-4` | `active` | paid_ahead_of_date | Payment applied 6 or more days before the promised date | `kept_early` | outcome Kept early; invoice Paid | `recordPayment` |
| `PROM-5` | `active` | promise_date_passed_unpaid | A firm promise date passes with the balance still open at the 09:30 check | `broken` | status Broken with brokenDays; Today card with drafted nudge when one exists (P6, P8); broken total rises | — |
| `PROM-6` | `active` | newer_promise_recorded | A newer promise for the same invoice replaces this one, or a payment settles it under a different reading | `superseded` | old promise closed as Superseded; new promise becomes active | `recordPromise` |
| `PROM-7` | `active` | promise_cancelled | Meera cancels the promise or the customer withdraws it | `cancelled` | promise leaves the outlook; sequence can resume | — |
| `PROM-8` | `received` | received_payment_applied_early | Linked credit applied and its date is 6 or more days before the promised date (P22 Highway: 19 Dec against 28 Dec, 9 days early) | `kept_early` | outcome Kept early; outlook to In the bank | `recordPayment` |
| `PROM-9` | `received` | received_payment_applied_on_time | Linked credit applied on the promised date or up to 5 days before (P9 Ganga: 11 Dec against 15 Dec; P11 Nilgiri: 12 Dec against 12 Dec) | `kept` | outcome Kept; outlook to In the bank | `recordPayment` |
| `PROM-10` | `received` | received_payment_applied_late | Linked credit applied after the promised date | `kept_late` | outcome Kept late with lateDays | `recordPayment` |
| `PROM-11` | `received` | received_payment_does_not_settle | Credit parked, excluded or applied elsewhere, and the promised date passes unpaid | `broken` | status Broken with brokenDays; broken total rises | — |
| `PROM-12` | `received` | claim_not_matched | Claim rejected or credit applied to a different promise, and the date is still in the future | `active` | promise returns to Active; hold continues until the promised date | — |
| `PROM-13` | `partly_kept` | remaining_installments_paid | Remaining installments paid on or before their dates | `kept` | outcome Kept; all linked invoices settled | `recordPayment` |
| `PROM-14` | `partly_kept` | remaining_installments_paid_late | Remaining installments paid after the final promised date | `kept_late` | outcome Kept late with lateDays | `recordPayment` |
| `PROM-15` | `partly_kept` | promise_date_passed_with_balance_open | Final promised date passes with an unpaid balance | `broken` | status Broken with the open balance | — |
| `PROM-16` | `partly_kept` | newer_promise_recorded | A newer promise replaces the remaining balance | `superseded` | old promise closed as Superseded | `recordPromise` |
| `PROM-17` | `broken` | broken_promise_paid_late | A payment for the promised amount is applied after the promised date | `kept_late` | status Kept late with lateDays; leaves the broken total | `recordPayment` |
| `PROM-18` | `broken` | newer_promise_recorded | A newer promise replaces the broken one | `superseded` | old promise closed as Superseded | `recordPromise` |
| `PROM-19` | `broken` | promise_cancelled | Meera cancels the broken promise | `cancelled` | promise leaves the broken total | — |

**Seed status mapping.** The seed stores the display status. `likely` and `at_risk` are display qualifiers on an Active promise, so both map to `active`:

| Seed status | Lifecycle state | Count | Note |
|---|---|---|---|
| `active` | `active` | 6 | P4, P5, P12, P16, P18, P23 — all firm, all dated after 22 Dec |
| `received` | `received` | 5 | P3, P9, P11, P17, P22 — each links to a credit waiting in Payments review for the same customer |
| `likely` | `active` | 1 | P10 Ganga, firmness vague, shown as Likely in Likely by 31 Dec |
| `at_risk` | `active` | 1 | P14 Konkan, firmness conditional, shown as At risk, no outlook bucket |
| `kept` | `kept` | 3 | P13, P15, P20 |
| `kept_early` | `kept_early` | 4 | P1, P2, P7, P19 |
| `kept_late` | `kept_late` | 1 | P21 |
| `broken` | `broken` | 2 | P6, P8 — broken is not terminal; a later payment moves it to Kept late |
| — | `partly_kept`, `superseded`, `cancelled` | 0 | Modelled states with no seeded example |

### 5.5 Sequence run (`lifecycles.sequenceRun`)

States: `not_started` (initial), `on_track`, `awaiting_approval`, `paused` (with a `pauseReasonId`), `stopped` (terminal), `completed` (terminal), `cancelled` (terminal).

| ID | From | Event | Guard | To | Effects | Store action |
|---|---|---|---|---|---|---|
| `SEQ-1` | `not_started` | sequence_started | Meera starts a follow-up for one or more invoices from the start sheet and no pre-flight exclusion applies | `on_track` | first step scheduled in the next sending window; invoice shows Sequence active (step 1 of 3, next date); Undo offered until the first send | `startSequence` |
| `SEQ-2` | `not_started` | sequence_cancelled | Undo on the toast before anything is sent, or Meera cancels | `cancelled` | no email sent; invoice flag removed | `cancelSequence` |
| `SEQ-3` | `on_track` | routine_step_sent | Next step is Reminder or Follow-up (steps 1–2, act and tell), the sending window is open and no pause reason applies | `on_track` | email logged in activity and sequence timeline; next send date from playbook day offset skipping weekends and holidays | `sendNextStep` |
| `SEQ-4` | `on_track` | final_notice_drafted | The next step is Final notice (step 3, ask first) | `awaiting_approval` | decision card with rendered email and one-line reason; approval due date recorded | — |
| `SEQ-5` | `on_track` | pause_reason_raised | Any pause reason trigger fires (see §4); pauseReasonId recorded on the run | `paused` | plain reason on the invoice timeline; next send date recalculated when the hold clears | `pauseSequence` |
| `SEQ-6` | `on_track` | do_not_contact_recorded | The contact is flagged do_not_email (unsubscribe, stop emailing, wrong-address complaint) | `stopped` | email stops on every invoice writing to this contact; call task suggested; never resumes by email | `setDoNotEmail` |
| `SEQ-7` | `on_track` | invoice_paid | A payment that settles the invoice in full is applied | `completed` | sequence ends as Paid; holds cleared; invoice flag sequence active removed | `recordPayment` |
| `SEQ-8` | `on_track` | sequence_cancelled | Meera cancels the run | `cancelled` | no further steps; invoice flag removed | `cancelSequence` |
| `SEQ-9` | `awaiting_approval` | final_notice_approved_and_sent | Meera approves the final notice | `completed` | final notice sent and logged; sequence finished (step 3 of 3); invoice timeline updated | `approveFinalNotice` |
| `SEQ-10` | `awaiting_approval` | pause_reason_raised | A pause reason fires while a final notice waits for approval (reply, payment in review, payment claimed, stop request) | `paused` | approval card withdrawn until the hold clears; pauseReasonId recorded | `pauseSequence` |
| `SEQ-11` | `awaiting_approval` | invoice_paid | A payment that settles the invoice in full is applied while the final notice waits | `completed` | final-notice card removed; sequence ends as Paid | `recordPayment` |
| `SEQ-12` | `awaiting_approval` | sequence_cancelled | Meera declines to send the final notice or cancels the run | `cancelled` | no final notice sent; invoice flag removed | `cancelSequence` |
| `SEQ-13` | `paused` | pause_reason_cleared | An auto-resuming pause reaches its date (OOO return, auto-reply +2 working days, payment claimed +3 working days, promise date, vague hold date) or Meera resolves or resumes it | `on_track` | next send date recomputed inside the sending window; timeline shows the pause reason and the resume | `resumeSequence` |
| `SEQ-14` | `paused` | pause_reason_cleared_with_final_notice_next | The pause clears and the next unsent step is the Final notice | `awaiting_approval` | approval card reappears with its approval due date | `resumeSequence` |
| `SEQ-15` | `paused` | dispute_closed | The pause reason is dispute_open and Meera closes the dispute | `on_track` | dispute flag cleared; next follow-up scheduled inside the sending window | `closeDispute` |
| `SEQ-16` | `paused` | do_not_contact_recorded | The contact is flagged do_not_email while the run is paused (e.g. Meera actions reply 22 for Nilgiri) | `stopped` | email stops on every invoice writing to this contact; call task suggested | `setDoNotEmail` |
| `SEQ-17` | `paused` | invoice_paid | A payment that settles the invoice in full is applied while the run is paused (e.g. Kaveri INV-103 or Indus INV-123 once the conflict is resolved) | `completed` | sequence ends as Paid; pause cleared | `recordPayment` |
| `SEQ-18` | `paused` | sequence_cancelled | Meera cancels the run | `cancelled` | no further steps; invoice flag removed | `cancelSequence` |

**Seed mapping.** Seeded runs: 2 `on_track` (INV-115, INV-129) and 3 `awaiting_approval` (INV-118, INV-136, INV-137). Derived states: 25 `paused` and 2 `stopped`. The derived-state table in §4 shows which pause reason produces each paused run.

---

## 6. Outlook: one answer to "How much will we collect this month?"

The manager's question gets the same answer everywhere: the Today card, the Ask answer and the customer page. As of Tuesday 22 December 2026, 09:30 IST, month end 31 December 2026.

| Bucket | Definition | Figure | Basis |
|---|---|---|---|
| In the bank (`in_bank`) | Identified payments already applied to invoices | ₹19,37,160 | 10 payments: TXN90001, TXN90002, TXN90007, TXN90008, TXN90010, TXN90011, TXN90013, TXN90015, TXN90017, TXN90021 |
| In review (`in_review`) | Identified credits awaiting Meera's confirmation | ₹15,24,940 | 11 payments in Needs review |
| Promised by 31 Dec (`promised_by_31_dec`) | Firm promise dates on or before 31 Dec, not yet paid | ₹1,70,900 | P12, Nilgiri balance on INV-121, due 31 Dec |
| Likely by 31 Dec (`likely_by_31_dec`) | Vague promises that point at December; history-based expectations | ₹3,79,700 | P10, Ganga cheque, week of 28 Dec — shown separately |
| At risk (`at_risk`) | Open disputed amounts | ₹14,04,050 | R-07 Deccan ₹78,730, R-13 Coastal ₹4,00,050, R-16 Vardhman ₹5,09,820, R-37 Annapurna ₹4,15,450 |
| At risk — pending deduction | Credit note disputed, not yet on record | ₹35,000 | R-33 Bharat Glass; shown beside the four disputes; ₹14,39,050 including it |
| Not a customer receipt (`not_customer_receipt`) | Unidentified credits that are probably not receivables | ₹1,22,500 | TXN90009 ₹75,000, TXN90016 ₹35,000, TXN90023 ₹12,500 |
| January firm promises (`january_firm_promises`) | Firm active promises dated in Jan 2027, assuming today's proposals are applied | ₹18,74,770 | P4 ₹18,470, P5 ₹9,55,330, P16 ₹2,79,770, P18 ₹5,84,590, P23 ₹36,610 |
| Broken promises (`broken_promises`) | Firm promises missed and still unpaid | ₹2,59,070 | P6 ₹50,000, 7 days late; P8 ₹2,09,070, 3 days late |

**Headline bridge.** ₹19.4L in the bank → ₹34.6L after clearing the 11 review payments → ₹36.3L including the Nilgiri promise. In figures: In the bank (₹19,37,160) + In review (₹15,24,940) = **₹34,62,100** once the 11 review payments are applied as recommended; adding P12 (**₹1,70,900**) gives **₹36,33,000**. The book is ₹98,88,360, so **₹62,55,360** sits outside this month's figure — January promises, disputes and invoices with no promise.

**If every identified credit is applied as recommended.** Cash applied ₹34,62,100; outstanding before deductions ₹64,26,260; deductions ₹35,830 (₹830 TDS on INV-119 and ₹35,000 credit note pending on INV-135); outstanding after deductions **₹63,90,430**. 19 invoices closed, 4 part-paid (INV-107, INV-121, INV-126, INV-143), 20 untouched. (The raw cash-applied outstanding is **₹64,26,260**; the ₹35,830 of deductions bring it to **₹63,90,430**.)

**What is deliberately left out.**

- **Probably settled — confirm to close.** R-03 (Kaveri INV-103, ₹78,110 paid by TXN90022 on 21 Dec) and R-23 (Indus INV-123, ₹54,010 paid by TXN90024 on 21 Dec) are marked `likely_settled_by_payment`. They sit under "Probably settled — confirm to close" and are **not** counted in the ₹14,04,050 At risk figure; together they are ₹1,32,120.
- **Conditional promise P14 (Konkan ₹5,95,500).** It has no date and a condition ("customer's buyer in Dubai remits"). It is shown as At risk on the promise card but is not added to the disputed-amount At risk figure and is not counted in Promised or Likely.

---

## 7. Notification and attention

**Today's queue.** At most six individual decision cards (`maxIndividualCards: 6`), ranked by **value at stake × urgency × age**; everything else collapses into grouped rows with a count and total. The seed state of 22 Dec:

| Slot | Card ID | Card | Type | Primary action | Value at stake | Seed refs |
|---|---|---|---|---|---|---|
| 1 | `trident-split` | Which invoices does Trident's ₹1,67,610 cover? | Payment · split | Review split | ₹1,67,610 | TXN90006 |
| 2 | `bharat-glass-credit-note` | Bharat Glass paid ₹3,85,180 after a ₹35,000 credit note. You have no credit note on record. | Payment · deduction | Review payment | ₹3,85,180 | TXN90020, R-33 |
| 3 | `ganga-tds` | Accept ₹830 TDS deduction on Ganga Fertilisers' ₹40,670? | Payment · deduction | Review payment | ₹40,670 | TXN90004, R-19 |
| 4 | `indus-conflict` | Indus Pharma paid ₹54,010 in full after asking you to reduce INV-123 for short shipment. Close the dispute or hold it? | Conflict · reply + payment | Open reply | ₹54,010 | TXN90024, R-23 |
| 5 | `mehta-broken-promise` | Mehta Logistics promised ₹50,000 by 15 Dec. It hasn't arrived, and Priya is out until 2 Jan. | Broken promise | Review draft nudge | ₹50,000 | P6, R-10 |
| 6 | `konkan-ok` | Konkan Seafoods replied 'Ok' to our follow-up on INV-127. I'm not sure what they meant. | Reply · Not sure | Choose interpretation | — (INV-127 is ₹4,74,070) | R-27 |

Headline: "Good morning, Meera. 6 things need you today; 7 more payments are waiting when you have a minute. I've handled 14 follow-ups and 9 replies while you were away." Total at stake across the five money cards: **₹6,97,470**.

**Also waiting (grouped rows).**

| Group | Count | Total | Items |
|---|---|---|---|
| `more_payments` — 7 more payments to review | 7 | ₹8,77,470 | TXN90003, TXN90005, TXN90012, TXN90014, TXN90018, TXN90019, TXN90022 |
| `unidentified_credits` — 3 unidentified credits | 3 | ₹1,22,500 | TXN90009, TXN90016, TXN90023 |
| `disputes_and_requests` — 10 disputes and requests (7 disputes, 3 requests, including R-25 the extension request on INV-125) | 10 | — | R-03, R-07, R-13, R-15, R-16, R-23, R-25, R-29, R-33, R-37 |
| `final_notice_drafts` — 3 follow-up drafts awaiting OK (final notices) | 3 | — | INV-118, INV-136, INV-137 |

**Badges.** Only things that block money moving, and replies the agent marked Not sure, may appear as a top-bar badge. Every badge number matches the number of items in the list it opens; no vanity counters.

| Top-bar source | Blocks money | Derivation | Seed count | Seed items |
|---|---|---|---|---|
| `payments_needing_review` | Yes | payments where state = needs_review | 11 | TXN90003, TXN90004, TXN90005, TXN90006, TXN90012, TXN90014, TXN90018, TXN90019, TXN90020, TXN90022, TXN90024 |
| `final_notices_awaiting_approval` | Yes | sequence runs where status = awaiting_approval | 3 | INV-118, INV-136, INV-137 |
| `replies_not_sure` | No (the agent is unsure) | replies where band = unsure and state = needs_review | 2 | R-18, R-27 |

Sidebar badges: Replies (`/replies`) 30 replies in Needs review; Payments (`/payments`) 11 credits in Needs review; Memory (`/memory`) 2 pending suggestions (SUG-1, SUG-2).

**Handled for you.** Nothing routine interrupts Meera. It lands in Today's "Handled for you" with a count; expanding shows each action with a link to its object and an Undo where relevant (payment applications, rule changes, starting a sequence). 9–21 Dec summary: 14 follow-ups sent · 10 payments applied · 5 replies recorded on 21 Dec · 1 rule learned · 2 suggestions raised (32 activity events).

---

## 8. How success would be measured in a real deployment

These are for the deep-dive discussion, not for the prototype.

| Metric | Why it matters | Direction |
|---|---|---|
| Time Meera spends in the workspace each morning | The point is to reduce her routine work | Down over weeks |
| Decisions left after 24 hours | Queue is not becoming a bottleneck | Down |
| Share of payments applied with no correction | Agent is learning the company's patterns | Up |
| Correction rate per learned rule | A rule that keeps getting overridden is a bad rule | Down per rule |
| Promise kept rate and broken-promise recovery time | Quality of follow-up and forecasting | Up, down |
| Forecast accuracy: promised vs actually collected by month end | Answers the manager's question credibly | Within ±10% |
| Override rate on 'Looks clear' proposals | Calibration of the highest-confidence band | Should stay low; if high, the band is wrong |
| Days sales outstanding | The business outcome | Down |

---

## 9. How the store will use the transition lists

The store (Phase 5) keeps the seed records and Meera's actions; it does **not** store lifecycle state as a separate field. Statuses, flags and derived sequence states are selectors recomputed from records, which is why reversing a payment or closing a dispute restores everything without extra bookkeeping.

- **Actions are the only way state changes.** Every transition above points at an action family from `plan.md` §5.3 that already exists; no new action names are invented. The 20 actions used across the five lifecycles are `identifyPayment`, `recordPayment`, `markNotCustomerPayment`, `parkUnidentified`, `reversePayment`, `resolveReply`, `recordPromise`, `recordDispute`, `closeDispute`, `approveExtension`, `updateContact`, `setDoNotEmail`, `sendDraft`, `markAcknowledged`, `startSequence`, `pauseSequence`, `resumeSequence`, `sendNextStep`, `approveFinalNotice` and `cancelSequence`.
- **Invoice.** `status` and `flags` come from the derivation rules in §5.1; `recordPayment` drives `INV-1` to `INV-5`, and `reversePayment` recomputes the status back. The other store actions that clear invoice flags (`closeDispute`, `approveExtension`, `updateContact`, `setDoNotEmail`) are lifecycle events on reply, promise or sequence run.
- **Reply.** `resolveReply` with a resolution type covers claims and unclear readings; the dedicated actions (`recordPromise`, `recordDispute`, `approveExtension`, `updateContact`, `setDoNotEmail`, `sendDraft`, `markAcknowledged`) cover their own resolution kinds. `recordPayment` fires `REP-15` to auto-close matched replies.
- **Payment.** `recordPayment` is both the agent's act-and-tell path (`PAY-2`) and Meera's confirmation (`PAY-5`); `reversePayment` is `PAY-6`; `identifyPayment`, `parkUnidentified` and `markNotCustomerPayment` cover the unidentified flows.
- **Promise.** Promise statuses are displayed per the seed mapping and updated by `recordPayment` and `recordPromise`; the agent's daily check moves an unpaid, dated promise to Broken (`PROM-5`).
- **Sequence run.** `pauseSequence` records a `pauseReasonId` from §4; `resumeSequence` (or `closeDispute` for disputes) clears it; `setDoNotEmail` stops the run for good; `recordPayment` completes it; `approveFinalNotice` sends the last step.
- **Autonomy.** Whether a button is the agent's to press or Meera's is read from the autonomy matrix by job id: `apply-clear-payment` decides when `PAY-2` may fire on its own, `send-final-notice` decides when `SEQ-4` waits for `approveFinalNotice`, and `send-reminder-and-followup` gates `SEQ-3`.
- **Attention.** The Today queue selectors follow §7: rank by value at stake × urgency × age, show six cards, collapse the rest, and compute badge counts with the same query that builds each list.

---

## 10. Verification

```text
python -I -X utf8 scripts/validate_behaviour.py
```

The checker re-reads the seed, `docs/data-notes.md`, `plan.md` and this document, recomputes the bands, conflicts, derived sequence states, outlook figures and Today queue independently, and compares them with `prototype/src/data/behaviour.json`. It writes `docs/phase1-verification.md`. Latest run: **110/110 checks passed**.

Sections of the report: (1) behaviour model files and shape, (2) autonomy matrix, (3) confidence bands and conflict rule, (4) agent voice, (5) pause reasons and derived sequence states, (6) lifecycle structure and store actions, (7) invoice lifecycle, (8) reply lifecycle, (9) payment lifecycle, (10) promise lifecycle, (11) sequence run lifecycle, (12) outlook, (13) attention and Today's seed state, (14) human doc, plan and data-notes consistency.

---

## Decisions and reconciliations recorded while building this model

| Decision | Why |
|---|---|
| Exact-sum act-and-tell | TXN90021 Sharma ₹1,74,130 is the exact sum of INV-101 and INV-102 and was applied by ProcWing in the seed; `apply-clear-payment` allows one invoice in full or the exact sum of the customer's open invoices, and escalates splits where more than one allocation fits (Trident TXN90006). |
| "Kal tak" example reads 12 Dec | Reply R-14 arrived 11 Dec 12:10 and P21 promised for 12 Dec (paid 13 Dec, kept late by one day); the earlier plan wording said 13 Dec. |
| Promise `received`, `likely`, `at_risk` | The seed statuses needed a bridge: `received` = payment arrived waiting in review; `likely` and `at_risk` are display qualifiers on Active (vague and conditional) promises. `partly_kept`, `superseded`, `cancelled` are modelled with no seeded example. |
| Kept vs Kept early threshold | Seed dates show Kept early for payments 6+ days ahead (P19 6, P1/P2 10, P7 16) and Kept for 0–5 days ahead (P15 0, P13 3, P20 5). |
| Payment `excluded` state | The seed stores `unidentified` with reason `not_customer_payment` for TXN90016; the lifecycle splits that composite into terminal `excluded` while `unknown_party` stays `unidentified`. |
| Four extra pause reasons | Plan §1.4 had nine triggers; the derived states in data-notes §5.4 also needed payment-in-review, stop-request, unclear-reply and vague-promise holds. Plan §1.4 and data-notes §14 were updated to match. |
| INV-132 paused by promise P18 | TXN90006's recommended proposal is the exact match on INV-133 + INV-134, not oldest-first; data-notes §5.3/§5.4 were corrected (counts unchanged). |
