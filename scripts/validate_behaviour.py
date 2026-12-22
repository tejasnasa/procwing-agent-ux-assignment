#!/usr/bin/env python3
"""Phase 1 behaviour model validator.

Independently re-reads the Phase 0 seed, docs/data-notes.md, plan.md and
docs/behaviour-model.md, then checks prototype/src/data/behaviour.json against
them: bands, conflict rule, voice rules, pause reasons and the derived sequence
states, lifecycles and store actions, outlook arithmetic, attention rules, and
documentation consistency. Writes docs/phase1-verification.md and exits
non-zero if any check fails.

Run from the repository root:  python -I -X utf8 scripts/validate_behaviour.py
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "prototype" / "src" / "data" / "seed"
DATA = ROOT / "prototype" / "src" / "data"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)

NOW = dt.datetime.fromisoformat("2026-12-22T09:30:00+05:30")
TODAY = dt.date(2026, 12, 22)

# Store action families copied from plan.md §5.3.
STORE_ACTIONS = {
    "identifyPayment", "recordPayment", "markNotCustomerPayment", "parkUnidentified", "reversePayment",
    "resolveReply", "recordPromise", "recordDispute", "closeDispute", "approveExtension", "updateContact",
    "setDoNotEmail", "sendDraft", "markAcknowledged",
    "startSequence", "pauseSequence", "resumeSequence", "sendNextStep", "approveFinalNotice", "cancelSequence",
    "savePlaybook", "restoreVersion",
    "answerCorrection", "toggleRule", "editRule", "deleteRule", "addRule", "decideSuggestion", "dismissSuggestion",
    "ask", "snoozeDecision", "undoLast", "resetDemo", "setTourStep",
}
REQUIRED_USED_ACTIONS = {
    "identifyPayment", "recordPayment", "markNotCustomerPayment", "parkUnidentified", "reversePayment",
    "resolveReply", "recordPromise", "recordDispute", "closeDispute", "approveExtension", "updateContact",
    "setDoNotEmail", "sendDraft", "markAcknowledged",
    "startSequence", "pauseSequence", "resumeSequence", "sendNextStep", "approveFinalNotice", "cancelSequence",
}

DERIVED_STATE_KEYS = [
    "stopped", "paused_dispute", "paused_stop_request", "paused_ooo", "paused_claimed_paid",
    "paused_payment_review", "paused_extension", "paused_unclear_reply", "paused_vague_promise", "paused_promise",
]

EXPECTED_AUTONOMY = {
    "send-reminder-and-followup": "act_and_tell",
    "send-final-notice": "ask_first",
    "send-invoice-copy-or-challan": "act_and_tell",
    "record-reply-meaning": "act_and_tell",
    "apply-clear-payment": "act_and_tell",
    "update-contact-or-do-not-email": "ask_first",
    "change-playbook-tone-or-rules": "ask_first",
    "learn-a-rule": "act_and_tell",
}

EXPECTED_PAUSE_ORDER = [
    "reply_received", "payment_matched", "payment_in_review", "payment_claimed", "dispute_open",
    "active_promise", "vague_promise", "out_of_office", "extension", "unclear_reply", "stop_request",
    "do_not_contact", "auto_reply",
]

EXPECTED_PRINCIPLES = [
    "first-person-short", "say-what-you-dont-know", "state-the-consequence", "never-blame",
    "indian-english-and-numbering", "translate-hinglish", "ill-vs-you", "conflict-both-sides",
]

EXPECTED_LIFECYCLES = {
    "invoice": {"initial": "unpaid", "states": ["unpaid", "part_paid", "paid", "paid_with_deduction"], "terminal": ["paid", "paid_with_deduction"]},
    "reply": {"initial": "new", "states": ["new", "unread", "needs_review", "resolved"], "terminal": ["resolved"]},
    "payment": {"initial": "new", "states": ["new", "proposed", "needs_review", "applied", "unidentified", "excluded"], "terminal": ["excluded"]},
    "promise": {"initial": "active", "states": ["active", "received", "partly_kept", "kept", "kept_early", "kept_late", "broken", "superseded", "cancelled"], "terminal": ["kept", "kept_early", "kept_late", "superseded", "cancelled"]},
    "sequenceRun": {"initial": "not_started", "states": ["not_started", "on_track", "awaiting_approval", "paused", "stopped", "completed", "cancelled"], "terminal": ["stopped", "completed", "cancelled"]},
}

results: list[tuple[str, str, str, bool, str]] = []
section = "General"


def set_section(name: str) -> None:
    global section
    section = name


def check(cid: str, desc: str, cond: bool, detail: str = "") -> None:
    results.append((section, cid, desc, bool(cond), detail))


def load_seed(name: str):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def inr(n) -> str:
    """Indian digit grouping, e.g. 167610 -> 1,67,610."""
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
    return ("-" if neg else "") + "₹" + s


def _no_duplicate_keys(pairs):
    keys = [k for k, _ in pairs]
    dupes = sorted(k for k, c in Counter(keys).items() if c > 1)
    if dupes:
        raise ValueError("duplicate JSON keys: " + ", ".join(dupes))
    return dict(pairs)


def token_in(text: str, token: str) -> bool:
    """True when token appears as a whole ID (not inside a longer ID like INV-101 for INV-1)."""
    return re.search(rf"(?<![A-Za-z0-9_-]){re.escape(token)}(?![A-Za-z0-9_-])", text) is not None


def main() -> int:
    # ------------------------------------------------------------------ load
    meta = load_seed("meta.json")
    customers = load_seed("customers.json")["customers"]
    invoices = load_seed("invoices.json")["invoices"]
    replies = load_seed("replies.json")["replies"]
    payments = load_seed("payments.json")["payments"]
    promises = load_seed("promises.json")["promises"]
    pb = load_seed("playbook.json")
    rules_doc = load_seed("rules.json")
    rules, suggestions = rules_doc["rules"], rules_doc["suggestions"]
    events = load_seed("activity.json")["events"]
    seq = load_seed("sequences.json")
    scenarios = load_seed("scenarios.json")["scenarios"]

    doc_path = DOCS / "behaviour-model.md"
    doc = doc_path.read_text(encoding="utf-8") if doc_path.exists() else ""
    data_notes = (DOCS / "data-notes.md").read_text(encoding="utf-8")
    plan_text = (ROOT / "plan.md").read_text(encoding="utf-8")

    b = None
    parse_error = ""
    try:
        b = json.loads((DATA / "behaviour.json").read_text(encoding="utf-8"), object_pairs_hook=_no_duplicate_keys)
    except Exception as exc:  # noqa: BLE001 - reported as a failed check
        parse_error = str(exc)
    if b is None:
        b = {"meta": {}, "autonomy": [], "bands": [], "conflictRule": {}, "voice": {}, "pauseReasons": [],
             "lifecycles": {}, "outlook": {}, "attention": {}, "metrics": []}

    cust_by_id = {c["id"]: c for c in customers}
    inv_by_no = {i["invoiceNo"]: i for i in invoices}
    reply_by_id = {r["id"]: r for r in replies}
    pay_by_id = {p["txnId"]: p for p in payments}
    prom_by_id = {p["id"]: p for p in promises}
    rule_by_id = {r["id"]: r for r in rules}
    sugg_by_id = {s["id"]: s for s in suggestions}
    contact_ids = {x["id"] for c in customers for x in c["contacts"]}
    ref_universe = (set(reply_by_id) | set(pay_by_id) | set(prom_by_id) | set(inv_by_no)
                    | set(rule_by_id) | set(sugg_by_id) | contact_ids | set(cust_by_id) | {pb["id"]})

    # ------------------------------------------------------------ seed facts
    by_state = defaultdict(list)
    for p in payments:
        by_state[p["state"]].append(p)
    sums = {k: sum(p["amount"] for p in v) for k, v in by_state.items()}
    total_book = sum(i["amount"] for i in invoices)
    reply_band_counts = Counter(r["band"] for r in replies)
    pay_band_counts = Counter(p["band"] for p in payments)
    promise_status_counts = Counter(p["status"] for p in promises)
    promise_firm_counts = Counter(p["firmness"] for p in promises)

    applied_cash = defaultdict(int)
    applied_ded = defaultdict(int)
    for p in by_state["applied"]:
        for a in p["applied"]["allocations"]:
            applied_cash[a["invoiceNo"]] += a["amount"]
        for d in p["applied"].get("deductions", []):
            applied_ded[d["invoiceNo"]] += d["amount"]

    def status_of(cash: int, ded: int, amount: int) -> str:
        total = cash + ded
        if total == 0:
            return "unpaid"
        if total < amount:
            return "part_paid"
        if total == amount:
            return "paid_with_deduction" if ded > 0 else "paid"
        return "over"

    paid_invs = sorted(k for k in inv_by_no if status_of(applied_cash[k], applied_ded[k], inv_by_no[k]["amount"]) == "paid")
    seed_status_counts = Counter(status_of(applied_cash[k], applied_ded[k], inv_by_no[k]["amount"]) for k in inv_by_no)

    # recommended proposals of review payments
    review_touch = defaultdict(list)
    review_balanced = []
    for p in by_state["needs_review"]:
        recs = [x for x in p["proposals"] if x["recommended"]]
        if len(recs) != 1 or p["proposals"][0] is not recs[0]:
            review_balanced.append(p["txnId"] + " recommendation")
            continue
        rec = recs[0]
        if sum(a["amount"] for a in rec["allocations"]) + rec["advance"] != p["amount"]:
            review_balanced.append(p["txnId"] + " cash")
        for a in rec["allocations"]:
            review_touch[a["invoiceNo"]].append(p["txnId"])
        for d in rec["deductions"]:
            if d.get("invoiceNo") not in inv_by_no:
                review_balanced.append(p["txnId"] + " deduction invoice")
    for p in by_state["applied"]:
        a = p["applied"]
        if sum(x["amount"] for x in a["allocations"]) + a["advance"] != p["amount"]:
            review_balanced.append(p["txnId"] + " applied")

    # post-review statuses
    post_cash, post_ded = defaultdict(int, applied_cash), defaultdict(int, applied_ded)
    for p in by_state["needs_review"]:
        rec = next(x for x in p["proposals"] if x["recommended"])
        for a in rec["allocations"]:
            post_cash[a["invoiceNo"]] += a["amount"]
        for d in rec["deductions"]:
            post_ded[d["invoiceNo"]] += d["amount"]
    post_status = {k: status_of(post_cash[k], post_ded[k], inv_by_no[k]["amount"]) for k in inv_by_no}
    post_closed = sorted(k for k, v in post_status.items() if v in {"paid", "paid_with_deduction"})
    post_part = sorted(k for k, v in post_status.items() if v == "part_paid")
    post_untouched = sorted(k for k, v in post_status.items() if v == "unpaid")

    # derived invoice flags
    dnc_invs = sorted({i["invoiceNo"] for c in customers if any("do_not_email" in x["flags"] for x in c["contacts"])
                       for i in invoices if i["customerId"] == c["id"]})
    promised_invs = sorted({n for p in promises if p["firmness"] == "firm" and p["status"] == "active"
                            and p["promisedFor"] and p["promisedFor"] > "2026-12-22" for n in p["invoiceNos"]})
    open_dispute_replies = [r for r in replies if r["reading"].get("outlookTreatment") == "open_dispute"]
    dispute_flag_invs = sorted({n for r in replies if r["reading"].get("outlookTreatment") in {"open_dispute", "open_dispute_deduction"} for n in r["invoiceNos"]})
    likely_settled_replies = [r for r in replies if r["reading"].get("outlookTreatment") == "likely_settled_by_payment"]
    likely_settled_invs = sorted({n for r in likely_settled_replies for n in r["invoiceNos"]})
    claimed_invs = sorted({n for r in replies if r["intent"] == "already_paid"
                           and (r["reading"].get("bankMatch") or {}).get("status") == "none" for n in r["invoiceNos"]})
    broken_invs = sorted({n for p in promises if p["status"] == "broken" for n in p["invoiceNos"]})
    stopreq_invs = sorted({n for r in replies if r["intent"] == "stop"
                           and r["reading"].get("subtype") == "wrong_contact_stop" for n in r["invoiceNos"]})
    derived_flag_sets = {
        "paid": paid_invs,
        "payment_in_review": sorted(review_touch),
        "promised": promised_invs,
        "disputed": dispute_flag_invs,
        "likely_settled_dispute": likely_settled_invs,
        "payment_claimed": claimed_invs,
        "promise_broken": broken_invs,
        "stop_requested": stopreq_invs,
        "do_not_email": dnc_invs,
    }

    # derived sequence states (priority order from docs/data-notes.md §5.4)
    active_runs = {r["invoiceNo"]: r["status"] for r in seq["activeRuns"]}
    open_invs = [k for k in inv_by_no if k not in paid_invs]
    dispute_invs = {n for r in replies if r["intent"] == "dispute" for n in r["invoiceNos"]}
    stop_invs = {n for r in replies if r["intent"] == "stop"
                 and r["reading"].get("subtype") == "wrong_contact_stop" for n in r["invoiceNos"]}
    ooo_invs = {n for r in replies if r["intent"] == "out_of_office" for n in r["invoiceNos"]}
    claimed_all = {n for r in replies if r["intent"] == "already_paid"
                   and (r["reading"].get("bankMatch") or {}).get("status") != "matched" for n in r["invoiceNos"]}
    ext_invs = {n for r in replies if r["reading"].get("requestType") == "extension_request" for n in r["invoiceNos"]}
    unclear_invs = {n for r in replies if r["intent"] == "unclear" for n in r["invoiceNos"]}
    vague_invs = {n for p in promises if p["firmness"] in {"vague", "conditional"}
                  and p["status"] in {"active", "likely", "at_risk"} for n in p["invoiceNos"]}
    firm_active_invs = {n for p in promises if p["firmness"] == "firm" and p["status"] == "active" for n in p["invoiceNos"]}

    derived: dict[str, str] = {}
    for k in open_invs:
        if k in active_runs:
            derived[k] = "RUN:" + active_runs[k]
        elif k in dnc_invs:
            derived[k] = "stopped"
        elif k in dispute_invs:
            derived[k] = "paused_dispute"
        elif k in stop_invs:
            derived[k] = "paused_stop_request"
        elif k in ooo_invs:
            derived[k] = "paused_ooo"
        elif k in claimed_all:
            derived[k] = "paused_claimed_paid"
        elif k in review_touch:
            derived[k] = "paused_payment_review"
        elif k in ext_invs:
            derived[k] = "paused_extension"
        elif k in unclear_invs:
            derived[k] = "paused_unclear_reply"
        elif k in vague_invs:
            derived[k] = "paused_vague_promise"
        elif k in firm_active_invs:
            derived[k] = "paused_promise"
        else:
            derived[k] = "on_track_derived"
    derived_by_state = defaultdict(list)
    for k, v in derived.items():
        derived_by_state[v].append(k)
    for v in derived_by_state.values():
        v.sort()
    n_paused = sum(len(v) for k, v in derived_by_state.items() if k.startswith("paused_"))
    n_stopped = len(derived_by_state["stopped"])
    n_derived = sum(len(v) for k, v in derived_by_state.items() if not k.startswith("RUN:"))
    run_status_counts = Counter(active_runs.values())

    # outlook figures recomputed from the seed
    in_bank, in_review, unid_sum = sums.get("applied", 0), sums.get("needs_review", 0), sums.get("unidentified", 0)
    promised_dec = [p for p in promises if p["firmness"] == "firm" and p["status"] == "active"
                    and p["promisedFor"] and p["promisedFor"] <= "2026-12-31"]
    likely_promises = [p for p in promises if p["status"] == "likely"]
    jan_firm = [p for p in promises if p["firmness"] == "firm" and p["status"] == "active"
                and p["promisedFor"] and p["promisedFor"] >= "2027-01-01"]
    broken_promises = [p for p in promises if p["status"] == "broken"]
    cn_replies = [r for r in replies if r["reading"].get("outlookTreatment") == "open_dispute_deduction"]
    at_risk_total = sum(r["reading"]["amountDisputed"] for r in open_dispute_replies)
    cn_total = sum(r["reading"]["amountDisputed"] for r in cn_replies)
    broken_total = sum(p["amount"] for p in broken_promises)
    cash_all = in_bank + sum(sum(a["amount"] for a in next(x for x in p["proposals"] if x["recommended"])["allocations"])
                             for p in by_state["needs_review"])
    ded_all = sum(d["amount"] for p in by_state["needs_review"]
                  for d in next(x for x in p["proposals"] if x["recommended"])["deductions"])
    outstanding_before_ded = total_book - cash_all

    # =================================================================== checks
    # ---------------------------------------------------------- 1. files/shape
    set_section("1. Behaviour model files and shape")
    top_keys = ["meta", "autonomy", "bands", "conflictRule", "voice", "pauseReasons", "lifecycles", "outlook", "attention", "metrics"]
    check("BM-1", "behaviour.json parses with no duplicate keys and has all 10 top-level sections",
          not parse_error and list(b.keys()) == top_keys, parse_error or str(list(b.keys())))
    bm_meta = b["meta"]
    check("BM-2", "meta names Phase 1, the 22 Dec clock, the human doc and the checker",
          bm_meta.get("version", "").startswith("phase1") and bm_meta.get("scriptedDate") == "2026-12-22"
          and bm_meta.get("scriptedNow") == meta["scriptedNow"] and bm_meta.get("humanDoc") == "docs/behaviour-model.md"
          and bm_meta.get("checkedBy", "").startswith("scripts/validate_behaviour.py")
          and (ROOT / "scripts" / "validate_behaviour.py").exists(),
          f"{bm_meta.get('version')} {bm_meta.get('scriptedNow')}")
    ts_path, ts_wrap = DATA / "behaviour-types.ts", DATA / "behaviour.ts"
    ts_text = ts_path.read_text(encoding="utf-8") if ts_path.exists() else ""
    ts_wrap_text = ts_wrap.read_text(encoding="utf-8") if ts_wrap.exists() else ""
    check("BM-3", "TypeScript contract exists: behaviour-types.ts declares BehaviourModel and every top-level section; behaviour.ts exports BEHAVIOUR",
          "export interface BehaviourModel" in ts_text and all(f"{k}:" in ts_text for k in top_keys)
          and "export const BEHAVIOUR" in ts_wrap_text and 'from "./behaviour.json"' in ts_wrap_text,
          f"types={len(ts_text)} chars wrap={len(ts_wrap_text)} chars")
    ids = ([j["id"] for j in b["autonomy"]] + [x["id"] for x in b["bands"]] + [p["id"] for p in b["voice"].get("principles", [])]
           + [p["id"] for p in b["pauseReasons"]] + [x["id"] for x in b["outlook"].get("buckets", [])]
           + [m["id"] for m in b["metrics"]] + [t["id"] for lc in b["lifecycles"].values() for t in lc["transitions"]])
    check("BM-4", "all IDs are unique across autonomy, bands, principles, pause reasons, outlook buckets, metrics and transitions",
          len(ids) == len(set(ids)), f"{len(ids)} ids, {len(ids) - len(set(ids))} duplicates")

    # ---------------------------------------------------------- 2. autonomy
    set_section("2. Autonomy matrix")
    jobs = {j["id"]: j for j in b["autonomy"]}
    check("AUT-1", "all 8 jobs from plan §1.1 are present in order", [j["id"] for j in b["autonomy"]] == list(EXPECTED_AUTONOMY), str(list(jobs)))
    check("AUT-2", "defaults match plan §1.1: 5 act-and-tell, 3 ask-first",
          {i: j["default"] for i, j in jobs.items()} == EXPECTED_AUTONOMY
          and all(j["default"] in {"act_and_tell", "ask_first"} for j in b["autonomy"]),
          str({i: j["default"] for i, j in jobs.items()}))
    act_jobs = [i for i, d in EXPECTED_AUTONOMY.items() if d == "act_and_tell"]
    always_ask = ["send-final-notice", "change-playbook-tone-or-rules"]
    check("AUT-3", "act-and-tell jobs cite auto-handled seed examples; always-ask jobs cite none; the contact job separates its automatic hold from the ask",
          all(jobs[j]["seedExamples"]["autoHandled"] for j in act_jobs)
          and all(not jobs[j]["seedExamples"]["autoHandled"] for j in always_ask)
          and jobs["update-contact-or-do-not-email"]["seedExamples"]["autoHandled"] == ["INV-142", "INV-143", "INV-122"],
          f"act={ {j: len(jobs[j]['seedExamples']['autoHandled']) for j in act_jobs} }")
    missing_refs = []
    for j in b["autonomy"]:
        for kind in ("autoHandled", "escalated"):
            for ref in j["seedExamples"][kind]:
                if ref not in ref_universe:
                    missing_refs.append(f"{j['id']}.{kind}:{ref}")
    check("AUT-4", "every autonomy seed example resolves to a real seed entity", not missing_refs, "; ".join(missing_refs))
    fn = jobs["send-final-notice"]
    check("AUT-5", "final notice is always ask-first and its escalated examples are the 3 awaiting-approval runs",
          fn["default"] == "ask_first" and fn["seedExamples"]["autoHandled"] == []
          and fn["seedExamples"]["escalated"] == ["INV-118", "INV-136", "INV-137"]
          and meta["followupInFlight"]["awaitingApproval"] == 3
          and pb["usage"]["awaitingApproval"] == 3,
          str(fn["seedExamples"]))
    pay_job = jobs["apply-clear-payment"]
    applied_txns = sorted(p["txnId"] for p in by_state["applied"])
    escalated_txns = sorted(p["txnId"] for p in by_state["needs_review"] + by_state["unidentified"])
    check("AUT-6", "payment job auto-applies exactly the 10 applied credits (all Looks clear, applied by ProcWing) and escalates the 11 in review plus 3 unidentified",
          pay_job["default"] == "act_and_tell" and pay_job["seedExamples"]["autoHandled"] == applied_txns
          and pay_job["seedExamples"]["escalated"] == escalated_txns
          and all(p["band"] == "clear" and p["applied"]["by"] == "procwing" for p in by_state["applied"])
          and "TXN90021" in pay_job["seedExamples"]["autoHandled"],
          f"applied={len(applied_txns)} escalated={len(escalated_txns)}")
    fu_invs = sorted({e["refs"]["invoiceNo"] for e in events if e["type"] == "followup_sent"})
    rem_job = jobs["send-reminder-and-followup"]
    check("AUT-7", "reminder/follow-up job examples are the 11 invoices ProcWing sent 14 follow-ups to; escalated names the held Highway, Nilgiri and Mehta cases",
          rem_job["seedExamples"]["autoHandled"] == fu_invs
          and sum(1 for e in events if e["type"] == "followup_sent") == 14
          and {"INV-142", "INV-143", "INV-122", "INV-108"} <= set(rem_job["seedExamples"]["escalated"]),
          f"{len(fu_invs)} invoices / {sum(1 for e in events if e['type'] == 'followup_sent')} sends")
    copy_job = jobs["send-invoice-copy-or-challan"]
    auto_copy = sorted(r["id"] for r in replies if r["reading"].get("requestType") == "resend_invoice" and r["reading"].get("autoAllowed") is True)
    check("AUT-8", "invoice-copy job auto-handles only the resend request (R-06); revised invoices (R-07, R-23) and the challan (R-16) escalate",
          copy_job["seedExamples"]["autoHandled"] == auto_copy == ["R-06"]
          and {"R-07", "R-23", "R-16"} <= set(copy_job["seedExamples"]["escalated"]),
          str(auto_copy))
    rep_job = jobs["record-reply-meaning"]
    clear_closed = sorted(r["id"] for r in replies if r["state"] == "auto_closed" and r["band"] == "clear")
    non_clear_review = sorted(r["id"] for r in replies if r["state"] == "needs_review" and r["band"] != "clear")
    check("AUT-9", "reply-reading job auto-handles the 10 Looks-clear auto-closed replies and escalates the 13 Needs-your-call / Not-sure replies in review",
          rep_job["seedExamples"]["autoHandled"] == clear_closed and rep_job["seedExamples"]["escalated"] == non_clear_review,
          f"auto={len(clear_closed)} escalated={len(non_clear_review)}")
    contact_job = jobs["update-contact-or-do-not-email"]
    pending_contacts = sorted(x["id"] for c in customers for x in c["contacts"] if x["status"] == "pending")
    check("AUT-10", "contact job holds/stops immediately (Highway stopped, Nilgiri paused) and escalates both pending contacts and the stop/unsubscribe replies",
          contact_job["default"] == "ask_first"
          and contact_job["seedExamples"]["autoHandled"] == ["INV-142", "INV-143", "INV-122"]
          and {"R-15", "R-29", "R-22", "R-40"} <= set(contact_job["seedExamples"]["escalated"])
          and set(pending_contacts) <= set(contact_job["seedExamples"]["escalated"])
          and sorted(derived_by_state["stopped"] + derived_by_state["paused_stop_request"]) == ["INV-122", "INV-142", "INV-143"],
          f"pending={pending_contacts}")
    pb_job = jobs["change-playbook-tone-or-rules"]
    check("AUT-11", "playbook/tone/rule changes are always Meera's action: ask-first, no auto examples, cites the playbook and pending suggestions",
          pb_job["default"] == "ask_first" and pb_job["seedExamples"]["autoHandled"] == []
          and pb_job["seedExamples"]["escalated"] == [pb["id"], "SUG-1", "SUG-2"]
          and pb["version"] == 3 and pb["usage"]["activeRuns"] == 5,
          str(pb_job["seedExamples"]))
    rule_job = jobs["learn-a-rule"]
    scoped_rules = sorted(r["id"] for r in rules if r["scope"]["type"] != "all")
    all_rules = sorted(r["id"] for r in rules if r["scope"]["type"] == "all")
    check("AUT-12", "rule learning auto-saves the 7 scoped rules, escalates the 2 pending company-wide suggestions, and keeps company-wide rules R3/R4/R5 as approved",
          rule_job["default"] == "act_and_tell" and set(rule_job["seedExamples"]["autoHandled"]) == set(scoped_rules) and len(scoped_rules) == 7
          and rule_job["seedExamples"]["escalated"] == ["SUG-1", "SUG-2"]
          and all_rules == ["R3", "R4", "R5"] and all(rule_by_id[r]["status"] == "on" for r in all_rules),
          f"scoped={scoped_rules}")

    # ---------------------------------------------------------- 3. bands/conflict
    set_section("3. Confidence bands and the conflict rule")
    bands = {x["id"]: x for x in b["bands"]}
    check("BND-1", "three bands clear → call → unsure with the names and accents from plan §1.2",
          [x["id"] for x in b["bands"]] == ["clear", "call", "unsure"]
          and [x["name"] for x in b["bands"]] == ["Looks clear", "Needs your call", "Not sure"]
          and [x["accent"] for x in b["bands"]] == ["green", "amber", "violet"],
          str([(x["id"], x["name"], x["accent"]) for x in b["bands"]]))
    band_seed_ok = all(bands[k]["seed"]["replies"] == reply_band_counts.get(k, 0) and bands[k]["seed"]["payments"] == pay_band_counts.get(k, 0) for k in bands)
    check("BND-2", "band counts match the seed: replies 27 clear / 12 call / 2 unsure; payments 10 clear / 11 call / 3 unsure",
          band_seed_ok and dict(reply_band_counts) == {"clear": 27, "call": 12, "unsure": 2}
          and dict(pay_band_counts) == {"clear": 10, "call": 11, "unsure": 3},
          f"replies={dict(reply_band_counts)} payments={dict(pay_band_counts)}")
    check("BND-3", "every band used in the seed is declared; total 41 replies and 24 payments",
          {r["band"] for r in replies} | {p["band"] for p in payments} == set(bands)
          and len(replies) == 41 and len(payments) == 24)
    cr = b["conflictRule"]
    conflict_replies = sorted(r["id"] for r in replies if r["conflict"])
    conflict_payments = sorted(p["txnId"] for p in payments if p["conflict"])
    bad_conflict = [r["id"] for r in replies if r["conflict"] and r["band"] != cr.get("forcedBand")] + \
                   [p["txnId"] for p in payments if p["conflict"] and p["band"] != cr.get("forcedBand")]
    check("BND-4", "conflict rule: tag 'Conflicting signals', accent red, forced band call; every conflict-tagged seed record is band call",
          cr.get("tag") == "Conflicting signals" and cr.get("accent") == "red" and cr.get("forcedBand") == "call" and not bad_conflict,
          str(bad_conflict))
    check("BND-5", "conflict examples match the 6 conflict replies and 5 conflict payments in the seed",
          cr.get("examples", {}).get("replies") == conflict_replies and cr.get("examples", {}).get("payments") == conflict_payments
          and cr.get("seedCounts") == {"replies": len(conflict_replies), "payments": len(conflict_payments)},
          f"replies={conflict_replies} payments={conflict_payments}")
    notes_text = " ".join(cr.get("exampleNotes", []))
    missing_notes = [x for x in conflict_replies + conflict_payments if x not in notes_text]
    check("BND-6", "every conflict example has a plain-English note", not missing_notes, str(missing_notes))
    unsure_replies = sorted(r["id"] for r in replies if r["band"] == "unsure")
    check("BND-7", "Not sure band fits the seed: unsure replies are the two unclear intents; unsure payments are the three unidentified credits; clear payments are all applied",
          unsure_replies == ["R-18", "R-27"] and all(reply_by_id[x]["intent"] == "unclear" for x in unsure_replies)
          and all(p["state"] == "unidentified" for p in payments if p["band"] == "unsure")
          and all(p["state"] == "applied" for p in payments if p["band"] == "clear")
          and all(p["state"] == "needs_review" for p in payments if p["band"] == "call"),
          f"unsure replies={unsure_replies}")

    # ---------------------------------------------------------- 4. voice
    set_section("4. Agent voice and copy rules")
    principles = b["voice"].get("principles", [])
    vp = {p["id"]: p for p in principles}
    check("VOI-1", "8 voice principles with unique ids cover every rule in plan §1.3",
          [p["id"] for p in principles] == EXPECTED_PRINCIPLES
          and all(p.get("rule") and p.get("bad") and p.get("good") for p in principles),
          str(list(vp)))
    bad_excl = [p["id"] for p in principles if "!" in p["good"]]
    check("VOI-2", "no good example uses an exclamation mark", not bad_excl, str(bad_excl))
    check("VOI-3", "every bad example differs from its good example", all(p["bad"] != p["good"] for p in principles))
    r14 = reply_by_id["R-14"]
    expected_promise_day = (dt.date.fromisoformat(r14["receivedAt"][:10]) + dt.timedelta(days=1)).day
    hing = vp.get("translate-hinglish", {}).get("good", "")
    check("VOI-4", "Hinglish rule translates 'kal tak' as by tomorrow and reads it as 12 Dec, the day after reply 14 arrived (matches P21)",
          "kal tak" in hing.lower() and "by tomorrow" in hing and f"{expected_promise_day} Dec" in hing
          and expected_promise_day == 12 and prom_by_id["P21"]["promisedFor"] == "2026-12-12",
          f"R-14 received {r14['receivedAt'][:10]} -> promised {prom_by_id['P21']['promisedFor']}")
    glossary = b["voice"].get("glossary", [])
    g_bad = []
    for g in glossary:
        rid = g.get("seedRef", "")
        if rid not in reply_by_id:
            g_bad.append(f"{g.get('term')}: missing reply {rid}")
        elif g["term"].lower() not in reply_by_id[rid]["body"].lower():
            g_bad.append(f"{g.get('term')}: not in {rid} body")
    check("VOI-5", "every glossary entry names a real reply whose body contains the phrase; 'kal tak' means by tomorrow",
          glossary and not g_bad and any(g["term"].lower() == "kal tak" and g["meaning"] == "by tomorrow" and g["seedRef"] == "R-14" for g in glossary),
          "; ".join(g_bad) or f"{len(glossary)} entries")
    nb = vp.get("never-blame", {})
    check("VOI-6", "never-blame rule: the bad example blames, the good example describes without 'wrong', 'blame', 'fault' or 'mistake'",
          "wrong" in nb.get("bad", "").lower()
          and not any(w in nb.get("good", "").lower() for w in ("wrong", "blame", "fault", "mistake")),
          nb.get("good", ""))
    iy = vp.get("ill-vs-you", {})
    check("VOI-7", "ill-vs-you rule uses \"I'll\" for the agent's actions and \"you\" for Meera's decision",
          "i'll" in iy.get("good", "").lower() and "you" in iy.get("good", "").lower(), iy.get("good", ""))
    fmt = b["voice"].get("formatting", {})
    check("VOI-8", "formatting rules: Indian date examples (Tue 22 Dec, 5 Jan 2027), Indian-grouped rupee amounts, currency note",
          "Tue 22 Dec" in fmt.get("dates", []) and "5 Jan 2027" in fmt.get("dates", [])
          and inr(955330) in fmt.get("numbers", []) and "rupee" in fmt.get("currencyNote", "").lower(),
          str(fmt.get("numbers")))
    cp = vp.get("conflict-both-sides", {})
    check("VOI-9", "conflict copy rule shows both sides and asks one question (mentions Kaveri's credit note and 'Already paid')",
          "credit note" in cp.get("good", "").lower() and "already paid" in cp.get("good", "").lower()
          and cp.get("good", "").count("?") == 1, cp.get("good", ""))

    # ---------------------------------------------------------- 5. pause reasons
    set_section("5. Pause reasons and derived sequence states")
    pause = b["pauseReasons"]
    pr_by_id = {p["id"]: p for p in pause}
    check("PAU-1", "13 pause reasons cover plan §1.4 and the derived states in data-notes §5.4, in documented order",
          [p["id"] for p in pause] == EXPECTED_PAUSE_ORDER, str([p["id"] for p in pause]))
    ex_bad = []
    for p in pause:
        if not (p.get("trigger") and p.get("resumes") and isinstance(p.get("autoResume"), bool) and isinstance(p.get("needsMeera"), bool) and p.get("seedExamples")):
            ex_bad.append(p["id"] + " fields")
        for e in p.get("seedExamples", []):
            if e.get("invoiceNo") not in inv_by_no:
                ex_bad.append(f"{p['id']}:{e.get('invoiceNo')} missing invoice")
            if e.get("ref") and e["ref"] not in ref_universe:
                ex_bad.append(f"{p['id']}:{e['ref']} missing ref")
    check("PAU-2", "every pause reason has trigger, resume rule, booleans and examples whose invoice and ref exist in the seed",
          not ex_bad, "; ".join(ex_bad[:6]))
    state_reasons = {p["sequenceState"]: p["id"] for p in pause if p["sequenceState"]}
    check("PAU-3", "the 10 derived sequence state keys map one-to-one to a pause reason; the other 3 reasons are non-state holds",
          len(state_reasons) == 10 and sorted(state_reasons) == sorted(DERIVED_STATE_KEYS)
          and sum(1 for p in pause if p["sequenceState"] is None) == 3,
          str(sorted(state_reasons)))
    total_open = len(open_invs)
    check("PAU-4", "recomputed sequence states: 32 open invoices = 5 active runs (2 on track, 3 awaiting approval) + 25 paused + 2 stopped; counts match meta and playbook usage",
          total_open == 32 and len(active_runs) == 5 and run_status_counts == {"on_track": 2, "awaiting_approval": 3}
          and n_derived == 27 and n_paused == 25 and n_stopped == 2
          and meta["followupInFlight"] == {"active": 5, "onTrack": 2, "awaitingApproval": 3, "paused": 25, "stopped": 2}
          and pb["usage"] == {"activeRuns": 5, "onTrack": 2, "awaitingApproval": 3, "pausedRuns": 25, "stoppedRuns": 2}
          and "on_track_derived" not in derived_by_state,
          f"open={total_open} derived paused={n_paused} stopped={n_stopped} active={len(active_runs)}")
    mismatch = []
    for p in pause:
        st = p["sequenceState"]
        if not st:
            continue
        ex_set = sorted(e["invoiceNo"] for e in p["seedExamples"])
        if ex_set != derived_by_state.get(st, []):
            mismatch.append(f"{p['id']} {ex_set} != {derived_by_state.get(st, [])}")
    check("PAU-5", "each pause reason's example invoices equal the invoice set recomputed from the seed flags (so INV-132 is paused by promise P18, not by TXN90006)",
          not mismatch, "; ".join(mismatch))
    dnc = pr_by_id.get("do_not_contact", {})
    check("PAU-6", "do-not-contact: needs Meera, never auto-resumes, never resumes by email, maps to stopped, and only Highway's contact is flagged",
          dnc.get("autoResume") is False and dnc.get("needsMeera") is True and "never by email" in dnc.get("resumes", "").lower()
          and dnc.get("sequenceState") == "stopped" and dnc_invs == ["INV-142", "INV-143"],
          str(dnc_invs))
    disp = pr_by_id.get("dispute_open", {})
    check("PAU-7", "dispute-open: needs Meera, only clears when she closes the dispute, and covers all 7 dispute invoices including the two probably settled",
          disp.get("autoResume") is False and disp.get("needsMeera") is True
          and "closes the dispute" in disp.get("resumes", "").lower()
          and derived_by_state["paused_dispute"] == ["INV-103", "INV-106", "INV-113", "INV-116", "INV-123", "INV-135", "INV-139"],
          str(derived_by_state["paused_dispute"]))
    auto_ok = all(pr_by_id[x]["autoResume"] is True for x in ["out_of_office", "auto_reply", "payment_claimed", "active_promise", "vague_promise"])
    check("PAU-8", "auto-resuming reasons are marked autoResume and state their clock: 3 working days (claimed), return date (OOO), 2 working days (auto-reply), promise/hold dates",
          auto_ok and "3 working days" in pr_by_id["payment_claimed"]["resumes"] and "return date" in pr_by_id["out_of_office"]["resumes"].lower()
          and "2 working days" in pr_by_id["auto_reply"]["resumes"] and "promised date" in pr_by_id["active_promise"]["resumes"],
          "auto=" + str([x for x in ["out_of_office", "auto_reply", "payment_claimed", "active_promise", "vague_promise"]]))
    pm = pr_by_id.get("payment_matched", {})
    check("PAU-9", "payment matched ends the sequence as Paid (no paused state), never auto-resumes, and its examples are all closed invoices",
          pm.get("sequenceState") is None and pm.get("autoResume") is False and pm.get("label") == "Payment matched"
          and all(e["invoiceNo"] in paid_invs for e in pm.get("seedExamples", [])),
          str([e["invoiceNo"] for e in pm.get("seedExamples", [])]))
    rr = pr_by_id.get("reply_received", {})
    expected_refined = ["dispute_open", "active_promise", "vague_promise", "payment_claimed", "out_of_office", "extension", "unclear_reply", "stop_request", "do_not_contact"]
    check("PAU-10", "the umbrella 'reply received' reason lists the 9 specific reply-driven reasons that refine it",
          rr.get("sequenceState") is None and rr.get("needsMeera") is True and rr.get("refinedBy") == expected_refined
          and all(x in pr_by_id for x in rr.get("refinedBy", [])),
          str(rr.get("refinedBy")))
    sr = pr_by_id.get("stop_request", {})
    check("PAU-11", "stop request awaits Meera: never auto-resumes and its example is INV-122 (Nilgiri wrong-contact reply)",
          sr.get("autoResume") is False and sr.get("needsMeera") is True and sr.get("sequenceState") == "paused_stop_request"
          and derived_by_state["paused_stop_request"] == ["INV-122"], str(derived_by_state["paused_stop_request"]))
    dsmap = b["lifecycles"].get("sequenceRun", {}).get("seedStatusMapping", {}).get("derivedStateMap", {})
    ds_bad = []
    for k, v in dsmap.items():
        exp_run_state = "stopped" if k == "stopped" else "paused"
        pid = v.get("pauseReasonId")
        if v.get("sequenceState") != exp_run_state or pid not in pr_by_id or pr_by_id[pid]["sequenceState"] != k:
            ds_bad.append(k)
    check("PAU-12", "sequenceRun derivedStateMap maps every derived state to paused/stopped and to the pause reason that produces it",
          sorted(dsmap) == sorted(DERIVED_STATE_KEYS) and not ds_bad, str(ds_bad))
    pause_semantic = [
        ("paused_payment_review", lambda inv, ref: inv in review_touch and ref in review_touch[inv]),
        ("paused_dispute", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["intent"] == "dispute"),
        ("paused_promise", lambda inv, ref: inv in prom_by_id[ref]["invoiceNos"] and prom_by_id[ref]["status"] == "active" and prom_by_id[ref]["firmness"] == "firm"),
        ("paused_vague_promise", lambda inv, ref: inv in prom_by_id[ref]["invoiceNos"] and prom_by_id[ref]["firmness"] in {"vague", "conditional"}),
        ("paused_ooo", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["intent"] == "out_of_office"),
        ("paused_claimed_paid", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["intent"] == "already_paid"),
        ("paused_extension", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["reading"].get("requestType") == "extension_request"),
        ("paused_unclear_reply", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["intent"] == "unclear"),
        ("paused_stop_request", lambda inv, ref: inv in reply_by_id[ref]["invoiceNos"] and reply_by_id[ref]["intent"] == "stop"),
    ]
    sem_bad = []
    for pr in pause:
        st = pr["sequenceState"]
        if st not in dict(pause_semantic):
            continue
        fnv = dict(pause_semantic)[st]
        for e in pr["seedExamples"]:
            try:
                ok = fnv(e["invoiceNo"], e.get("ref", ""))
            except Exception:  # noqa: BLE001
                ok = False
            if not ok:
                sem_bad.append(f"{pr['id']}:{e['invoiceNo']}/{e.get('ref')}")
    check("PAU-13", "each pause example is caused by the seed object it cites (reply, payment proposal or promise)", not sem_bad, "; ".join(sem_bad[:6]))

    # ---------------------------------------------------------- 6. lifecycle structure
    set_section("6. Lifecycles: structure, reachability and store actions")
    lcs = b["lifecycles"]
    struct_bad = []
    for name, exp in EXPECTED_LIFECYCLES.items():
        lc = lcs.get(name, {})
        st_ids = [s["id"] for s in lc.get("states", [])]
        terms = sorted(s["id"] for s in lc.get("states", []) if s.get("terminal"))
        if sorted(st_ids) != sorted(exp["states"]) or lc.get("initial") != exp["initial"] or terms != sorted(exp["terminal"]):
            struct_bad.append(name)
    check("LIF-1", "all 5 lifecycles have the expected states, initial state and terminal states", not struct_bad, str(struct_bad))
    uniq_bad, ref_bad = [], []
    all_tids = []
    for name, lc in lcs.items():
        st_ids = [s["id"] for s in lc["states"]]
        if len(st_ids) != len(set(st_ids)):
            uniq_bad.append(name + " states")
        for t in lc["transitions"]:
            all_tids.append(t["id"])
            if t["from"] not in st_ids or t["to"] not in st_ids:
                ref_bad.append(f"{t['id']} {t['from']}->{t['to']}")
    check("LIF-2", "state ids are unique per lifecycle; transition ids are unique; every from/to refers to a declared state",
          not uniq_bad and not ref_bad and len(all_tids) == len(set(all_tids)),
          f"dupes={uniq_bad} refs={ref_bad} transitions={len(all_tids)}")
    term_out = []
    for name, lc in lcs.items():
        terms = {s["id"] for s in lc["states"] if s.get("terminal")}
        for t in lc["transitions"]:
            if t["from"] in terms:
                term_out.append(t["id"])
    check("LIF-3", "no transition leaves a terminal state", not term_out, str(term_out))
    reach_bad = []
    for name, lc in lcs.items():
        states = [s["id"] for s in lc["states"]]
        adj = defaultdict(list)
        for t in lc["transitions"]:
            adj[t["from"]].append(t["to"])
        seen, dq = {lc["initial"]}, deque([lc["initial"]])
        while dq:
            for nxt in adj[dq.popleft()]:
                if nxt not in seen:
                    seen.add(nxt)
                    dq.append(nxt)
        if set(states) - seen:
            reach_bad.append(f"{name}:{sorted(set(states) - seen)}")
    check("LIF-4", "every state is reachable from the initial state", not reach_bad, "; ".join(reach_bad))
    field_bad = [t["id"] for lc in lcs.values() for t in lc["transitions"]
                 if not (t.get("event") and t.get("guard") and isinstance(t.get("effects"), list) and t["effects"])]
    check("LIF-5", "every transition states an event, a guard and at least one effect", not field_bad, str(field_bad))
    used_actions = {t["storeAction"] for lc in lcs.values() for t in lc["transitions"] if t["storeAction"]}
    unknown_actions = sorted(used_actions - STORE_ACTIONS)
    missing_actions = sorted(REQUIRED_USED_ACTIONS - used_actions)
    check("LIF-6", "every storeAction is a plan §5.3 action; the 20 actions the model relies on are all used",
          not unknown_actions and not missing_actions,
          f"unknown={unknown_actions} missing={missing_actions} used={len(used_actions)}")

    # ---------------------------------------------------------- 7. invoice lifecycle
    set_section("7. Invoice lifecycle against the seed")
    inv_lc = lcs["invoice"]
    check("INV-1", "invoice payment status is derived, and the derivation rules cover all four statuses",
          sorted(x["status"] for x in inv_lc.get("statusDerivation", [])) == ["paid", "paid_with_deduction", "part_paid", "unpaid"]
          and "derived" in inv_lc.get("derivationNote", "").lower(), str([x["status"] for x in inv_lc.get("statusDerivation", [])]))
    expected_seed_counts = {"unpaid": 32, "part_paid": 0, "paid": 11, "paid_with_deduction": 0}
    check("INV-2", "seed status counts recomputed from applied payments: 32 unpaid, 0 part-paid, 11 paid, 0 paid with deduction",
          seed_status_counts == Counter(expected_seed_counts) and inv_lc.get("seedStatusCounts") == expected_seed_counts
          and paid_invs == derived_flag_sets["paid"],
          f"recomputed={dict(seed_status_counts)} model={inv_lc.get('seedStatusCounts')}")
    post_bad = [x["invoiceNo"] for x in inv_lc.get("postReviewExamples", []) if post_status.get(x["invoiceNo"]) != x["statusAfterRecommendedApplied"]]
    check("INV-3", "applying the recommended review proposals reproduces every post-review example and gives 19 closed, 4 part-paid, 20 untouched invoices",
          not post_bad and len(inv_lc.get("postReviewExamples", [])) == 8
          and post_closed == sorted(set(post_closed)) and len(post_closed) == 19
          and post_part == ["INV-107", "INV-121", "INV-126", "INV-143"] and len(post_untouched) == 20,
          f"bad={post_bad} closed={len(post_closed)} part={post_part}")
    flag_bad = []
    flags = {f["id"]: f for f in inv_lc.get("flags", [])}
    for fid, exp_set in derived_flag_sets.items():
        if fid not in flags:
            flag_bad.append(fid + " missing")
        elif sorted(flags[fid]["seedInvoices"]) != exp_set:
            flag_bad.append(f"{fid} {sorted(flags[fid]['seedInvoices'])} != {exp_set}")
    check("INV-4", "every invoice flag's seedInvoices equal the set recomputed from the seed (paid 11, payment in review 12, promised 10, disputed 5, likely settled 2, claimed 1, broken 2, stop 1, do not email 2)",
          not flag_bad and len(flags) == 9,
          "; ".join(flag_bad[:6]) or str({k: len(v) for k, v in derived_flag_sets.items()}))
    inv143_flags = sorted(k for k, v in derived_flag_sets.items() if "INV-143" in v)
    inv103_flags = sorted(k for k, v in derived_flag_sets.items() if "INV-103" in v)
    check("INV-5", "flags coexist: INV-143 is promised, in a payment review and do-not-email; INV-103 is in a payment review and a likely-settled dispute",
          inv143_flags == ["do_not_email", "payment_in_review", "promised"] and inv103_flags == ["likely_settled_dispute", "payment_in_review"],
          f"INV-143={inv143_flags} INV-103={inv103_flags}")

    # ---------------------------------------------------------- 8. reply lifecycle
    set_section("8. Reply lifecycle against the seed")
    rep_lc = lcs["reply"]
    res_kinds = rep_lc.get("resolutionKinds", [])
    to_res = [t for t in rep_lc["transitions"] if t["to"] == "resolved"]
    covered = {t.get("resolution") for t in to_res}
    check("REP-1", "every transition into Resolved carries a resolution kind, every declared kind is used, and only Resolved transitions carry one",
          all(t.get("resolution") in res_kinds for t in to_res) and set(res_kinds) <= covered
          and all(not t.get("resolution") for t in rep_lc["transitions"] if t["to"] != "resolved"),
          f"covered={sorted(x for x in covered if x)}")
    intents = rep_lc.get("intents", [])
    seed_intents = Counter(r["intent"] for r in replies)
    check("REP-2", "the 9 intent mappings match the seed taxonomy and counts (promise 15, dispute 7, already_paid 7, request 4, ack 2, OOO 1, auto 1, unclear 2, stop 2)",
          {x["intent"] for x in intents} == set(seed_intents)
          and dict(seed_intents) == {"promise": 15, "dispute": 7, "already_paid": 7, "request": 4, "acknowledgement": 2, "out_of_office": 1, "auto_reply": 1, "unclear": 2, "stop": 2}
          and all(x["resolution"] in res_kinds for x in intents),
          str(dict(seed_intents)))
    non_human = sorted(x["intent"] for x in intents if x.get("notAHumanReply"))
    seed_non_human = sorted(r["intent"] for r in replies if r["intent"] in {"auto_reply", "out_of_office"})
    check("REP-3", "only auto_reply and out_of_office are tagged Not a human reply; the seed has 2 such replies (R-35, R-10) and they map to not_a_human_reply",
          non_human == ["auto_reply", "out_of_office"] and seed_non_human == ["auto_reply", "out_of_office"]
          and all(x["resolution"] == "not_a_human_reply" for x in intents if x.get("notAHumanReply")),
          str([r["id"] for r in replies if r["intent"] in {"auto_reply", "out_of_office"}]))
    rmap = rep_lc.get("seedStatusMapping", {})
    closed_replies = [r for r in replies if r["state"] == "auto_closed"]
    review_replies = [r for r in replies if r["state"] == "needs_review"]
    check("REP-4", "reply seed mapping: needs_review → needs_review (30), auto_closed → resolved (11, all closed_by_match)",
          rmap.get("map") == {"needs_review": "needs_review", "auto_closed": "resolved"}
          and rmap.get("counts") == {"needs_review": 30, "resolved": 11}
          and len(review_replies) == 30 and len(closed_replies) == 11
          and all((r.get("resolution") or {}).get("type") == "closed_by_match" for r in closed_replies),
          f"review={len(review_replies)} closed={len(closed_replies)}")
    res_by_kind = defaultdict(set)
    for t in to_res:
        res_by_kind[t.get("resolution")].add(t.get("storeAction"))
    check("REP-5", "resolution kinds point at the right store actions (promise→recordPromise, dispute→recordDispute, claim/unclear→resolveReply, acknowledgement→markAcknowledged, closed_by_match→recordPayment)",
          "recordPromise" in res_by_kind["promise"] and "recordDispute" in res_by_kind["dispute"]
          and "resolveReply" in res_by_kind["claim"] and "resolveReply" in res_by_kind["unclear"]
          and "markAcknowledged" in res_by_kind["acknowledgement"] and "recordPayment" in res_by_kind["closed_by_match"]
          and {"approveExtension", "updateContact", "setDoNotEmail", "sendDraft"} <= res_by_kind["request"],
          str({k: sorted(x for x in v if x) for k, v in res_by_kind.items()}))
    check("REP-6", "41 replies are accounted for: 30 in Needs review, 11 auto-closed to Resolved",
          len(replies) == 41 and len(review_replies) + len(closed_replies) == 41)

    # ---------------------------------------------------------- 9. payment lifecycle
    set_section("9. Payment lifecycle against the seed")
    pay_lc = lcs["payment"]
    pmap = pay_lc.get("seedStatusMapping", {})

    def pay_state(p: dict, mapping: dict) -> str:
        st = mapping["map"][p["state"]]
        if p["state"] == "unidentified":
            st = mapping.get("reasonMap", {}).get(p["unidentified"]["reason"], st)
        return st

    live_counts = Counter(pay_state(p, pmap) for p in payments)
    check("PAY-1", "payment seed mapping covers every seed state and both unidentified reasons; lifecycle counts are 10 applied, 11 needs review, 2 unidentified, 1 excluded",
          set(pmap.get("map", {})) == {p["state"] for p in payments}
          and set(pmap.get("reasonMap", {})) == {p["unidentified"]["reason"] for p in payments if p["unidentified"]}
          and dict(live_counts) == {"applied": 10, "needs_review": 11, "unidentified": 2, "excluded": 1}
          and pmap.get("counts") == {"applied": 10, "needs_review": 11, "unidentified": 2, "excluded": 1},
          f"recomputed={dict(live_counts)} model={pmap.get('counts')}")
    excluded_txns = sorted(p["txnId"] for p in payments if pay_state(p, pmap) == "excluded")
    unid_txns = sorted(p["txnId"] for p in payments if pay_state(p, pmap) == "unidentified")
    check("PAY-2", "TXN90016 (cash deposit) is the excluded credit; TXN90009 and TXN90023 stay unidentified",
          excluded_txns == ["TXN90016"] and unid_txns == ["TXN90009", "TXN90023"], f"excluded={excluded_txns} unidentified={unid_txns}")
    check("PAY-3", "band follows the payment path in the seed: applied = clear (10), needs_review = call (11), unidentified = unsure (3)",
          all(p["band"] == "clear" for p in by_state["applied"]) and all(p["band"] == "call" for p in by_state["needs_review"])
          and all(p["band"] == "unsure" for p in by_state["unidentified"]))
    check("PAY-4", "all 10 applied credits were applied by ProcWing and total ₹19,37,160; rule references resolve",
          len(by_state["applied"]) == 10 and all(p["applied"]["by"] == "procwing" for p in by_state["applied"])
          and sums["applied"] == 1937160 and all(p["applied"].get("ruleId") in rule_by_id or p["applied"].get("ruleId") is None for p in by_state["applied"]),
          inr(sums['applied']))
    t21 = pay_by_id["TXN90021"]
    check("PAY-5", "TXN90021 (Sharma ₹1,74,130) is the exact-sum, two-invoice credit ProcWing applied on its own: INV-101 + INV-102",
          t21["state"] == "applied" and t21["applied"]["by"] == "procwing" and len(t21["applied"]["allocations"]) == 2
          and sorted(a["invoiceNo"] for a in t21["applied"]["allocations"]) == ["INV-101", "INV-102"]
          and sum(a["amount"] for a in t21["applied"]["allocations"]) == t21["amount"] == 174130
          and "TXN90021" in pay_job["seedExamples"]["autoHandled"],
          str([(a["invoiceNo"], a["amount"]) for a in t21["applied"]["allocations"]]))
    check("PAY-6", "every review and applied payment balances: sum(allocations) + advance == amount; one recommended proposal, first in the list",
          not review_balanced and all(len(p["proposals"]) >= 1 for p in by_state["needs_review"]),
          "; ".join(review_balanced[:5]))
    pay_actions = {t["storeAction"] for t in pay_lc["transitions"]}
    check("PAY-7", "payment transitions use identifyPayment, parkUnidentified, markNotCustomerPayment, reversePayment and recordPayment",
          {"identifyPayment", "parkUnidentified", "markNotCustomerPayment", "reversePayment", "recordPayment"} <= pay_actions,
          str(sorted(x for x in pay_actions if x)))
    rev = next(t for t in pay_lc["transitions"] if t["id"] == "PAY-6")
    check("PAY-8", "reversal is modelled: Applied → Needs review with Undo within 24 hours or an explicit reverse with a reason",
          rev["from"] == "applied" and rev["to"] == "needs_review" and rev["storeAction"] == "reversePayment"
          and "24 hours" in rev["guard"] and "reason" in rev["guard"].lower(), rev["guard"])

    # ---------------------------------------------------------- 10. promise lifecycle
    set_section("10. Promise lifecycle against the seed")
    prom_lc = lcs["promise"]
    qmap = prom_lc.get("seedStatusMapping", {})
    q_live = Counter(qmap["map"][p["status"]] for p in promises)
    check("PROM-1", "promise seed mapping covers all 8 seed statuses; lifecycle counts: active 8 (6 active + likely + at risk), received 5, kept 3, kept early 4, kept late 1, broken 2",
          set(qmap.get("map", {})) == set(promise_status_counts) and qmap["map"]["likely"] == "active" and qmap["map"]["at_risk"] == "active"
          and all(v in [s["id"] for s in prom_lc["states"]] for v in qmap["map"].values())
          and dict(q_live) == {"active": 8, "received": 5, "kept": 3, "kept_early": 4, "kept_late": 1, "broken": 2}
          and qmap.get("counts") == {"active": 6, "received": 5, "partly_kept": 0, "kept": 3, "kept_early": 4, "kept_late": 1, "broken": 2, "superseded": 0, "cancelled": 0},
          f"live={dict(q_live)}")
    quals = qmap.get("qualifiers", {})
    likely_ok = all(p["firmness"] == "vague" for p in promises if p["status"] == "likely")
    atrisk_ok = all(p["firmness"] == "conditional" for p in promises if p["status"] == "at_risk")
    check("PROM-2", "qualifiers: likely = vague active shown as Likely in Likely by 31 Dec; at_risk = conditional active shown as At risk with no outlook bucket",
          quals.get("likely") == {"firmness": "vague", "displayLabel": "Likely", "outlookBucket": "likely_by_31_dec"}
          and quals.get("at_risk") == {"firmness": "conditional", "displayLabel": "At risk", "outlookBucket": None}
          and likely_ok and atrisk_ok,
          f"likely={[p['id'] for p in promises if p['status'] == 'likely']} at_risk={[p['id'] for p in promises if p['status'] == 'at_risk']}")
    outcome_bad = []
    for p in promises:
        st, d = p["status"], p.get("promisedFor")
        if st in {"kept_early", "kept", "kept_late"}:
            if not (d and p.get("keptOn")):
                outcome_bad.append(p["id"] + " missing date")
                continue
            gap = (dt.date.fromisoformat(d) - dt.date.fromisoformat(p["keptOn"])).days
            if st == "kept_early" and gap < 6:
                outcome_bad.append(f"{p['id']} kept_early gap {gap}")
            if st == "kept" and not (0 <= gap <= 5):
                outcome_bad.append(f"{p['id']} kept gap {gap}")
            if st == "kept_late" and not (gap < 0 and p.get("lateDays") == -gap):
                outcome_bad.append(f"{p['id']} kept_late gap {gap}")
        if st == "broken":
            if not d or p.get("keptOn") or p.get("brokenDays") != (TODAY - dt.date.fromisoformat(d)).days:
                outcome_bad.append(p["id"] + " broken")
    check("PROM-3", "outcome states agree with the seed dates: kept early ≥6 days ahead, kept 0–5 days ahead or on the date, kept late after the date, broken with matching brokenDays",
          not outcome_bad and {"kept_early": 4, "kept": 3, "kept_late": 1, "broken": 2} == {k: promise_status_counts[k] for k in ("kept_early", "kept", "kept_late", "broken")},
          "; ".join(outcome_bad))
    rec = [p for p in promises if p["status"] == "received"]
    rec_bad = [p["id"] for p in rec if not (p.get("txnId") in pay_by_id and pay_by_id[p["txnId"]]["state"] == "needs_review"
                                            and pay_by_id[p["txnId"]]["proposedCustomerId"] == p["customerId"])]
    check("PROM-4", "the 5 Received promises (P3, P9, P11, P17, P22) each point at a credit waiting in Payments review for the same customer",
          sorted(p["id"] for p in rec) == ["P11", "P17", "P22", "P3", "P9"] and not rec_bad,
          f"received={[p['id'] for p in rec]} bad={rec_bad}")
    act = [p for p in promises if p["status"] == "active"]
    check("PROM-5", "the 6 Active promises are firm and dated after 22 Dec (P4, P5, P12, P16, P18, P23)",
          sorted(p["id"] for p in act) == ["P12", "P16", "P18", "P23", "P4", "P5"]
          and all(p["firmness"] == "firm" and p["promisedFor"] > "2026-12-22" for p in act),
          str([(p["id"], p["promisedFor"]) for p in act]))
    check("PROM-6", "firmness labels: 20 firm, 2 vague (P10, P20), 1 conditional (P14); the firmness list declares firm, vague, conditional",
          dict(promise_firm_counts) == {"firm": 20, "vague": 2, "conditional": 1}
          and [f["id"] for f in prom_lc.get("firmness", [])] == ["firm", "vague", "conditional"]
          and sorted(p["id"] for p in promises if p["firmness"] == "vague") == ["P10", "P20"],
          str(dict(promise_firm_counts)))
    targets = {t["to"] for t in prom_lc["transitions"]}
    check("PROM-7", "every non-initial promise state is the target of a transition (received, partly kept, kept, kept early, kept late, broken, superseded, cancelled)",
          set(EXPECTED_LIFECYCLES["promise"]["states"]) - {"active"} <= targets, str(sorted(targets)))

    # ---------------------------------------------------------- 11. sequence run lifecycle
    set_section("11. Sequence run lifecycle against the seed")
    seq_lc = lcs["sequenceRun"]
    smap = seq_lc.get("seedStatusMapping", {})
    model_counts = smap.get("counts", {})
    exp_counts = {"on_track": 2, "awaiting_approval": 3, "paused": 25, "stopped": 2, "not_started": 0, "completed": 0, "cancelled": 0}
    check("SEQ-1", "sequence run counts match the seed: 2 on track, 3 awaiting approval, 25 paused, 2 stopped",
          model_counts == exp_counts and run_status_counts == {"on_track": 2, "awaiting_approval": 3}
          and n_paused == 25 and n_stopped == 2,
          f"model={model_counts}")
    seq_actions = {t["storeAction"] for t in seq_lc["transitions"]}
    check("SEQ-2", "sequence transitions use startSequence, sendNextStep, approveFinalNotice, pauseSequence, resumeSequence, closeDispute, setDoNotEmail, cancelSequence and recordPayment",
          {"startSequence", "sendNextStep", "approveFinalNotice", "pauseSequence", "resumeSequence", "closeDispute", "setDoNotEmail", "cancelSequence", "recordPayment"} <= seq_actions,
          str(sorted(x for x in seq_actions if x)))
    seq_pairs = {(t["from"], t["to"], t["storeAction"]) for t in seq_lc["transitions"]}
    check("SEQ-3", "key sequence edges exist: start (not_started→on_track), approve final notice (→completed), resume (paused→on_track), close dispute, stop on do-not-contact, complete on payment",
          ("not_started", "on_track", "startSequence") in seq_pairs
          and ("awaiting_approval", "completed", "approveFinalNotice") in seq_pairs
          and ("paused", "on_track", "resumeSequence") in seq_pairs
          and ("paused", "on_track", "closeDispute") in seq_pairs
          and ("on_track", "stopped", "setDoNotEmail") in seq_pairs
          and ("on_track", "completed", "recordPayment") in seq_pairs,
          str(sorted(seq_pairs)))

    # ---------------------------------------------------------- 12. outlook
    set_section("12. Outlook against the seed and data-notes")
    ol = b["outlook"]
    ob = {x["id"]: x for x in ol.get("buckets", [])}
    check("OUT-1", "outlook declares the 8 buckets in order, at the 22 Dec 09:30 clock, for the manager's month-end question",
          [x["id"] for x in ol.get("buckets", [])] == ["in_bank", "in_review", "promised_by_31_dec", "likely_by_31_dec", "at_risk", "not_customer_receipt", "january_firm_promises", "broken_promises"]
          and ol.get("asOf") == meta["scriptedNow"] and ol.get("monthEnd") == "2026-12-31"
          and ol.get("question") == "How much will we collect this month?",
          ol.get("question", ""))
    check("OUT-2", "In the bank: ₹19,37,160 from the 10 applied credits",
          ob["in_bank"]["figure"] == in_bank == 1937160 and ob["in_bank"]["count"] == 10
          and sorted(ob["in_bank"]["items"]) == applied_txns and inr(in_bank) in doc,
          inr(in_bank))
    check("OUT-3", "In review: ₹15,24,940 from the 11 credits awaiting confirmation",
          ob["in_review"]["figure"] == in_review == 1524940 and ob["in_review"]["count"] == 11
          and sorted(ob["in_review"]["items"]) == sorted(p["txnId"] for p in by_state["needs_review"]) and inr(in_review) in doc,
          inr(in_review))
    check("OUT-4", "Promised by 31 Dec: ₹1,70,900 from P12 only",
          ob["promised_by_31_dec"]["figure"] == sum(p["amount"] for p in promised_dec) == 170900
          and ob["promised_by_31_dec"]["items"] == [p["id"] for p in promised_dec] == ["P12"] and inr(170900) in doc,
          str([p["id"] for p in promised_dec]))
    check("OUT-5", "Likely by 31 Dec: ₹3,79,700 from P10 only",
          ob["likely_by_31_dec"]["figure"] == sum(p["amount"] for p in likely_promises) == 379700
          and ob["likely_by_31_dec"]["items"] == [p["id"] for p in likely_promises] == ["P10"] and inr(379700) in doc,
          str([p["id"] for p in likely_promises]))
    atr = ob["at_risk"]
    pend = atr.get("pendingDeduction", {})
    check("OUT-6", "At risk: ₹14,04,050 across R-07, R-13, R-16, R-37, plus ₹35,000 pending credit note on R-33 (₹14,39,050 including it)",
          atr["figure"] == at_risk_total == 1404050 and sorted(atr["items"]) == sorted(r["id"] for r in open_dispute_replies) == ["R-07", "R-13", "R-16", "R-37"]
          and atr["count"] == 4 and pend.get("figure") == cn_total == 35000 and pend.get("items") == ["R-33"]
          and atr.get("totalIncludingPendingDeduction") == 1439050 and inr(1404050) in doc and inr(35000) in doc,
          f"{inr(at_risk_total)} + {inr(cn_total)}")
    unid = ob["not_customer_receipt"]
    check("OUT-7", "Not a customer receipt: ₹1,22,500 from the 3 unidentified credits",
          unid["figure"] == unid_sum == 122500 and unid["count"] == 3
          and sorted(unid["items"]) == sorted(p["txnId"] for p in by_state["unidentified"]) and inr(122500) in doc,
          inr(unid_sum))
    jan = ob["january_firm_promises"]
    check("OUT-8", "January firm promises: ₹18,74,770 from P4, P5, P16, P18, P23",
          jan["figure"] == sum(p["amount"] for p in jan_firm) == 1874770
          and sorted(jan["items"]) == sorted(p["id"] for p in jan_firm) == ["P16", "P18", "P23", "P4", "P5"] and inr(1874770) in doc,
          str(sorted(p["id"] for p in jan_firm)))
    brk = ob["broken_promises"]
    check("OUT-9", "Broken promises: ₹2,59,070 from P6 (7 days late) and P8 (3 days late)",
          brk["figure"] == broken_total == 259070 and sorted(brk["items"]) == sorted(p["id"] for p in broken_promises) == ["P6", "P8"]
          and inr(259070) in doc,
          f"{inr(broken_total)}")
    br = ol.get("bridge", {})
    check("OUT-10", "Headline bridge: ₹19,37,160 → ₹34,62,100 after clearing the 11 review payments → ₹36,33,000 with P12; ₹62,55,360 outside this month",
          br.get("inBank") == in_bank and br.get("afterReviewCleared") == in_bank + in_review == 3462100
          and br.get("withPromisedBalance") == in_bank + in_review + sum(p["amount"] for p in promised_dec) == 3633000
          and br.get("totalBook") == total_book == 9888360 and br.get("outsideThisMonth") == total_book - 3633000 == 6255360
          and inr(3462100) in doc and inr(3633000) in doc and inr(6255360) in doc,
          f"{inr(in_bank)} → {inr(3462100)} → {inr(3633000)} · outside {inr(6255360)}")
    ai = ol.get("allIdentifiedApplied", {})
    ded_items = {(d["type"], d["amount"], d["invoiceNo"]) for d in ai.get("deductionItems", [])}
    check("OUT-11", "if every identified credit is applied: cash ₹34,62,100; outstanding ₹64,26,260; after ₹35,830 deductions ₹63,90,430; 19 closed, 4 part-paid, 20 untouched",
          ai.get("cash") == cash_all == 3462100 and ai.get("outstandingBeforeDeductions") == outstanding_before_ded == 6426260
          and ai.get("deductions") == ded_all == 35830 and ded_items == {("tds", 830, "INV-119"), ("credit_note", 35000, "INV-135")}
          and ai.get("outstandingAfterDeductions") == total_book - cash_all - ded_all == 6390430
          and ai.get("closedInvoices") == len(post_closed) == 19 and ai.get("partPaidInvoices") == post_part
          and ai.get("untouchedInvoices") == len(post_untouched) == 20
          and inr(6426260) in doc and inr(6390430) in doc and inr(35830) in doc,
          f"cash {inr(cash_all)} · outstanding {inr(outstanding_before_ded)} · after deductions {inr(total_book - cash_all - ded_all)}")
    excl = {e["id"]: e for e in ol.get("exclusions", [])}
    ls_items = excl.get("likely_settled_by_payment", {}).get("items", [])
    ls_ok = (isinstance(ls_items, list) and len(ls_items) == 2
             and all(isinstance(x, dict) for x in ls_items)
             and sorted(x["replyId"] for x in ls_items) == ["R-03", "R-23"]
             and all(reply_by_id[x["replyId"]]["reading"].get("outlookTreatment") == "likely_settled_by_payment"
                     and x["invoiceNo"] in reply_by_id[x["replyId"]]["invoiceNos"]
                     and x["txnId"] in pay_by_id and pay_by_id[x["txnId"]]["amount"] == x["amount"] for x in ls_items))
    atr_ids = set(atr["items"]) | set(pend.get("items", []))
    check("OUT-12", "R-03 (Kaveri ₹78,110, TXN90022) and R-23 (Indus ₹54,010, TXN90024) are excluded from At risk as probably settled; conditional P14 is excluded from Promised and Likely",
          ls_ok and not ({"R-03", "R-23"} & atr_ids) and sum(x["amount"] for x in ls_items) == 132120
          and "P14" not in [p["id"] for p in promised_dec] + [p["id"] for p in likely_promises]
          and prom_by_id["P14"]["firmness"] == "conditional",
          f"likely settled total {inr(sum(x['amount'] for x in ls_items))}")
    note_figs = [inr(x) for x in (1937160, 1524940, 170900, 379700, 1404050, 35000, 122500, 1874770, 259070)]
    missing_notes_figs = [f for f in note_figs if f not in data_notes]
    check("OUT-13", "docs/data-notes.md §5.2 carries the same 9 figures", not missing_notes_figs, str(missing_notes_figs))

    # ---------------------------------------------------------- 13. attention
    set_section("13. Attention and Today's seed state")
    att = b["attention"]
    ssc = att.get("seedStateCheck", {})
    cards = ssc.get("decideNow", [])
    check("ATT-1", "at most six individual cards: maxIndividualCards 6 equals the six Decide-now cards, ranked by value at stake × urgency × age",
          att.get("maxIndividualCards") == 6 and len(cards) == 6 and [c["slot"] for c in cards] == [1, 2, 3, 4, 5, 6]
          and att.get("rankingFormula") == "value at stake × urgency × age",
          f"cards={len(cards)}")
    expected_values = [pay_by_id["TXN90006"]["amount"], pay_by_id["TXN90020"]["amount"], pay_by_id["TXN90004"]["amount"],
                       pay_by_id["TXN90024"]["amount"], prom_by_id["P6"]["amount"], None]
    check("ATT-2", "card values at stake match the seed (₹1,67,610 + ₹3,85,180 + ₹40,670 + ₹54,010 + ₹50,000 = ₹6,97,470) and the headline total checks out",
          [c["valueAtStake"] for c in cards] == expected_values
          and ssc.get("headlineTotal") == sum(v for v in expected_values if v) == 697470
          and inr(697470) in doc and "6 things need you today" in ssc.get("headline", ""),
          f"{inr(sum(v for v in expected_values if v))}")
    expected_refs = [
        {"TXN90006"},
        {"TXN90020", "R-33"},
        {"TXN90004", "R-19"},
        {"TXN90024", "R-23"},
        {"P6", "R-10"},
        {"R-27"},
    ]
    cards_ok = all(set(c["refs"]) == expected_refs[i] for i, c in enumerate(cards)) and cards[5].get("invoiceNo") == "INV-127" \
        and cards[5].get("invoiceValue") == inv_by_no["INV-127"]["amount"] == 474070
    check("ATT-3", "the six cards cite the right seed records: Trident split, Bharat Glass credit note, Ganga TDS, Indus conflict, Mehta broken promise, Konkan 'Ok'",
          cards_ok, str([c["refs"] for c in cards]))
    groups = {g["id"]: g for g in ssc.get("groups", [])}
    mp = groups.get("more_payments", {})
    featured = {"TXN90006", "TXN90020", "TXN90004", "TXN90024"}
    more_txns = sorted(p["txnId"] for p in by_state["needs_review"] if p["txnId"] not in featured)
    more_total = sum(pay_by_id[x]["amount"] for x in more_txns)
    disputes_requests = sorted(r["id"] for r in replies if r["state"] == "needs_review" and r["intent"] in {"dispute", "request"})
    check("ATT-4", "Also waiting groups match the seed: 7 more payments ₹8,77,470; 3 unidentified ₹1,22,500; 10 disputes/requests (R-25 the extension); 3 final-notice drafts",
          mp.get("items") == more_txns and mp.get("count") == 7 and mp.get("total") == more_total == 877470
          and groups.get("unidentified_credits", {}).get("items") == sorted(p["txnId"] for p in by_state["unidentified"])
          and groups.get("unidentified_credits", {}).get("total") == 122500
          and groups.get("disputes_and_requests", {}).get("items") == disputes_requests and len(disputes_requests) == 10
          and "R-25" in disputes_requests and reply_by_id["R-25"]["reading"].get("requestType") == "extension_request"
          and sum(1 for x in disputes_requests if reply_by_id[x]["intent"] == "dispute") == 7
          and groups.get("final_notice_drafts", {}).get("items") == ["INV-118", "INV-136", "INV-137"],
          f"more={more_txns} disputes_requests={len(disputes_requests)}")
    srcs = {s["id"]: s for s in att["badgeRules"]["topBarSources"]}
    not_sure = sorted(r["id"] for r in replies if r["state"] == "needs_review" and r["band"] == "unsure")
    check("ATT-5", "top-bar badges only for payments to review (11), final notices awaiting approval (3) and replies marked Not sure (2: R-18, R-27)",
          list(srcs) == ["payments_needing_review", "final_notices_awaiting_approval", "replies_not_sure"]
          and srcs["payments_needing_review"]["seedItems"] == sorted(p["txnId"] for p in by_state["needs_review"]) and srcs["payments_needing_review"]["seedCount"] == 11
          and srcs["final_notices_awaiting_approval"]["seedItems"] == ["INV-118", "INV-136", "INV-137"] and srcs["final_notices_awaiting_approval"]["seedCount"] == 3
          and srcs["replies_not_sure"]["seedItems"] == not_sure == ["R-18", "R-27"] and srcs["replies_not_sure"]["seedCount"] == 2
          and [srcs[x]["blocksMoney"] for x in srcs] == [True, True, False],
          f"not_sure={not_sure}")
    side = {s["id"]: s for s in att["badgeRules"]["sidebar"]}
    check("ATT-6", "sidebar badges match their lists: Replies 30 needs review, Payments 11 needs review, Memory 2 pending suggestions",
          side["sidebar_replies"]["seedCount"] == len(review_replies) == 30
          and side["sidebar_payments"]["seedCount"] == len(by_state["needs_review"]) == 11
          and side["sidebar_memory"]["seedCount"] == len(suggestions) == 2 and side["sidebar_memory"]["seedItems"] == ["SUG-1", "SUG-2"],
          str({k: v["seedCount"] for k, v in side.items()}))
    rules_text = " ".join(att["badgeRules"]["rules"])
    ec = Counter(e["type"] for e in events)
    check("ATT-7", "badge rules say every badge equals its list and no vanity counters; handled log rule names 'Handled for you' and Undo, and its summary matches the 32 activity events",
          "matches the number of items" in rules_text and "no vanity counters" in rules_text.lower()
          and "Handled for you" in att["handledLog"]["rule"] and "Undo" in att["handledLog"]["rule"]
          and ec == {"payment_applied": 10, "followup_sent": 14, "reply_recorded": 5, "rule_learned": 1, "suggestion_raised": 2}
          and "14 follow-ups" in att["handledLog"]["seedSummary"] and "32 activity events" in att["handledLog"]["seedSummary"],
          str(dict(ec)))

    # ---------------------------------------------------------- 14. docs & plan
    set_section("14. Human doc, plan and data-notes consistency")
    line_count = len(doc.splitlines())
    check("DOC-1", "docs/behaviour-model.md exists, is substantial, names behaviour.json as its machine-readable twin and is pinned for Phase 4 and Phase 6",
          doc_path.exists() and line_count >= 150 and "behaviour.json" in doc and "Phase 4" in doc and "Phase 6" in doc,
          f"{line_count} lines")
    missing_doc = []
    for j in b["autonomy"]:
        if not token_in(doc, j["id"]):
            missing_doc.append("job:" + j["id"])
    for p in pause:
        if not token_in(doc, p["id"]):
            missing_doc.append("pause:" + p["id"])
    for x in b["bands"]:
        if x["id"] not in doc or x["name"] not in doc:
            missing_doc.append("band:" + x["id"])
    for s in b["metrics"]:
        if s["metric"] not in doc:
            missing_doc.append("metric:" + s["id"])
    check("DOC-2", "the human doc names every autonomy job, pause reason, band (id and name) and success metric", not missing_doc, "; ".join(missing_doc[:8]))
    missing_lc = []
    for name, lc in lcs.items():
        for s in lc["states"]:
            if not token_in(doc, s["id"]):
                missing_lc.append(f"{name}.state.{s['id']}")
        for t in lc["transitions"]:
            if not token_in(doc, t["id"]):
                missing_lc.append(f"{name}.{t['id']}")
    check("DOC-3", "the human doc lists every lifecycle state and every transition ID", not missing_lc, "; ".join(missing_lc[:10]))
    band_phrases = ["27 clear", "12 call", "2 unsure", "10 clear", "11 call", "3 unsure"]
    conflict_doc_missing = [x for x in conflict_replies + conflict_payments if x not in doc]
    check("DOC-4", "the doc carries the band counts and every conflict example from the model",
          all(p in doc for p in band_phrases) and not conflict_doc_missing, str(conflict_doc_missing) or " / ".join(band_phrases))
    doc_figs = [inr(x) for x in (1937160, 1524940, 170900, 379700, 1404050, 35000, 122500, 1874770, 259070, 3462100, 3633000, 6255360, 6426260, 6390430, 35830, 697470, 877470)]
    missing_doc_figs = [f for f in doc_figs if f not in doc]
    card_missing = [c["cardId"] for c in cards if c["cardId"] not in doc]
    check("DOC-5", "every headline figure, bridge figure, card ID and today headline appears in the human doc",
          not missing_doc_figs and not card_missing and "6 things need you today" in doc, "; ".join(missing_doc_figs + card_missing))
    total_checks = len(results) + 5  # DOC-6 to DOC-10 are the five checks still to be appended
    check("DOC-6", "the doc states how to run the checker and quotes this report's result and path",
          "python -I -X utf8 scripts/validate_behaviour.py" in doc and "docs/phase1-verification.md" in doc
          and f"{total_checks}/{total_checks} checks passed" in doc,
          f"expected phrase: {total_checks}/{total_checks} checks passed")
    sec19 = plan_text.split("#### 1.9 Outputs and exit checklist", 1)[1].split("\n---", 1)[0] if "#### 1.9 Outputs and exit checklist" in plan_text else ""
    check("DOC-7", "plan.md §1.9 has all six checkboxes ticked and points at the Phase 1 outputs",
          sec19.count("- [x]") == 6 and "- [ ]" not in sec19 and "docs/behaviour-model.md" in sec19 and "behaviour.json" in sec19,
          f"ticked={sec19.count('- [x]')} unticked={sec19.count('- [ ]')}")
    tree_needles = ["behaviour.json", "behaviour-types.ts", "behaviour.ts", "behaviour-model.md", "phase1-verification.md", "validate_behaviour.py"]
    missing_tree = [n for n in tree_needles if n not in plan_text]
    check("DOC-8", "plan.md §5.2 project layout lists behaviour.json, behaviour-types.ts, behaviour.ts, behaviour-model.md, phase1-verification.md and validate_behaviour.py",
          not missing_tree, str(missing_tree))
    check("DOC-9", "docs/data-notes.md records the validate_behaviour.py command and the Phase 1 reconciliations in §14",
          "validate_behaviour.py" in data_notes and "Phase 1" in data_notes and "INV-132" in data_notes and "12 Dec" in data_notes,
          "data-notes mentions validate_behaviour.py and the reconciliations")
    check("DOC-10", "data-notes §5.4 derivation and its check line match the recomputed states (8 payment-in-review, 4 promise-paused, 32 open)",
          "2 + 7 + 1 + 1 + 1 + 8 + 1 + 1 + 1 + 4 + 5 = 32" in data_notes
          and "INV-109, 111, 131, 132" in data_notes,
          "sum line present")

    # ================================================================== report
    passed = sum(1 for r in results if r[3])
    failed = [r for r in results if not r[3]]
    lines = []
    lines.append("# Phase 1 verification report")
    lines.append("")
    lines.append("Generated by `scripts/validate_behaviour.py` against `prototype/src/data/behaviour.json`, the Phase 0 seed and the documentation.")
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
    lines.append("## Behaviour model at a glance")
    lines.append("")
    lines.append("| Item | Value |")
    lines.append("|---|---|")
    lines.append(f"| Bands (replies) | {reply_band_counts.get('clear', 0)} clear · {reply_band_counts.get('call', 0)} call · {reply_band_counts.get('unsure', 0)} unsure |")
    lines.append(f"| Bands (payments) | {pay_band_counts.get('clear', 0)} clear · {pay_band_counts.get('call', 0)} call · {pay_band_counts.get('unsure', 0)} unsure |")
    lines.append(f"| Conflicts | {len(conflict_replies)} replies · {len(conflict_payments)} payments (all band call) |")
    lines.append(f"| Pause reasons | {len(pause)} ({len(state_reasons)} derived states + {sum(1 for p in pause if p['sequenceState'] is None)} non-state holds) |")
    lines.append(f"| Sequences | 5 active (2 on track, 3 awaiting approval) · {n_paused} paused · {n_stopped} stopped |")
    lines.append(f"| Outlook | in the bank {inr(in_bank)} · in review {inr(in_review)} · promised {inr(170900)} · likely {inr(379700)} · at risk {inr(at_risk_total)} + {inr(cn_total)} · not receipts {inr(unid_sum)} |")
    lines.append(f"| Bridge | {inr(in_bank)} → {inr(3462100)} → {inr(3633000)} · outside this month {inr(6255360)} |")
    lines.append(f"| Today | 6 cards worth {inr(697470)}; also waiting: 7 payments {inr(877470)} · 3 unidentified {inr(122500)} · 10 disputes/requests · 3 final notices |")
    lines.append(f"| Lifecycles | {sum(len(lc['states']) for lc in lcs.values())} states · {len(all_tids)} transitions across {len(lcs)} lifecycles |")
    lines.append("")
    (DOCS / "phase1-verification.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    for sec, cid, desc, ok, detail in failed:
        print(f"FAIL [{cid}] {desc} :: {detail}")
    print(f"{passed}/{len(results)} checks passed -> docs/phase1-verification.md")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
