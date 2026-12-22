#!/usr/bin/env python3
"""Phase 0 seed builder for the ProcWing AR workspace prototype.

Reads the assignment source files (invoices.csv, bank_transactions.csv,
sample_replies.md, playbook.json) and merges them with the curated Phase 0
metadata (readings, evidence, promises, memory rules, suggestions, activity,
scenarios, playbook tone variants) to produce the JSON seed consumed by the
prototype store.

Source text (invoice rows, bank narrations, reply bodies, playbook bodies) is
always read from the files, never retyped here. Synthetic additions are listed
in docs/data-notes.md section 6.

Run from the repository root:  python -I -X utf8 scripts/build_seed.py
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "prototype" / "src" / "data" / "seed"
OUT.mkdir(parents=True, exist_ok=True)

CUSTOMER_SLUG = {
    "Sharma Traders": "sharma-traders",
    "Kaveri Steel Works": "kaveri-steel-works",
    "Patel Packaging": "patel-packaging",
    "Deccan Agro Exports": "deccan-agro-exports",
    "Mehta Logistics": "mehta-logistics",
    "Shree Balaji Polymers": "shree-balaji-polymers",
    "Coastal Cold Chain": "coastal-cold-chain",
    "Sai Krishna Textiles": "sai-krishna-textiles",
    "Vardhman Auto Components": "vardhman-auto-components",
    "Ganga Fertilisers": "ganga-fertilisers",
    "Nilgiri Tea Estates": "nilgiri-tea-estates",
    "Indus Pharma Distributors": "indus-pharma-distributors",
    "Konkan Seafoods": "konkan-seafoods",
    "Rajdhani Electricals": "rajdhani-electricals",
    "Mysore Spices Co": "mysore-spices-co",
    "Trident Hardware Mart": "trident-hardware-mart",
    "Bharat Glass Industries": "bharat-glass-industries",
    "Eastern Jute Mills": "eastern-jute-mills",
    "Annapurna Foods": "annapurna-foods",
    "Highway Freight Carriers": "highway-freight-carriers",
}

ALIASES = {
    "Sharma Traders": ["SHARMA TRADERS"],
    "Kaveri Steel Works": ["KAVERI STEEL", "KAVERI STEEL WORKS"],
    "Patel Packaging": ["PATEL PACKAGING", "PATEL PACKAGING PVT LTD", "HITESH PATEL"],
    "Deccan Agro Exports": ["DECCAN AGRO EXPORTS", "DECCAN AGRO EXP"],
    "Mehta Logistics": ["MEHTA LOGISTICS", "MEHTA"],
    "Shree Balaji Polymers": ["MANOJ AGARWAL/BALAJI", "BALAJI", "MANOJ AGARWAL", "SHREE BALAJI POLYMERS"],
    "Coastal Cold Chain": ["COASTAL COLD CHAIN"],
    "Sai Krishna Textiles": ["SKT PVT LTD", "SAI KRISHNA TEX", "SAI KRISHNA TEXTILES"],
    "Vardhman Auto Components": ["VARDHMAN AUTO COMP", "VARDHMAN AUTO COMPONENTS"],
    "Ganga Fertilisers": ["GANGA FERTILISERS", "GANGA FERTILISERS LTD", "GANGA FERT LTD"],
    "Nilgiri Tea Estates": ["NILGIRI TEA ESTATES", "NILGIRI TEA ESTATES P LTD", "NILGIRI TEA"],
    "Indus Pharma Distributors": ["INDUS PHARMA DIST", "INDUS PHARMA DISTRIBUTORS"],
    "Konkan Seafoods": ["KONKAN SEAFOODS", "KONKAN SEAFOODS PVT LTD"],
    "Rajdhani Electricals": ["RAJDHANI ELECTRICALS"],
    "Mysore Spices Co": ["MYSORE SPICES CO"],
    "Trident Hardware Mart": ["TRIDENT HW MART", "TRIDENT HW", "TRIDENT HARDWARE MART"],
    "Bharat Glass Industries": ["BHARAT GLASS IND", "BHARAT GLASS INDUSTRIES"],
    "Eastern Jute Mills": ["EASTERN JUTE MILLS", "EASTERN JUTE MILLS LTD"],
    "Annapurna Foods": ["ANNAPURNA FOODS", "ANNAPURNA F&B"],
    "Highway Freight Carriers": ["HIGHWAY FREIGHT CARRIERS", "HIGHWAY FRT CARRIERS"],
}

# Extra contacts derived from replies (pending Meera's approval) and one contact
# flag already applied (Highway, reply 40, rule R10).
EXTRA_CONTACTS = {
    "Sai Krishna Textiles": [
        {
            "id": "C-SAIRISHNA-2",
            "name": "Accounts Payable team",
            "email": "payables@saikrishnatex.example.com",
            "phone": None,
            "role": "ap",
            "status": "pending",
            "flags": ["requested_in_reply"],
            "sourceReplyId": "R-15",
        }
    ],
    "Rajdhani Electricals": [
        {
            "id": "C-RAJDHANI-2",
            "name": "Mr. Verma",
            "email": None,
            "phone": "98xxxxxx21",
            "role": "payments",
            "status": "pending",
            "flags": ["requested_in_reply", "phone_only"],
            "sourceReplyId": "R-29",
        }
    ],
}

CONTACT_FLAGS_APPLIED = {
    # customer name -> (flags, sourceReplyId)
    "Highway Freight Carriers": (["do_not_email"], "R-40"),
}


def load_csv(name: str) -> list[dict]:
    with open(ROOT / name, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def load_reply_bodies() -> dict[int, dict]:
    text = (ROOT / "sample_replies.md").read_text(encoding="utf-8")
    items = re.split(r"\n(?=\d+\. \*\*)", text.strip())
    out: dict[int, dict] = {}
    for item in items:
        m = re.match(r"(\d+)\. \*\*(.+?), ((?:INV-\d+(?:, )?)+)\*\*\s*\n\s*> (.+)", item.strip(), re.S)
        if not m:
            continue
        num = int(m.group(1))
        out[num] = {
            "number": num,
            "customer": m.group(2).strip(),
            "invoices": [x.strip() for x in m.group(3).split(",")],
            "body": m.group(4).strip(),
        }
    assert len(out) == 41, f"expected 41 replies, parsed {len(out)}"
    return out


# --------------------------------------------------------------------------
# Customers and invoices
# --------------------------------------------------------------------------

def build_customers_and_invoices():
    inv_rows = load_csv("invoices.csv")
    customers: dict[str, dict] = {}
    invoices = []
    for row in inv_rows:
        name = row["customer"]
        slug = CUSTOMER_SLUG[name]
        invoices.append(
            {
                "invoiceNo": row["invoice_no"],
                "customerId": slug,
                "customerName": name,
                "invoiceDate": row["invoice_date"],
                "dueDate": row["due_date"],
                "amount": int(row["amount_inr"]),
                "currency": "INR",
                "contactName": row["contact_name"],
                "contactEmail": row["contact_email"],
            }
        )
        if slug not in customers:
            flags, src = CONTACT_FLAGS_APPLIED.get(name, ([], None))
            primary = {
                "id": f"C-{slug.upper()}-1",
                "name": row["contact_name"],
                "email": row["contact_email"],
                "phone": None,
                "role": "primary",
                "status": "active",
                "flags": list(flags),
                "sourceReplyId": src,
            }
            customers[slug] = {
                "id": slug,
                "name": name,
                "aliases": ALIASES[name],
                "contacts": [primary] + EXTRA_CONTACTS.get(name, []),
            }
    assert len(customers) == 20 and len(invoices) == 43, (len(customers), len(invoices))
    return list(customers.values()), invoices


# --------------------------------------------------------------------------
# Replies (41). Bodies come from sample_replies.md; everything else is curated.
# State: auto_closed = closed automatically when a matching payment arrived.
# --------------------------------------------------------------------------

def build_replies():
    parsed = load_reply_bodies()

    def meta(**kw):
        return kw

    M = {
        1: meta(
            at="2026-12-09T11:20:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="Will release payment for INV-101 in full by 30 Dec.",
            reading={"summary": "Sharma Traders will release payment for INV-101 in full by 30 Dec 2026.",
                     "promiseIds": ["P1"], "basis": "Stated date: 'by 30th December' → 30 Dec 2026."},
            resolution={"type": "closed_by_match", "txnId": "TXN90021", "closedAt": "2026-12-20T10:40:00+05:30",
                        "note": "Paid early. TXN90021 (₹1,74,130) settles INV-101 and INV-102."},
        ),
        2: meta(
            at="2026-12-09T11:24:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="'Along with the other one' reads as INV-102 in full, by 30 Dec.",
            reading={"summary": "'Along with the other one' reads as INV-102 in full, on the same date as INV-101 (30 Dec 2026).",
                     "promiseIds": ["P2"], "basis": "Cross-invoice reference to reply 1 on INV-101, received the same day.",
                     "crossInvoiceNote": "Linked to INV-101."},
            resolution={"type": "closed_by_match", "txnId": "TXN90021", "closedAt": "2026-12-20T10:40:00+05:30",
                        "note": "Paid early. TXN90021 (₹1,74,130) settles INV-101 and INV-102."},
        ),
        3: meta(
            at="2026-12-12T15:10:00+05:30", intent="dispute", label="Dispute", band="call", conflict=True,
            gist="2 of 10 coils damaged; asks for a credit note.",
            reading={"disputeType": "damaged_goods", "disputeTypeLabel": "Damaged goods",
                     "whatTheySay": "2 of the 10 coils delivered were damaged. They have not processed INV-103 and want a credit note for the damaged quantity.",
                     "amountDisputed": None,
                     "amountNote": "Not stated. 2 of 10 coils are damaged — ask for the damaged quantity and value.",
                     "theyAskFor": "Credit note for the damaged quantity; balance to be cleared after.",
                     "suggestedNextStep": "Get the damaged quantity and value from dispatch, then raise a credit note.",
                     "owner": "Meera",
                     "conflictNote": "On 21 Dec Kaveri wrote 'Already paid' and ₹78,110 arrived the same day — in full."},
        ),
        4: meta(
            at="2026-12-21T09:15:00+05:30", intent="already_paid", label="Already paid", band="call", conflict=True,
            gist="Says already paid; ₹78,110 arrived today.",
            reading={"claimedAmount": 78110, "claimedDate": None, "claimedDateBasis": "No date given.",
                     "reference": None, "referenceType": None,
                     "bankMatch": {"txnId": "TXN90022", "status": "matched",
                                   "note": "₹78,110 from KAVERI STEEL arrived on 21 Dec, the day after this reply."},
                     "conflictNote": "Earlier reply (12 Dec) asked for a credit note for damaged coils."},
            draft={"to": "Anitha Rao <accounts.kaveri@example.com>", "subject": "Re: INV-103 – payment received",
                   "body": "Dear Anitha Rao,\n\nThank you. We've received Rs 78,110 and it settles INV-103 in full.\n\nYou mentioned earlier that 2 of the 10 coils were damaged. Would you like us to keep that claim open for a credit note, or was the payment made after the issue was resolved?\n\nRegards,\nAccounts Receivable"},
        ),
        5: meta(
            at="2026-12-11T10:05:00+05:30", intent="already_paid", label="Already paid", band="clear",
            gist="Paid yesterday by NEFT; UTR matches TXN90002.",
            reading={"claimedAmount": 130280, "claimedDate": "2026-12-10", "claimedDateBasis": "'Yesterday' = 10 Dec, the day before the reply.",
                     "reference": "HDFCN52026122104471", "referenceType": "UTR",
                     "bankMatch": {"txnId": "TXN90002", "status": "matched",
                                   "note": "UTR HDFCN52026122104471 in the reply appears in the bank narration (10 Dec)."}},
            resolution={"type": "closed_by_match", "txnId": "TXN90002", "closedAt": "2026-12-11T10:20:00+05:30",
                        "note": "UTR matched TXN90002; INV-104 closed."},
        ),
        6: meta(
            at="2026-12-11T10:12:00+05:30", intent="request", label="Request", band="clear",
            gist="Asks for a copy of INV-105.",
            reading={"requestType": "resend_invoice", "document": "Invoice copy · INV-105 (₹31,710)", "autoAllowed": True,
                     "note": "I sent the invoice copy on 12 Dec under Act-and-tell. INV-105 was paid on 16 Dec."},
            resolution={"type": "closed_by_match", "txnId": "TXN90013", "closedAt": "2026-12-16T11:30:00+05:30",
                        "note": "Invoice copy sent 12 Dec; INV-105 paid 16 Dec (TXN90013)."},
        ),
        7: meta(
            at="2026-12-09T16:40:00+05:30", intent="dispute", label="Dispute", band="clear",
            gist="PO rate ₹48/kg vs invoice ₹52/kg; wants a revised invoice.",
            reading={"disputeType": "pricing_po_mismatch", "disputeTypeLabel": "Pricing or PO mismatch",
                     "whatTheySay": "The rate on INV-106 doesn't match their PO: PO says ₹48/kg, the invoice says ₹52/kg. They want a revised invoice.",
                     "amountDisputed": 78730,
                     "amountNote": "Whole invoice in question. If the whole invoice is at ₹52/kg, a revised invoice at ₹48/kg would be about ₹72,674 (a reduction of about ₹6,055). Confirm the quantity on the invoice first.",
                     "theyAskFor": "Revised invoice at the PO rate.",
                     "suggestedNextStep": "Check the PO copy; if it matches their reading, send a revised invoice.",
                     "owner": "Meera"},
        ),
        8: meta(
            at="2026-12-20T12:30:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="₹20,000 on Fri 25 Dec; balance ₹18,470 by mid-January.",
            reading={"summary": "₹20,000 on Fri 25 Dec 2026; balance ₹18,470 by mid-January (assumed 15 Jan 2027).",
                     "promiseIds": ["P3", "P4"],
                     "basis": "'This Friday' from a 20 Dec email → Fri 25 Dec 2026. 'Mid-January' → 15 Jan 2027 (assumed).",
                     "note": "I think the ₹20,000 credit received on 16 Dec (narration 'ADVANCE') is this first installment, paid early. It's waiting in Payments."},
        ),
        9: meta(
            at="2026-12-15T09:40:00+05:30", intent="acknowledgement", label="Acknowledgement", band="clear",
            gist="Forwarded to their finance team. No date promised.",
            reading={"subtype": "ack", "waitDays": 3,
                     "note": "Forwarded to finance. No date or amount promised. Wait 3 days before following up."},
        ),
        10: meta(
            at="2026-12-21T14:15:00+05:30", intent="out_of_office", label="Out of office", band="clear",
            gist="Out of office until 2 Jan 2027.",
            reading={"subtype": "ooo", "returnDate": "2027-01-02", "until": "2027-01-02",
                     "note": "Sequence paused until 2 Jan 2027. Priya also has a broken promise of ₹50,000 (due 15 Dec) — see the nudge draft."},
        ),
        11: meta(
            at="2026-12-14T11:00:00+05:30", intent="promise", label="Promise to pay", band="call", conflict=True,
            gist="All three invoices approved; payment run on 5 Jan 2027.",
            reading={"summary": "All three invoices approved; ₹9,55,330 in the 5 Jan 2027 payment run.",
                     "promiseIds": ["P5"], "basis": "Stated date: '5th Jan' → 5 Jan 2027.",
                     "conflictNote": "₹1,26,100 arrived on 11 Dec — exactly INV-110. Confirm whether INV-110 is already paid."},
            draft={"to": "Manoj Agarwal <accounts.balajipoly@example.com>", "subject": "Re: Payment received on 11 Dec",
                   "body": "Dear Manoj Agarwal,\n\nThank you for confirming the 5 Jan payment run for INV-109, INV-110 and INV-111. We also received Rs 1,26,100 on 11 Dec, which matches INV-110 exactly. Could you confirm whether that credit is for INV-110, so we don't collect it twice?\n\nRegards,\nAccounts Receivable"},
        ),
        12: meta(
            at="2026-11-19T10:15:00+05:30", intent="already_paid", label="Already paid", band="clear",
            gist="Says paid on 18 Nov; screenshot attached. Credit came 17 Dec.",
            reading={"claimedAmount": 90960, "claimedDate": "2026-11-18", "claimedDateBasis": "'Paid on 18 Nov itself'.",
                     "reference": None, "referenceType": None,
                     "bankMatch": {"txnId": "TXN90015", "status": "matched",
                                   "note": "Credit arrived 17 Dec — 29 days after the claimed date."}},
            attachments=[{"id": "ATT-01", "filename": "payment-screenshot.png", "mime": "image/png", "sizeKb": 240,
                          "kind": "placeholder-screenshot"}],
            resolution={"type": "closed_by_match", "txnId": "TXN90015", "closedAt": "2026-12-17T12:10:00+05:30",
                        "note": "Credit TXN90015 arrived 17 Dec and closed INV-112."},
        ),
        13: meta(
            at="2026-12-04T15:30:00+05:30", intent="dispute", label="Dispute", band="clear",
            gist="Reefer above −18 °C for 6 hours; holding payment on INV-113.",
            reading={"disputeType": "temperature_breach", "disputeTypeLabel": "Temperature breach in transit",
                     "whatTheySay": "Temperature logs show the reefer was above −18 °C for 6 hours during transit. They are holding payment until it is resolved.",
                     "amountDisputed": 400050, "amountNote": "Whole invoice held.",
                     "theyAskFor": "Resolution of the temperature issue before payment.",
                     "suggestedNextStep": "Get the temperature logs from ops and reply with what happened.",
                     "owner": "Ops"},
        ),
        14: meta(
            at="2026-12-11T12:10:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="'Kal tak' = by tomorrow (12 Dec). Kept late on 13 Dec.",
            reading={"summary": "₹5,05,760 by tomorrow.",
                     "promiseIds": ["P21"],
                     "basis": "'Kal' means 'tomorrow' in Hindi/Urdu. Reply received 11 Dec → promised for 12 Dec 2026.",
                     "translation": "'Payment kal tak ho jayega' = 'Payment will be done by tomorrow.'",
                     "note": "Paid 13 Dec (TXN90007) — one day after the promised date."},
            resolution={"type": "closed_by_match", "txnId": "TXN90007", "closedAt": "2026-12-13T10:25:00+05:30",
                        "note": "Paid 13 Dec (TXN90007) — promise kept late by one day."},
        ),
        15: meta(
            at="2026-12-17T11:45:00+05:30", intent="request", label="Request", band="clear",
            gist="New AP email: payables@saikrishnatex.example.com. Old one not monitored.",
            reading={"requestType": "contact_change", "autoAllowed": False,
                     "newContact": {"name": "Accounts Payable team", "email": "payables@saikrishnatex.example.com", "role": "ap"},
                     "oldContactNote": "Old address ap.saikrishnatex@example.com is not monitored.",
                     "note": "Updating a contact needs your OK. After the update I'll resend the last reminder to the new address."},
        ),
        16: meta(
            at="2026-10-30T16:20:00+05:30", intent="dispute", label="Dispute", band="clear",
            gist="Not on their books; no GRN. Wants the signed delivery challan.",
            reading={"disputeType": "no_grn_delivery_proof", "disputeTypeLabel": "No GRN or proof of delivery",
                     "whatTheySay": "The invoice is not on their books. They never received the GRN for this delivery and want the signed delivery challan.",
                     "amountDisputed": 509820, "amountNote": "Whole invoice.",
                     "theyAskFor": "Signed delivery challan / GRN.",
                     "suggestedNextStep": "Share the signed delivery challan from dispatch records.",
                     "owner": "Dispatch"},
            draft={"to": "Gurpreet Singh <payables.vardhmanauto@example.com>", "subject": "Re: INV-116 – delivery challan",
                   "body": "Dear Gurpreet Singh,\n\nThank you for flagging this. We're checking the signed delivery challan for INV-116 (Rs 5,09,820) and will share it shortly. If you can send the PO or GRN reference you have, that will help us match it faster.\n\nRegards,\nAccounts Receivable"},
        ),
        17: meta(
            at="2026-12-10T09:50:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="'Will be paid on 31st' = 31 Dec. Paid early on 15 Dec.",
            reading={"summary": "₹4,92,020 on 31 Dec 2026.",
                     "promiseIds": ["P7"], "basis": "'On 31st' → 31 Dec 2026.",
                     "note": "I think this refers to INV-117 (₹4,92,020, due 28 Nov). TXN90011 arrived on 15 Dec — kept early."},
            resolution={"type": "closed_by_match", "txnId": "TXN90011", "closedAt": "2026-12-15T11:05:00+05:30",
                        "note": "Paid 15 Dec (TXN90011) — 16 days before the promised date."},
        ),
        18: meta(
            at="2026-12-15T17:00:00+05:30", intent="unclear", label="Not sure", band="unsure",
            gist="'Noted.' — not sure if this is an acknowledgement, a promise or a refusal.",
            reading={"options": [
                {"id": "ack_only", "label": "Acknowledges the reminder only", "recommended": True,
                 "reason": "Short replies like 'Noted.' usually mean they read it.",
                 "consequence": "I'll keep the sequence running and send the final notice for your OK."},
                {"id": "promise_no_date", "label": "Promises to pay, but gives no date", "recommended": False,
                 "reason": "Possible, but there is no amount or date to record.",
                 "consequence": "I'll draft a one-line reply asking for the payment date and keep reminders paused until they answer."},
                {"id": "refusal", "label": "Declining to engage", "recommended": False,
                 "reason": "Nothing in the words suggests refusal, but it follows a missed promise.",
                 "consequence": "I'll pause reminders and suggest a phone call."},
            ], "note": "Gurpreet promised ₹2,09,070 by 19 Dec on a call on 8 Dec — now 3 days late."},
        ),
        19: meta(
            at="2026-12-15T10:20:00+05:30", intent="already_paid", label="Already paid", band="clear",
            gist="2% TDS (₹830) deducted; paid ₹40,670 on 15 Dec.",
            reading={"claimedAmount": 40670, "claimedDate": "2026-12-15", "claimedDateBasis": "Stated: 'paid ... on 15 Dec'.",
                     "reference": None, "referenceType": None,
                     "taxDeduction": {"type": "TDS", "ratePercent": 2, "amount": 830, "invoiceAmount": 41500},
                     "bankMatch": {"txnId": "TXN90004", "status": "matched",
                                   "note": "Bank credit of ₹40,670 is dated 11 Dec, four days before the date they gave. The amount matches to the rupee after 2% TDS of ₹830 on ₹41,500."}},
        ),
        20: meta(
            at="2026-12-15T10:25:00+05:30", intent="promise", label="Promise to pay", band="call",
            gist="Cheque signed when MD is back next week (week of 28 Dec). Vague.",
            reading={"summary": "Cheque will be signed when their MD returns next week — week of 28 Dec 2026. ₹3,79,700.",
                     "promiseIds": ["P10"],
                     "basis": "'Next week' from a 15 Dec email → week beginning Mon 28 Dec. No fixed day.",
                     "firmness": "vague",
                     "note": "Vague. I count it as Likely, not Promised, and I'll hold reminders until 4 Jan unless you say otherwise."},
        ),
        21: meta(
            at="2026-12-12T14:05:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="₹2,00,000 paid today against INV-121; balance ₹1,70,900 by 31 Dec.",
            reading={"summary": "₹2,00,000 paid today (12 Dec) against INV-121; balance ₹1,70,900 by 31 Dec 2026.",
                     "promiseIds": ["P11", "P12"],
                     "basis": "'Today' = 12 Dec. 'Month end' = 31 Dec 2026.",
                     "note": "The ₹2,00,000 credit received on 12 Dec (TXN90005) matches the first part and is waiting in Payments."},
        ),
        22: meta(
            at="2026-12-18T16:30:00+05:30", intent="stop", label="Wrong contact", band="clear",
            gist="'Who is this? Please stop emailing this address.'",
            reading={"subtype": "wrong_contact_stop", "contactEmail": "finance.nilgiritea@example.com",
                     "affectedInvoices": ["INV-121", "INV-122"],
                     "note": "They asked us to stop emailing this address. I'll pause emails to it and need a working contact from you."},
            draft={"to": "Arun Menon <finance.nilgiritea@example.com>", "subject": "Re: Our emails to this address",
                   "body": "Dear Arun Menon,\n\nApologies for the trouble. We've stopped sending emails to this address. Could you confirm the right contact for invoices INV-121 and INV-122? We'll update our records straight away.\n\nRegards,\nAccounts Receivable"},
        ),
        23: meta(
            at="2026-12-21T11:10:00+05:30", intent="dispute", label="Dispute", band="call", conflict=True,
            gist="Short shipment: 460 of 500 units. Wants the invoice corrected to 460 units.",
            reading={"disputeType": "short_shipment", "disputeTypeLabel": "Short shipment",
                     "whatTheySay": "They ordered 500 units and received 460. They want the invoice corrected to 460 units.",
                     "amountDisputed": 4320.8,
                     "amountNote": "₹54,010 ÷ 500 = ₹108.02 per unit. 460 units = ₹49,689.20. Reduction requested: ₹4,320.80.",
                     "theyAskFor": "Revised invoice for 460 units (₹49,689.20).",
                     "suggestedNextStep": "Confirm the short shipment with dispatch before revising the invoice.",
                     "owner": "Dispatch",
                     "conflictNote": "Indus paid INV-123 in full (₹54,010) on 21 Dec, the same day as this email."},
        ),
        24: meta(
            at="2026-12-11T15:00:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="Payment processed; should reflect in 2–3 working days. Arrived 14 Dec.",
            reading={"summary": "Payment processed; should reflect in 2–3 working days (by about 17 Dec). ₹61,530.",
                     "promiseIds": ["P13"],
                     "basis": "'2–3 working days' from 11 Dec → 15–16 Dec; I assumed 17 Dec to be safe.",
                     "note": "Credit arrived 14 Dec (TXN90008) — kept early."},
            resolution={"type": "closed_by_match", "txnId": "TXN90008", "closedAt": "2026-12-14T10:35:00+05:30",
                        "note": "Paid 14 Dec (TXN90008)."},
        ),
        25: meta(
            at="2026-12-20T11:20:00+05:30", intent="request", label="Request", band="call",
            gist="Asks for 15 more days: cash flow is tight.",
            reading={"requestType": "extension_request", "daysRequested": 15, "currentDueDate": "2026-11-21",
                     "proposedNewDate": "2027-01-06", "amount": 97880, "reason": "Cash flow is tight this month.",
                     "proposalBasis": "INV-125 was due 21 Nov, so '15 more days' can't run from the due date. I read it as 15 days from today → Wed 6 Jan 2027.",
                     "note": "Approving pauses reminders to 6 Jan 2027 and moves ₹97,880 out of the December outlook."},
        ),
        26: meta(
            at="2026-11-27T12:00:00+05:30", intent="promise", label="Promise to pay", band="call",
            gist="Will pay once their Dubai buyer pays; expecting January. No date.",
            reading={"summary": "Will pay once their buyer in Dubai pays; expecting that in January. No date. ₹5,95,500.",
                     "promiseIds": ["P14"], "firmness": "conditional",
                     "conditions": "Customer's buyer in Dubai remits.",
                     "basis": "No specific date given.",
                     "note": "Conditional. Not counted in December or January promises. Rule R7: no final notice for Konkan."},
        ),
        27: meta(
            at="2026-12-18T10:05:00+05:30", intent="unclear", label="Not sure", band="unsure",
            gist="'Ok' — could be agreeing to pay, acknowledging, or brushing us off.",
            reading={"options": [
                {"id": "agrees_no_date", "label": "Agrees to pay, but no date", "recommended": True,
                 "reason": "'Ok' after a follow-up often means yes. There's no date or amount to hold them to.",
                 "consequence": "I'll ask when they'll pay and set a soft follow-up for 28 Dec."},
                {"id": "ack_only", "label": "Acknowledges the reminder only", "recommended": False,
                 "reason": "They may just be confirming they received it.",
                 "consequence": "I'll keep the sequence running and check in on 28 Dec."},
                {"id": "annoyed", "label": "Annoyed or refusing", "recommended": False,
                 "reason": "Short replies can also mean irritation, but there's no clear signal here.",
                 "consequence": "I'll pause reminders and flag INV-126 and INV-127 for a call."},
            ]},
            draft={"to": "Vinayak Sawant <accounts.konkansea@example.com>", "subject": "Re: INV-127 – expected payment date",
                   "body": "Dear Vinayak Sawant,\n\nThank you for your reply. Could you share the expected payment date for INV-127 (Rs 4,74,070)? We'll note it on our side and follow up only if we don't hear back.\n\nRegards,\nAccounts Receivable"},
        ),
        28: meta(
            at="2026-12-09T14:40:00+05:30", intent="already_paid", label="Already paid", band="clear",
            gist="Paid; UTR ICICR52026120998812. Matches TXN90001.",
            reading={"claimedAmount": 51140, "claimedDate": "2026-12-09", "claimedDateBasis": "Reply received same day as credit.",
                     "reference": "ICICR52026120998812", "referenceType": "UTR",
                     "bankMatch": {"txnId": "TXN90001", "status": "matched",
                                   "note": "Bank narration says 'RAJDHANI ELECTRICALS-INV 128'. The bank feed has no reference column, so the UTR itself isn't cross-checked."}},
            resolution={"type": "closed_by_match", "txnId": "TXN90001", "closedAt": "2026-12-09T15:00:00+05:30",
                        "note": "Matched TXN90001 (narration INV 128); INV-128 closed."},
        ),
        29: meta(
            at="2026-12-18T12:15:00+05:30", intent="request", label="Request", band="call",
            gist="Mr. Verma handles payments now; phone 98xxxxxx21. No email given.",
            reading={"requestType": "contact_change", "autoAllowed": False,
                     "newContact": {"name": "Mr. Verma", "email": None, "phone": "98xxxxxx21", "role": "payments"},
                     "note": "Mr. Verma handles payments now. No email was given. Options: add him as a contact with phone only, create a call task, or keep emailing Sanjay Gupta."},
        ),
        30: meta(
            at="2026-12-18T10:50:00+05:30", intent="already_paid", label="Already paid", band="call", conflict=True,
            gist="Says INV-130 was settled by an October advance. No advance on record.",
            reading={"claimedAmount": 103260, "claimedDate": None, "claimedDateBasis": "Claims an advance paid in October; no date.",
                     "reference": None, "referenceType": None,
                     "bankMatch": {"txnId": "TXN90014", "status": "matched",
                                   "note": "Exact amount arrived 17 Dec. The ledger shows no advance from Mysore Spices, so don't treat it as settled twice."},
                     "conflictNote": "No October advance exists in your ledger."},
            draft={"to": "Kavya Shetty <finance.mysorespices@example.com>", "subject": "Re: INV-130 – advance reference",
                   "body": "Dear Kavya Shetty,\n\nThank you for your note. We don't have an October advance recorded against Mysore Spices Co. A credit of Rs 1,03,260 arrived on 17 Dec, which matches INV-130. Could you share the advance reference or UTR so we can check our ledger?\n\nRegards,\nAccounts Receivable"},
        ),
        31: meta(
            at="2026-12-18T10:55:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="₹2,79,770 on 2 Jan 2027, 'for sure'.",
            reading={"summary": "₹2,79,770 on 2 Jan 2027.", "promiseIds": ["P16"],
                     "basis": "Stated date: 'on 2nd Jan for sure' → 2 Jan 2027."},
        ),
        32: meta(
            at="2026-12-12T15:20:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="Released ₹1,67,610 today; remaining by end of January.",
            reading={"summary": "₹1,67,610 released on 12 Dec; balance ₹5,84,590 by end of January (31 Jan 2027).",
                     "promiseIds": ["P17", "P18"],
                     "basis": "'Today' = 12 Dec. 'End of January' → 31 Jan 2027.",
                     "note": "₹1,67,610 arrived on 12 Dec (TXN90006) and is waiting in Payments. It equals INV-133 + INV-134 exactly, though the email says 'all three invoices'."},
            draft={"to": "Imran Shaikh <trident.hardware@example.com>", "subject": "Re: Payment of Rs 1,67,610 – allocation",
                   "body": "Dear Imran Shaikh,\n\nThank you for the payment of Rs 1,67,610. We've applied it to INV-133 and INV-134, which closes both. The balance on INV-132 is Rs 5,84,590, which we've noted for the end of January — please confirm that works.\n\nRegards,\nAccounts Receivable"},
        ),
        33: meta(
            at="2026-12-20T13:10:00+05:30", intent="dispute", label="Dispute", band="call", conflict=True,
            gist="₹35,000 credit note pending from September; paid the balance net of it.",
            reading={"disputeType": "pending_credit_note", "disputeTypeLabel": "Pending credit note",
                     "whatTheySay": "There is a pending credit note of ₹35,000 from your side for broken sheets in September. They want it adjusted and will pay the balance.",
                     "amountDisputed": 35000, "amountNote": "Credit note for broken sheets in September.",
                     "theyAskFor": "Adjust the ₹35,000 credit note and pay the balance.",
                     "suggestedNextStep": "Raise the credit note for ₹35,000 (broken sheets, September) or confirm it with your team.",
                     "owner": "Meera",
                     "conflictNote": "₹3,85,180 arrived on 20 Dec with narration 'NET OF CN' = ₹4,20,180 − ₹35,000. No credit note is on record."},
        ),
        34: meta(
            at="2026-12-15T16:00:00+05:30", intent="acknowledgement", label="Acknowledgement", band="clear",
            gist="'Will check and revert.' No date.",
            reading={"subtype": "ack", "waitDays": 3,
                     "note": "No date or amount. Keep the sequence running; follow up in 3 days."},
        ),
        35: meta(
            at="2026-12-21T09:31:00+05:30", intent="auto_reply", label="Auto-reply", band="clear",
            gist="Automated response, ticket EJM-44817. Not a real reply.",
            reading={"subtype": "auto_reply", "ticket": "EJM-44817", "resumeOn": "2026-12-23",
                     "note": "Automated response — not counted as a reply. Pause 2 working days (resume Wed 23 Dec), then continue."},
        ),
        36: meta(
            at="2026-12-10T11:30:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="Payment scheduled for 24 Dec. Arrived early on 18 Dec.",
            reading={"summary": "₹1,06,300 scheduled for 24 Dec 2026.", "promiseIds": ["P19"],
                     "basis": "Stated date: 24 December.",
                     "note": "Credit arrived 18 Dec (TXN90017) — kept early."},
            resolution={"type": "closed_by_match", "txnId": "TXN90017", "closedAt": "2026-12-18T10:40:00+05:30",
                        "note": "Paid 18 Dec (TXN90017) — six days before the promised date."},
        ),
        37: meta(
            at="2026-12-11T10:40:00+05:30", intent="dispute", label="Dispute", band="clear",
            gist="Disputing freight charges; says freight is on your account per the agreement.",
            reading={"disputeType": "freight_charges", "disputeTypeLabel": "Freight charges",
                     "whatTheySay": "They are disputing the freight charges added to INV-139. Freight was supposed to be on your account as per the agreement.",
                     "amountDisputed": 415450,
                     "amountNote": "Whole invoice held pending the freight dispute. The freight amount itself isn't stated.",
                     "theyAskFor": "Freight charges removed or credited.",
                     "suggestedNextStep": "Check the agreement to confirm who bears freight before replying.",
                     "owner": "Meera"},
        ),
        38: meta(
            at="2026-12-14T12:00:00+05:30", intent="promise", label="Promise to pay", band="call",
            gist="'Paying this week' — vague, week ends Sun 20 Dec. Paid 15 Dec.",
            reading={"summary": "Will pay 'this week' — week ending Sun 20 Dec 2026. ₹2,93,330.",
                     "promiseIds": ["P20"], "firmness": "vague",
                     "basis": "Reply received 14 Dec (Mon); 'this week' → by Sun 20 Dec.",
                     "note": "Credit arrived 15 Dec (TXN90010) — kept."},
            resolution={"type": "closed_by_match", "txnId": "TXN90010", "closedAt": "2026-12-15T10:15:00+05:30",
                        "note": "Paid 15 Dec (TXN90010)."},
        ),
        39: meta(
            at="2026-12-21T15:10:00+05:30", intent="already_paid", label="Already paid", band="call",
            gist="'Paid.' No credit of ₹5,63,460 in the bank yet.",
            reading={"claimedAmount": 563460, "claimedDate": None, "claimedDateBasis": "No date given.",
                     "reference": None, "referenceType": None,
                     "bankMatch": {"txnId": None, "status": "none",
                                   "note": "No credit of ₹5,63,460 in the bank feed up to 21 Dec, 11:59 pm."},
                     "watchUntil": "2026-12-24",
                     "note": "I'll keep watching the bank feed for 3 working days. If nothing arrives, I'll ask for the date and UTR."},
            draft={"to": "Meena Iyer <payables.annapurna@example.com>", "subject": "Re: INV-141 – payment details",
                   "body": "Dear Meena Iyer,\n\nThank you for letting us know. We can't trace the credit for INV-141 (Rs 5,63,460) yet. Could you share the payment date, mode and UTR so we can find it quickly?\n\nRegards,\nAccounts Receivable"},
        ),
        40: meta(
            at="2026-12-19T16:20:00+05:30", intent="stop", label="Unsubscribe", band="clear",
            gist="'Unsubscribe' — stop emailing this address.",
            reading={"subtype": "unsubscribe", "contactEmail": "billing.highwayfreight@example.com",
                     "affectedInvoices": ["INV-142", "INV-143"],
                     "note": "Asked to unsubscribe. Emails to this address are stopped (rule R10: phone only). After the 19 Dec credit is applied, ₹3,02,860 is still open across INV-142 and INV-143."},
        ),
        41: meta(
            at="2026-12-10T14:30:00+05:30", intent="promise", label="Promise to pay", band="clear",
            gist="₹50,000 on 28 Dec; balance ₹36,610 on 10 Jan 2027.",
            reading={"summary": "₹50,000 on 28 Dec 2026; balance ₹36,610 on 10 Jan 2027.",
                     "promiseIds": ["P22", "P23"],
                     "basis": "Stated dates: 28 Dec 2026 and 10 Jan 2027.",
                     "note": "₹50,000 arrived on 19 Dec (TXN90018) — nine days early. The promise was made on the INV-143 thread, so I'd apply it there rather than oldest-first."},
        ),
    }
    assert sorted(M) == list(range(1, 42)), "reply metadata must cover 1..41"

    replies = []
    for n in range(1, 42):
        src = parsed[n]
        m = M[n]
        cid = CUSTOMER_SLUG[src["customer"]]
        invs = src["invoices"]
        subject = f"Re: Payment reminder: {invs[0]}"
        if m["intent"] == "auto_reply":
            subject = f"Auto-Reply: Re: Following up: {invs[0]}"
        replies.append(
            {
                "id": f"R-{n:02d}",
                "number": n,
                "threadId": f"{cid}::" + ",".join(invs),
                "customerId": cid,
                "customerName": src["customer"],
                "invoiceNos": invs,
                "receivedAt": m["at"],
                "subject": subject,
                "body": src["body"],
                "attachments": m.get("attachments", []),
                "intent": m["intent"],
                "intentLabel": m["label"],
                "band": m["band"],
                "conflict": m.get("conflict", False),
                "state": "auto_closed" if "resolution" in m else "needs_review",
                "gist": m["gist"],
                "reading": m["reading"],
                "resolution": m.get("resolution"),
                "draft": m.get("draft"),
            }
        )
    # Dispute disposition used by outlook and Ask "open disputes".
    disposition = {
        "R-03": "likely_settled_by_payment",
        "R-23": "likely_settled_by_payment",
        "R-07": "open_dispute",
        "R-13": "open_dispute",
        "R-16": "open_dispute",
        "R-37": "open_dispute",
        "R-33": "open_dispute_deduction",
    }
    for r in replies:
        if r["id"] in disposition:
            r["reading"]["outlookTreatment"] = disposition[r["id"]]
        # "Already paid" replies also settle a promise in the ledger (P9, P15).
        if r["id"] == "R-19":
            r["reading"]["settledPromiseIds"] = ["P9"]
        if r["id"] == "R-28":
            r["reading"]["settledPromiseIds"] = ["P15"]
    return replies


# --------------------------------------------------------------------------
# Bank credits (24). CSV gives txn_date, txn_id, narration, credit_inr.
# --------------------------------------------------------------------------

def E(signal, finding, strength):
    return {"signal": signal, "finding": finding, "strength": strength}


def A(invoice, amount, kind):
    return {"invoiceNo": invoice, "amount": amount, "type": kind}


def D(kind, label, amount, status, note, invoice_no):
    return {"type": kind, "label": label, "amount": amount, "status": status, "note": note, "invoiceNo": invoice_no}


def P(pid, label, recommended, summary, allocations, deductions=None, advance=0):
    return {"id": pid, "label": label, "recommended": recommended, "summary": summary,
            "allocations": allocations, "deductions": deductions or [], "advance": advance}


def build_payments():
    rows = load_csv("bank_transactions.csv")
    M = {
        "TXN90001": dict(
            state="applied", band="clear", customer="rajdhani-electricals",
            proposals=[P("full", "INV-128 in full", True, "INV-128 closes in full.", [A("INV-128", 51140, "settlement")])],
            evidence=[E("Name in narration", "'RAJDHANI ELECTRICALS' matches Rajdhani Electricals", "strong"),
                      E("Invoice number in narration", "Narration includes 'INV 128'", "strong"),
                      E("Amount", "₹51,140 equals INV-128 exactly", "strong"),
                      E("Customer reply", "Rajdhani's reply (9 Dec) says paid, quoting UTR ICICR52026120998812", "medium")],
            applied=dict(by="procwing", at="2026-12-09T15:10:00+05:30", ruleId=None,
                         note="Narration names the customer and the invoice; amount matches exactly."),
        ),
        "TXN90002": dict(
            state="applied", band="clear", customer="patel-packaging",
            proposals=[P("full", "INV-104 in full", True, "INV-104 closes in full.", [A("INV-104", 130280, "settlement")])],
            evidence=[E("Name in narration", "'PATEL PACKAGING PVT LTD' matches Patel Packaging", "strong"),
                      E("UTR", "UTR HDFCN52026122104471 in the narration matches the UTR in Patel's reply", "strong"),
                      E("Amount", "₹1,30,280 equals INV-104 exactly", "strong")],
            applied=dict(by="procwing", at="2026-12-10T10:30:00+05:30", ruleId=None,
                         note="UTR and exact amount."),
        ),
        "TXN90003": dict(
            state="needs_review", band="call", customer="shree-balaji-polymers", conflict=True,
            proposals=[P("full", "INV-110 in full", True, "INV-110 closes in full.", [A("INV-110", 126100, "settlement")])],
            evidence=[E("Contact name", "Payer 'MANOJ AGARWAL' matches Shree Balaji's contact Manoj Agarwal", "strong"),
                      E("Narration", "'BALAJI' matches the customer's short name", "medium"),
                      E("Amount", "₹1,26,100 equals INV-110 exactly", "strong"),
                      E("Customer reply", "Reply (14 Dec) promises all three invoices in the 5 Jan 2027 run — it doesn't mention this credit", "negative"),
                      E("Memory rule", "R2: Shree Balaji pays from 'MANOJ AGARWAL/BALAJI'", "medium")],
            verificationNote="₹1,26,100 is exactly INV-110, but on 14 Dec Shree Balaji said all three invoices would be paid in their 5 Jan payment run. Confirm whether this credit settles INV-110 on its own.",
        ),
        "TXN90004": dict(
            state="needs_review", band="call", customer="ganga-fertilisers",
            proposals=[
                P("tds", "Close with 2% TDS · ₹830", True, "INV-119 closes in full. ₹830 is tracked as TDS receivable.", [A("INV-119", 40670, "settlement")],
                  [D("tds", "TDS (2%)", 830, "approved_now", "2% TDS on ₹41,500. Collect the TDS certificate separately.", "INV-119")]),
                P("partial", "Part payment only · no TDS line", False, "INV-119 stays open with ₹830 outstanding until you record the TDS.", [A("INV-119", 40670, "partial")]),
            ],
            evidence=[E("Name in narration", "'GANGA FERTILISERS LTD' matches Ganga Fertilisers", "strong"),
                      E("Amount after TDS", "₹40,670 = ₹41,500 − 2% TDS (₹830)", "strong"),
                      E("Customer reply", "Reply (15 Dec) says 2% TDS was deducted and ₹40,670 paid", "strong"),
                      E("Date", "Bank credit is dated 11 Dec; the customer says paid on 15 Dec", "weak")],
            verificationNote="The amount matches to the rupee after 2% TDS. The bank date is four days earlier than the date the customer gave, so confirm before closing.",
        ),
        "TXN90005": dict(
            state="needs_review", band="call", customer="nilgiri-tea-estates",
            proposals=[P("partial", "Part payment against INV-121", True, "INV-121 becomes Part-paid; ₹1,70,900 stays open, promised by 31 Dec.", [A("INV-121", 200000, "partial")])],
            evidence=[E("Name in narration", "'NILGIRI TEA ESTATES P LTD' matches Nilgiri Tea Estates", "strong"),
                      E("Narration", "'PART PMT' says part payment", "medium"),
                      E("Customer reply", "Reply (12 Dec): 'Paid Rs 2,00,000 against INV-121 today. Balance will follow by month end.'", "strong"),
                      E("Amount", "₹2,00,000 is part of INV-121 (₹3,70,900); ₹1,70,900 remains", "strong")],
        ),
        "TXN90006": dict(
            state="needs_review", band="call", customer="trident-hardware-mart",
            proposals=[
                P("exact", "Exact match · INV-133 + INV-134", True,
                  "Closes 2 invoices; INV-132 stays open. Their email also mentioned INV-132, so I'd ask them to confirm.",
                  [A("INV-133", 35950, "settlement"), A("INV-134", 131660, "settlement")]),
                P("fifo", "Oldest first · all to INV-132", False,
                  "Closes nothing; INV-133 and INV-134 stay overdue.",
                  [A("INV-132", 167610, "partial")]),
            ],
            evidence=[E("Name in narration", "'TRIDENT HW MART' matches Trident Hardware Mart", "strong"),
                      E("Amount", "₹1,67,610 = INV-133 ₹35,950 + INV-134 ₹1,31,660 exactly", "strong"),
                      E("Customer reply", "Reply (12 Dec): 'we have released Rs 1,67,610 today. Remaining by end of January.'", "strong"),
                      E("Customer reply", "The same reply mentions all three invoices, including INV-132 (₹5,84,590)", "weak"),
                      E("Memory rule", "R1: 'TRIDENT HW' narrations are Trident Hardware Mart", "medium")],
            verificationNote="The reply mentions all three invoices, but ₹1,67,610 only covers INV-133 and INV-134. Applying it oldest-first would leave both of those overdue.",
        ),
        "TXN90007": dict(
            state="applied", band="clear", customer="sai-krishna-textiles",
            proposals=[P("full", "INV-114 in full", True, "INV-114 closes in full.", [A("INV-114", 505760, "settlement")])],
            evidence=[E("Narration", "'SKT PVT LTD' matches Sai Krishna Textiles' initials", "medium"),
                      E("Amount", "₹5,05,760 equals INV-114 exactly", "strong"),
                      E("Customer reply", "Reply (11 Dec): 'Payment kal tak ho jayega' (payment by tomorrow)", "strong"),
                      E("Memory rule", "R6: for Sai Krishna, 'kal' means tomorrow", "medium")],
            applied=dict(by="procwing", at="2026-12-13T10:20:00+05:30", ruleId="R6",
                         note="Exact amount, initials in narration, and the promised date had just passed."),
        ),
        "TXN90008": dict(
            state="applied", band="clear", customer="indus-pharma-distributors",
            proposals=[P("full", "INV-124 in full", True, "INV-124 closes in full.", [A("INV-124", 61530, "settlement")])],
            evidence=[E("Name in narration", "'INDUS PHARMA DIST' matches Indus Pharma Distributors", "strong"),
                      E("Amount", "₹61,530 equals INV-124 exactly", "strong"),
                      E("Customer reply", "Reply (11 Dec): 'Payment processed. Should reflect in 2-3 working days.'", "strong")],
            applied=dict(by="procwing", at="2026-12-14T10:35:00+05:30", ruleId=None,
                         note="Exact amount and a matching payment advice."),
        ),
        "TXN90009": dict(
            state="unidentified", band="unsure", customer=None,
            evidence=[E("Name in narration", "'SHREE ENTERPRISES' is not a customer", "negative"),
                      E("Name similarity", "Closest name is Shree Balaji Polymers, but they pay as 'MANOJ AGARWAL/BALAJI'", "weak"),
                      E("Amount", "No invoice or combination of open invoices equals ₹75,000", "none"),
                      E("Customer reply", "No customer has mentioned ₹75,000", "none")],
            alternatives=[{"customerId": "shree-balaji-polymers", "label": "Shree Balaji Polymers",
                           "reason": "Name similarity only. They pay as MANOJ AGARWAL/BALAJI and no invoice is ₹75,000.", "strength": "weak"}],
            unidentified={"reason": "unknown_party", "label": "Unknown payer", "suggestedReason": None,
                          "note": "There's no customer called Shree Enterprises."},
        ),
        "TXN90010": dict(
            state="applied", band="clear", customer="annapurna-foods",
            proposals=[P("full", "INV-140 in full", True, "INV-140 closes in full.", [A("INV-140", 293330, "settlement")])],
            evidence=[E("Name in narration", "'ANNAPURNA FOODS' matches Annapurna Foods", "strong"),
                      E("Invoice number in narration", "Narration includes 'INV140'", "strong"),
                      E("Amount", "₹2,93,330 equals INV-140 exactly", "strong"),
                      E("Customer reply", "Reply (14 Dec): 'Sorry for the delay. Paying this week.'", "strong")],
            applied=dict(by="procwing", at="2026-12-15T10:15:00+05:30", ruleId=None,
                         note="Exact amount and invoice number in the narration."),
        ),
        "TXN90011": dict(
            state="applied", band="clear", customer="vardhman-auto-components",
            proposals=[P("full", "INV-117 in full", True, "INV-117 closes in full.", [A("INV-117", 492020, "settlement")])],
            evidence=[E("Name in narration", "'VARDHMAN AUTO COMP' matches Vardhman Auto Components", "strong"),
                      E("Amount", "₹4,92,020 equals INV-117 exactly", "strong"),
                      E("Customer reply", "Reply (10 Dec): 'Will be paid on 31st.'", "strong"),
                      E("Narration", "'NOV BILLS' fits INV-117, which was due 28 Nov", "medium")],
            applied=dict(by="procwing", at="2026-12-15T11:05:00+05:30", ruleId=None,
                         note="Exact amount and name; arrived 16 days before the promised date."),
        ),
        "TXN90012": dict(
            state="needs_review", band="call", customer="deccan-agro-exports",
            proposals=[
                P("invoice", "Apply to INV-107 (reply evidence)", True,
                  "INV-107 becomes Part-paid; ₹18,470 stays open, promised by 15 Jan 2027. Reply evidence beats the word 'advance'.",
                  [A("INV-107", 20000, "partial")]),
                P("advance", "Hold as advance on account", False,
                  "No invoice changes. ₹20,000 sits on Deccan's account for a future invoice.",
                  [], advance=20000),
            ],
            evidence=[E("Name in narration", "'DECCAN AGRO EXPORTS' matches Deccan Agro Exports", "strong"),
                      E("Narration", "'ADVANCE' suggests an on-account credit", "medium"),
                      E("Customer reply", "Reply (20 Dec): 'We'll pay Rs 20,000 this Friday' — made on the INV-107 thread", "strong"),
                      E("Amount", "₹20,000 is part of INV-107 (₹38,470)", "medium")],
            verificationNote="The bank called it an ADVANCE. The customer's reply names INV-107 and the same amount, so I'd apply it there — or hold it as an advance if you prefer.",
        ),
        "TXN90013": dict(
            state="applied", band="clear", customer="patel-packaging",
            proposals=[P("full", "INV-105 in full", True, "INV-105 closes in full.", [A("INV-105", 31710, "settlement")])],
            evidence=[E("Contact name", "'HITESH PATEL' matches Patel Packaging's contact Hitesh Patel", "strong"),
                      E("Amount", "₹31,710 equals INV-105 exactly", "strong"),
                      E("History", "Patel Packaging paid INV-104 from the same bank on 10 Dec", "medium"),
                      E("Narration", "No company name in the narration", "weak")],
            applied=dict(by="procwing", at="2026-12-16T11:20:00+05:30", ruleId=None,
                         note="Contact name and exact amount."),
        ),
        "TXN90014": dict(
            state="needs_review", band="call", customer="mysore-spices-co", conflict=True,
            proposals=[P("full", "INV-130 in full", True, "INV-130 closes in full.", [A("INV-130", 103260, "settlement")])],
            evidence=[E("Name in narration", "'MYSORE SPICES CO' matches Mysore Spices Co", "strong"),
                      E("Amount", "₹1,03,260 equals INV-130 exactly", "strong"),
                      E("Customer reply", "Reply (18 Dec) says INV-130 was settled against an October advance", "negative"),
                      E("Ledger", "No advance from Mysore Spices exists in the ledger", "negative")],
            verificationNote="Mysore says INV-130 was settled by an October advance, but you have no advance on record — and ₹1,03,260 arrived on 17 Dec, exactly. Confirm the payment and ask for the advance reference.",
        ),
        "TXN90015": dict(
            state="applied", band="clear", customer="coastal-cold-chain",
            proposals=[P("full", "INV-112 in full", True, "INV-112 closes in full.", [A("INV-112", 90960, "settlement")])],
            evidence=[E("Name in narration", "'COASTAL COLD CHAIN' matches Coastal Cold Chain", "strong"),
                      E("Amount", "₹90,960 equals INV-112 exactly", "strong"),
                      E("Customer reply", "Reply (19 Nov) claimed INV-112 was paid on 18 Nov, with a screenshot", "medium"),
                      E("Date", "Credit arrived 29 days after the claimed date", "weak")],
            applied=dict(by="procwing", at="2026-12-17T12:05:00+05:30", ruleId=None,
                         note="Exact amount and name; resolves the customer's earlier 'already paid' claim."),
        ),
        "TXN90016": dict(
            state="unidentified", band="unsure", customer=None,
            evidence=[E("Narration", "'CASH DEPOSIT-BRANCH 0451' has no payer name", "negative"),
                      E("Credit type", "A cash deposit is not a customer transfer", "negative"),
                      E("Amount", "No invoice or pair of invoices equals ₹35,000", "none")],
            unidentified={"reason": "not_customer_payment", "label": "Not a customer payment", "suggestedReason": "cash_deposit",
                          "note": "Cash deposit at branch 0451. No payer name and no matching invoice."},
            ruleHint={"ruleId": "R3", "text": "Cash deposits and interest credits are not customer payments."},
        ),
        "TXN90017": dict(
            state="applied", band="clear", customer="eastern-jute-mills",
            proposals=[P("full", "INV-138 in full", True, "INV-138 closes in full.", [A("INV-138", 106300, "settlement")])],
            evidence=[E("Name in narration", "'EASTERN JUTE MILLS LTD' matches Eastern Jute Mills", "strong"),
                      E("Invoice number in narration", "Narration includes 'INV 138'", "strong"),
                      E("Amount", "₹1,06,300 equals INV-138 exactly", "strong"),
                      E("Customer reply", "Reply (10 Dec): payment scheduled for 24 Dec", "medium")],
            applied=dict(by="procwing", at="2026-12-18T10:40:00+05:30", ruleId=None,
                         note="Exact amount and invoice number; arrived 6 days before the promised date."),
        ),
        "TXN90018": dict(
            state="needs_review", band="call", customer="highway-freight-carriers",
            proposals=[
                P("inv143", "Apply to INV-143 (reply evidence)", True,
                  "INV-143 becomes Part-paid; ₹36,610 stays open, promised for 10 Jan 2027. INV-142 (₹2,66,250) stays as it is.",
                  [A("INV-143", 50000, "partial")]),
                P("fifo", "Oldest first · apply to INV-142", False,
                  "INV-142 becomes Part-paid (₹2,16,250 open). INV-143 stays at ₹86,610.",
                  [A("INV-142", 50000, "partial")]),
            ],
            evidence=[E("Name in narration", "'HIGHWAY FREIGHT CARRIERS' matches Highway Freight Carriers", "strong"),
                      E("Customer reply", "Reply (10 Dec) on INV-143: 'We will pay Rs 50,000 on 28th December and close the balance on 10th January.'", "strong"),
                      E("Timing", "Money arrived 19 Dec — nine days before the promised date", "medium"),
                      E("Narration", "No invoice number or 'part payment' note", "weak")],
            verificationNote="Their reply promised ₹50,000 on the INV-143 thread. Oldest-first would put it against INV-142 instead. Both are defensible; the reply evidence points to INV-143.",
        ),
        "TXN90019": dict(
            state="needs_review", band="call", customer="konkan-seafoods",
            proposals=[
                P("fifo126", "Oldest first · apply to INV-126", True,
                  "INV-126 becomes Part-paid; ₹2,95,500 stays open. INV-127 (₹4,74,070) is untouched.",
                  [A("INV-126", 300000, "partial")]),
                P("inv127", "Apply to INV-127 instead", False,
                  "INV-127 becomes Part-paid (₹1,74,070 open). INV-126 stays at ₹5,95,500.",
                  [A("INV-127", 300000, "partial")]),
            ],
            evidence=[E("Name in narration", "'KONKAN SEAFOODS PVT LTD' matches Konkan Seafoods", "strong"),
                      E("Narration", "'ON A/C' means the payment is on account, not against a named invoice", "medium"),
                      E("Amount", "No invoice is ₹3,00,000; INV-126 (₹5,95,500, due 26 Nov) is the oldest open invoice", "medium"),
                      E("Customer reply", "Reply (27 Nov) gives no amount or date", "weak")],
            verificationNote="Nothing in the narration or replies says which invoice this covers. Oldest-first is the standard choice; you can switch to INV-127 if the customer told you by phone.",
        ),
        "TXN90020": dict(
            state="needs_review", band="call", customer="bharat-glass-industries", conflict=True,
            proposals=[
                P("cn_pending", "Close with ₹35,000 credit note pending", True,
                  "INV-135 closes with ₹35,000 tagged 'deduction pending credit note'. I'll create a task to raise the credit note by Tue 29 Dec.",
                  [A("INV-135", 385180, "settlement")],
                  [D("credit_note", "Credit note (pending)", 35000, "pending_document", "Broken sheets, September. No credit note on record.", "INV-135")]),
                P("partial", "Apply ₹3,85,180 only · leave ₹35,000 open", False,
                  "INV-135 stays Part-paid with ₹35,000 outstanding until the credit note is raised.",
                  [A("INV-135", 385180, "partial")]),
            ],
            evidence=[E("Name in narration", "'BHARAT GLASS IND' matches Bharat Glass Industries", "strong"),
                      E("Narration", "'NET OF CN' means net of a credit note", "strong"),
                      E("Amount", "₹4,20,180 − ₹35,000 = ₹3,85,180 exactly", "strong"),
                      E("Customer reply", "Reply (20 Dec): ₹35,000 credit note pending for broken sheets in September", "strong"),
                      E("Ledger", "No credit note for ₹35,000 exists in the ledger", "negative")],
            verificationNote="Bharat Glass said they paid 'net of CN' for a ₹35,000 credit note. I can't find that credit note in the ledger.",
        ),
        "TXN90021": dict(
            state="applied", band="clear", customer="sharma-traders",
            proposals=[P("sum", "INV-101 + INV-102 in full", True, "Both invoices close in full.", [A("INV-101", 75090, "settlement"), A("INV-102", 99040, "settlement")])],
            evidence=[E("Name in narration", "'SHARMA TRADERS' matches Sharma Traders", "strong"),
                      E("Amount", "₹1,74,130 = INV-101 ₹75,090 + INV-102 ₹99,040 exactly", "strong"),
                      E("Customer replies", "Replies (9 Dec) promised both invoices by 30 Dec", "medium"),
                      E("Timing", "Arrived 20 Dec — ten days early", "medium")],
            applied=dict(by="procwing", at="2026-12-20T10:40:00+05:30", ruleId=None,
                         note="Exact sum of the two open invoices, customer name in narration."),
        ),
        "TXN90022": dict(
            state="needs_review", band="call", customer="kaveri-steel-works", conflict=True,
            proposals=[P("full", "INV-103 in full", True, "INV-103 closes in full.", [A("INV-103", 78110, "settlement")])],
            evidence=[E("Name in narration", "'KAVERI STEEL' matches Kaveri Steel Works", "strong"),
                      E("Amount", "₹78,110 equals INV-103 exactly", "strong"),
                      E("Customer reply", "Reply (21 Dec): 'Already paid, please check your account.'", "medium"),
                      E("Customer reply", "Earlier reply (12 Dec) disputes 2 damaged coils and asks for a credit note", "negative")],
            verificationNote="Kaveri disputed damaged coils on 12 Dec, then wrote 'Already paid' on 21 Dec. ₹78,110 arrived the same day, in full. Close it as paid, or keep the damage claim open for a credit note.",
        ),
        "TXN90023": dict(
            state="unidentified", band="unsure", customer=None,
            evidence=[E("Narration", "UPI handle 9876543210@ybl gives no company name", "negative"),
                      E("Amount", "No invoice or combination of invoices equals ₹12,500", "none"),
                      E("Customer reply", "No customer has mentioned ₹12,500", "none")],
            unidentified={"reason": "unknown_party", "label": "Unknown payer", "suggestedReason": None,
                          "note": "UPI transfer from 9876543210@ybl. No name, no reference, no matching amount."},
        ),
        "TXN90024": dict(
            state="needs_review", band="call", customer="indus-pharma-distributors", conflict=True,
            proposals=[P("full", "INV-123 in full", True, "INV-123 closes in full.", [A("INV-123", 54010, "settlement")])],
            evidence=[E("Name in narration", "'INDUS PHARMA DIST' matches Indus Pharma Distributors", "strong"),
                      E("Amount", "₹54,010 equals INV-123 exactly", "strong"),
                      E("Customer reply", "Reply (21 Dec) disputes a short shipment and asks for the invoice to be reduced to 460 units (₹49,689)", "negative"),
                      E("History", "The same narration pattern paid INV-124 on 14 Dec", "medium")],
            verificationNote="Indus asked you to reduce INV-123 for a short shipment, then paid the full ₹54,010. Close the dispute as paid in full, or hold it until the short shipment is confirmed.",
        ),
    }
    assert set(M) == {r["txn_id"] for r in rows}, "payment metadata must cover all 24 transactions"

    payments = []
    for row in rows:
        tid = row["txn_id"]
        m = M[tid]
        amount = int(row["credit_inr"])
        rec = {
            "txnId": tid,
            "date": row["txn_date"],
            "narration": row["narration"],
            "amount": amount,
            "currency": "INR",
            "state": m["state"],
            "band": m["band"],
            "conflict": m.get("conflict", False),
            "proposedCustomerId": m.get("customer"),
            "proposals": m.get("proposals", []),
            "evidence": m["evidence"],
            "alternatives": m.get("alternatives", []),
            "verificationNote": m.get("verificationNote"),
            "unidentified": m.get("unidentified"),
            "ruleHint": m.get("ruleHint"),
            "applied": None,
        }
        if m["state"] == "applied":
            a = m["applied"]
            prop = m["proposals"][0]
            rec["applied"] = {
                "by": a["by"], "at": a["at"], "ruleId": a.get("ruleId"), "note": a["note"],
                "allocations": prop["allocations"], "deductions": prop["deductions"], "advance": prop["advance"],
            }
        payments.append(rec)
    return payments


# --------------------------------------------------------------------------
# Promises
# --------------------------------------------------------------------------

def build_promises():
    def src_reply(rid):
        return {"type": "reply", "replyId": rid}

    def src_call(date, label):
        return {"type": "call_log", "date": date, "label": label}

    P6_DRAFT = {"to": "ap.mehtalogistics@example.com", "subject": "INV-108 – payment of Rs 50,000",
                "body": "Hello,\n\nPriya mentioned on 4 Dec that Rs 50,000 against INV-108 (Rs 97,630) would be released by 15 Dec. We haven't received it yet. Since Priya is away until 2 Jan, could your finance team let us know the status?\n\nRegards,\nAccounts Receivable"}
    P8_DRAFT = {"to": "payables.vardhmanauto@example.com", "subject": "INV-118 – payment of Rs 2,09,070",
                "body": "Dear Gurpreet Singh,\n\nYou mentioned on 8 Dec that INV-118 (Rs 2,09,070) would be paid by 19 Dec. We haven't received it yet. Please share the payment date and reference so we can update our records.\n\nRegards,\nAccounts Receivable"}

    rows = [
        # id, customer, invoices, amount, promisedFor, firmness, status, source, extra
        ("P1", "sharma-traders", ["INV-101"], 75090, "2026-12-30", "firm", "kept_early", src_reply("R-01"), {"keptOn": "2026-12-20", "txnId": "TXN90021", "note": "Paid with INV-102 in one credit of ₹1,74,130."}),
        ("P2", "sharma-traders", ["INV-102"], 99040, "2026-12-30", "firm", "kept_early", src_reply("R-02"), {"keptOn": "2026-12-20", "txnId": "TXN90021", "note": "Paid with INV-101 in one credit of ₹1,74,130."}),
        ("P3", "deccan-agro-exports", ["INV-107"], 20000, "2026-12-25", "firm", "received", src_reply("R-08"), {"txnId": "TXN90012", "note": "Installment 1 of 2. Looks like the ₹20,000 'ADVANCE' credit received 16 Dec, paid early; awaiting confirmation in Payments."}),
        ("P4", "deccan-agro-exports", ["INV-107"], 18470, "2027-01-15", "firm", "active", src_reply("R-08"), {"note": "Installment 2 of 2. 'Mid-January' assumed to be 15 Jan 2027."}),
        ("P5", "shree-balaji-polymers", ["INV-109", "INV-110", "INV-111"], 955330, "2027-01-05", "firm", "active", src_reply("R-11"), {"note": "One payment run covering all three invoices. See TXN90003 (₹1,26,100) conflict."}),
        ("P6", "mehta-logistics", ["INV-108"], 50000, "2026-12-15", "firm", "broken", src_call("2026-12-04", "Call with Priya Mehta, logged by Meera"), {"brokenDays": 7, "note": "Partial promise: ₹50,000 of the ₹97,630 invoice. Priya is out of office until 2 Jan 2027.", "draftNudge": P6_DRAFT}),
        ("P7", "vardhman-auto-components", ["INV-117"], 492020, "2026-12-31", "firm", "kept_early", src_reply("R-17"), {"keptOn": "2026-12-15", "txnId": "TXN90011", "note": "Paid 16 days before the promised date."}),
        ("P8", "vardhman-auto-components", ["INV-118"], 209070, "2026-12-19", "firm", "broken", src_call("2026-12-08", "Call with Gurpreet Singh, logged by Meera"), {"brokenDays": 3, "note": "Followed by 'Noted.' on 15 Dec (reply 18). Their dispute is on INV-116, a different invoice.", "draftNudge": P8_DRAFT}),
        ("P9", "ganga-fertilisers", ["INV-119"], 40670, "2026-12-15", "firm", "received", src_reply("R-19"), {"txnId": "TXN90004", "note": "Net of ₹830 TDS (2% of ₹41,500). Bank credit is dated 11 Dec."}),
        ("P10", "ganga-fertilisers", ["INV-120"], 379700, "2026-12-28", "vague", "likely", src_reply("R-20"), {"weekOf": "2026-12-28", "note": "Cheque to be signed when their MD returns 'next week' — week beginning Mon 28 Dec."}),
        ("P11", "nilgiri-tea-estates", ["INV-121"], 200000, "2026-12-12", "firm", "received", src_reply("R-21"), {"txnId": "TXN90005", "note": "Paid 'today' (12 Dec) against INV-121. Awaiting partial allocation."}),
        ("P12", "nilgiri-tea-estates", ["INV-121"], 170900, "2026-12-31", "firm", "active", src_reply("R-21"), {"note": "Balance after the ₹2,00,000 part payment. Promised 'by month end'."}),
        ("P13", "indus-pharma-distributors", ["INV-124"], 61530, "2026-12-17", "firm", "kept", src_reply("R-24"), {"keptOn": "2026-12-14", "txnId": "TXN90008", "note": "Payment advice: 'should reflect in 2-3 working days'."}),
        ("P14", "konkan-seafoods", ["INV-126"], 595500, None, "conditional", "at_risk", src_reply("R-26"), {"conditions": "Customer's buyer in Dubai remits.", "note": "Expected in January; no date. Not counted as firm."}),
        ("P15", "rajdhani-electricals", ["INV-128"], 51140, "2026-12-09", "firm", "kept", src_reply("R-28"), {"keptOn": "2026-12-09", "txnId": "TXN90001", "note": "Same-day payment with UTR quoted."}),
        ("P16", "mysore-spices-co", ["INV-131"], 279770, "2027-01-02", "firm", "active", src_reply("R-31"), {"note": "'On 2nd Jan for sure.'"}),
        ("P17", "trident-hardware-mart", ["INV-132", "INV-133", "INV-134"], 167610, "2026-12-12", "firm", "received", src_reply("R-32"), {"txnId": "TXN90006", "note": "Released 12 Dec; awaiting exact-match allocation to INV-133 + INV-134."}),
        ("P18", "trident-hardware-mart", ["INV-132", "INV-133", "INV-134"], 584590, "2027-01-31", "firm", "active", src_reply("R-32"), {"note": "Balance 'by end of January'. If the exact-match split is applied, this is the outstanding balance on INV-132."}),
        ("P19", "eastern-jute-mills", ["INV-138"], 106300, "2026-12-24", "firm", "kept_early", src_reply("R-36"), {"keptOn": "2026-12-18", "txnId": "TXN90017", "note": "Paid 6 days before the scheduled date."}),
        ("P20", "annapurna-foods", ["INV-140"], 293330, "2026-12-20", "vague", "kept", src_reply("R-38"), {"keptOn": "2026-12-15", "txnId": "TXN90010", "note": "'Paying this week' (received Mon 14 Dec → week ending Sun 20 Dec). Paid next day."}),
        ("P21", "sai-krishna-textiles", ["INV-114"], 505760, "2026-12-12", "firm", "kept_late", src_reply("R-14"), {"keptOn": "2026-12-13", "lateDays": 1, "txnId": "TXN90007", "note": "'Kal tak' = by tomorrow. Paid one day after the promised date."}),
        ("P22", "highway-freight-carriers", ["INV-143"], 50000, "2026-12-28", "firm", "received", src_reply("R-41"), {"txnId": "TXN90018", "note": "Installment 1 of 2. Arrived 19 Dec, nine days early; awaiting allocation (I suggest INV-143)."}),
        ("P23", "highway-freight-carriers", ["INV-143"], 36610, "2027-01-10", "firm", "active", src_reply("R-41"), {"note": "Installment 2 of 2: 'close the balance on 10th January'."}),
    ]
    out = []
    for pid, cust, invs, amount, when, firmness, status, src, extra in rows:
        rec = {"id": pid, "customerId": cust, "invoiceNos": invs, "amount": amount, "currency": "INR",
               "promisedFor": when, "firmness": firmness, "status": status, "source": src}
        rec.update(extra)
        out.append(rec)
    return out


# --------------------------------------------------------------------------
# Memory rules, suggestions, activity
# --------------------------------------------------------------------------

def build_rules():
    return [
        {"id": "R1", "category": "payment_matching", "statement": 'When a bank narration mentions "TRIDENT HW" or "TRIDENT HARDWARE MART", it\'s Trident Hardware Mart.',
         "scope": {"type": "customer", "customerId": "trident-hardware-mart"}, "scopeLabel": "Trident only", "status": "on",
         "source": {"type": "pattern", "label": "From 6 confirmed matches · last 2 weeks"}, "usage": {"count": 2, "lastUsed": "2026-12-18"},
         "learnedOn": "2026-12-08", "keepPrompt": False, "consequenceNote": None},
        {"id": "R2", "category": "payment_matching", "statement": 'Shree Balaji Polymers pays from "MANOJ AGARWAL/BALAJI" — match on the contact name when the amount fits.',
         "scope": {"type": "customer", "customerId": "shree-balaji-polymers"}, "scopeLabel": "Shree Balaji only", "status": "on",
         "source": {"type": "correction", "label": "From your correction on 14 Oct"}, "usage": {"count": 1, "lastUsed": "2026-12-11"},
         "learnedOn": "2026-10-14", "keepPrompt": False, "consequenceNote": None},
        {"id": "R3", "category": "payment_matching", "statement": "Cash deposits and interest credits are not customer payments.",
         "scope": {"type": "all"}, "scopeLabel": "All customers", "status": "on",
         "source": {"type": "correction", "label": "From your correction on 21 Dec"}, "usage": {"count": 1, "lastUsed": "2026-12-21"},
         "learnedOn": "2026-12-21", "keepPrompt": False, "consequenceNote": None},
        {"id": "R4", "category": "payment_matching", "statement": "Cheque deposits (CHQ DEP … CLG) only count as customer payments once they are cleared and identified.",
         "scope": {"type": "all"}, "scopeLabel": "All customers", "status": "on",
         "source": {"type": "correction", "label": "From your correction on 2 Oct"}, "usage": {"count": 0, "lastUsed": None},
         "learnedOn": "2026-10-02", "keepPrompt": True, "consequenceNote": None},
        {"id": "R5", "category": "payment_matching", "statement": '"CCC LOGISTICS" is a different company from Coastal Cold Chain. Do not match on similar names alone.',
         "scope": {"type": "all"}, "scopeLabel": "All customers", "status": "on",
         "source": {"type": "correction", "label": "From your correction on 14 Aug"}, "usage": {"count": 0, "lastUsed": None},
         "learnedOn": "2026-08-14", "keepPrompt": False, "consequenceNote": None},
        {"id": "R6", "category": "replies", "statement": 'Sai Krishna Textiles writes in Hinglish: "kal" means tomorrow, so "payment kal tak" means by tomorrow.',
         "scope": {"type": "customer", "customerId": "sai-krishna-textiles"}, "scopeLabel": "This customer", "status": "on",
         "source": {"type": "correction", "label": "From your confirmation on reply 14 · 11 Dec"}, "usage": {"count": 2, "lastUsed": "2026-12-11"},
         "learnedOn": "2026-12-11", "keepPrompt": False, "consequenceNote": None},
        {"id": "R7", "category": "follow_ups", "statement": "Never send Konkan Seafoods a final notice. They pay after their Dubai buyer remits; flag for a call instead.",
         "scope": {"type": "customer", "customerId": "konkan-seafoods"}, "scopeLabel": "Konkan only", "status": "on",
         "source": {"type": "note", "label": "From your note on 22 Oct"}, "usage": {"count": 3, "lastUsed": "2026-12-19"},
         "learnedOn": "2026-10-22", "keepPrompt": False,
         "consequenceNote": "2 active Konkan sequences would become eligible for a final notice once their replies are resolved."},
        {"id": "R8", "category": "replies", "statement": "Eastern Jute Mills auto-replies contain a ticket number. Don't count them as a reply; wait 2 working days and continue.",
         "scope": {"type": "contact", "customerId": "eastern-jute-mills", "contactId": "C-EASTERN-JUTE-MILLS-1"}, "scopeLabel": "This contact", "status": "on",
         "source": {"type": "pattern", "label": "From 4 auto-replies in November"}, "usage": {"count": 2, "lastUsed": "2026-12-21"},
         "learnedOn": "2026-11-30", "keepPrompt": False, "consequenceNote": None},
        {"id": "R9", "category": "follow_ups", "statement": "Shree Balaji Polymers pays all invoices together in their payment run on the 5th. Hold reminders until the 6th.",
         "scope": {"type": "customer", "customerId": "shree-balaji-polymers"}, "scopeLabel": "Shree Balaji only", "status": "on",
         "source": {"type": "pattern", "label": "From 3 payment runs (Oct, Nov, Dec)"}, "usage": {"count": 3, "lastUsed": "2026-12-01"},
         "learnedOn": "2026-10-06", "keepPrompt": False, "consequenceNote": None},
        {"id": "R10", "category": "customers_contacts", "statement": "Highway Freight Carriers asked us to stop emailing billing.highwayfreight@example.com. Use phone only.",
         "scope": {"type": "contact", "customerId": "highway-freight-carriers", "contactId": "C-HIGHWAY-FREIGHT-CARRIERS-1"}, "scopeLabel": "This contact", "status": "on",
         "source": {"type": "reply", "replyId": "R-40", "label": "From reply 40 · 19 Dec"}, "usage": {"count": 0, "lastUsed": None},
         "learnedOn": "2026-12-19", "keepPrompt": False, "consequenceNote": None},
    ]


def build_suggestions():
    return [
        {"id": "SUG-1", "raisedOn": "2026-12-21T18:05:00+05:30",
         "statement": "You changed Trident's allocation from oldest-first to an exact-amount match on 12 Dec (INV-133 + INV-134). Should I try exact invoice-amount matches before oldest-first whenever an amount fits two or more invoices to the rupee?",
         "reason": "You overrode oldest-first on Trident's ₹1,67,610 on 12 Dec.",
         "options": [{"id": "global", "label": "Yes, for all customers"}, {"id": "customer", "label": "Only for Trident"}, {"id": "no", "label": "No thanks"}],
         "impact": "Trident is the only payment in review today where this applies."},
        {"id": "SUG-2", "raisedOn": "2026-12-21T18:06:00+05:30",
         "statement": "Three customers wrote that an invoice was already paid before we could find the credit in the bank (Coastal, Kaveri, Mysore). Should I add a line to your reply drafts asking for the payment date and UTR whenever someone says 'paid'?",
         "reason": "Coastal (18 Nov claim, credit 17 Dec), Kaveri (21 Dec claim), Mysore (advance claim, credit 17 Dec).",
         "options": [{"id": "yes", "label": "Yes, update drafts"}, {"id": "no", "label": "No thanks"}],
         "impact": "Affects drafts for 'already paid' replies such as Annapurna INV-141 (open now)."},
    ]


def build_activity():
    events = []

    def add(at, actor, typ, text, refs):
        events.append({"id": f"A-{len(events) + 1:02d}", "at": at, "actor": actor, "type": typ, "text": text, "refs": refs})

    # 10 payments applied automatically (9-20 Dec)
    add("2026-12-09T15:10:00+05:30", "procwing", "payment_applied", "Applied ₹51,140 from Rajdhani Electricals to INV-128.", {"txnId": "TXN90001", "invoiceNo": "INV-128"})
    add("2026-12-10T10:30:00+05:30", "procwing", "payment_applied", "Applied ₹1,30,280 from Patel Packaging to INV-104.", {"txnId": "TXN90002", "invoiceNo": "INV-104"})
    add("2026-12-13T10:20:00+05:30", "procwing", "payment_applied", "Applied ₹5,05,760 from Sai Krishna Textiles to INV-114.", {"txnId": "TXN90007", "invoiceNo": "INV-114"})
    add("2026-12-14T10:35:00+05:30", "procwing", "payment_applied", "Applied ₹61,530 from Indus Pharma Distributors to INV-124.", {"txnId": "TXN90008", "invoiceNo": "INV-124"})
    add("2026-12-15T10:15:00+05:30", "procwing", "payment_applied", "Applied ₹2,93,330 from Annapurna Foods to INV-140.", {"txnId": "TXN90010", "invoiceNo": "INV-140"})
    add("2026-12-15T11:05:00+05:30", "procwing", "payment_applied", "Applied ₹4,92,020 from Vardhman Auto Components to INV-117.", {"txnId": "TXN90011", "invoiceNo": "INV-117"})
    add("2026-12-16T11:20:00+05:30", "procwing", "payment_applied", "Applied ₹31,710 from Patel Packaging to INV-105.", {"txnId": "TXN90013", "invoiceNo": "INV-105"})
    add("2026-12-17T12:05:00+05:30", "procwing", "payment_applied", "Applied ₹90,960 from Coastal Cold Chain to INV-112.", {"txnId": "TXN90015", "invoiceNo": "INV-112"})
    add("2026-12-18T10:40:00+05:30", "procwing", "payment_applied", "Applied ₹1,06,300 from Eastern Jute Mills to INV-138.", {"txnId": "TXN90017", "invoiceNo": "INV-138"})
    add("2026-12-20T10:40:00+05:30", "procwing", "payment_applied", "Applied ₹1,74,130 from Sharma Traders to INV-101 and INV-102.", {"txnId": "TXN90021", "invoiceNo": "INV-101"})

    # 14 follow-ups sent (9-21 Dec)
    fu = [
        ("2026-12-09T09:30:00+05:30", "INV-113", "Reminder"),
        ("2026-12-10T09:30:00+05:30", "INV-116", "Follow-up"),
        ("2026-12-11T09:30:00+05:30", "INV-125", "Reminder"),
        ("2026-12-14T09:30:00+05:30", "INV-118", "Reminder"),
        ("2026-12-15T09:30:00+05:30", "INV-131", "Reminder"),
        ("2026-12-16T09:30:00+05:30", "INV-120", "Reminder"),
        ("2026-12-16T09:30:00+05:30", "INV-115", "Reminder"),
        ("2026-12-17T09:30:00+05:30", "INV-129", "Reminder"),
        ("2026-12-17T09:30:00+05:30", "INV-136", "Reminder"),
        ("2026-12-17T09:30:00+05:30", "INV-137", "Reminder"),
        ("2026-12-21T09:30:00+05:30", "INV-120", "Follow-up"),
        ("2026-12-21T09:30:00+05:30", "INV-136", "Follow-up"),
        ("2026-12-21T09:30:00+05:30", "INV-137", "Follow-up"),
        ("2026-12-21T09:30:00+05:30", "INV-108", "Reminder"),
    ]
    for at, inv, step in fu:
        add(at, "procwing", "followup_sent", f"Sent {step.lower()} for {inv} (Standard 3-step, v3).", {"invoiceNo": inv, "step": step})

    # 5 replies recorded on 21 Dec (all still need review)
    add("2026-12-21T09:16:00+05:30", "procwing", "reply_recorded", "Recorded Kaveri Steel Works' reply on INV-103: 'Already paid, please check your account.'", {"replyId": "R-04", "invoiceNo": "INV-103"})
    add("2026-12-21T09:32:00+05:30", "procwing", "reply_recorded", "Eastern Jute Mills auto-reply on INV-137 (ticket EJM-44817) — not counted as a reply; paused 2 working days.", {"replyId": "R-35", "invoiceNo": "INV-137"})
    add("2026-12-21T11:11:00+05:30", "procwing", "reply_recorded", "Recorded Indus Pharma Distributors' reply on INV-123: short shipment, asks for a 460-unit invoice.", {"replyId": "R-23", "invoiceNo": "INV-123"})
    add("2026-12-21T14:16:00+05:30", "procwing", "reply_recorded", "Recorded Mehta Logistics' out-of-office reply on INV-108: away until 2 Jan 2027.", {"replyId": "R-10", "invoiceNo": "INV-108"})
    add("2026-12-21T15:11:00+05:30", "procwing", "reply_recorded", "Recorded Annapurna Foods' reply on INV-141: 'Paid.' No matching bank credit found yet.", {"replyId": "R-39", "invoiceNo": "INV-141"})

    # 1 rule learned + 2 suggestions raised on 21 Dec
    add("2026-12-21T11:05:00+05:30", "meera", "rule_learned", "Rule R3 added from your correction: cash deposits and interest credits are not customer payments.", {"ruleId": "R3"})
    add("2026-12-21T18:05:00+05:30", "procwing", "suggestion_raised", "Suggestion raised: prefer exact invoice-amount matches before oldest-first?", {"suggestionId": "SUG-1"})
    add("2026-12-21T18:06:00+05:30", "procwing", "suggestion_raised", "Suggestion raised: ask for payment date and UTR when a customer says 'paid'.", {"suggestionId": "SUG-2"})

    events.sort(key=lambda e: (e["at"], e["id"]))
    for i, e in enumerate(events, 1):
        e["id"] = f"A-{i:02d}"
    return events


# --------------------------------------------------------------------------
# Playbook: steps + tone variants + version history
# --------------------------------------------------------------------------

def build_playbook():
    raw = json.loads((ROOT / "playbook.json").read_text(encoding="utf-8"))
    steps = raw["steps"]
    std = {s["step"]: {"subject": s["subject"], "body": s["body"]} for s in steps}

    friendly = {
        1: ("A gentle reminder: {invoice_no}",
            "Dear {contact_name},\n\nJust a gentle nudge that invoice {invoice_no} for Rs {amount_inr}, due on {due_date}, is still open. Whenever you get a moment, could you let us know the likely payment date?\n\nWarm regards,\nAccounts Receivable"),
        2: ("Checking in on invoice {invoice_no}",
            "Dear {contact_name},\n\nI hope you're well. I wanted to check in on invoice {invoice_no} for Rs {amount_inr}, due on {due_date}. If payment is already on its way, please ignore this note. Otherwise, could you share when we might expect it, or let us know if anything is holding it up?\n\nWarm regards,\nAccounts Receivable"),
        3: ("A friendly reminder: invoice {invoice_no} is overdue",
            "Dear {contact_name},\n\nInvoice {invoice_no} for Rs {amount_inr}, due on {due_date}, is still unpaid. We'd like to resolve this with you directly — could you reply with the payment date, or let us know if there's anything we should know?\n\nWarm regards,\nAccounts Receivable"),
    }
    firm = {
        1: ("Payment due: {invoice_no}",
            "Dear {contact_name},\n\nInvoice {invoice_no} for Rs {amount_inr}, due on {due_date}, is now overdue. Please arrange payment, or reply with the payment date and reference, within three working days.\n\nRegards,\nAccounts Receivable"),
        2: ("Overdue: invoice {invoice_no}",
            "Dear {contact_name},\n\nInvoice {invoice_no} for Rs {amount_inr}, due on {due_date}, remains unpaid and we have not received a response to our earlier reminder. Please confirm today when payment will be made, or tell us immediately if there is an issue with the invoice.\n\nRegards,\nAccounts Receivable"),
        3: ("Final notice: {invoice_no} overdue",
            "Dear {contact_name},\n\nInvoice {invoice_no} for Rs {amount_inr}, due on {due_date}, remains unpaid and is now significantly overdue. Please arrange payment within three working days, or reply today with the payment date and reference. If we do not hear from you, we will escalate the matter internally.\n\nRegards,\nAccounts Receivable"),
    }

    tone_variants = {}
    for s in steps:
        n = s["step"]
        tone_variants[str(n)] = {
            "friendly": {"subject": friendly[n][0], "body": friendly[n][1]},
            "standard": {"subject": std[n]["subject"], "body": std[n]["body"]},
            "firm": {"subject": firm[n][0], "body": firm[n][1]},
        }

    def make_steps(days):
        out = []
        for s in steps:
            n = s["step"]
            out.append({"step": n, "name": s["name"], "day": days[n], "subject": std[n]["subject"],
                        "body": std[n]["body"], "tone": "standard"})
        return out

    versions = [
        {"version": 1, "savedAt": "2026-09-15T11:00:00+05:30", "savedBy": "Meera",
         "summary": "Original playbook: Reminder, Follow-up, Final notice",
         "steps": make_steps({1: 0, 2: 4, 3: 8})},
        {"version": 2, "savedAt": "2026-10-20T15:20:00+05:30", "savedBy": "Meera",
         "summary": "Final notice moved from Day 8 to Day 7",
         "steps": make_steps({1: 0, 2: 4, 3: 7})},
        {"version": 3, "savedAt": "2026-12-02T16:40:00+05:30", "savedBy": "Meera",
         "summary": "Follow-up moved from Day 4 to Day 3",
         "steps": make_steps({1: 0, 2: 3, 3: 7})},
    ]

    return {
        "id": "standard-3-step",
        "name": "Standard 3-step",
        "isDefault": True,
        "version": 3,
        "tone": "standard",
        "steps": make_steps({1: 0, 2: 3, 3: 7}),
        "toneVariants": tone_variants,
        "versions": versions,
        "usage": {"activeRuns": 5, "onTrack": 2, "awaitingApproval": 3, "pausedRuns": 25, "stoppedRuns": 2},
    }


# --------------------------------------------------------------------------
# Active runs (the 5 sequences still sending). Paused and stopped sequences
# are derived in the prototype from invoice flags; see docs/data-notes.md §5.
# --------------------------------------------------------------------------

def build_sequences():
    return {
        "activeRuns": [
            {"invoiceNo": "INV-115", "customerId": "sai-krishna-textiles", "playbookId": "standard-3-step", "version": 3,
             "startedAt": "2026-12-16", "stepsSent": [{"step": 1, "name": "Reminder", "sentAt": "2026-12-16"}],
             "status": "on_track", "nextStep": 2, "nextStepName": "Follow-up", "nextSendDate": "2026-12-28",
             "note": "Reply 15 asks for a new AP email. Next follow-up is held to 28 Dec while the contact update waits for you."},
            {"invoiceNo": "INV-129", "customerId": "rajdhani-electricals", "playbookId": "standard-3-step", "version": 3,
             "startedAt": "2026-12-17", "stepsSent": [{"step": 1, "name": "Reminder", "sentAt": "2026-12-17"}],
             "status": "on_track", "nextStep": 2, "nextStepName": "Follow-up", "nextSendDate": "2026-12-29",
             "note": "Reply 29 names Mr. Verma as the payments contact. Follow-up waits until you decide how to reach him."},
            {"invoiceNo": "INV-118", "customerId": "vardhman-auto-components", "playbookId": "standard-3-step", "version": 3,
             "startedAt": "2026-12-14", "stepsSent": [{"step": 1, "name": "Reminder", "sentAt": "2026-12-14"}, {"step": 2, "name": "Follow-up", "sentAt": "2026-12-17"}],
             "status": "awaiting_approval", "nextStep": 3, "nextStepName": "Final notice", "nextSendDate": "2026-12-21",
             "approvalDueDate": "2026-12-21",
             "note": "Final notice drafted after the promise of ₹2,09,070 was missed on 19 Dec. Waiting for your OK since Mon 21 Dec."},
            {"invoiceNo": "INV-136", "customerId": "bharat-glass-industries", "playbookId": "standard-3-step", "version": 3,
             "startedAt": "2026-12-17", "stepsSent": [{"step": 1, "name": "Reminder", "sentAt": "2026-12-17"}, {"step": 2, "name": "Follow-up", "sentAt": "2026-12-21"}],
             "status": "awaiting_approval", "nextStep": 3, "nextStepName": "Final notice", "nextSendDate": "2026-12-24",
             "approvalDueDate": "2026-12-24",
             "note": "Reply 34 ('will check and revert') was an acknowledgement, so the sequence continues. Final notice due Thu 24 Dec."},
            {"invoiceNo": "INV-137", "customerId": "eastern-jute-mills", "playbookId": "standard-3-step", "version": 3,
             "startedAt": "2026-12-17", "stepsSent": [{"step": 1, "name": "Reminder", "sentAt": "2026-12-17"}, {"step": 2, "name": "Follow-up", "sentAt": "2026-12-21"}],
             "status": "awaiting_approval", "nextStep": 3, "nextStepName": "Final notice", "nextSendDate": "2026-12-24",
             "approvalDueDate": "2026-12-24",
             "note": "Auto-reply on 21 Dec (ticket EJM-44817) is not a real reply; 2-working-day pause ends Wed 23 Dec. Final notice due Thu 24 Dec."},
        ],
        "derivationRule": "Open invoices not in activeRuns are assigned: stopped (do_not_email contact) > paused_dispute (open dispute flag) > paused_ooo > paused_claimed_paid > paused_payment_review (payment in needs_review) > paused_extension (extension request awaiting decision) > paused_unclear_reply > paused_vague_promise > paused_promise (active firm promise) > on_track. See docs/data-notes.md §5.",
    }


def build_scenarios():
    return [
        {"id": "S1", "title": "Trident ₹1,67,610 covers INV-133 + INV-134 exactly while the reply mentions all three", "sourceRefs": ["R-32", "TXN90006", "P17", "P18", "INV-132", "INV-133", "INV-134", "SUG-1"], "homes": ["Today", "Payments", "Split allocator", "Customer: Trident", "Memory", "Ask: Trident's full position"]},
        {"id": "S2", "title": "Ganga paid ₹40,670 after 2% TDS on ₹41,500", "sourceRefs": ["R-19", "TXN90004", "P9", "INV-119"], "homes": ["Today", "Payments", "Split allocator (deduction line)", "Invoice: INV-119"]},
        {"id": "S3", "title": "Bharat Glass paid ₹3,85,180 net of a ₹35,000 credit note not on record", "sourceRefs": ["R-33", "TXN90020", "INV-135"], "homes": ["Today", "Payments", "Split allocator", "Ask: open disputes"]},
        {"id": "S4", "title": "Nilgiri part payment ₹2,00,000 against INV-121; balance promised by month end", "sourceRefs": ["R-21", "TXN90005", "P11", "P12", "INV-121", "INV-122"], "homes": ["Payments", "Split allocator", "Ask: next week"]},
        {"id": "S5", "title": "Deccan ₹20,000 'ADVANCE' credit vs reply naming INV-107", "sourceRefs": ["R-08", "TXN90012", "P3", "P4", "INV-107"], "homes": ["Payments", "Split allocator (apply vs advance)"]},
        {"id": "S6", "title": "Konkan ₹3,00,000 on account; conditional promise on INV-126; 'Ok' on INV-127", "sourceRefs": ["R-26", "R-27", "TXN90019", "P14", "R7", "INV-126", "INV-127"], "homes": ["Ask: broken promises", "Replies: Not sure", "Split allocator", "Memory: R7"]},
        {"id": "S7", "title": "Highway ₹50,000 arrived early; reply named INV-143; separate 'Unsubscribe' on INV-142", "sourceRefs": ["R-40", "R-41", "TXN90018", "P22", "P23", "R10", "INV-142", "INV-143"], "homes": ["Payments", "Split allocator", "Replies", "Memory: R10"]},
        {"id": "S8", "title": "Shree Balaji promised all three for 5 Jan; ₹1,26,100 arrived 11 Dec, exactly INV-110", "sourceRefs": ["R-11", "TXN90003", "P5", "R9", "INV-109", "INV-110", "INV-111"], "homes": ["Today: Also waiting", "Payments", "Replies", "Ask"]},
        {"id": "S9", "title": "Mysore claims an October advance; no advance on record; exact credit on 17 Dec", "sourceRefs": ["R-30", "TXN90014", "INV-130"], "homes": ["Payments", "Replies", "Memory", "Ask"]},
        {"id": "S10", "title": "Indus short-shipment claim and extension request, then paid INV-123 in full", "sourceRefs": ["R-23", "R-25", "TXN90024", "INV-123", "INV-125"], "homes": ["Today", "Replies", "Ask: open disputes"]},
        {"id": "S11", "title": "Kaveri disputed damaged coils, then wrote 'Already paid'; ₹78,110 arrived 21 Dec", "sourceRefs": ["R-03", "R-04", "TXN90022", "INV-103"], "homes": ["Today: changed since yesterday", "Replies thread", "Payments"]},
        {"id": "S12", "title": "Three unidentified credits: Shree Enterprises ₹75,000, UPI ₹12,500, cash deposit ₹35,000", "sourceRefs": ["TXN90009", "TXN90016", "TXN90023", "R3", "R4", "R5"], "homes": ["Payments: Unidentified", "Memory"]},
        {"id": "S13", "title": "Four open disputes: Coastal (temperature), Deccan (PO rate), Vardhman (no GRN), Annapurna (freight)", "sourceRefs": ["R-13", "R-07", "R-16", "R-37", "INV-113", "INV-106", "INV-116", "INV-139"], "homes": ["Replies", "Ask: open disputes", "Today: Also waiting"]},
        {"id": "S14", "title": "Annapurna wrote 'Paid.' for INV-141; no matching credit in the bank feed", "sourceRefs": ["R-39", "INV-141"], "homes": ["Replies: claimed paid, not in bank", "Ask: open disputes"]},
        {"id": "S15", "title": "Contact and channel changes: Sai Krishna new AP email, Rajdhani Mr. Verma, Nilgiri stop, Highway unsubscribe", "sourceRefs": ["R-15", "R-29", "R-22", "R-40", "R10"], "homes": ["Replies", "Customer page", "Follow-ups suppression", "Memory"]},
        {"id": "S16", "title": "Language and vagueness: 'kal tak', 'Ok', 'Noted.', 'Paying this week', auto-reply, 'along with the other one'", "sourceRefs": ["R-14", "R-27", "R-18", "R-38", "R-35", "R-02", "R6", "R8"], "homes": ["Replies: Not sure / auto-reply", "Ask", "Memory"]},
    ]


def build_meta():
    return {
        "seedVersion": "phase0-1.0",
        "builtBy": "scripts/build_seed.py",
        "scriptedNow": "2026-12-22T09:30:00+05:30",
        "scriptedDate": "2026-12-22",
        "timezone": "Asia/Kolkata",
        "currency": "INR",
        "sourceFiles": ["README.md", "invoices.csv", "bank_transactions.csv", "sample_replies.md", "playbook.json", "examples.xlsx"],
        "excludedFromMainSeed": [
            {"file": "examples.xlsx", "sheet": "Bank payments", "reason": "Alternate extract that disagrees with bank_transactions.csv (dates, narrations, amounts). See docs/data-notes.md §3."}
        ],
        "sendingWindow": {"days": ["Mon", "Tue", "Wed", "Thu", "Fri"], "start": "09:30", "end": "18:00"},
        "holidays": ["2026-12-25", "2027-01-01"],
        "followupInFlight": {"active": 5, "onTrack": 2, "awaitingApproval": 3, "paused": 25, "stopped": 2},
    }


def main():
    customers, invoices = build_customers_and_invoices()
    replies = build_replies()
    payments = build_payments()
    promises = build_promises()
    rules = build_rules()
    suggestions = build_suggestions()
    activity = build_activity()
    playbook = build_playbook()
    sequences = build_sequences()
    scenarios = build_scenarios()
    meta = build_meta()

    files = {
        "meta.json": meta,
        "customers.json": {"customers": customers},
        "invoices.json": {"invoices": invoices},
        "replies.json": {"replies": replies},
        "payments.json": {"payments": payments},
        "promises.json": {"promises": promises},
        "playbook.json": playbook,
        "rules.json": {"rules": rules, "suggestions": suggestions},
        "activity.json": {"events": activity},
        "sequences.json": sequences,
        "scenarios.json": {"scenarios": scenarios},
    }
    for name, data in files.items():
        (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {name}: {len(json.dumps(data, ensure_ascii=False))} bytes")
    print(f"customers={len(customers)} invoices={len(invoices)} replies={len(replies)} payments={len(payments)} "
          f"promises={len(promises)} rules={len(rules)} suggestions={len(suggestions)} activity={len(activity)} "
          f"scenarios={len(scenarios)}")


if __name__ == "__main__":
    main()
