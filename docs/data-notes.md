# Data notes — ProcWing AR workspace prototype

| | |
|---|---|
| Phase | 0 — Decode the brief and the data |
| Scripted day | Tuesday, 22 December 2026, 9:30 am IST |
| Seed version | `phase0-1.0` |
| Seed files | `prototype/src/data/seed/*.json` (11 files), types in `prototype/src/data/types.ts` |
| Builder | `scripts/build_seed.py` (reads the source files, never retypes them) |
| Validator | `scripts/validate_seed.py` → `docs/phase0-verification.md` (77 of 77 checks pass) |
| Docs check | `scripts/check_docs_consistency.py` (this file's tables vs the seed: 41 replies, 24 payments, 23 promises, 10 rules) |
| Primary source files | `invoices.csv`, `bank_transactions.csv`, `sample_replies.md`, `playbook.json` |
| Excluded from the main seed | `examples.xlsx`, sheet "Bank payments" (see §3) |

---

## 1. What this document is

This is the Phase 0 output. It records what data the prototype is built on, which numbers are verified, what was taken directly from the assignment files, and what was added as a synthetic seed layer so the workspace feels like a real Tuesday morning. It is the reference for every figure that appears in the clickable mockup. When the prototype and this document disagree, the prototype is wrong.

Everything in §7, §8 and §9 can be regenerated from the source files plus the curated metadata in `scripts/build_seed.py`. Nothing in §7–§9 is typed by hand into the JSON.

---

## 2. Source inventory

| Source | Contents | Key facts |
|---|---|---|
| `invoices.csv` | 43 invoices, 20 customers, one contact per customer | Book total ₹98,88,360. Invoice dates 27 Sep – 10 Nov 2026; due dates 22 Oct – 10 Dec 2026. On 22 Dec every invoice is past due. |
| `bank_transactions.csv` | 24 credits, 9–21 Dec 2026 | Total ₹35,84,600. No reference column; narrations carry the identifiers. |
| `sample_replies.md` | 41 customer replies | No dates, no subjects; one or more replies per customer; four threads have two replies on the same invoice, one spans three invoices. |
| `playbook.json` | Reminder (day 0), Follow-up (day 3), Final notice (day 7) | Placeholders: `{contact_name}`, `{invoice_no}`, `{amount_inr}`, `{due_date}`. |
| `examples.xlsx` | "Invoices" and "Customer replies" sheets match the CSV/Markdown files | "Bank payments" sheet is an alternate extract — excluded (see §3). |
| `README.md` | Brief, persona, eight requirements | Drives the scenarios and screen specs in `plan.md`. |

Data inventory after parsing:

| Entity | Count | Source |
|---|---|---|
| Customers | 20 | `invoices.csv` |
| Contacts | 22 (20 primary + 2 pending from replies) | `invoices.csv` + replies 15 and 29 |
| Invoices | 43 | `invoices.csv` |
| Replies | 41 | `sample_replies.md` |
| Bank credits | 24 | `bank_transactions.csv` |
| Promises | 23 (21 from replies, 2 synthetic) | Replies + synthetic call logs P6, P8 |
| Memory rules | 10 | Synthetic (R1–R10) |
| Pending suggestions | 2 | Synthetic (SUG-1, SUG-2) |
| Activity events | 32 | Derived from the seed (9–21 Dec) |
| Active sequence runs | 5 | Synthetic + derived; 25 paused and 2 stopped are derived (§5.4) |
| Golden scenarios | 16 (S1–S16) | `plan.md` §0.5, seeded in `scenarios.json` |

---

## 3. Dataset decisions

**D1 — The scripted day is Tuesday 22 December 2026, 9:30 am IST.**
The bank feed ends on 21 Dec and several replies refer to "today" (Nilgiri's payment, Trident's release). 22 Dec is the first morning on which everything in the files is in the past. A Tuesday makes "next week" (Mon 28 Dec – Sun 3 Jan), "this Friday" (25 Dec) and "mid-January" (assumed 15 Jan 2027) unambiguous. Consequence: all 43 invoices are overdue, so "payments due next week" has to be answered from promises, not due dates. That is a deliberate moment in the Ask ProcWing spec.

**D2 — Primary seed is `invoices.csv` + `bank_transactions.csv` + `sample_replies.md` + `playbook.json`; the "Bank payments" sheet in `examples.xlsx` is not merged in.**

| Event | `bank_transactions.csv` (used) | `examples.xlsx` "Bank payments" (excluded) |
|---|---|---|
| Coastal ₹90,960 | 17 Dec, "NEFT CR-HDFC0004521-COASTAL COLD CHAIN-", ref TXN90015 | 8 Dec, "NEFT CR-CCC LOGISTICS PVT LTD", ref N3420261208555 |
| Konkan | 19 Dec, ₹3,00,000, "ON A/C", TXN90019 | 21 Dec, ₹5,95,500, RTGSR52026122130001 |
| Rajdhani UTR | No reference column; narration says "INV 128" | Reference ICICR52026120998812 |
| Unknown credits | Shree Enterprises ₹75,000; cash deposit ₹35,000; UPI ₹12,500 | Sri Venkateswara Enterprises ₹58,000; interest ₹412; cheque deposit ₹3,79,700; Mehta IMPS ₹50,000 |
| Trident | 12 Dec, ₹1,67,610, TXN90006 | 17 Dec, ₹1,67,610, N3512026121708 |
| Annapurna INV-141 | No credit on record | 18 Dec, ₹5,63,460, NEFT CR-ANNAPURNA F&B PVT LTD |

The two files describe different feeds, not two halves of one. Mixing them would double-count Coastal, Konkan, Trident, Patel, Ganga and others. The CSV is used because it is the larger, internally dated feed and lines up with the reply reference numbers. The useful edge cases from the excluded sheet (a cheque deposit for the exact amount of an invoice the customer says is not yet signed; a bank interest credit; a look-alike payer name) survive as *patterns*: the cash deposit and unknown-party cases in the CSV and memory rule R5.

A consequence worth stating plainly: in the CSV feed, Rajdhani's reply quotes UTR `ICICR52026120998812` but the bank narration does not contain it. The prototype therefore says the UTR is quoted by the customer and that the match rests on exact amount plus "RAJDHANI ELECTRICALS-INV 128" in the narration. It does not claim a UTR match. Patel's UTR `HDFCN52026122104471`, by contrast, does appear in the narration of TXN90002 and is a genuine UTR match.

**D3 — Formatting.** Amounts display as `₹1,67,610` (Indian digit grouping, no paise since every source amount is whole rupees). Lakh shorthand (`₹19.4L`) is used only in headlines and summaries. Dates display as `Tue 22 Dec` or `2 Jan 2027` where the year matters. Timestamps in the seed are ISO-8601 with `+05:30`.

---

## 4. Verified arithmetic

Every row is asserted by `scripts/validate_seed.py` (checks ARITH-1 to ARITH-11 and OUT-1 to OUT-9).

| Check | Calculation | Result |
|---|---|---|
| Trident payment | INV-133 ₹35,950 + INV-134 ₹1,31,660 | ₹1,67,610 exactly. INV-132 (₹5,84,590) is not covered, though the reply says "all three invoices". |
| Sharma lump sum | INV-101 ₹75,090 + INV-102 ₹99,040 | ₹1,74,130 exactly. |
| Ganga TDS | 2% of ₹41,500 = ₹830; ₹41,500 − ₹830 | ₹40,670 received. Invoice closes in full with ₹830 booked as TDS. |
| Bharat Glass net | INV-135 ₹4,20,180 − credit note ₹35,000 | ₹3,85,180 received, narration "NET OF CN". No credit note on record. |
| Nilgiri part payment | ₹3,70,900 − ₹2,00,000 | ₹1,70,900 balance, promised by 31 Dec. |
| Deccan part payment | INV-107 ₹38,470 − ₹20,000 | ₹18,470 balance, promised by 15 Jan 2027. |
| Konkan on account | INV-126 ₹5,95,500 − ₹3,00,000 | ₹2,95,500 open if applied oldest-first. |
| Highway | INV-142 ₹2,66,250 + INV-143 ₹86,610 = ₹3,52,860; − ₹50,000 | ₹3,02,860 open across the two invoices once the 19 Dec credit is applied. |
| Indus short shipment | ₹54,010 ÷ 500 = ₹108.02/unit; 460 units = ₹49,689.20 | Reduction requested ₹4,320.80; the customer paid the full ₹54,010 on 21 Dec. |
| Deccan revised-invoice estimate | ₹78,730 × 48 ÷ 52 | about ₹72,674 if the whole invoice is at ₹52/kg and the PO rate is ₹48/kg (confirm quantity first). |
| Shree Balaji | INV-109 + INV-110 + INV-111 | ₹9,55,330 promised for 5 Jan; ₹1,26,100 (exactly INV-110) arrived 11 Dec. |
| Bank feed split | Applied ₹19,37,160 + review ₹15,24,940 + unidentified ₹1,22,500 | ₹35,84,600 = 24 credits. |
| All identified credits applied | ₹98,88,360 − ₹34,62,100 cash | Cash-applied outstanding ₹64,26,260. With approved deductions of ₹35,830 (TDS ₹830 + credit note ₹35,000), gross invoice balance ₹63,90,430. |
| Invoice counts after all identified credits | 11 closed by applied + 8 closed by review = 19 | 19 closed, 4 part-paid (INV-107, INV-121, INV-126, INV-143), 20 untouched. |

---

## 5. State of the book as of Tue 22 Dec 2026, 9:30 am IST

### 5.1 Bank credits

| State | Count | Total | Meaning |
|---|---|---|---|
| `applied` | 10 | ₹19,37,160 | Unambiguous single-invoice or exact-sum matches the agent applied on its own (Act-and-tell). |
| `needs_review` | 11 | ₹15,24,940 | A split, deduction, partial payment or conflict that needs Meera. |
| `unidentified` | 3 | ₹1,22,500 | No reliable payer: Shree Enterprises ₹75,000, UPI ₹12,500, cash deposit ₹35,000. |
| **All** | **24** | **₹35,84,600** | |

### 5.2 Outlook (the manager's "how much will we collect this month?")

| Bucket | Definition | Figure |
|---|---|---|
| In the bank | Identified payments already applied | ₹19,37,160 (10 payments) |
| In review | Identified credits waiting for Meera | ₹15,24,940 (11 payments) |
| Promised by 31 Dec | Firm active promises dated on or before 31 Dec | ₹1,70,900 (P12, Nilgiri balance, 31 Dec) |
| Likely by 31 Dec | Vague promises that point at December | ₹3,79,700 (P10, Ganga cheque, week of 28 Dec) |
| At risk | Open disputed amounts | ₹14,04,050 (R-07 Deccan ₹78,730, R-13 Coastal ₹4,00,050, R-16 Vardhman ₹5,09,820, R-37 Annapurna ₹4,15,450) **plus** ₹35,000 credit note pending (R-33) |
| Not a customer receipt | Unidentified credits that are probably not receivables | ₹1,22,500 |
| January firm promises | Firm active promises dated in Jan 2027, assuming today's proposals are applied | ₹18,74,770 (P4 ₹18,470; P5 ₹9,55,330; P16 ₹2,79,770; P18 ₹5,84,590; P23 ₹36,610) |
| Broken promises | Firm promises missed and still unpaid | ₹2,59,070 (P6 ₹50,000, 7 days late; P8 ₹2,09,070, 3 days late) |

Headline bridge used on Today and in Ask: **₹19.4L in the bank → ₹34.6L after clearing the 11 review payments → ₹36.3L including the Nilgiri promise.** The full book is ₹98.9L, so ₹62.6L sits outside this month's figure (January promises, disputes and invoices with no promise).

Two disputes — Kaveri INV-103 (R-03, ₹78,110 paid in full on 21 Dec) and Indus INV-123 (R-23, ₹54,010 paid in full on 21 Dec) — are marked `likely_settled_by_payment`. They are shown under "Probably settled — confirm to close", not counted in the ₹14,04,050.

### 5.3 Invoice flags derived from the seed

| Flag | Derivation | Invoices |
|---|---|---|
| Paid (by applied payments) | Allocations cover the full amount | INV-101, 102, 104, 105, 112, 114, 117, 124, 128, 138, 140 (11) |
| Payment in review | A `needs_review` payment's recommended proposal touches the invoice | INV-103, 107, 110, 119, 121, 123, 126, 130, 133, 134, 135, 143 (12). TXN90006's recommended exact match covers INV-133 and INV-134 only; INV-132 is not touched (oldest-first is the alternative). |
| Open dispute | Dispute reply with `outlookTreatment` = `open_dispute` or `open_dispute_deduction` | INV-106, 113, 116, 135, 139 (+ INV-103 and INV-123 likely settled by payment) |
| Promised (active firm) | Active firm promise not yet received | INV-107, 109, 110, 111, 121, 131, 132, 133, 134, 143 |
| Payment claimed | "Already paid" reply with no matching credit | INV-141 |
| Promise broken | Broken promise on the invoice | INV-108, INV-118 |
| Do not email | Contact flagged `do_not_email` | Highway: INV-142, INV-143 |
| Stop requested, pending decision | Reply 22 (Nilgiri) | INV-122 |

### 5.4 Sequence states: 5 active, 25 paused, 2 stopped

`seed/sequences.json` seeds the 5 sequences that are still sending. The other 27 open invoices are derived from flags using the priority order below (first match wins). The validator confirms the counts add up to the 32 open invoices.

| Priority | State | Rule | Invoices | Count |
|---|---|---|---|---|
| 1 | Stopped — do not email | Customer's primary contact has `do_not_email` | INV-142, INV-143 (Highway, from reply 40 and rule R10) | 2 |
| 2 | Paused — dispute | Any dispute reply on the invoice (open dispute, likely-settled dispute, or dispute + payment in review) | INV-103, 106, 113, 116, 123, 135, 139 | 7 |
| 3 | Paused — stop request | Reply asking us to stop emailing, awaiting Meera | INV-122 | 1 |
| 4 | Paused — out of office | OOO reply with a return date | INV-108 (until 2 Jan 2027) | 1 |
| 5 | Paused — payment claimed | "Already paid" with no bank match yet | INV-141 (watch until 24 Dec) | 1 |
| 6 | Paused — payment in review | A `needs_review` payment's recommended proposal touches the invoice | INV-107, 110, 119, 121, 126, 130, 133, 134 | 8 |
| 7 | Paused — extension request | Extension request awaiting Meera's decision | INV-125 (to 6 Jan 2027 if approved) | 1 |
| 8 | Paused — reply needs interpretation | Unclear reply awaiting Meera | INV-127 ("Ok") | 1 |
| 9 | Paused — vague promise | Vague promise hold | INV-120 (hold to 4 Jan) | 1 |
| 10 | Paused — promise | Active firm promise dated in the future | INV-109, 111, 131, 132 | 4 |
| — | **Active runs (seeded)** | Listed in `sequences.json` | On track: INV-115, INV-129. Awaiting approval of final notice: INV-118 (was due 21 Dec), INV-136, INV-137 (due Thu 24 Dec) | 5 |

Check: 2 + 7 + 1 + 1 + 1 + 8 + 1 + 1 + 1 + 4 + 5 = 32 open invoices (43 − 11 closed by applied payments). Paused = 25, stopped = 2.

INV-132 is paused by its active firm promise P18 (₹5,84,590 by 31 Jan 2027), not by TXN90006: the recommended exact-match proposal allocates only to INV-133 and INV-134, and oldest-first is the alternative that touches INV-132. (Corrected during Phase 1; see §14.)

Note on INV-143: the contact flag on Highway stops email for both Highway invoices, including INV-143, even though its reply promised two installments and the ₹50,000 credit is in review. A call task is the right next step for both Highway invoices.

### 5.5 What the first morning looks like (seed state of Today)

| Slot | Item | Amount at stake |
|---|---|---|
| Decide now 1 | Trident split: which invoices does ₹1,67,610 cover? | ₹1,67,610 |
| Decide now 2 | Bharat Glass paid ₹3,85,180 net of a ₹35,000 credit note that isn't on record | ₹3,85,180 |
| Decide now 3 | Accept ₹830 TDS deduction on Ganga's ₹40,670? | ₹40,670 |
| Decide now 4 | Indus paid ₹54,010 in full after asking for a short-shipment reduction. Close the dispute or hold it? | ₹54,010 |
| Decide now 5 | Mehta Logistics promised ₹50,000 by 15 Dec; it hasn't arrived and Priya is out until 2 Jan | ₹50,000 |
| Decide now 6 | Konkan replied "Ok" to our follow-up on INV-127. Not sure what they meant | — (INV-127 is ₹4,74,070) |
| **Headline** | **6 things need you today, worth ₹6,97,470 in payments and promises** | **₹6,97,470** |

Also waiting: 7 more payments to review (₹8,77,470), 3 unidentified credits (₹1,22,500), 10 disputes and requests (7 disputes, 3 requests, including 1 extension request), 3 final-notice drafts awaiting approval.

---

## 6. Synthetic seed layer

The source files are snapshots, not a running system. The following were added. Everything in this section is flagged as synthetic wherever it appears; nothing here contradicts a source figure.

| Item | What was added | Why it is safe and needed |
|---|---|---|
| Reply received timestamps | One IST timestamp per reply. Most fall 9–21 Dec; reply 12 (Coastal "paid 18 Nov") is 19 Nov, reply 16 (Vardhman no GRN) is 30 Oct, reply 26 (Konkan conditional) is 27 Nov. | Source replies have no dates. Chosen to agree with the bank feed: Patel's UTR reply 11 Dec (credit 10 Dec), Rajdhani's UTR reply 9 Dec (credit 9 Dec), Nilgiri and Trident both 12 Dec (same-day credits), Kaveri's "Already paid" 21 Dec morning (credit the same day), Patel's invoice request 11 Dec (auto-answered 12 Dec, paid 16 Dec). |
| Broken promise P6 | Mehta Logistics ₹50,000 by 15 Dec, from a call with Priya Mehta on 4 Dec logged by Meera. Draft nudge to their finance team included. | Gives "broken promises" and nudge drafting a case that fits replies 9 and 10 (forwarded to finance; Priya away until 2 Jan). |
| Broken promise P8 | Vardhman Auto INV-118 ₹2,09,070 by 19 Dec, from a call with Gurpreet Singh on 8 Dec. Draft follow-up included. | Second broken promise; fits his "Noted." reply on 15 Dec. His dispute is on INV-116, a different invoice, so it does not pause INV-118. |
| Promise dates and statuses | Each reply promise turned into dated installments (P1–P5, P7, P9–P23) with kept/kept-early/kept-late/received/likely/at-risk status derived from the bank feed. | The inbox, outlook and Ask answers need structured promises. |
| "Mid-January" = 15 Jan 2027 | P4 | Source phrase is vague; the assumption is shown on the promise ("assumed"). |
| Memory rules R1–R10 | Listed in §10 | Demonstrate a system that has already learned. R3 is dated 21 Dec so "what changed since yesterday" can name it. |
| Suggestions SUG-1, SUG-2 | See §10.2 | Show company-wide learning waiting for Meera's approval. |
| Activity log | 32 events, 9–21 Dec: 10 payments applied, 14 follow-ups sent, 5 replies recorded (21 Dec), 1 rule learned (21 Dec), 2 suggestions raised (21 Dec). | Populates "Handled for you", timeline histories and "what changed since yesterday". |
| 14 follow-ups sent 9–21 Dec | Coastal INV-113 reminder (9 Dec), Vardhman INV-116 follow-up (10 Dec), Indus INV-125 reminder (11 Dec), Vardhman INV-118 reminder (14 Dec), Mysore INV-131 reminder (15 Dec), Ganga INV-120 reminder (16 Dec), Sai Krishna INV-115 reminder (16 Dec), Rajdhani INV-129, Bharat Glass INV-136 and Eastern Jute INV-137 reminders (17 Dec), then on 21 Dec: Ganga INV-120 follow-up, Bharat Glass INV-136 follow-up, Eastern Jute INV-137 follow-up and Mehta INV-108 reminder. | Four delivered on 21 Dec matches the story; the Mehta reminder went out at 9:30 before Priya's OOO reply arrived at 14:15. |
| Active sequence runs | 5 runs seeded: INV-115 and INV-129 on track; INV-118, INV-136, INV-137 awaiting approval of the final notice. | Awaiting-approval state and next-send dates cannot be derived. All other sequence states are derived (§5.4). |
| Dispute disposition | R-03 and R-23 "likely settled by payment"; R-07, R-13, R-16, R-37 open; R-33 open with a pending credit-note deduction. | Separates open disputes (₹14,04,050 + ₹35,000) from claims overtaken by full payment. |
| Pending contacts | Sai Krishna new AP email `payables@saikrishnatex.example.com` (reply 15); Rajdhani Mr. Verma, phone `98xxxxxx21`, no email (reply 29). Both `status: pending`. | The replies name them; "Update contact" has a record to activate. |
| Attachments | `payment-screenshot.png` (240 KB placeholder) on reply 12; placeholder invoice PDF for the resend-invoice action. | Makes evidence and document requests tangible. |
| Rule usage counts | Per rule in §10.1 | Makes "used n times" concrete and testable. |

No synthetic item changes a customer, invoice number, invoice amount, invoice date, due date, narration, credit amount, credit date or reply body. The validator re-reads all of those from the source files and compares.

---

## 7. Reply classification (41 replies)

Band legend: **clear** = Looks clear · **call** = Needs your call · **unsure** = Not sure. A dagger (†) marks a conflicting-signals reply. State is the seed state at 09:30 on 22 Dec: `needs_review` unless marked *auto-closed*.

| # | ID | Customer | Invoice(s) | Received | Intent · band | What ProcWing reads, and what happens in the prototype |
|---|---|---|---|---|---|---|
| 1 | R-01 | Sharma Traders | INV-101 | 9 Dec | Promise · clear | ₹75,090 by 30 Dec 2026 (P1). *Auto-closed*: TXN90021 (₹1,74,130, 20 Dec) settles INV-101 and INV-102. |
| 2 | R-02 | Sharma Traders | INV-102 | 9 Dec | Promise · clear | "Along with the other one" → ₹99,040 by 30 Dec (P2), linked to INV-101. *Auto-closed* by TXN90021. |
| 3 | R-03 | Kaveri Steel Works | INV-103 | 12 Dec | Dispute · call † | Damaged goods: 2 of 10 coils damaged, asks for a credit note; amount not stated. Disposition: likely settled by payment. Thread conflict with R-04 and TXN90022: close as paid in full, or keep the damage claim open. |
| 4 | R-04 | Kaveri Steel Works | INV-103 | 21 Dec | Already paid · call † | No date or reference. Bank match: TXN90022 ₹78,110 arrived 21 Dec. Conflict with R-03 (damaged coils). Draft reply included. |
| 5 | R-05 | Patel Packaging | INV-104 | 11 Dec | Already paid · clear | Paid "yesterday" (10 Dec) by NEFT, UTR HDFCN52026122104471. Matches TXN90002 (narration carries the same UTR). *Auto-closed*. |
| 6 | R-06 | Patel Packaging | INV-105 | 11 Dec | Request · clear | Resend invoice copy. Agent sent it 12 Dec under Act-and-tell. *Auto-closed* when TXN90013 paid INV-105 on 16 Dec. |
| 7 | R-07 | Deccan Agro Exports | INV-106 | 9 Dec | Dispute · clear | Pricing / PO mismatch: PO ₹48/kg vs invoice ₹52/kg; wants a revised invoice. ₹78,730 in question; revised ≈ ₹72,674 if the whole invoice is at ₹52/kg. Open dispute. |
| 8 | R-08 | Deccan Agro Exports | INV-107 | 20 Dec | Promise · clear | Two installments: ₹20,000 on Fri 25 Dec (P3) and ₹18,470 by 15 Jan 2027 (P4, "mid-January" assumed). P3 marked received: the 16 Dec "ADVANCE" credit TXN90012 matches it. |
| 9 | R-09 | Mehta Logistics | INV-108 | 15 Dec | Acknowledgement · clear | Forwarded to finance; no commitment. Wait 3 days. |
| 10 | R-10 | Mehta Logistics | INV-108 | 21 Dec | Out of office · clear | Away until 2 Jan 2027. Sequence paused to 2 Jan. Reminder delivered 9:30 the same day, before this arrived. Pairs with broken promise P6. |
| 11 | R-11 | Shree Balaji Polymers | INV-109, 110, 111 | 14 Dec | Promise · call † | ₹9,55,330 approved, payment run 5 Jan 2027 (P5). Conflict: TXN90003 ₹1,26,100 arrived 11 Dec, exactly INV-110. Draft asks them to confirm. |
| 12 | R-12 | Coastal Cold Chain | INV-112 | 19 Nov | Already paid · clear | Claims paid 18 Nov with a screenshot; no UTR. Matched to TXN90015 ₹90,960, which arrived 17 Dec — 29 days later. *Auto-closed*. |
| 13 | R-13 | Coastal Cold Chain | INV-113 | 4 Dec | Dispute · clear | Temperature breach: reefer above −18 °C for 6 hours in transit; holding payment. ₹4,00,050. Open dispute; owner Ops (get temperature logs). |
| 14 | R-14 | Sai Krishna Textiles | INV-114 | 11 Dec | Promise · clear | Hinglish: "Payment kal tak ho jayega" = by tomorrow → 12 Dec. ₹5,05,760 (P21). Paid 13 Dec (TXN90007): kept late by one day. *Auto-closed*. |
| 15 | R-15 | Sai Krishna Textiles | INV-115 | 17 Dec | Request · clear | New AP email `payables@saikrishnatex.example.com`; old address not monitored. Needs Meera's OK to update the contact, then resend the last reminder there. |
| 16 | R-16 | Vardhman Auto Components | INV-116 | 30 Oct | Dispute · clear | No GRN / not on their books; asks for the signed delivery challan. ₹5,09,820. Open dispute; owner Dispatch. Draft reply included. |
| 17 | R-17 | Vardhman Auto Components | INV-117 | 10 Dec | Promise · clear | "Will be paid on 31st" → 31 Dec 2026 (P7), ₹4,92,020. Paid 15 Dec (TXN90011): kept early. *Auto-closed*. |
| 18 | R-18 | Vardhman Auto Components | INV-118 | 15 Dec | Unclear · unsure | "Noted." Three options: acknowledgement only (recommended), promise with no date, refusal — each with a consequence. Notes the seeded broken promise P8 (₹2,09,070 by 19 Dec). |
| 19 | R-19 | Ganga Fertilisers | INV-119 | 15 Dec | Already paid · clear | 2% TDS (₹830) deducted; ₹40,670 paid 15 Dec. Bank match TXN90004 is dated 11 Dec — four-day gap noted. Settles P9. |
| 20 | R-20 | Ganga Fertilisers | INV-120 | 15 Dec | Promise · call | Vague: cheque signed when MD returns "next week" → week of 28 Dec; ₹3,79,700 (P10, likely, not promised). Agent holds reminders to 4 Jan. |
| 21 | R-21 | Nilgiri Tea Estates | INV-121 | 12 Dec | Promise · clear | ₹2,00,000 paid today (P11, matches TXN90005) + ₹1,70,900 by 31 Dec (P12). |
| 22 | R-22 | Nilgiri Tea Estates | INV-122 | 18 Dec | Stop / wrong contact · clear | "Who is this? Please stop emailing this address." Flags `finance.nilgiritea@example.com` once Meera confirms; pauses sequences; asks for a working contact. Draft reply included. |
| 23 | R-23 | Indus Pharma Distributors | INV-123 | 21 Dec | Dispute · call † | Short shipment: 460 of 500 units. 460 × ₹108.02 = ₹49,689.20; reduction ₹4,320.80. Conflict: TXN90024 paid the full ₹54,010 on 21 Dec. Disposition: likely settled by payment. |
| 24 | R-24 | Indus Pharma Distributors | INV-124 | 11 Dec | Promise · clear | "Payment processed. Should reflect in 2-3 working days." ₹61,530 by ~17 Dec (P13). Paid 14 Dec (TXN90008): kept. *Auto-closed*. |
| 25 | R-25 | Indus Pharma Distributors | INV-125 | 20 Dec | Request · call | Asks for 15 more days (cash flow). INV-125 was due 21 Nov, so agent reads it as 15 days from today → Wed 6 Jan 2027 (₹97,880). Approve / decline; approving moves ₹97,880 out of December. |
| 26 | R-26 | Konkan Seafoods | INV-126 | 27 Nov | Promise · call | Conditional: pays once their Dubai buyer pays, expecting January; no date. ₹5,95,500 (P14). Not counted as firm; rule R7 blocks final notices. |
| 27 | R-27 | Konkan Seafoods | INV-127 | 18 Dec | Unclear · unsure | "Ok". Options: agrees to pay, no date (recommended); acknowledges reminder only; annoyed or refusing. Each states what the agent will do next. Draft question included. |
| 28 | R-28 | Rajdhani Electricals | INV-128 | 9 Dec | Already paid · clear | Paid, UTR ICICR52026120998812. TXN90001 ₹51,140 matches by exact amount and narration "RAJDHANI ELECTRICALS-INV 128"; the UTR itself is not in the CSV feed and is not claimed as a match. *Auto-closed*. |
| 29 | R-29 | Rajdhani Electricals | INV-129 | 18 Dec | Request · call | "Talk to Mr. Verma, he handles payments now", phone `98xxxxxx21`, no email. Options: add phone-only contact, create call task, keep emailing Sanjay Gupta. |
| 30 | R-30 | Mysore Spices Co | INV-130 | 18 Dec | Already paid · call † | Claims INV-130 was settled against an October advance. No advance exists in the ledger; TXN90014 ₹1,03,260 arrived 17 Dec, exact. Draft asks for the advance reference. |
| 31 | R-31 | Mysore Spices Co | INV-131 | 18 Dec | Promise · clear | "On 2nd Jan for sure" → ₹2,79,770 on 2 Jan 2027 (P16). |
| 32 | R-32 | Trident Hardware Mart | INV-132, 133, 134 | 12 Dec | Promise · clear | Released ₹1,67,610 today (P17, matches TXN90006); balance ₹5,84,590 by 31 Jan 2027 (P18). Note: amount equals INV-133 + INV-134 exactly, though the email says all three. Draft confirmation included. |
| 33 | R-33 | Bharat Glass Industries | INV-135 | 20 Dec | Dispute · call † | Pending credit note ₹35,000 for broken sheets in September; adjust and pay balance. Links TXN90020 ₹3,85,180 ("NET OF CN") = ₹4,20,180 − ₹35,000. Open dispute with a credit-note deduction pending. |
| 34 | R-34 | Bharat Glass Industries | INV-136 | 15 Dec | Acknowledgement · clear | "Will check and revert." No date; keep the sequence running, follow up in 3 days. |
| 35 | R-35 | Eastern Jute Mills | INV-137 | 21 Dec | Auto-reply · clear | Ticket EJM-44817. Not counted as a reply; pause 2 working days (resume Wed 23 Dec), then continue. Arrived 09:31, one minute after the follow-up. |
| 36 | R-36 | Eastern Jute Mills | INV-138 | 10 Dec | Promise · clear | Scheduled for 24 Dec, ₹1,06,300 (P19). Paid 18 Dec (TXN90017): kept early. *Auto-closed*. |
| 37 | R-37 | Annapurna Foods | INV-139 | 11 Dec | Dispute · clear | Freight charges disputed; freight was meant to be on the seller's account per the agreement. ₹4,15,450. Open dispute; verify the agreement. |
| 38 | R-38 | Annapurna Foods | INV-140 | 14 Dec | Promise · call | Vague: "Paying this week" (reply Mon 14 Dec → week ending Sun 20 Dec). ₹2,93,330 (P20). Paid 15 Dec (TXN90010): kept. *Auto-closed*. |
| 39 | R-39 | Annapurna Foods | INV-141 | 21 Dec | Already paid · call | "Paid." No date, no reference. No credit of ₹5,63,460 in the bank feed up to 21 Dec. Watch until 24 Dec, then ask for date and UTR. Draft reply included. |
| 40 | R-40 | Highway Freight Carriers | INV-142 | 19 Dec | Stop / unsubscribe · clear | Unsubscribed. `billing.highwayfreight@example.com` is flagged `do_not_email` (rule R10: phone only). Both Highway invoices are stopped for email. ₹3,02,860 open after the 19 Dec credit. |
| 41 | R-41 | Highway Freight Carriers | INV-143 | 10 Dec | Promise · clear | ₹50,000 on 28 Dec (P22) + ₹36,610 on 10 Jan 2027 (P23). The first installment arrived 19 Dec (TXN90018), nine days early; agent recommends applying it to INV-143 rather than oldest-first. |

Counts: promise 15, dispute 7, already paid 7, request 4, acknowledgement 2, out of office 1, auto-reply 1, unclear 2, stop 2 = 41. Auto-closed 11 (R-01, R-02, R-05, R-06, R-12, R-14, R-17, R-24, R-28, R-36, R-38); needs review 30.

---

## 8. Bank credit decisions (24 transactions)

Proposal notation: `invoice amount (settlement | partial)`; `+ deduction` is a non-cash credit settled against the invoice on top of the cash; `advance` is parked on the customer's account. For every proposal, cash allocations + advance equal the payment amount, and cash + deductions on an invoice never exceed that invoice's value.

| Txn | Date | Narration (as in CSV) | Amount | ProcWing's reading | State on 22 Dec |
|---|---|---|---|---|---|
| TXN90001 | 9 Dec | `NEFT CR-ICIC0000123-RAJDHANI ELECTRICALS-INV 128` | ₹51,140 | Rajdhani Electricals → INV-128 ₹51,140 (settlement). Evidence: name, "INV 128", exact amount, reply quoting UTR. | Applied 9 Dec (auto) |
| TXN90002 | 10 Dec | `NEFT CR-HDFC0004521-PATEL PACKAGING PVT LTD-HDFCN52026122104471` | ₹1,30,280 | Patel Packaging → INV-104 ₹1,30,280 (settlement). UTR in narration matches reply. | Applied 10 Dec (auto) |
| TXN90003 | 11 Dec | `IMPS/P2A/634512298811/MANOJ AGARWAL/BALAJI` | ₹1,26,100 | Shree Balaji → INV-110 ₹1,26,100 (settlement). Conflict: reply promises all three for 5 Jan. | Needs review · conflict |
| TXN90004 | 11 Dec | `NEFT CR-SBIN0007788-GANGA FERTILISERS LTD-DEC PAYMENT` | ₹40,670 | Ganga → INV-119 ₹40,670 + TDS ₹830 (approved now) = ₹41,500 closed. Alternative: part payment only, ₹830 left open. | Needs review · deduction |
| TXN90005 | 12 Dec | `RTGS CR-UTIB0000045-NILGIRI TEA ESTATES P LTD-PART PMT` | ₹2,00,000 | Nilgiri → INV-121 ₹2,00,000 (partial); ₹1,70,900 open, promised 31 Dec. | Needs review · partial |
| TXN90006 | 12 Dec | `NEFT CR-KKBK0000960-TRIDENT HW MART-` | ₹1,67,610 | Trident → recommended exact: INV-133 ₹35,950 + INV-134 ₹1,31,660 (settlements). Alternative oldest-first: INV-132 ₹1,67,610 (partial). | Needs review · split |
| TXN90007 | 13 Dec | `UPI/CR/634719920014/SKT PVT LTD/payment` | ₹5,05,760 | Sai Krishna → INV-114 ₹5,05,760 (settlement). Evidence: "SKT" initials, exact amount, "kal tak" reply, rule R6. | Applied 13 Dec (auto) |
| TXN90008 | 14 Dec | `NEFT CR-HDFC0000331-INDUS PHARMA DIST-INVOICE PAYMENT` | ₹61,530 | Indus → INV-124 ₹61,530 (settlement). | Applied 14 Dec (auto) |
| TXN90009 | 14 Dec | `NEFT CR-BARB0VJANDH-SHREE ENTERPRISES-` | ₹75,000 | Not sure. "SHREE ENTERPRISES" is not a customer; closest name Shree Balaji (weak — they pay as MANOJ AGARWAL/BALAJI and no invoice is ₹75,000). | Unidentified |
| TXN90010 | 15 Dec | `NEFT CR-ICIC0000456-ANNAPURNA FOODS-INV140` | ₹2,93,330 | Annapurna → INV-140 ₹2,93,330 (settlement). | Applied 15 Dec (auto) |
| TXN90011 | 15 Dec | `RTGS CR-PUNB0123400-VARDHMAN AUTO COMP-NOV BILLS` | ₹4,92,020 | Vardhman → INV-117 ₹4,92,020 (settlement); arrived early against a 31 Dec promise. | Applied 15 Dec (auto) |
| TXN90012 | 16 Dec | `NEFT CR-YESB0000012-DECCAN AGRO EXPORTS-ADVANCE` | ₹20,000 | Deccan → recommended: INV-107 ₹20,000 (partial), because the reply names INV-107 and this amount. Alternative: hold ₹20,000 as advance on account. | Needs review · choice |
| TXN90013 | 16 Dec | `IMPS/P2A/634811122233/HITESH PATEL/` | ₹31,710 | Patel Packaging → INV-105 ₹31,710 (settlement). Evidence: contact name, exact amount, prior payment from same bank. | Applied 16 Dec (auto) |
| TXN90014 | 17 Dec | `NEFT CR-CNRB0001122-MYSORE SPICES CO-` | ₹1,03,260 | Mysore Spices → INV-130 ₹1,03,260 (settlement). Conflict: "settled against October advance"; no advance on record. | Needs review · conflict |
| TXN90015 | 17 Dec | `NEFT CR-HDFC0004521-COASTAL COLD CHAIN-` | ₹90,960 | Coastal → INV-112 ₹90,960 (settlement); closes the "paid 18 Nov" claim 29 days later. | Applied 17 Dec (auto) |
| TXN90016 | 18 Dec | `CASH DEPOSIT-BRANCH 0451-` | ₹35,000 | Not sure — probably not a customer payment. Cash deposit, no payer name, no matching invoice. Rule hint R3. | Unidentified · not AR |
| TXN90017 | 18 Dec | `NEFT CR-SBIN0004433-EASTERN JUTE MILLS LTD-INV 138` | ₹1,06,300 | Eastern Jute → INV-138 ₹1,06,300 (settlement); 6 days before the promised date. | Applied 18 Dec (auto) |
| TXN90018 | 19 Dec | `NEFT CR-UBIN0532101-HIGHWAY FREIGHT CARRIERS-` | ₹50,000 | Highway → recommended: INV-143 ₹50,000 (partial), because the reply promised ₹50,000 on 28 Dec on the INV-143 thread. Alternative oldest-first: INV-142 ₹50,000 (partial). | Needs review · choice |
| TXN90019 | 19 Dec | `RTGS CR-HDFC0000876-KONKAN SEAFOODS PVT LTD-ON A/C` | ₹3,00,000 | Konkan → recommended oldest-first: INV-126 ₹3,00,000 (partial). Alternative: INV-127 ₹3,00,000 (partial). | Needs review · choice |
| TXN90020 | 20 Dec | `NEFT CR-ICIC0000789-BHARAT GLASS IND-NET OF CN` | ₹3,85,180 | Bharat Glass → recommended: INV-135 ₹3,85,180 + credit note ₹35,000 (pending document) = ₹4,20,180 closed. Alternative: ₹3,85,180 partial, ₹35,000 open. | Needs review · deduction · conflict |
| TXN90021 | 20 Dec | `NEFT CR-SBIN0000011-SHARMA TRADERS-` | ₹1,74,130 | Sharma → INV-101 ₹75,090 + INV-102 ₹99,040 (settlements). | Applied 20 Dec (auto) |
| TXN90022 | 21 Dec | `NEFT CR-KKBK0000555-KAVERI STEEL-` | ₹78,110 | Kaveri → INV-103 ₹78,110 (settlement). Conflict: damaged-coil credit note request (12 Dec) vs "Already paid" (21 Dec). | Needs review · conflict |
| TXN90023 | 21 Dec | `UPI/CR/635011223344/9876543210@ybl/NA` | ₹12,500 | Not sure. UPI handle gives no company name; no invoice or combination equals ₹12,500. | Unidentified |
| TXN90024 | 21 Dec | `NEFT CR-HDFC0000331-INDUS PHARMA DIST-` | ₹54,010 | Indus → INV-123 ₹54,010 (settlement). Conflict: same-day short-shipment email asks for the invoice to be cut to ₹49,689. | Needs review · conflict |

Counts: applied 10 (₹19,37,160), needs review 11 (₹15,24,940), unidentified 3 (₹1,22,500), total 24 (₹35,84,600).

---

## 9. Promise ledger (23 promises)

Firmness: firm 20, vague 2 (P10, P20), conditional 1 (P14). Status: active 6, received 5, kept early 4, kept 3, kept late 1, broken 2, likely 1, at risk 1.

| ID | Customer | Invoice(s) | Amount | Promised for | Firmness | Status on 22 Dec | Source |
|---|---|---|---|---|---|---|---|
| P1 | Sharma Traders | INV-101 | ₹75,090 | 30 Dec 2026 | Firm | Kept early (20 Dec, TXN90021) | R-01 |
| P2 | Sharma Traders | INV-102 | ₹99,040 | 30 Dec 2026 | Firm | Kept early (20 Dec, TXN90021) | R-02 |
| P3 | Deccan Agro Exports | INV-107 | ₹20,000 | Fri 25 Dec 2026 | Firm | Received early 16 Dec (TXN90012 "ADVANCE"), awaiting review | R-08 |
| P4 | Deccan Agro Exports | INV-107 | ₹18,470 | 15 Jan 2027 | Firm | Active | R-08 ("mid-January", assumed) |
| P5 | Shree Balaji Polymers | INV-109, 110, 111 | ₹9,55,330 | 5 Jan 2027 | Firm | Active | R-11 |
| P6 | Mehta Logistics | INV-108 | ₹50,000 | 15 Dec 2026 | Firm | **Broken · 7 days** | Synthetic call log, 4 Dec |
| P7 | Vardhman Auto Components | INV-117 | ₹4,92,020 | 31 Dec 2026 | Firm | Kept early (15 Dec, TXN90011) | R-17 |
| P8 | Vardhman Auto Components | INV-118 | ₹2,09,070 | 19 Dec 2026 | Firm | **Broken · 3 days** | Synthetic call log, 8 Dec; R-18 |
| P9 | Ganga Fertilisers | INV-119 | ₹40,670 | 15 Dec 2026 | Firm | Received (TXN90004, awaiting review) | R-19 |
| P10 | Ganga Fertilisers | INV-120 | ₹3,79,700 | Week of 28 Dec 2026 | Vague | Likely (not counted as promised) | R-20 |
| P11 | Nilgiri Tea Estates | INV-121 | ₹2,00,000 | 12 Dec 2026 | Firm | Received (TXN90005, awaiting review) | R-21 |
| P12 | Nilgiri Tea Estates | INV-121 | ₹1,70,900 | 31 Dec 2026 | Firm | Active | R-21 |
| P13 | Indus Pharma Distributors | INV-124 | ₹61,530 | 17 Dec 2026 | Firm | Kept (14 Dec, TXN90008) | R-24 |
| P14 | Konkan Seafoods | INV-126 | ₹5,95,500 | No date | Conditional | At risk | R-26 |
| P15 | Rajdhani Electricals | INV-128 | ₹51,140 | 9 Dec 2026 | Firm | Kept (9 Dec, TXN90001) | R-28 |
| P16 | Mysore Spices Co | INV-131 | ₹2,79,770 | 2 Jan 2027 | Firm | Active | R-31 |
| P17 | Trident Hardware Mart | INV-132, 133, 134 | ₹1,67,610 | 12 Dec 2026 | Firm | Received (TXN90006, awaiting review) | R-32 |
| P18 | Trident Hardware Mart | INV-132, 133, 134 | ₹5,84,590 | 31 Jan 2027 | Firm | Active (becomes the INV-132 balance after an exact-match split) | R-32 |
| P19 | Eastern Jute Mills | INV-138 | ₹1,06,300 | 24 Dec 2026 | Firm | Kept early (18 Dec, TXN90017) | R-36 |
| P20 | Annapurna Foods | INV-140 | ₹2,93,330 | 20 Dec 2026 ("this week") | Vague | Kept (15 Dec, TXN90010) | R-38 |
| P21 | Sai Krishna Textiles | INV-114 | ₹5,05,760 | 12 Dec 2026 ("kal tak") | Firm | Kept late (13 Dec, TXN90007; 1 day) | R-14 |
| P22 | Highway Freight Carriers | INV-143 | ₹50,000 | 28 Dec 2026 | Firm | Received early 19 Dec (TXN90018), awaiting review | R-41 |
| P23 | Highway Freight Carriers | INV-143 | ₹36,610 | 10 Jan 2027 | Firm | Active | R-41 |

P6 and P8 carry pre-written nudge drafts in the seed (`draftNudge`).

---

## 10. Memory rules and suggestions

### 10.1 Rules (10)

| ID | Category | Statement | Scope | Source shown | Usage |
|---|---|---|---|---|---|
| R1 | Payment matching | When a bank narration mentions "TRIDENT HW" or "TRIDENT HARDWARE MART", it's Trident Hardware Mart. | Trident only | From 6 confirmed matches · last 2 weeks | 2 times · last 18 Dec |
| R2 | Payment matching | Shree Balaji Polymers pays from "MANOJ AGARWAL/BALAJI" — match on the contact name when the amount fits. | Shree Balaji only | From your correction on 14 Oct | 1 time · 11 Dec |
| R3 | Payment matching | Cash deposits and interest credits are not customer payments. | All customers | From your correction on 21 Dec | 1 time · 21 Dec (2 after the cash deposit is excluded today) |
| R4 | Payment matching | Cheque deposits (CHQ DEP … CLG) only count as customer payments once they are cleared and identified. | All customers | From your correction on 2 Oct | 0 times since 2 Oct · "Keep?" prompt |
| R5 | Payment matching | "CCC LOGISTICS" is a different company from Coastal Cold Chain. Do not match on similar names alone. | All customers | From your correction on 14 Aug | 0 times since |
| R6 | Replies | Sai Krishna Textiles writes in Hinglish: "kal" means tomorrow, so "payment kal tak" means by tomorrow. | This customer | From your confirmation on reply 14 · 11 Dec | 2 times · last 11 Dec |
| R7 | Follow-ups | Never send Konkan Seafoods a final notice. They pay after their Dubai buyer remits; flag for a call instead. | Konkan only | From your note on 22 Oct | 3 times · last 19 Dec |
| R8 | Replies | Eastern Jute Mills auto-replies contain a ticket number. Don't count them as a reply; wait 2 working days and continue. | This contact | From 4 auto-replies in November | 2 times · last 21 Dec |
| R9 | Follow-ups | Shree Balaji Polymers pays all invoices together in their payment run on the 5th. Hold reminders until the 6th. | Shree Balaji only | From 3 payment runs (Oct, Nov, Dec) | 3 times · last 1 Dec |
| R10 | Customers and contacts | Highway Freight Carriers asked us to stop emailing billing.highwayfreight@example.com. Use phone only. | This contact | From reply 40 · 19 Dec | 0 times yet |

Category counts: payment matching 5, replies 2, follow-ups 2, customers and contacts 1. Only R4 has `keepPrompt: true`. R7 carries a `consequenceNote` shown if it is turned off: "2 active Konkan sequences would become eligible for a final notice once their replies are resolved."

### 10.2 Pending suggestions (2)

| ID | Statement | Options | Impact line |
|---|---|---|---|
| SUG-1 | "You changed Trident's allocation from oldest-first to an exact-amount match on 12 Dec (INV-133 + INV-134). Should I try exact invoice-amount matches before oldest-first whenever an amount fits two or more invoices to the rupee?" | Yes, for all customers · Only for Trident · No thanks | "Trident is the only payment in review today where this applies." |
| SUG-2 | "Three customers wrote that an invoice was already paid before we could find the credit in the bank (Coastal, Kaveri, Mysore). Should I add a line to your reply drafts asking for the payment date and UTR whenever someone says 'paid'?" | Yes, update drafts · No thanks | "Affects drafts for 'already paid' replies such as Annapurna INV-141 (open now)." |

---

## 11. Storyline

**Before today (9–21 Dec).** ProcWing chased on Standard 3-step v3, applied 10 clear payments on its own, parked the three unknown credits, recorded replies, and paused sequences when customers promised, disputed, went on leave or asked it to stop. Eleven credits with a judgement call are in Needs review. Two promises slipped (Mehta ₹50,000 on 15 Dec; Vardhman INV-118 ₹2,09,070 on 19 Dec).

**Yesterday, Monday 21 Dec.**

- Payments in: TXN90022 Kaveri ₹78,110; TXN90024 Indus ₹54,010; TXN90023 UPI ₹12,500 unidentified. Total ₹1,44,620. All three are still in review or unidentified. The two identified ones add ₹1,32,120 if cleared (collected would rise from ₹19,37,160 to ₹20,69,280).
- Replies in (5): R-04 Kaveri "Already paid…" (09:15); R-35 Eastern Jute auto-reply (09:31, one minute after the 09:30 follow-up); R-23 Indus short shipment (11:10); R-10 Mehta out-of-office (14:15, after the 09:30 reminder); R-39 Annapurna "Paid." for INV-141 (15:10).
- Follow-ups delivered (4): Ganga INV-120 follow-up, Bharat Glass INV-136 follow-up, Eastern Jute INV-137 follow-up, Mehta INV-108 reminder.
- Rules and suggestions: R3 added from Meera's correction at 11:05; SUG-1 and SUG-2 raised at 18:05 and 18:06.
- Promises: none kept, none broken yesterday. The two broken promises are older (15 Dec and 19 Dec).

**This morning, Tuesday 22 Dec, 09:30.** Today shows 6 decisions worth ₹6,97,470, the outlook (₹19.4L in the bank, ₹15.2L in review, ₹1.7L promised, ₹3.8L likely, ₹14.0L at risk), what changed since yesterday, and what ProcWing handled. Nothing in the seed is dated today: today's events are whatever the reviewer does.

---

## 12. Golden scenarios and where they live

Seeded in `prototype/src/data/seed/scenarios.json`; all source references resolve (validator check SCN-1).

| ID | Scenario | Key references | Homes in the prototype |
|---|---|---|---|
| S1 | Trident ₹1,67,610 = INV-133 + INV-134; reply mentions all three | R-32, TXN90006, P17, P18, SUG-1 | Today, Payments, Split allocator, Customer: Trident, Memory, Ask "Trident's full position" |
| S2 | Ganga paid ₹40,670 after 2% TDS (₹830) | R-19, TXN90004, P9 | Today, Payments, Split allocator (deduction line), Invoice INV-119 |
| S3 | Bharat Glass paid ₹3,85,180 net of a ₹35,000 credit note not on record | R-33, TXN90020 | Today, Payments, Split allocator, Ask "open disputes" |
| S4 | Nilgiri ₹2,00,000 part payment; balance ₹1,70,900 promised by month end | R-21, TXN90005, P11, P12 | Payments, Split allocator, Ask "next week" |
| S5 | Deccan ₹20,000 "ADVANCE" vs reply naming INV-107 | R-08, TXN90012, P3, P4 | Payments, Split allocator (apply vs advance) |
| S6 | Konkan ₹3,00,000 on account; conditional promise; "Ok" | R-26, R-27, TXN90019, P14, R7 | Ask "broken promises", Replies "Not sure", Split allocator, Memory R7 |
| S7 | Highway ₹50,000 early; reply names INV-143; "Unsubscribe" on INV-142 | R-40, R-41, TXN90018, P22, P23, R10 | Payments, Split allocator, Replies, Memory R10 |
| S8 | Shree Balaji ₹1,26,100 = INV-110 early vs 5 Jan promise for all three | R-11, TXN90003, P5, R9 | Today "Also waiting", Payments, Replies, Ask |
| S9 | Mysore claims October advance; no advance on record; exact credit 17 Dec | R-30, TXN90014 | Payments, Replies, Memory, Ask |
| S10 | Indus short-shipment claim and extension request, then paid in full | R-23, R-25, TXN90024 | Today, Replies, Ask "open disputes" |
| S11 | Kaveri dispute → "Already paid" → ₹78,110 on 21 Dec | R-03, R-04, TXN90022 | Today "changed since yesterday", Replies thread, Payments |
| S12 | Three unidentified credits + negative rules | TXN90009, TXN90016, TXN90023, R3, R4, R5 | Payments "Unidentified", Memory |
| S13 | Four open disputes: Coastal, Deccan, Vardhman, Annapurna | R-13, R-07, R-16, R-37 | Replies, Ask "open disputes", Today "Also waiting" |
| S14 | Annapurna "Paid." for INV-141; no credit in the bank | R-39 | Replies "claimed paid, not in bank", Ask "open disputes" |
| S15 | Contact and channel changes (Sai Krishna, Rajdhani, Nilgiri, Highway) | R-15, R-29, R-22, R-40, R10 | Replies, Customer page, Follow-ups suppression, Memory |
| S16 | Language and vagueness: "kal tak", "Ok", "Noted.", "Paying this week", auto-reply, "along with the other one" | R-14, R-27, R-18, R-38, R-35, R-02, R6, R8 | Replies "Not sure" / auto-reply, Ask, Memory |

---

## 13. Seed structure, rebuild and validation

### 13.1 Files

| File | Root key | Records | Notes |
|---|---|---|---|
| `meta.json` | (object) | — | Scripted clock, currency, holidays, sending window, source list, excluded sheet, in-flight counts |
| `customers.json` | `customers` | 20 | Each with `contacts` (22 total) |
| `invoices.json` | `invoices` | 43 | Mirrors `invoices.csv` plus `customerId` |
| `replies.json` | `replies` | 41 | Body and invoices verbatim from `sample_replies.md`; plus dates, intent, band, conflict flag, state, gist, structured reading, resolution, draft, attachments |
| `payments.json` | `payments` | 24 | Verbatim date, narration, amount from CSV; plus state, band, evidence, proposals, applied record, unidentified info |
| `promises.json` | `promises` | 23 | Amount, date, firmness, status, source; drafts on P6 and P8 |
| `playbook.json` | (object) | 1 | Standard 3-step v3, 9 tone variants (friendly/standard/firm × 3 steps), versions v1–v3, usage counts |
| `rules.json` | `rules`, `suggestions` | 10 + 2 | Memory rules and pending suggestions |
| `activity.json` | `events` | 32 | 9–21 Dec |
| `sequences.json` | `activeRuns` | 5 | Plus the derivation rule text |
| `scenarios.json` | `scenarios` | 16 | S1–S16 with source references and homes |

TypeScript interfaces for all of these are in `prototype/src/data/types.ts`.

### 13.2 Proposal semantics (important for the split allocator build)

- `allocations[]`: cash from this payment applied to invoices. `type` is `settlement` when the invoice closes in full, `partial` when a balance remains.
- `deductions[]`: non-cash credits settled against an invoice on top of the cash (TDS ₹830 on INV-119; credit note ₹35,000 on INV-135). Status `approved_now` or `pending_document`.
- `advance`: cash parked on the customer's account, not against an invoice.
- Invariants enforced by the validator: `sum(allocations) + advance == payment.amount`; for each invoice, `cash + deductions <= invoice.amount`; every deduction is tied to an invoice that also receives cash in the same proposal; exactly one recommended proposal, always first in the array.
- The screen's balance line is therefore `payment = allocated + unallocated`, with a separate amber line `+ deductions = settled on invoices` when deductions exist. (See plan.md §3.5 and §4.6.)

### 13.3 Rebuild and validate

```text
python -I -X utf8 scripts/build_seed.py            # rewrites prototype/src/data/seed/*.json
python -I -X utf8 scripts/validate_seed.py         # 77 checks, rewrites docs/phase0-verification.md
python -I -X utf8 scripts/check_docs_consistency.py # this file's tables vs the seed
python -I -X utf8 scripts/validate_behaviour.py    # Phase 1: behaviour model vs the seed and docs, rewrites docs/phase1-verification.md
python -I -X utf8 scripts/validate_ia.py           # Phase 2: information architecture vs seed, behaviour and docs, rewrites docs/ia-verification.md
python -I -X utf8 scripts/validate_design.py       # Phase 3: design system vs plan §3, CSS, fonts, gallery and keyboard, rewrites docs/design-verification.md
node scripts/test_gallery_keyboard.cjs             # Phase 3: keyboard resolver assertions (87/87 keyboard assertions passed)
```

The builder reads `invoices.csv`, `bank_transactions.csv`, `sample_replies.md` and `playbook.json` directly; the bodies, narrations, dates and amounts are never retyped in the script. The validator re-reads the source files independently and compares them with the generated JSON, recomputes every total, applies the sequence derivation rule, and checks cross-references, dates and the storyline relationships. The docs check catches drift if this file is edited after the seed changes.

Latest run: **77 of 77 checks passed** (`docs/phase0-verification.md`); Phase 1 behaviour model: **110 of 110 checks passed** (`docs/phase1-verification.md`); Phase 2 information architecture: **96 of 96 checks passed** (`docs/ia-verification.md`); Phase 3 visual design system: **93 of 93 checks passed** (`docs/design-verification.md`), keyboard map: **87/87 keyboard assertions passed** (`scripts/test_gallery_keyboard.cjs`); docs tables in sync.

---

## 14. Reconciliations applied to `plan.md`

Building the seed surfaced a few places where the narrative in `plan.md` needed to match the derived state. All were fixed in `plan.md`; this list is the audit trail.

| Item | Was in plan.md | Now (plan.md and seed agree) |
|---|---|---|
| Sequence counts | "14 active sequences · 9 on track · 3 need OK · 2 paused"; "2 follow-up drafts awaiting your OK" | 5 active (2 on track: INV-115, INV-129; 3 final notices awaiting OK: INV-118 due 21 Dec, INV-136 and INV-137 due 24 Dec), 25 paused, 2 stopped (INV-142, INV-143). Today shows 3 follow-up drafts awaiting OK. |
| Yesterday's replies | 3 replies arrived on 21 Dec | 5 replies arrived: R-04, R-23, R-35 (auto-reply), R-39, R-10 (out of office). Reflected in the story, "what changed", and activity. |
| Activity log | "22 events" / "about 30" | 32 events: 10 payments applied, 14 follow-ups, 5 replies recorded, 1 rule learned, 2 suggestions. |
| Rajdhani UTR | "UTR matches TXN90001" | Narration carries "RAJDHANI ELECTRICALS-INV 128" and the exact amount; the CSV feed has no reference column, so the UTR quoted in the reply is not cross-checked and the prototype does not claim a match. |
| Rule R2 source | "From your correction on TXN90003 · 11 Dec" | "From your correction on 14 Oct"; TXN90003 is still in review today and could not have been corrected on 11 Dec. Usage 1, last 11 Dec. |
| R3 date | 18 Dec in one place, 21 Dec in others | 21 Dec everywhere (yesterday). |
| Rule categories | "three categories with rules", "one pending suggestion" | Four categories (5 / 2 / 2 / 1) and two pending suggestions. |
| Suggestion wording | SUG-1 referenced two allocations including Highway; SUG-2 listed Patel | SUG-1 is about Trident's exact-match override (the only payment in review where it applies). SUG-2 lists Coastal, Kaveri and Mysore — customers who claimed payment before the credit appeared. |
| Konkan "Ok" card | "replied 'Ok' to the final notice for INV-127" | "replied 'Ok' to our follow-up on INV-127" — rule R7 says Konkan never receives a final notice. |
| Allocation balance equation | `amount = allocated + deductions + unallocated` | `amount = allocated + unallocated`; deductions are non-cash credits shown separately (`+ ₹830 TDS = ₹41,500 settled`). The old equation would double-count TDS and credit notes. |
| Highway phone-only copy | "₹2,16,250 outstanding" | ₹3,02,860 outstanding across INV-142 and INV-143 after the 19 Dec credit is applied. |
| Bharat Glass dispute age | 2 (days since payment) | 61 days overdue by due date (22 Oct). |
| Rule table R10 | "suppression on INV-142" | Both Highway invoices (INV-142, INV-143) are stopped for email because the contact is flagged. |
| Today's "Coming up" | "Tue 29 Dec · 2 final notices await your OK" | The 3 final notices awaiting OK: INV-118 (was due 21 Dec), INV-136 and INV-137 (due Thu 24 Dec). |
| **Phase 1** · Kal tak voice example | "I've read this as 13 Dec, the day after the email arrived" (plan §1.3) | 12 Dec: R-14 arrived 11 Dec 12:10 and P21 promised for 12 Dec (paid 13 Dec, kept late by one day). Fixed in plan §1.3 and pinned in `docs/behaviour-model.md` §3. |
| **Phase 1** · Autonomy — applying payments | "Apply a bank payment to a single invoice in full … escalates: multi-invoice" (plan §1.1) | Act-and-tell for one invoice in full or the exact sum of the customer's open invoices (TXN90021 Sharma ₹1,74,130 = INV-101 + INV-102 was applied by ProcWing); escalates partial payments, competing splits (Trident TXN90006), deductions, advances, conflicting evidence and unknown payers. Fixed in plan §1.1 and `behaviour.json`. |
| **Phase 1** · Pause reasons | 9 triggers in plan §1.4 | 13 reasons in `behaviour.json`: added payment in review, vague or conditional promise, reply needs interpretation and stop request awaiting Meera; `extension` covers requested or approved; each maps to a derived state in §5.4 or is a non-state hold. Fixed in plan §1.4 and `docs/behaviour-model.md` §4. |
| **Phase 1** · Promise lifecycle | `Active` → `Kept`/`Kept early`/… with "Vague and Conditional sit in Likely" (plan §1.5) | Added `Received` for a payment awaiting review; `likely` and `at_risk` are display qualifiers on Active (vague and conditional); Conditional shows as At risk and is not counted in Promised or Likely; Kept early = paid 6+ days ahead, Kept = on the date or up to 5 days ahead. Fixed in plan §1.5 and `docs/behaviour-model.md` §5.4. |
| **Phase 1** · Invoice flags — payment in review | §5.3 listed 13 invoices including INV-132 | 12 invoices: TXN90006's recommended proposal allocates only to INV-133 and INV-134. INV-132 is paused by promise P18 (see §5.4). |
| **Phase 1** · Open dispute flag list | §5.3 listed "INV-106, 113, 116, 123, 135, 139 (+ INV-103 likely settled)" | INV-106, 113, 116, 135, 139 open; INV-103 (R-03) and INV-123 (R-23) are both `likely_settled_by_payment` per §5.2. |
| **Phase 2** · Today's queue headline in §2.6 | §2.6 fixed the 6 cards and 4 groups but not the headline sentence or the ₹6,97,470 total fixed in behaviour.json | §2.6 states the behaviour.json headline, total label and ₹6,97,470 total; `ia.json` `todayQueue` and `docs/information-architecture.md` §6 match behaviour.json and §5.5 of this file. |
| **Phase 2** · Trident split rule in the demo path | §2.5 step 2 showed the learning toast after confirming the recommended exact match while §4.6 says following the recommendation creates no rule; §2.5 step 7 and Appendix B step 4 expect a new Trident rule | §2.5 step 2 now states that the scripted demo records the customer-scoped Trident rule (source TXN90006, scope "Trident only") — the optional new rule in §5.5 — and §4.6's no-rule default remains for routine confirmations. |
| **Phase 2** · Memory Suggestions chip count | "Suggestions (1)" (plan §4.7) | "Suggestions (2)": the seed has two pending suggestions (SUG-1, SUG-2), matching the Memory sidebar badge of 2 and §10.2 of this file. |
| **Phase 3** · Typography roles | The Phase 3 brief called plan §3.3 "the 6 roles" | Plan §3.3 has seven rows (display, section, body, metadata, amounts, narration, email body). All seven are modelled in `design.json`, rendered in `prototype/design/gallery.html` and specified in `docs/design-system.md`. No plan text changed. |
| **Phase 3** · next/font checkbox in §3.7 | "Fonts are self-hosted by `next/font`" ticked in Phase 3, before the Next.js app exists (scaffold is Day 5, Phase 5) | `prototype/src/styles/fonts.ts` holds the `next/font/google` config for Fraunces, Inter and IBM Plex Mono; the static gallery makes no external request and renders in the fallback stacks (Georgia, system-ui, Consolas). Self-hosting takes effect when the Phase 5 build applies the font variables in `app/layout.tsx`. §3.7 states this timing explicitly. |

---

## 15. Known limitations and open points

- **Not a live model.** Bands, evidence, readings and test-a-rule results are seeded. Nothing in the prototype infers anything at runtime; it looks up the seed and applies Meera's actions to the store.
- **Reply dates and subjects are synthetic.** Only the body text, customer and invoice references come from `sample_replies.md`. Thread subjects follow the pattern "Re: Payment reminder: INV-xxx" (auto-reply uses "Auto-Reply: Re: Following up: INV-137").
- **Promises on weekends.** P16 (2 Jan 2027), P23 (10 Jan 2027) and P18 (31 Jan 2027) fall on Saturdays or Sundays. They are kept as the customers stated them; the follow-up sending calendar skips weekends and holidays (25 Dec, 1 Jan) independently of promise dates.
- **Annapurna INV-141.** In the excluded `examples.xlsx` extract a credit of ₹5,63,460 appears on 18 Dec. Under decision D2 the main feed has no such credit, so the prototype treats "Paid." as an unverified claim and shows the watching state. If the team prefers the xlsx feed, the whole payments seed must be rebuilt from it, not patched.
- **"Mid-January" and "next week".** P4 is assumed to be 15 Jan 2027; P10 is dated to the week beginning Mon 28 Dec. Both assumptions are shown to Meera on the promise card rather than hidden.
- **Kaveri and Indus disputes.** Disposition is "likely settled by payment", not "settled". Meera confirms, or keeps the dispute open (Kaveri may still want a credit note for damaged coils).
- **Deccan timing.** The reply asking for a partial payment arrived 20 Dec, four days after the ₹20,000 "ADVANCE" credit. The seed presents this as the installment paid early; Meera can still choose to hold it as an advance.
- **Attachments are placeholders.** `payment-screenshot.png` and the invoice PDF are generated placeholders, not real documents.
- **No real sending.** Reply drafts, follow-up emails and nudges are never sent; the UI says so where a send action appears.

---

## 16. Prototype build decisions (Chunks A–C, Dec 2026)

Recorded once here so the build, `plan.md` and the docs stay consistent. Nothing in `prototype/src/data/**` was changed while building the screens.

| Area | Decision |
|---|---|
| State | One Zustand store persisted to `localStorage` under `procwing-demo-v1` (schema version 4; `askThread` added at v3 and `playbookCopies` at v4 in `migrate`). `?fresh=1` clears storage and strips the query. Seeded derived figures are recomputed by selectors from live state. |
| Reply resolution | The seed keeps `state: needs_review \| auto_closed`; richer resolution records live on `reply.resolution` (closed by match, promise, dispute, dispute kept open, claim, request, acknowledgement, not a human reply, unclear). Recording a dispute leaves Needs review and keeps the invoice Disputed/paused; closing "as paid in full" clears the dispute flags and closes open siblings in the same thread (Kaveri R-03 + R-04). |
| Auto-close on payment | Recording a payment auto-closes open promise / acknowledgement / already-paid replies on the invoices it closes (with a note naming the txn); a dispute reply auto-closes only when the payment carries a deduction on its invoice (Bharat Glass R-33). Reversing the payment reopens only replies auto-closed by that txn. |
| Soft follow-up | Konkan's "Ok" reading (R-27) schedules a soft follow-up on INV-127 as a `TaskRecord` (`kind: "follow_up"`, due 2026-12-28); `sequenceForInvoice` surfaces it as "Soft follow-up scheduled". |
| Sequence runs | `sequences.activeRuns` stays the single list. Runs started, paused, approved or stopped in the prototype use runtime statuses (`on_track`, `awaiting_approval`, `paused`, `completed`, `stopped`) on the same record; completed/stopped runs are skipped by the active table and derived paused groups. Paused/stopped counts in the Follow-ups header are derived from invoice flags (25 paused + 2 stopped on the seed; `sequenceForInvoice` checks for an out-of-office reply explicitly so Mehta's INV-108 is paused by R-10 even while R-09 is still open). |
| Projected send dates | Day 0 = start date rolled forward to a working day; each step = start + day offset rolled forward past weekends and holidays (`meta.json`: 25 Dec 2026, 1 Jan 2027). The sheet shows rolled dates as "Fri 25 Dec (Christmas) → Mon 28 Dec, 9:30 am" and marks final notices "(needs your OK)". |
| Vague-promise hold | Starting on INV-120 while Ganga's P10 is still `likely` holds day 0 to Mon 4 Jan 2027 (`weekOf + 7`, rolled to a working day) unless Meera ticks "Start despite this". |
| Playbook v4 impact copy | Per the `playbook-demo-dates` decision in `docs/information-architecture.md`: the impact panel names the 3 awaiting-approval sequences with their seeded amounts and current dates (Vardhman INV-118 ₹2,09,070, was due Mon 21 Dec; Eastern Jute INV-137 ₹2,35,980 and Bharat Glass INV-136 ₹63,890, due Thu 24 Dec) and describes new send dates as "2 days earlier than planned" rather than pinning calendar dates. Choosing "Also update active sequences" pulls each live run's pending dates earlier by the day-offset delta via `shiftRunForDraft` (INV-136 and INV-137 become Tue 22 Dec; INV-118's Sat 19 Dec rolls to Mon 21 Dec because it is already overdue). |
| Tone rewriting | Variants come from `playbook.json` `toneVariants`, keyed by step position. A step whose body differs from the seeded wording for its tone is treated as hand-edited: changing tone asks "Rewrite this step?" before showing the word-level diff. "Use this wording" applies the variant; "Keep my wording" keeps the text and adopts the tone tag; "Keep original" cancels. Steps without a seeded variant (added or duplicated beyond step 3) only change their tone tag. |
| Versioning | Saving appends a new version record and sets `version`; "Restore vN" appends a new version with the old steps (no destructive rollback). "Save as a new playbook" stores a copy in `playbookCopies` and opens it in the same editor at `?copy=<id>`; the default is untouched. |
| Ask answers | Every seeded answer is rendered from live selectors: next-week reads active firm/likely promises in 28 Dec–3 Jan; open disputes uses `isDisputeActive` + `outlookTreatment` (so R-03 and R-23 sit under "Probably settled" and "Close both" closes them); broken promises reads `status === "broken"` plus kept-late and at-risk promises; customer position reuses `customerPosition`; changed-since-yesterday aggregates the 21 Dec payments, replies, follow-up_sent and rule_learned activity; focus-today mirrors `todayQueue`; outlook reuses `outlook(state)`. |
| Ask routing | Free text and `/ask?q=` slugs resolve through a keyword catalog, a customer-name matcher (e.g. "Kaveri"), and an invoice matcher for "Ask about this invoice" (`inv-132-position` → that invoice's customer position). Anything else returns the honest fallback with the seven suggested questions. The session thread is stored in `askThread` so the panel keeps history across close/reopen and the full page continues it. |
| Group follow-up | The ledger has row checkboxes plus a select-all-matching header checkbox, a sticky bulk bar ("N invoices selected · ₹…", Start follow-up (n), Clear) and a group pre-flight in the same sheet. Every selected invoice gets an outcome: **Will start**, **Excluded —** (already paid, follow-up in progress, dispute open, do not email, stop request awaiting decision, customer says already paid) or **Paused** (payment in review, until a promise date, out of office until a return date, vague promise until its hold date, extension request, unclear reply, soft follow-up). Dispute and paused rows show "Tick to include anyway"; ticking is an explicit override that swaps the outcome chip to "Will start — override" and adds a one-line confirmation under Before you start naming the risk. Already-paid, active-run, do-not-email and stop-request rows are locked. The summary line counts what will start, what was left out and what is paused. On the untouched seed every open invoice is either in a run or paused by a flag (11 paid + 5 active + 25 paused + 2 stopped = 43), so a fresh group start uses at least one override; after a payment is recorded more invoices become eligible (e.g. INV-126 after TXN90019 ₹3,00,000 is recorded). Each started invoice gets its own run under its own customer; Undo cancels the whole batch. |
| Known gaps (deferred P1/P2) | Adding an invoice from another customer inside the single-customer start sheet; playbook "New playbook" from the list (copies are created from the editor); editing the sending window/holidays in Settings (shown read-only in Follow-ups › Rules); "send next step now" for awaiting-approval runs (approve instead); guided tour, presenter mode and hosted deployment. |
