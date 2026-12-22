#!/usr/bin/env python3
"""Cross-checks the tables in docs/data-notes.md against the generated seed.

Catches transcription drift between the documentation and the JSON the
prototype actually loads. Run after build_seed.py or after editing data-notes:

    python -I -X utf8 scripts/check_docs_consistency.py
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "prototype" / "src" / "data" / "seed"
DOC = ROOT / "docs" / "data-notes.md"


def load(name: str):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def inr(n: int) -> str:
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
    return "₹" + s


def main() -> int:
    text = DOC.read_text(encoding="utf-8")
    lines = text.split("\n")
    replies = load("replies.json")["replies"]
    payments = load("payments.json")["payments"]
    promises = load("promises.json")["promises"]
    rules = load("rules.json")["rules"]
    customers = {c["id"]: c["name"] for c in load("customers.json")["customers"]}

    issues: list[str] = []

    # ---- reply table ------------------------------------------------------
    reply_re = re.compile(r"^\| (\d+) \| (R-\d\d) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| (.+) \|$")
    rrows = {}
    for l in lines:
        m = reply_re.match(l)
        if m:
            rrows[m.group(2)] = m.groups()
    label_map = {
        "promise": "Promise", "dispute": "Dispute", "already_paid": "Already paid", "request": "Request",
        "acknowledgement": "Acknowledgement", "out_of_office": "Out of office", "auto_reply": "Auto-reply",
        "unclear": "Unclear", "stop": "Stop",
    }
    for r in replies:
        row = rrows.get(r["id"])
        if not row:
            issues.append(f"replies: {r['id']} missing from data-notes")
            continue
        num, _, cust, invs, date, intent, rest = row
        d = dt.date.fromisoformat(r["receivedAt"][:10])
        exp_invs = ", ".join(x.replace("INV-", "") for x in r["invoiceNos"])
        invs_norm = re.sub(r"INV-(\d+)", r"\1", invs.strip())
        parts = [x.strip() for x in intent.strip().split("·")]
        doc_label = parts[0]
        doc_band = (parts[1].replace("†", "").strip() if len(parts) > 1 else "")
        if int(num) != r["number"]:
            issues.append(f"replies: {r['id']} number")
        if cust.strip() != r["customerName"]:
            issues.append(f"replies: {r['id']} customer '{cust.strip()}' != {r['customerName']}")
        if invs_norm != exp_invs:
            issues.append(f"replies: {r['id']} invoices '{invs.strip()}' != '{exp_invs}'")
        if date.strip() != f"{d.day} {d.strftime('%b')}":
            issues.append(f"replies: {r['id']} date '{date.strip()}' != {d.day} {d.strftime('%b')}")
        if not doc_label.startswith(label_map[r["intent"]]):
            issues.append(f"replies: {r['id']} intent '{doc_label}'")
        if doc_band != r["band"]:
            issues.append(f"replies: {r['id']} band '{doc_band}' != {r['band']}")
        if r["conflict"] != ("†" in intent):
            issues.append(f"replies: {r['id']} conflict dagger")
        if (r["state"] == "auto_closed") != ("*Auto-closed*" in rest):
            issues.append(f"replies: {r['id']} auto-closed marker")
    if len(rrows) != 41:
        issues.append(f"replies: expected 41 table rows, found {len(rrows)}")

    # ---- payments table ---------------------------------------------------
    pay_re = re.compile(r"^\| (TXN\d{5}) \| ([^|]+) \| `([^`]+)` \| (₹[\d,]+) \| ([^|]+) \| ([^|]+) \|$")
    prows = {}
    for l in lines:
        m = pay_re.match(l)
        if m:
            prows[m.group(1)] = m.groups()
    state_words = {"applied": "Applied", "needs_review": "Needs review", "unidentified": "Unidentified"}
    for p in payments:
        row = prows.get(p["txnId"])
        if not row:
            issues.append(f"payments: {p['txnId']} missing from data-notes")
            continue
        _, date, narr, amt, _, state = row
        d = dt.date.fromisoformat(p["date"])
        if narr != p["narration"]:
            issues.append(f"payments: {p['txnId']} narration differs")
        if date.strip() != f"{d.day} {d.strftime('%b')}":
            issues.append(f"payments: {p['txnId']} date '{date.strip()}' != {d.day} {d.strftime('%b')}")
        if amt != inr(p["amount"]):
            issues.append(f"payments: {p['txnId']} amount {amt} != {inr(p['amount'])}")
        if not state.strip().startswith(state_words[p["state"]]):
            issues.append(f"payments: {p['txnId']} state '{state.strip()}'")
        if p["conflict"] != ("conflict" in state):
            issues.append(f"payments: {p['txnId']} conflict tag")
    if len(prows) != 24:
        issues.append(f"payments: expected 24 table rows, found {len(prows)}")

    # ---- promises table ---------------------------------------------------
    prom_re = re.compile(r"^\| (P\d{1,2}) \| ([^|]+) \| ([^|]+) \| (₹[\d,]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$")
    qrows = {}
    for l in lines:
        m = prom_re.match(l)
        if m:
            qrows[m.group(1)] = m.groups()
    for p in promises:
        row = qrows.get(p["id"])
        if not row:
            issues.append(f"promises: {p['id']} missing from data-notes")
            continue
        _, cust, invs, amt, when, firm, status, source = row
        if cust.strip() != customers[p["customerId"]]:
            issues.append(f"promises: {p['id']} customer")
        exp_invs = ", ".join(x.replace("INV-", "") for x in p["invoiceNos"])
        if re.sub(r"INV-(\d+)", r"\1", invs.strip()) != exp_invs:
            issues.append(f"promises: {p['id']} invoices '{invs.strip()}' != '{exp_invs}'")
        if amt != inr(p["amount"]):
            issues.append(f"promises: {p['id']} amount")
        if firm.strip().lower() != p["firmness"]:
            issues.append(f"promises: {p['id']} firmness '{firm.strip()}' != {p['firmness']}")
        if candidate_date_matches(when.strip(), p) is False:
            issues.append(f"promises: {p['id']} promised-for '{when.strip()}'")
        needle = {"active": "Active", "received": "Received", "kept_early": "Kept early", "kept": "Kept (", "kept_late": "Kept late",
                  "broken": "Broken", "likely": "Likely", "at_risk": "At risk"}[p["status"]]
        if needle not in status:
            issues.append(f"promises: {p['id']} status '{status.strip()}' lacks '{needle}'")
        if p["source"]["type"] == "reply" and p["source"]["replyId"] not in source:
            issues.append(f"promises: {p['id']} source '{source.strip()}' lacks {p['source']['replyId']}")
    if len(qrows) != 23:
        issues.append(f"promises: expected 23 table rows, found {len(qrows)}")

    # ---- rules table ------------------------------------------------------
    cat_label = {"payment_matching": "Payment matching", "replies": "Replies", "follow_ups": "Follow-ups", "customers_contacts": "Customers and contacts"}
    for r in rules:
        pat = "| " + r["id"] + " | " + cat_label[r["category"]] + " | " + r["statement"] + " | " + r["scopeLabel"] + " | " + r["source"]["label"] + " |"
        if pat not in text:
            issues.append(f"rules: {r['id']} row (category/statement/scope/source) not found verbatim")

    if issues:
        print("data-notes.md is out of sync with the seed:")
        for i in issues:
            print("  -", i)
        return 1
    print("data-notes.md tables match the seed: 41 replies, 24 payments, 23 promises, 10 rules.")
    return 0


def candidate_date_matches(cell: str, p: dict):
    """Check that the promised-for cell contains the formatted date (or 'No date')."""
    when = p["promisedFor"]
    if not when:
        return cell == "No date"
    d = dt.date.fromisoformat(when)
    base = f"{d.day} {d.strftime('%b')}"
    alt = f"{d.day} {d.strftime('%b')} {d.year}"
    return base in cell or alt in cell


if __name__ == "__main__":
    sys.exit(main())
