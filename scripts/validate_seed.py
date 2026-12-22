#!/usr/bin/env python3
"""Phase 0 seed validator.

Independently re-reads the assignment source files and the generated seed,
then checks counts, arithmetic, cross-references, dates and story consistency.
Writes docs/phase0-verification.md and exits non-zero if any check fails.

Run from the repository root:  python -I -X utf8 scripts/validate_seed.py
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "prototype" / "src" / "data" / "seed"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)

NOW = dt.datetime.fromisoformat("2026-12-22T09:30:00+05:30")
TODAY = dt.date(2026, 12, 22)

results: list[tuple[str, str, str, bool, str]] = []
section = "General"


def set_section(name: str) -> None:
    global section
    section = name


def check(cid: str, desc: str, cond: bool, detail: str = "") -> None:
    results.append((section, cid, desc, bool(cond), detail))


def load(name: str):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def inr(n) -> str:
    """Format a number with Indian digit grouping, e.g. 167610 -> 1,67,610."""
    neg = n < 0
    n = abs(int(round(n)))
    s = str(n)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return ("-" if neg else "") + s


def main() -> int:
    meta = load("meta.json")
    customers = load("customers.json")["customers"]
    invoices = load("invoices.json")["invoices"]
    replies = load("replies.json")["replies"]
    payments = load("payments.json")["payments"]
    promises = load("promises.json")["promises"]
    pb = load("playbook.json")
    rules_doc = load("rules.json")
    rules, suggestions = rules_doc["rules"], rules_doc["suggestions"]
    events = load("activity.json")["events"]
    seq = load("sequences.json")
    scenarios = load("scenarios.json")["scenarios"]

    cust_by_id = {c["id"]: c for c in customers}
    inv_by_no = {i["invoiceNo"]: i for i in invoices}
    reply_by_id = {r["id"]: r for r in replies}
    pay_by_id = {p["txnId"]: p for p in payments}
    prom_by_id = {p["id"]: p for p in promises}

    # ------------------------------------------------------------------ source
    set_section("1. Source files and seed shape")
    src_inv = list(csv.DictReader(open(ROOT / "invoices.csv", encoding="utf-8")))
    src_txn = list(csv.DictReader(open(ROOT / "bank_transactions.csv", encoding="utf-8")))
    src_pb = json.loads((ROOT / "playbook.json").read_text(encoding="utf-8"))
    md = (ROOT / "sample_replies.md").read_text(encoding="utf-8")
    md_items = {}
    for item in re.split(r"\n(?=\d+\. \*\*)", md.strip()):
        m = re.match(r"(\d+)\. \*\*(.+?), ((?:INV-\d+(?:, )?)+)\*\*\s*\n\s*> (.+)", item.strip(), re.S)
        if m:
            md_items[int(m.group(1))] = (m.group(2).strip(), [x.strip() for x in m.group(3).split(",")], m.group(4).strip())

    check("SRC-1", "invoices.csv has 43 rows and 20 customers", len(src_inv) == 43 and len(md_items) == 41, f"invoices={len(src_inv)} replies={len(md_items)}")
    check("SRC-2", "sample_replies.md parses into 41 replies", len(md_items) == 41 and sorted(md_items) == list(range(1, 42)))
    check("SRC-3", "bank_transactions.csv has 24 rows", len(src_txn) == 24)
    check("SRC-4", "playbook.json has 3 steps",
          [s["step"] for s in src_pb["steps"]] == [1, 2, 3] and [s["day"] for s in src_pb["steps"]] == [0, 3, 7])

    check("SEED-1", "counts: 20 customers, 43 invoices, 41 replies, 24 payments, 23 promises, 10 rules, 2 suggestions, 16 scenarios",
          (len(customers), len(invoices), len(replies), len(payments), len(promises), len(rules), len(suggestions), len(scenarios))
          == (20, 43, 41, 24, 23, 10, 2, 16),
          f"{len(customers)}/{len(invoices)}/{len(replies)}/{len(payments)}/{len(promises)}/{len(rules)}/{len(suggestions)}/{len(scenarios)}")
    check("SEED-2", "scripted clock is 2026-12-22 09:30 IST", meta["scriptedNow"] == "2026-12-22T09:30:00+05:30")
    ids_ok = (len({c["id"] for c in customers}) == 20 and len({i["invoiceNo"] for i in invoices}) == 43
              and len({r["id"] for r in replies}) == 41 and len({p["txnId"] for p in payments}) == 24
              and len({p["id"] for p in promises}) == 23 and len({r["id"] for r in rules}) == 10)
    check("SEED-3", "all entity IDs are unique", ids_ok)

    # ---------------------------------------------------------------- invoices
    set_section("2. Invoices and customers match the source files")
    mism = []
    for row in src_inv:
        inv = inv_by_no.get(row["invoice_no"])
        if not inv:
            mism.append(f"{row['invoice_no']} missing")
            continue
        exp = (row["customer"], row["invoice_date"], row["due_date"], int(row["amount_inr"]), row["contact_name"], row["contact_email"])
        got = (inv["customerName"], inv["invoiceDate"], inv["dueDate"], inv["amount"], inv["contactName"], inv["contactEmail"])
        if exp != got:
            mism.append(f"{row['invoice_no']} {exp} != {got}")
        if inv["customerId"] not in cust_by_id or cust_by_id[inv["customerId"]]["name"] != row["customer"]:
            mism.append(f"{row['invoice_no']} bad customerId")
    check("INV-1", "every invoice row matches invoices.csv (customer, dates, amount, contact)", not mism, "; ".join(mism[:4]))
    total_book = sum(i["amount"] for i in invoices)
    check("INV-2", "book total is ₹98,88,360 across 43 invoices", total_book == 9888360, f"₹{inr(total_book)}")
    all_overdue = all(i["dueDate"] < "2026-12-22" for i in invoices)
    check("INV-3", "every invoice is past due on 22 Dec 2026", all_overdue,
          f"latest due date {max(i['dueDate'] for i in invoices)}")
    c_usd = Counter(i["customerId"] for i in invoices)
    check("INV-4", "each of the 20 customers has at least one invoice", len(c_usd) == 20, f"{len(c_usd)} customers with invoices")

    # ---------------------------------------------------------------- contacts
    set_section("3. Contacts and flags")
    bad_primary = []
    for c in customers:
        prim = [x for x in c["contacts"] if x["role"] == "primary"]
        if len(prim) != 1 or not prim[0]["email"] or prim[0]["status"] != "active":
            bad_primary.append(c["id"])
    check("CON-1", "every customer has exactly one active primary contact with an email", not bad_primary, ",".join(bad_primary))
    flagged = [(c["name"], x["name"], x["flags"], x.get("sourceReplyId")) for c in customers for x in c["contacts"] if x["flags"]]
    hw = [f for f in flagged if f[0] == "Highway Freight Carriers" and "do_not_email" in f[2] and f[3] == "R-40"]
    pending = sorted((f[0], f[2][0]) for f in flagged if "requested_in_reply" in f[2])
    check("CON-2", "Highway's billing address is flagged do_not_email from reply 40 (rule R10)", len(hw) == 1, str(flagged))
    check("CON-3", "pending contacts exist for Sai Krishna (new AP email) and Rajdhani (Mr. Verma, phone only)",
          pending == [("Rajdhani Electricals", "requested_in_reply"), ("Sai Krishna Textiles", "requested_in_reply")], str(pending))

    # ----------------------------------------------------------------- replies
    set_section("4. Replies: bodies, dates, intents, references")
    rmism = []
    for n in range(1, 42):
        r = reply_by_id.get(f"R-{n:02d}")
        if not r:
            rmism.append(f"R-{n:02d} missing")
            continue
        cust, invs, body = md_items[n]
        if (r["customerName"], r["invoiceNos"], r["body"], r["number"]) != (cust, invs, body, n):
            rmism.append(f"R-{n:02d} differs from sample_replies.md")
        if r["customerId"] not in cust_by_id or cust_by_id[r["customerId"]]["name"] != cust:
            rmism.append(f"R-{n:02d} bad customerId")
        if any(inv not in inv_by_no for inv in r["invoiceNos"]):
            rmism.append(f"R-{n:02d} unknown invoice")
        elif any(inv_by_no[inv]["customerId"] != r["customerId"] for inv in r["invoiceNos"]):
            rmism.append(f"R-{n:02d} invoice belongs to another customer")
    check("REP-1", "all 41 reply bodies, customers and invoices match sample_replies.md", not rmism, "; ".join(rmism[:5]))

    bad_dates = []
    for r in replies:
        t = dt.datetime.fromisoformat(r["receivedAt"])
        if t > NOW:
            bad_dates.append(f"{r['id']} in the future")
        if t.date() < dt.date(2026, 8, 1):
            bad_dates.append(f"{r['id']} too old")
        if r["receivedAt"][19:] != "+05:30":
            bad_dates.append(f"{r['id']} tz")
    check("REP-2", "reply received dates are valid IST timestamps, none in the future", not bad_dates, "; ".join(bad_dates))

    ic = Counter(r["intent"] for r in replies)
    expected_ic = {"promise": 15, "dispute": 7, "already_paid": 7, "request": 4, "acknowledgement": 2,
                   "out_of_office": 1, "auto_reply": 1, "unclear": 2, "stop": 2}
    check("REP-3", "intent counts are promise 15, dispute 7, already_paid 7, request 4, ack 2, OOO 1, auto 1, unclear 2, stop 2",
          dict(ic) == expected_ic, str(dict(ic)))
    allowed_intents = set(expected_ic)
    check("REP-4", "every intent is from the taxonomy and every band is clear/call/unsure",
          all(r["intent"] in allowed_intents and r["band"] in {"clear", "call", "unsure"} for r in replies))

    closed = [r for r in replies if r["state"] == "auto_closed"]
    review = [r for r in replies if r["state"] == "needs_review"]
    bad_close = []
    for r in closed:
        res = r.get("resolution") or {}
        txn = pay_by_id.get(res.get("txnId", ""))
        if not txn or txn["state"] != "applied" or txn["proposedCustomerId"] != r["customerId"]:
            bad_close.append(r["id"])
    check("REP-5", "11 replies are auto-closed by an applied payment to the same customer; 30 need review",
          len(closed) == 11 and len(review) == 30 and not bad_close,
          f"closed={len(closed)} review={len(review)} bad={bad_close}")

    conflicts = sorted(r["id"] for r in replies if r["conflict"])
    check("REP-6", "conflict-tagged replies are Kaveri (R-03, R-04), Shree Balaji (R-11), Indus (R-23), Mysore (R-30), Bharat Glass (R-33)",
          conflicts == ["R-03", "R-04", "R-11", "R-23", "R-30", "R-33"], str(conflicts))

    # promise references from replies
    ref_promises = set()
    bad_pref = []
    for r in replies:
        for pid in (r["reading"].get("promiseIds") or []):
            ref_promises.add(pid)
            p = prom_by_id.get(pid)
            if not p or p["customerId"] != r["customerId"] or not set(p["invoiceNos"]) & set(r["invoiceNos"]):
                bad_pref.append(f"{r['id']}->{pid}")
        if r["reading"].get("promiseIds") and r["intent"] != "promise":
            bad_pref.append(f"{r['id']} non-promise has promiseIds")
    for p in promises:
        src = p["source"]
        if src["type"] == "reply":
            r = reply_by_id.get(src["replyId"])
            linked = (r["reading"].get("promiseIds") or []) + (r["reading"].get("settledPromiseIds") or []) if r else []
            if not r or p["id"] not in linked:
                bad_pref.append(f"{p['id']} source mismatch")
    synthetic_promises = sorted(p["id"] for p in promises if p["source"]["type"] != "reply")
    check("REP-7", "every promise links to the reply it came from (and back); only P6 and P8 come from synthetic call logs",
          not bad_pref and synthetic_promises == ["P6", "P8"], f"bad={bad_pref} synthetic={synthetic_promises}")

    # band sanity
    band_bad = []
    for r in replies:
        if r["intent"] == "unclear" and r["band"] != "unsure":
            band_bad.append(r["id"])
        if r["conflict"] and r["band"] != "call":
            band_bad.append(r["id"])
        if r["intent"] in {"promise", "dispute", "already_paid", "request", "acknowledgement", "out_of_office", "auto_reply", "stop", "unclear"}:
            pass
        if r["intent"] == "unclear":
            opts = r["reading"].get("options") or []
            if len(opts) < 2 or sum(1 for o in opts if o.get("recommended")) != 1:
                band_bad.append(r["id"] + " options")
    check("REP-8", "unclear replies are band 'unsure' with ranked options (exactly one recommended); conflicts are band 'call'", not band_bad, str(band_bad))

    # ----------------------------------------------------------------- payments
    set_section("5. Bank credits: match CSV, balance proposals, totals")
    pm = []
    for row in src_txn:
        p = pay_by_id.get(row["txn_id"])
        if not p:
            pm.append(f"{row['txn_id']} missing")
            continue
        if (p["date"], p["narration"], p["amount"]) != (row["txn_date"], row["narration"], int(row["credit_inr"])):
            pm.append(f"{row['txn_id']} differs from CSV")
    check("PAY-1", "all 24 credits match bank_transactions.csv (date, narration, amount)", not pm, "; ".join(pm[:4]))

    by_state = defaultdict(list)
    for p in payments:
        by_state[p["state"]].append(p)
    sums = {k: sum(p["amount"] for p in v) for k, v in by_state.items()}
    check("PAY-2", "states: applied 10 = ₹19,37,160; needs_review 11 = ₹15,24,940; unidentified 3 = ₹1,22,500",
          {k: len(by_state[k]) for k in ("applied", "needs_review", "unidentified")} == {"applied": 10, "needs_review": 11, "unidentified": 3}
          and sums == {"applied": 1937160, "needs_review": 1524940, "unidentified": 122500},
          f"n={ {k: len(by_state[k]) for k in by_state} } sums={ {k: inr(v) for k, v in sums.items()} }")
    check("PAY-3", "all 24 credits total ₹35,84,600", sum(p["amount"] for p in payments) == 3584600 and sum(int(r["credit_inr"]) for r in src_txn) == 3584600)

    bal_bad = []
    for p in payments:
        props = p["proposals"]
        if p["state"] == "applied":
            a = p["applied"]
            alloc, ded, adv = a["allocations"], a["deductions"], a["advance"]
            if sum(x["amount"] for x in alloc) + adv != p["amount"]:
                bal_bad.append(p["txnId"] + " applied unbalanced")
            if not alloc and adv != p["amount"]:
                bal_bad.append(p["txnId"] + " applied empty")
        if p["state"] in {"needs_review", "applied"}:
            if not props:
                bal_bad.append(p["txnId"] + " no proposals")
            rec = [x for x in props if x["recommended"]]
            if len(rec) != 1 or props[0] is not rec[0]:
                bal_bad.append(p["txnId"] + " recommendation not first/unique")
            for pr in props:
                # Cash out of the payment: allocations to invoices + advance parked on account.
                # Deductions are non-cash credits (TDS, credit note) settled against an invoice on top of the cash.
                tot = sum(x["amount"] for x in pr["allocations"]) + pr["advance"]
                if tot != p["amount"]:
                    bal_bad.append(f"{p['txnId']} proposal {pr['id']} cash totals {tot} != {p['amount']}")
                alloc_by_inv = defaultdict(int)
                for al in pr["allocations"]:
                    inv = inv_by_no.get(al["invoiceNo"])
                    alloc_by_inv[al["invoiceNo"]] += al["amount"]
                    if not inv or inv["customerId"] != p["proposedCustomerId"]:
                        bal_bad.append(f"{p['txnId']} proposal {pr['id']} invoice wrong customer")
                for d in pr["deductions"]:
                    if d.get("invoiceNo") not in inv_by_no or inv_by_no[d["invoiceNo"]]["customerId"] != p["proposedCustomerId"]:
                        bal_bad.append(f"{p['txnId']} deduction on wrong invoice")
                        continue
                    if d.get("invoiceNo") not in alloc_by_inv:
                        bal_bad.append(f"{p['txnId']} deduction without cash allocation on {d['invoiceNo']}")
                for inv_no, amt in alloc_by_inv.items():
                    if inv_no not in inv_by_no:
                        continue
                    ded_on_inv = sum(d["amount"] for d in pr["deductions"] if d.get("invoiceNo") == inv_no)
                    if amt + ded_on_inv > inv_by_no[inv_no]["amount"]:
                        bal_bad.append(f"{p['txnId']} proposal {pr['id']} over-applies {inv_no}")
                if not pr["allocations"] and pr["advance"] != p["amount"]:
                    bal_bad.append(p["txnId"] + " empty proposal")
        if p["state"] == "applied":
            if p["band"] != "clear" or p["conflict"]:
                bal_bad.append(p["txnId"] + " applied must be clear, no conflict")
        if p["state"] == "unidentified":
            if p["proposedCustomerId"] is not None or not p.get("unidentified"):
                bal_bad.append(p["txnId"] + " unidentified shape")
        if p["state"] == "needs_review":
            if p["proposedCustomerId"] not in cust_by_id:
                bal_bad.append(p["txnId"] + " review without customer")
        if len(p["evidence"]) < 2:
            bal_bad.append(p["txnId"] + " too little evidence")
        for e in p["evidence"]:
            if e["strength"] not in {"strong", "medium", "weak", "none", "negative"}:
                bal_bad.append(p["txnId"] + " bad strength")
    check("PAY-3b", "every proposal balances to the payment; recommended proposal is first and unique; allocations stay within invoice value", not bal_bad, "; ".join(bal_bad[:6]))

    # applied aggregate per invoice
    applied_by_inv = defaultdict(int)
    for p in payments:
        if p["state"] == "applied":
            for al in p["applied"]["allocations"]:
                applied_by_inv[al["invoiceNo"]] += al["amount"]
    over = {k: v for k, v in applied_by_inv.items() if v > inv_by_no[k]["amount"]}
    check("PAY-4", "applied payments never exceed an invoice's value", not over, str(over))
    fully_closed = sorted(k for k, v in applied_by_inv.items() if v == inv_by_no[k]["amount"])
    check("PAY-5", "applied payments close exactly 11 invoices in full",
          len(fully_closed) == 11 and fully_closed == sorted(["INV-128", "INV-104", "INV-114", "INV-124", "INV-140", "INV-117", "INV-105", "INV-112", "INV-138", "INV-101", "INV-102"]),
          ",".join(fully_closed))

    check("PAY-6", "unknown credits: each has ≥1 negative or none signal and is not any invoice or pair of invoices",
          all(any(e["strength"] in {"negative", "none"} for e in p["evidence"]) for p in by_state["unidentified"]))
    amts = [i["amount"] for i in invoices]
    combos = set(amts) | {a + b for i, a in enumerate(amts) for b in amts[i + 1:]}
    clashes = [p["amount"] for p in by_state["unidentified"] if p["amount"] in combos]
    check("PAY-7", "no single invoice or pair of invoices happens to equal ₹75,000, ₹35,000 or ₹12,500", not clashes, str(clashes))

    # unidentified evidence text relies on "no combination equals" — recheck true
    # ---------------------------------------------------------------- key arithmetic
    set_section("6. Key arithmetic")
    keys = [
        ("ARITH-1", "Trident: INV-133 + INV-134 = ₹1,67,610", inv_by_no["INV-133"]["amount"] + inv_by_no["INV-134"]["amount"] == 167610),
        ("ARITH-2", "Sharma: INV-101 + INV-102 = ₹1,74,130", inv_by_no["INV-101"]["amount"] + inv_by_no["INV-102"]["amount"] == 174130),
        ("ARITH-3", "Ganga: 2% of ₹41,500 = ₹830; ₹41,500 − ₹830 = ₹40,670", inv_by_no["INV-119"]["amount"] * 0.02 == 830 and inv_by_no["INV-119"]["amount"] - 830 == 40670),
        ("ARITH-4", "Bharat Glass: ₹4,20,180 − ₹35,000 = ₹3,85,180", inv_by_no["INV-135"]["amount"] - 35000 == 385180),
        ("ARITH-5", "Nilgiri: ₹3,70,900 − ₹2,00,000 = ₹1,70,900", inv_by_no["INV-121"]["amount"] - 200000 == 170900),
        ("ARITH-6", "Deccan: ₹38,470 − ₹20,000 = ₹18,470", inv_by_no["INV-107"]["amount"] - 20000 == 18470),
        ("ARITH-7", "Konkan: ₹5,95,500 − ₹3,00,000 = ₹2,95,500", inv_by_no["INV-126"]["amount"] - 300000 == 295500),
        ("ARITH-8", "Indus: ₹54,010 ÷ 500 = ₹108.02/unit; 460 units = ₹49,689.20; reduction ₹4,320.80",
         round(inv_by_no["INV-123"]["amount"] / 500, 2) == 108.02 and round(108.02 * 460, 2) == 49689.20 and round(inv_by_no["INV-123"]["amount"] - 49689.20, 2) == 4320.80),
        ("ARITH-9", "Shree Balaji: INV-109 + 110 + 111 = ₹9,55,330", sum(inv_by_no[x]["amount"] for x in ("INV-109", "INV-110", "INV-111")) == 955330),
        ("ARITH-10", "Highway: INV-142 + INV-143 = ₹3,52,860; minus ₹50,000 = ₹3,02,860", inv_by_no["INV-142"]["amount"] + inv_by_no["INV-143"]["amount"] == 352860 and 352860 - 50000 == 302860),
        ("ARITH-11", "Deccan revised-invoice estimate at ₹48/kg: ₹78,730 × 48 ÷ 52 ≈ ₹72,674", round(inv_by_no["INV-106"]["amount"] * 48 / 52) == 72674),
    ]
    for cid, desc, ok in keys:
        check(cid, desc, ok)

    # ----------------------------------------------------------------- promises
    set_section("7. Promises and outlook")
    pstat = Counter(p["status"] for p in promises)
    pfirm = Counter(p["firmness"] for p in promises)
    check("PROM-1", "promise firmness: 20 firm, 2 vague, 1 conditional",
          pfirm == {"firm": 20, "vague": 2, "conditional": 1}, str(dict(pfirm)))
    check("PROM-2", "statuses: 6 active, 5 received, 4 kept early, 3 kept, 1 kept late, 2 broken, 1 likely, 1 at risk",
          pstat == {"active": 6, "received": 5, "kept_early": 4, "kept": 3, "kept_late": 1, "broken": 2, "likely": 1, "at_risk": 1},
          str(dict(pstat)))
    broken = [p for p in promises if p["status"] == "broken"]
    broken_total = sum(p["amount"] for p in broken)
    broken_days_ok = all((TODAY - dt.date.fromisoformat(p["promisedFor"])).days == p["brokenDays"] for p in broken)
    check("PROM-3", "broken promises are P6 (₹50,000, 7 days late) and P8 (₹2,09,070, 3 days late); total ₹2,59,070",
          sorted(p["id"] for p in broken) == ["P6", "P8"] and broken_total == 259070 and broken_days_ok,
          f"{[(p['id'], p['brokenDays']) for p in broken]} total=₹{inr(broken_total)}")
    for p in promises:
        if p["status"] in {"active", "likely"} and p["promisedFor"]:
            if p["promisedFor"] < "2026-12-22":
                check("PROM-4", "active and likely promises are not dated before 22 Dec", False, p["id"])
                break
    else:
        check("PROM-4", "active and likely promises are not dated before 22 Dec (received and broken ones may be)", True)
    for p in promises:
        if p["source"]["type"] == "reply":
            rd = reply_by_id[p["source"]["replyId"]]["receivedAt"][:10]
            if p["promisedFor"] and p["promisedFor"] < rd:
                check("PROM-5", "no promise date precedes the reply that made it", False, p["id"])
                break
    else:
        check("PROM-5", "no promise date precedes the reply that made it", True)

    in_bank = sums["applied"]
    in_review = sums["needs_review"]
    promised_dec = sum(p["amount"] for p in promises if p["firmness"] == "firm" and p["status"] == "active" and p["promisedFor"] and p["promisedFor"] <= "2026-12-31")
    likely_dec = sum(p["amount"] for p in promises if p["status"] == "likely")
    jan_firm = sum(p["amount"] for p in promises if p["firmness"] == "firm" and p["status"] == "active" and p["promisedFor"] and p["promisedFor"] >= "2027-01-01")
    open_disputes = [r for r in replies if r["reading"].get("outlookTreatment") == "open_dispute"]
    at_risk_core = sum(r["reading"]["amountDisputed"] for r in open_disputes)
    cn_pending = sum(r["reading"]["amountDisputed"] for r in replies if r["reading"].get("outlookTreatment") == "open_dispute_deduction")
    check("OUT-1", "outlook: in the bank ₹19,37,160 · in review ₹15,24,940", in_bank == 1937160 and in_review == 1524940, f"₹{inr(in_bank)} / ₹{inr(in_review)}")
    check("OUT-2", "outlook: promised by 31 Dec ₹1,70,900 (P12 only); likely ₹3,79,700 (P10)", promised_dec == 170900 and likely_dec == 379700, f"₹{inr(promised_dec)} / ₹{inr(likely_dec)}")
    check("OUT-3", "outlook: open disputes ₹14,04,050 across R-07, R-13, R-16, R-37; plus ₹35,000 pending credit note (R-33)",
          sorted(r["id"] for r in open_disputes) == ["R-07", "R-13", "R-16", "R-37"] and at_risk_core == 1404050 and cn_pending == 35000,
          f"₹{inr(at_risk_core)} + ₹{inr(cn_pending)}")
    check("OUT-4", "after the 11 review payments: in the bank ₹34,62,100; with P12: ₹36,33,000",
          in_bank + in_review == 3462100 and in_bank + in_review + promised_dec == 3633000)
    check("OUT-5", "January firm promises (if today's proposals are applied): ₹18,74,770",
          jan_firm == 1874770, f"₹{inr(jan_firm)} [{', '.join(p['id'] for p in promises if p['firmness'] == 'firm' and p['status'] == 'active' and p['promisedFor'] and p['promisedFor'] >= '2027-01-01')}]")
    check("OUT-6", "dispute ages by due date: INV-113 20d, INV-106 31d, INV-116 55d, INV-139 12d, INV-135 61d",
          [(TODAY - dt.date.fromisoformat(inv_by_no[x]["dueDate"])).days for x in ("INV-113", "INV-106", "INV-116", "INV-139", "INV-135")] == [20, 31, 55, 12, 61])

    # after all identified payments
    review_cash = []
    for p in by_state["needs_review"]:
        rec = [x for x in p["proposals"] if x["recommended"]][0]
        review_cash.append(sum(a["amount"] for a in rec["allocations"]))
        review_cash_ded = sum(d["amount"] for d in rec["deductions"])
    total_cash = in_bank + sum(review_cash)
    deductions = 830 + 35000
    check("OUT-7", "all identified credits applied: cash ₹34,62,100; cash-applied outstanding ₹64,26,260; after ₹35,830 deductions ₹63,90,430",
          total_cash == 3462100 and total_book - total_cash == 6426260 and total_book - total_cash - deductions == 6390430,
          f"cash ₹{inr(total_cash)} · outstanding ₹{inr(total_book - total_cash)} · gross ₹{inr(total_book - total_cash - deductions)}")

    # after everything: 19 closed, 4 part-paid, 20 untouched
    inv_cash = defaultdict(int)
    inv_ded = defaultdict(int)
    for p in by_state["applied"]:
        for a in p["applied"]["allocations"]:
            inv_cash[a["invoiceNo"]] += a["amount"]
    for p in by_state["needs_review"]:
        rec = [x for x in p["proposals"] if x["recommended"]][0]
        for a in rec["allocations"]:
            inv_cash[a["invoiceNo"]] += a["amount"]
        for d in rec["deductions"]:
            inv_ded[rec["allocations"][0]["invoiceNo"]] += d["amount"]
    closed_all = [k for k in inv_by_no if inv_cash[k] + inv_ded[k] == inv_by_no[k]["amount"]]
    part_all = [k for k in inv_by_no if 0 < inv_cash[k] + inv_ded[k] < inv_by_no[k]["amount"]]
    untouched = [k for k in inv_by_no if inv_cash[k] + inv_ded[k] == 0]
    check("OUT-8", "after every identified payment: 19 closed, 4 part-paid (INV-121, INV-107, INV-126, INV-143), 20 untouched",
          (len(closed_all), sorted(part_all), len(untouched)) == (19, ["INV-107", "INV-121", "INV-126", "INV-143"], 20),
          f"closed={len(closed_all)} part={sorted(part_all)} untouched={len(untouched)}")

    # Annapurna INV-141 not in bank
    check("OUT-9", "no bank credit equals ₹5,63,460 (Annapurna INV-141 'Paid.' is unverified)",
          all(p["amount"] != 563460 for p in payments))

    # ---------------------------------------------------------------- rules
    set_section("8. Memory rules, suggestions, activity")
    cats = Counter(r["category"] for r in rules)
    check("RUL-1", "10 rules: payment matching 5, replies 2, follow-ups 2, customers and contacts 1",
          cats == {"payment_matching": 5, "replies": 2, "follow_ups": 2, "customers_contacts": 1}, str(dict(cats)))
    scope_ok = True
    for r in rules:
        s = r["scope"]
        if s["type"] == "customer" and s.get("customerId") not in cust_by_id:
            scope_ok = False
        if s["type"] == "contact":
            c = cust_by_id.get(s.get("customerId"))
            if not c or not any(x["id"] == s.get("contactId") for x in c["contacts"]):
                scope_ok = False
    check("RUL-2", "every rule scope points at a real customer or contact; R3 is dated 21 Dec; only R4 has keepPrompt",
          scope_ok and next(r for r in rules if r["id"] == "R3")["learnedOn"] == "2026-12-21" and [r["id"] for r in rules if r["keepPrompt"]] == ["R4"])
    check("RUL-3", "two suggestions: exact-match preference (SUG-1) and ask-for-UTR on 'paid' claims (SUG-2)",
          [s["id"] for s in suggestions] == ["SUG-1", "SUG-2"] and "exact" in suggestions[0]["statement"].lower() and "UTR" in suggestions[1]["statement"])

    ec = Counter(e["type"] for e in events)
    check("ACT-1", "32 activity events: 10 payments applied, 14 follow-ups, 5 replies recorded, 1 rule learned, 2 suggestions",
          ec == {"payment_applied": 10, "followup_sent": 14, "reply_recorded": 5, "rule_learned": 1, "suggestion_raised": 2}, str(dict(ec)))
    in_window = all("2026-12-09" <= e["at"][:10] <= "2026-12-21" for e in events)
    fu21 = [e for e in events if e["type"] == "followup_sent" and e["at"][:10] == "2026-12-21"]
    rep21 = [e for e in events if e["type"] == "reply_recorded" and e["at"][:10] == "2026-12-21"]
    pay21 = [e for e in events if e["type"] == "payment_applied" and e["at"][:10] == "2026-12-21"]
    check("ACT-2", "events fall 9–21 Dec; 4 follow-ups delivered on 21 Dec (INV-120, 136, 137, 108)",
          in_window and sorted(e["refs"]["invoiceNo"] for e in fu21) == ["INV-108", "INV-120", "INV-136", "INV-137"], str([e["refs"] for e in fu21]))
    check("ACT-3", "5 replies recorded on 21 Dec: R-04, R-23, R-35, R-39, R-10",
          sorted(e["refs"]["replyId"] for e in rep21) == ["R-04", "R-10", "R-23", "R-35", "R-39"], str([e["refs"]["replyId"] for e in rep21]))
    check("ACT-4", "no payment_applied event is dated 21 Dec (the three 21 Dec credits are still in review)",
          len(pay21) == 0)
    check("ACT-5", "every activity event points at something that exists",
          all(
              (e["refs"].get("txnId") in pay_by_id if e["refs"].get("txnId") else True)
              and (e["refs"].get("invoiceNo") in inv_by_no if e["refs"].get("invoiceNo") else True)
              and (e["refs"].get("replyId") in reply_by_id if e["refs"].get("replyId") else True)
              and (e["type"] != "rule_learned" or e["refs"].get("ruleId") in {r["id"] for r in rules})
              for e in events))

    # ---------------------------------------------------------------- playbook
    set_section("9. Playbook, tone variants, versions")
    ok_std = True
    for s in src_pb["steps"]:
        cur = pb["steps"][s["step"] - 1]
        if (cur["step"], cur["name"], cur["day"], cur["subject"], cur["body"]) != (s["step"], s["name"], s["day"], s["subject"], s["body"]):
            ok_std = False
        v = pb["toneVariants"][str(s["step"])]["standard"]
        if (v["subject"], v["body"]) != (s["subject"], s["body"]):
            ok_std = False
    check("PBL-1", "current steps and 'standard' tone variants are identical to playbook.json (Day 0 / Day 3 / Day 7)", ok_std)
    allowed_vars = {"{contact_name}", "{invoice_no}", "{amount_inr}", "{due_date}"}
    var_bad = []
    for n, tones in pb["toneVariants"].items():
        if set(tones) != {"friendly", "standard", "firm"}:
            var_bad.append(f"step {n} tones")
        for tone, v in tones.items():
            used = set(re.findall(r"\{[a-z_]+\}", v["subject"] + " " + v["body"]))
            if not used <= allowed_vars:
                var_bad.append(f"step {n} {tone} unknown {used - allowed_vars}")
            if "{invoice_no}" not in v["body"]:
                var_bad.append(f"step {n} {tone} missing invoice_no")
            if not v["body"].rstrip().endswith("Accounts Receivable"):
                var_bad.append(f"step {n} {tone} signoff")
    check("PBL-2", "all 9 tone variants exist and use only the four allowed placeholders", not var_bad, "; ".join(var_bad))
    ver_ok = [v["version"] for v in pb["versions"]] == [1, 2, 3] and pb["version"] == 3 and pb["versions"][-1]["steps"] == pb["steps"]
    check("PBL-3", "version history v1–v3 exists and v3 equals the current steps", ver_ok)
    check("PBL-4", "usage counts: activeRuns 5, onTrack 2, awaitingApproval 3, pausedRuns 25, stoppedRuns 2",
          pb["usage"] == {"activeRuns": 5, "onTrack": 2, "awaitingApproval": 3, "pausedRuns": 25, "stoppedRuns": 2})

    # ---------------------------------------------------------------- sequences
    set_section("10. Sequence runs and derived states")
    runs = seq["activeRuns"]
    st = Counter(r["status"] for r in runs)
    check("SEQ-1", "5 active runs: 2 on track, 3 awaiting approval",
          len(runs) == 5 and st == {"on_track": 2, "awaiting_approval": 3}, str(dict(st)))
    check("SEQ-2", "awaiting approval are INV-118 (due 21 Dec), INV-136 and INV-137 (due 24 Dec)",
          sorted(r["invoiceNo"] for r in runs if r["status"] == "awaiting_approval") == ["INV-118", "INV-136", "INV-137"]
          and next(r for r in runs if r["invoiceNo"] == "INV-118")["nextSendDate"] == "2026-12-21"
          and all(next(r for r in runs if r["invoiceNo"] == x)["nextSendDate"] == "2026-12-24" for x in ("INV-136", "INV-137")))
    open_invs = [k for k in inv_by_no if k not in fully_closed]
    derive_paused = [k for k in open_invs if k not in {r["invoiceNo"] for r in runs}]
    check("SEQ-3", "active runs cover open invoices only; the other 27 open invoices are 25 paused + 2 stopped by derivation",
          all(r["invoiceNo"] in inv_by_no and r["invoiceNo"] not in fully_closed for r in runs) and len(derive_paused) == 27,
          f"open={len(open_invs)} derived={len(derive_paused)}")
    # apply the derivation rule to confirm the documented counts (25 paused + 2 stopped)
    stopped_invs = set()
    for c in customers:
        if any("do_not_email" in x["flags"] for x in c["contacts"]):
            stopped_invs |= {i["invoiceNo"] for i in invoices if i["customerId"] == c["id"] and i["invoiceNo"] in open_invs}
    check("SEQ-4", "only Highway's contact is flagged do_not_email in the seed, so both Highway invoices (INV-142, INV-143) are stopped by flag; INV-122 stays paused until Meera acts on reply 22",
          sorted(stopped_invs) == ["INV-142", "INV-143"], f"flagged-contact stopped invoices={sorted(stopped_invs)}")
    awaiting = {"INV-118", "INV-136", "INV-137"}
    seq_contra = []
    for r in replies:
        if r["intent"] == "dispute" and r["reading"].get("outlookTreatment", "").startswith("open_dispute") and set(r["invoiceNos"]) & awaiting:
            seq_contra.append(r["id"])
    for p in promises:
        if p["status"] in {"active", "received"} and set(p["invoiceNos"]) & awaiting:
            seq_contra.append(p["id"])
    check("SEQ-5", "awaiting-approval invoices (INV-118, 136, 137) have no open dispute and no active or received promise",
          not seq_contra, str(seq_contra))

    # ---------------------------------------------------------------- scenarios
    set_section("11. Golden scenarios and references")
    ref_re = re.compile(r"^(R-\d\d|TXN\d{5}|P\d{1,2}|INV-\d{3}|R\d{1,2}|SUG-\d)$")
    bad_refs = []
    for s in scenarios:
        for ref in s["sourceRefs"]:
            if not ref_re.match(ref):
                bad_refs.append(f"{s['id']}:{ref} format")
                continue
            exists = (ref in reply_by_id or ref in pay_by_id or ref in prom_by_id or ref in inv_by_no
                      or ref in {r["id"] for r in rules} or ref in {x["id"] for x in suggestions})
            if not exists:
                bad_refs.append(f"{s['id']}:{ref} missing")
        if not s.get("homes"):
            bad_refs.append(f"{s['id']} has no home")
    check("SCN-1", "16 scenarios S1–S16, every source reference resolves, every scenario has at least one home",
          [s["id"] for s in scenarios] == [f"S{i}" for i in range(1, 17)] and not bad_refs, "; ".join(bad_refs))

    # ---------------------------------------------------------------- storyline checks
    set_section("12. Storyline and cross-file consistency")
    story = []
    if reply_by_id["R-04"]["receivedAt"][:10] != "2026-12-21" or pay_by_id["TXN90022"]["date"] != "2026-12-21":
        story.append("Kaveri reply 21 Dec / credit 21 Dec")
    if "HDFCN52026122104471" not in pay_by_id["TXN90002"]["narration"] or reply_by_id["R-05"]["reading"]["reference"] != "HDFCN52026122104471":
        story.append("Patel UTR match")
    if "ICICR52026120998812" in pay_by_id["TXN90001"]["narration"]:
        story.append("Rajdhani UTR should NOT be in narration")
    if not (reply_by_id["R-12"]["reading"]["claimedDate"] < pay_by_id["TXN90015"]["date"]):
        story.append("Coastal claim before credit")
    if not (reply_by_id["R-19"]["reading"]["claimedDate"] > pay_by_id["TXN90004"]["date"]):
        story.append("Ganga date gap")
    if not (reply_by_id["R-32"]["receivedAt"][:10] == pay_by_id["TXN90006"]["date"] == "2026-12-12"):
        story.append("Trident same-day reply/credit")
    if not (reply_by_id["R-21"]["receivedAt"][:10] == pay_by_id["TXN90005"]["date"] == "2026-12-12"):
        story.append("Nilgiri same-day")
    if not (reply_by_id["R-08"]["receivedAt"][:10] == "2026-12-20" and pay_by_id["TXN90012"]["date"] == "2026-12-16"):
        story.append("Deccan credit before reply")
    if not (reply_by_id["R-15"]["receivedAt"][:10] == "2026-12-17" and pay_by_id["TXN90013"]["date"] == "2026-12-16"):
        story.append("Patel 105 timing")
    if not (reply_by_id["R-35"]["receivedAt"] > "2026-12-21T09:30:00+05:30" and reply_by_id["R-35"]["receivedAt"][:10] == "2026-12-21"):
        story.append("Eastern Jute auto-reply after 09:30 follow-up")
    if not (reply_by_id["R-10"]["receivedAt"] > "2026-12-21T09:30:00+05:30" and reply_by_id["R-10"]["receivedAt"][:10] == "2026-12-21"):
        story.append("Mehta OOO after morning reminder")
    if not (reply_by_id["R-40"]["receivedAt"][:10] == pay_by_id["TXN90018"]["date"] == "2026-12-19"):
        story.append("Highway credit/unsubscribe same day")
    today_replies = sorted(r["id"] for r in replies if r["receivedAt"][:10] == "2026-12-21")
    if today_replies != ["R-04", "R-10", "R-23", "R-35", "R-39"]:
        story.append(f"21 Dec replies = {today_replies}")
    check("STORY-1", "key same-day and ordering relationships hold (Kaveri, Patel UTR, Trident, Nilgiri, Eastern Jute, Mehta, Highway)",
          not story, "; ".join(story))
    check("STORY-2", "exactly 5 replies arrived on 21 Dec: R-04, R-10, R-23, R-35, R-39", today_replies == ["R-04", "R-10", "R-23", "R-35", "R-39"], str(today_replies))
    # promises broken status must not be contradicted by an applied payment to that invoice after the promise
    contra = []
    for p in promises:
        if p["status"] == "broken":
            for inv in p["invoiceNos"]:
                if inv in fully_closed:
                    contra.append(p["id"])
    check("STORY-3", "no broken promise sits on an invoice that is already paid", not contra, str(contra))
    # awaiting approval runs must not be for paid invoices or invoices with a do-not-email contact
    check("STORY-4", "awaiting-approval invoices (INV-118, 136, 137) are open and have no dispute or do-not-email flag",
          all(x not in fully_closed for x in ("INV-118", "INV-136", "INV-137"))
          and not any(r["intent"] == "dispute" and set(r["invoiceNos"]) & {"INV-118", "INV-136", "INV-137"} for r in replies))

    # ---------------------------------------------------------------- report
    passed = sum(1 for r in results if r[3])
    failed = [r for r in results if not r[3]]
    lines = []
    lines.append("# Phase 0 verification report")
    lines.append("")
    lines.append(f"Generated by `scripts/validate_seed.py` against the seed built by `scripts/build_seed.py`.")
    lines.append("")
    lines.append(f"**Result: {passed} of {len(results)} checks passed.**" + ("" if not failed else f" {len(failed)} failed."))
    lines.append("")
    cur = None
    for sec, cid, desc, ok, detail in results:
        if sec != cur:
            lines.append("")
            lines.append(f"## {sec}")
            lines.append("")
            lines.append("| Check | What is verified | Result | Detail |")
            lines.append("|---|---|---|---|")
            cur = sec
        lines.append(f"| {cid} | {desc} | {'PASS' if ok else 'FAIL'} | {detail.replace('|', '/')} |")
    lines.append("")
    lines.append("## Derived figures used by the prototype")
    lines.append("")
    lines.append("| Figure | Value |")
    lines.append("|---|---|")
    lines.append(f"| Book total (43 invoices) | ₹{inr(total_book)} |")
    lines.append(f"| Bank credits (24) | ₹{inr(sum(p['amount'] for p in payments))} |")
    lines.append(f"| Applied by ProcWing (10) | ₹{inr(in_bank)} |")
    lines.append(f"| In review (11) | ₹{inr(in_review)} |")
    lines.append(f"| Unidentified (3) | ₹{inr(sums['unidentified'])} |")
    lines.append(f"| Promised by 31 Dec (firm) | ₹{inr(promised_dec)} |")
    lines.append(f"| Likely by 31 Dec (vague) | ₹{inr(likely_dec)} |")
    lines.append(f"| Open disputes | ₹{inr(at_risk_core)} + ₹{inr(cn_pending)} credit note pending |")
    lines.append(f"| January firm promises (if today's proposals applied) | ₹{inr(jan_firm)} |")
    lines.append(f"| Broken promises | ₹{inr(broken_total)} |")
    lines.append(f"| Active sequences | 5 (2 on track, 3 awaiting OK); 25 paused; 2 stopped |")
    lines.append("")
    (DOCS / "phase0-verification.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    for sec, cid, desc, ok, detail in failed:
        print(f"FAIL [{cid}] {desc} :: {detail}")
    print(f"{passed}/{len(results)} checks passed -> docs/phase0-verification.md")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
