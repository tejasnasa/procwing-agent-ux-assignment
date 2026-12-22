#!/usr/bin/env python3
"""Phase 2 information architecture validator.

Independently re-reads the Phase 0 seed, behaviour.json, docs/data-notes.md,
plan.md and docs/information-architecture.md, then checks
prototype/src/data/ia.json against them: objects and counts, shell and sidebar,
route map and static-export rules, cross-links and their reverses, the story of
the scripted day and the nine-step demo path, and Today's queue in the seed
state. Writes docs/ia-verification.md and exits non-zero if any check fails.

Run from the repository root:  python -I -X utf8 scripts/validate_ia.py
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "prototype" / "src" / "data" / "seed"
DATA = ROOT / "prototype" / "src" / "data"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)

TODAY = dt.date(2026, 12, 22)

results: list[tuple[str, str, str, bool, str]] = []
section = "General"
plan_text = ""


def set_section(name: str) -> None:
    global section
    section = name


def check(cid: str, desc: str, cond: bool, detail: str = "") -> None:
    results.append((section, cid, desc, bool(cond), detail))


def load_seed(name: str):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def inr(n) -> str:
    """Indian digit grouping, e.g. 167610 -> ₹1,67,610."""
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
    return re.search(rf"(?<![A-Za-z0-9_-]){re.escape(token)}(?![A-Za-z0-9_-])", text) is not None


def resolve_path(data, path: str):
    """Resolve a simplified JSON path like customers[].contacts[] or replies[].reading."""
    if path == "$":
        return [data]
    cur = [data]
    for seg in path.split("."):
        if seg.endswith("[]"):
            key = seg[:-2]
            nxt = []
            for o in cur:
                if not isinstance(o, dict) or key not in o:
                    raise KeyError(key)
                v = o[key]
                if isinstance(v, list):
                    nxt.extend(x for x in v if x is not None)
                elif v is not None:
                    nxt.append(v)
            cur = nxt
        else:
            nxt = []
            for o in cur:
                if not isinstance(o, dict) or seg not in o:
                    raise KeyError(seg)
                v = o[seg]
                if v is not None:
                    nxt.append(v)
            cur = nxt
    return cur


def plan_range(start: str, end: str) -> str:
    if start not in plan_text:
        return ""
    after = plan_text.split(start, 1)[1]
    return after.split(end, 1)[0] if end in after else after


def main() -> int:
    global plan_text
    # ------------------------------------------------------------------ load
    meta_seed = load_seed("meta.json")
    customers = load_seed("customers.json")["customers"]
    invoices = load_seed("invoices.json")["invoices"]
    replies = load_seed("replies.json")["replies"]
    payments = load_seed("payments.json")["payments"]
    promises = load_seed("promises.json")["promises"]
    pb = load_seed("playbook.json")
    rules_doc = load_seed("rules.json")
    rules, suggestions = rules_doc["rules"], rules_doc["suggestions"]
    events = load_seed("activity.json")["events"]
    sequences = load_seed("sequences.json")
    scenarios = load_seed("scenarios.json")["scenarios"]
    behaviour = json.loads((DATA / "behaviour.json").read_text(encoding="utf-8"))

    doc_path = DOCS / "information-architecture.md"
    doc = doc_path.read_text(encoding="utf-8") if doc_path.exists() else ""
    data_notes = (DOCS / "data-notes.md").read_text(encoding="utf-8")
    plan_text = (ROOT / "plan.md").read_text(encoding="utf-8")

    ia = None
    parse_error = ""
    try:
        ia_text = (DATA / "ia.json").read_text(encoding="utf-8")
        ia = json.loads(ia_text, object_pairs_hook=_no_duplicate_keys)
    except Exception as exc:  # noqa: BLE001 - reported as a failed check
        parse_error = str(exc)
        ia_text = ""
    if ia is None:
        ia = {"meta": {}, "objects": [], "supportingObjects": [], "shell": {}, "routes": {}, "overlays": [],
              "crossLinks": [], "story": {}, "todayQueue": {}, "decisions": []}

    cust_by_id = {c["id"]: c for c in customers}
    inv_by_no = {i["invoiceNo"]: i for i in invoices}
    reply_by_id = {r["id"]: r for r in replies}
    pay_by_id = {p["txnId"]: p for p in payments}
    prom_by_id = {p["id"]: p for p in promises}
    rule_by_id = {r["id"]: r for r in rules}
    sugg_by_id = {s["id"]: s for s in suggestions}
    event_by_id = {e["id"]: e for e in events}
    contact_by_id = {c["id"]: c for cust in customers for c in cust["contacts"]}
    scenario_ids = {s["id"] for s in scenarios}
    seed_universe = (set(cust_by_id) | set(contact_by_id) | set(inv_by_no) | set(reply_by_id)
                     | set(pay_by_id) | set(prom_by_id) | set(rule_by_id) | set(sugg_by_id)
                     | set(event_by_id) | {pb["id"]})

    # ------------------------------------------------------------ seed facts
    by_state = defaultdict(list)
    for p in payments:
        by_state[p["state"]].append(p)
    applied = by_state["applied"]
    needs_review = by_state["needs_review"]
    unidentified = by_state["unidentified"]
    applied_cash = defaultdict(int)
    for p in applied:
        for a in p["applied"]["allocations"]:
            applied_cash[a["invoiceNo"]] += a["amount"]
    paid_invoices = {i["invoiceNo"] for i in invoices if applied_cash[i["invoiceNo"]] == i["amount"]}
    open_invoices = [i for i in invoices if i["invoiceNo"] not in paid_invoices]
    review_replies = [r for r in replies if r["state"] == "needs_review"]
    active_runs = sequences["activeRuns"]
    active_invoice_nos = {r["invoiceNo"] for r in active_runs}
    awaiting_runs = [r for r in active_runs if r["status"] == "awaiting_approval"]

    # Independent sequence-state derivation (data-notes §5.4, first match wins).
    derived_states = {}
    for inv in open_invoices:
        no = inv["invoiceNo"]
        if no in active_invoice_nos:
            continue
        cust = cust_by_id[inv["customerId"]]
        primary = next((c for c in cust["contacts"] if c["role"] == "primary"), cust["contacts"][0])
        on_reply = [r for r in replies if no in r["invoiceNos"]]
        rec_pay = [p for p in needs_review if p["proposals"] and p["proposals"][0]["recommended"]
                   and any(a["invoiceNo"] == no for a in p["proposals"][0]["allocations"])]
        if "do_not_email" in primary["flags"]:
            state = "stopped"
        elif any(r["intent"] == "dispute" for r in on_reply):
            state = "paused_dispute"
        elif any(r["intent"] == "stop" and r["reading"].get("subtype") == "wrong_contact_stop" for r in on_reply):
            state = "paused_stop_request"
        elif any(r["intent"] == "out_of_office" and r["reading"].get("returnDate") for r in on_reply):
            state = "paused_ooo"
        elif any(r["intent"] == "already_paid" and (r["reading"].get("bankMatch") or {}).get("status") == "none" for r in on_reply):
            state = "paused_claimed_paid"
        elif rec_pay:
            state = "paused_payment_review"
        elif any(r["intent"] == "request" and r["reading"].get("requestType") == "extension_request" for r in on_reply):
            state = "paused_extension"
        elif any(r["intent"] == "unclear" for r in on_reply):
            state = "paused_unclear_reply"
        elif any(p["firmness"] == "vague" and p["status"] in ("active", "likely") and no in p["invoiceNos"] for p in promises):
            state = "paused_vague_promise"
        elif any(p["firmness"] == "firm" and p["status"] == "active" and no in p["invoiceNos"] for p in promises):
            state = "paused_promise"
        else:
            state = "unknown"
        derived_states[no] = state
    derived_paused = sum(1 for s in derived_states.values() if s.startswith("paused_"))
    derived_stopped = sum(1 for s in derived_states.values() if s == "stopped")

    proposal_allocs = [a for p in payments for pr in p["proposals"] for a in pr["allocations"]]
    proposal_deds = [d for p in payments for pr in p["proposals"] for d in pr["deductions"]]
    applied_allocs = [a for p in applied for a in p["applied"]["allocations"]]
    applied_deds = [d for p in applied for d in p["applied"]["deductions"]]
    prop_count = sum(len(p["proposals"]) for p in payments)
    applied_prop_allocs = sum(len(pr["allocations"]) for p in applied for pr in p["proposals"])
    review_prop_allocs = sum(len(pr["allocations"]) for p in needs_review for pr in p["proposals"])
    mirror_ok = all(p["applied"]["allocations"] == p["proposals"][0]["allocations"]
                    and p["applied"]["deductions"] == p["proposals"][0]["deductions"]
                    and p["proposals"][0]["recommended"] for p in applied)

    # ------------------------------------------------------------- 1. shape
    set_section("1. IA model files and shape")
    required_sections = ["meta", "objects", "shell", "routes", "crossLinks", "story", "todayQueue", "decisions"]
    order = [k for k in ia.keys() if k in required_sections]
    check("IA-1", "ia.json parses with no duplicate keys and has all 8 required top-level sections in order (plus supportingObjects and overlays)",
          not parse_error and all(k in ia for k in required_sections) and order == required_sections
          and "supportingObjects" in ia and "overlays" in ia,
          parse_error or str(list(ia.keys())))
    m = ia.get("meta", {})
    check("IA-2", "meta names Phase 2, version phase2-1.0, the 22 Dec clock, the hand-authored note, the human doc and the checker",
          m.get("version") == "phase2-1.0" and "Phase 2" in str(m.get("phase", ""))
          and m.get("scriptedDate") == "2026-12-22" and m.get("scriptedNow") == "2026-12-22T09:30:00+05:30"
          and m.get("humanDoc") == "docs/information-architecture.md"
          and m.get("checkedBy") == "scripts/validate_ia.py -> docs/ia-verification.md"
          and "hand-authored" in str(m.get("authoredBy", "")).lower() and bool(m.get("title")),
          f"{m.get('version')} {m.get('scriptedNow')}")
    lines_ia = ia_text.splitlines()
    check("IA-3", "ia.json is pretty-printed with 2-space indentation and no tab characters",
          bool(ia_text) and not any("\t" in l for l in lines_ia) and len(lines_ia) > 100
          and any(l.startswith('  "meta": {') for l in lines_ia),
          f"{len(lines_ia)} lines")
    types_path = DATA / "ia-types.ts"
    ts_exists = DATA / "ia.ts"
    types_text = types_path.read_text(encoding="utf-8") if types_path.exists() else ""
    ts_text = ts_exists.read_text(encoding="utf-8") if ts_exists.exists() else ""
    needed_ifaces = ["InformationArchitecture", "IAMeta", "WorkspaceObject", "ShellConfig", "RouteMap", "Overlay", "CrossLink", "Story", "TodayQueue", "IADecision"]
    missing_ifaces = [n for n in needed_ifaces if f"interface {n}" not in types_text]
    check("IA-4", "ia-types.ts declares InformationArchitecture and every section interface; ia.ts exports IA and re-exports the types (needs resolveJsonModule)",
          types_path.exists() and not missing_ifaces and "import iaJson from \"./ia.json\"" in ts_text
          and "export const IA = iaJson as unknown as InformationArchitecture" in ts_text
          and 'export type * from "./ia-types"' in ts_text and "resolveJsonModule" in ts_text,
          f"missing={missing_ifaces} ts={len(ts_text)} chars")
    all_ids = ([o["id"] for o in ia.get("objects", [])] + [o["id"] for o in ia.get("supportingObjects", [])]
               + [s["id"] for s in ia.get("shell", {}).get("sidebar", [])]
               + [r["path"] for r in ia.get("routes", {}).get("map", [])]
               + [o["id"] for o in ia.get("overlays", [])]
               + [x["id"] for x in ia.get("crossLinks", [])]
               + [c["cardId"] for c in ia.get("todayQueue", {}).get("decideNow", [])]
               + [g["id"] for g in ia.get("todayQueue", {}).get("groups", [])]
               + [d["id"] for d in ia.get("decisions", [])])
    id_dupes = sorted(k for k, c in Counter(all_ids).items() if c > 1)
    check("IA-5", "all IDs are unique across objects, supporting objects, sidebar, routes, overlays, cross-links, cards, groups and decisions",
          not id_dupes, f"{len(all_ids)} ids, {len(id_dupes)} duplicates {id_dupes[:5]}")
    overlay_kinds = {"side-panel", "sheet", "toast", "popover", "menu", "drawer"}
    ov_ok = all(o.get("id") and o.get("kind") in overlay_kinds and o.get("name") and o.get("note") for o in ia.get("overlays", []))
    dec_ok = len(ia.get("decisions", [])) >= 5 and all(d.get("id") and d.get("decision") and d.get("why") for d in ia.get("decisions", []))
    check("IA-6", "overlays are declared with valid kinds and notes; decisions list every judgement call with an id, decision and why",
          len(ia.get("overlays", [])) >= 6 and ov_ok and dec_ok,
          f"{len(ia.get('overlays', []))} overlays, {len(ia.get('decisions', []))} decisions")

    # ----------------------------------------------------------- 2. objects
    set_section("2. Objects against the seed")
    sec21 = plan_range("#### 2.1 Objects the workspace is built around", "#### 2.2")
    plan_objects = []
    for line in sec21.splitlines():
        if line.startswith("| ") and not line.startswith("| Object") and not line.startswith("|---"):
            plan_objects.append(line.split("|")[1].strip())
    expected_obj_ids = ["customer", "contact", "invoice", "playbook", "sequence_run", "reply", "extraction",
                        "promise", "payment", "allocation", "deduction", "memory_rule", "activity_event"]
    objs = ia.get("objects", [])
    check("OBJ-1", "all 13 objects of plan §2.1 are present in order with matching names",
          [o["name"] for o in objs] == plan_objects and len(plan_objects) == 13
          and [o["id"] for o in objs] == expected_obj_ids,
          str([o["id"] for o in objs]))
    all_objs = objs + ia.get("supportingObjects", [])
    req_obj_fields = ["id", "name", "whatItIs", "keyFields", "livesOn", "seedSource", "idField", "count", "countNote", "storage"]
    bad_obj = [o.get("id", "?") for o in all_objs
               if any(not o.get(f) for f in req_obj_fields) or not isinstance(o.get("keyFields"), list)
               or not isinstance(o.get("livesOn"), list) or not isinstance(o.get("count"), int) or o["count"] <= 0]
    check("OBJ-2", "every object (13 + supporting) carries id, name, whatItIs, keyFields, livesOn, seedSource, idField, count, countNote and storage",
          not bad_obj and len(all_objs) == 14, str(bad_obj))
    src_bad = []
    for o in all_objs:
        ss = o.get("seedSource", {})
        try:
            fdata = load_seed(ss["file"])
            if ss["rootKey"] != "$" and ss["rootKey"] not in fdata:
                src_bad.append(f"{o['id']}:rootKey")
            resolve_path(fdata, ss["path"])
            for extra in ss.get("alsoPaths", []):
                resolve_path(fdata, extra)
        except Exception as exc:  # noqa: BLE001
            src_bad.append(f"{o['id']}:{exc}")
    check("OBJ-3", "every seedSource file, rootKey, path and alsoPath exists and resolves against prototype/src/data/seed",
          not src_bad, "; ".join(src_bad[:6]))
    recomputed_counts = {
        "customer": len(customers), "contact": len(contact_by_id), "invoice": len(invoices), "playbook": 1,
        "sequence_run": len(open_invoices), "reply": len(replies), "extraction": sum(1 for r in replies if isinstance(r.get("reading"), dict)),
        "promise": len(promises), "payment": len(payments),
        "allocation": len(proposal_allocs) + len(applied_allocs), "deduction": len(proposal_deds) + len(applied_deds),
        "memory_rule": len(rules), "activity_event": len(events), "pending_suggestion": len(suggestions),
    }
    model_counts = {o["id"]: o["count"] for o in all_objs}
    check("OBJ-4", "every object count equals the count recomputed independently from the seed (20/22/43/1/32/41/41/23/24/39/2/10/32/2)",
          model_counts == recomputed_counts, f"model={model_counts} recomputed={recomputed_counts}")
    seq_obj = next(o for o in all_objs if o["id"] == "sequence_run")
    check("OBJ-5", "sequence runs are 32 open invoices = 5 seeded active runs + 27 derived states (25 paused + 2 stopped), matching meta and playbook usage",
          len(open_invoices) == 32 and len(active_runs) == 5 and len(derived_states) == 27
          and derived_paused == 25 and derived_stopped == 2
          and seq_obj.get("count") == 32 and "5" in seq_obj.get("countNote", "") and "27" in seq_obj.get("countNote", "")
          and meta_seed["followupInFlight"] == {"active": 5, "onTrack": 2, "awaitingApproval": 3, "paused": 25, "stopped": 2}
          and pb["usage"] == {"activeRuns": 5, "onTrack": 2, "awaitingApproval": 3, "pausedRuns": 25, "stoppedRuns": 2},
          f"open={len(open_invoices)} active={len(active_runs)} derived={len(derived_states)} paused={derived_paused} stopped={derived_stopped}")

    def object_records(oid):
        if oid == "contact":
            return list(contact_by_id.values())
        if oid == "extraction":
            return [{"replyId": r["id"], "intent": r["intent"], "band": r["band"], "reading": r["reading"]} for r in replies]
        if oid == "allocation":
            return [{"txnId": p["txnId"], "proposalId": pr["id"], **a} for p in payments for pr in p["proposals"] for a in pr["allocations"]] + \
                   [{"txnId": p["txnId"], "proposalId": "applied", **a} for p in applied for a in p["applied"]["allocations"]]
        if oid == "deduction":
            return [{"txnId": p["txnId"], "proposalId": pr["id"], **d} for p in payments for pr in p["proposals"] for d in pr["deductions"]] + \
                   [{"txnId": p["txnId"], "proposalId": "applied", **d} for p in applied for d in p["applied"]["deductions"]]
        if oid == "playbook":
            return [pb]
        if oid == "sequence_run":
            return active_runs
        o = next(x for x in all_objs if x["id"] == oid)
        return resolve_path(load_seed(o["seedSource"]["file"]), o["seedSource"]["path"])

    key_bad = []
    for o in all_objs:
        if o["id"] == "extraction":
            for rec in object_records("extraction"):
                for k in o["keyFields"]:
                    if k not in rec:
                        key_bad.append(f"extraction.{k}")
                        break
            continue
        recs = object_records(o["id"])
        for rec in recs:
            for k in o["keyFields"]:
                if k not in rec:
                    key_bad.append(f"{o['id']}.{k}")
                    break
    check("OBJ-6", "every keyField exists on every seeded record of each object (embedded allocation/deduction records included)",
          not key_bad and all(len(object_records(o["id"])) == o["count"] for o in all_objs if o["id"] != "sequence_run")
          and len(object_records("sequence_run")) == 5, "; ".join(sorted(set(key_bad))[:8]))
    ext_obj = next(o for o in all_objs if o["id"] == "extraction")
    kbi = ext_obj.get("keyFieldsByIntent", {})
    intents = {r["intent"] for r in replies}
    ext_bad = []
    if set(kbi) != intents or len(intents) != 9:
        ext_bad.append(f"intents {sorted(intents)} vs {sorted(kbi)}")
    for r in replies:
        for k in kbi.get(r["intent"], []):
            if k not in r["reading"]:
                ext_bad.append(f"{r['id']}.{k}")
    check("OBJ-7", "Extraction keyFieldsByIntent covers all 9 reply intents and every reading has its intent's structured fields",
          not ext_bad, "; ".join(ext_bad[:8]))
    alloc_obj = next(o for o in all_objs if o["id"] == "allocation")
    ded_obj = next(o for o in all_objs if o["id"] == "deduction")
    check("OBJ-8", "embedded Allocation/Deduction mapping: 28 proposal allocations + 11 applied mirrors = 39; 28 distinct; deductions 2 + 0; applied mirrors proposals[0] for all 10",
          len(proposal_allocs) == 28 and len(applied_allocs) == 11 and alloc_obj.get("count") == 39
          and alloc_obj.get("distinctCount") == 28 and mirror_ok
          and alloc_obj.get("seedSource", {}).get("path") == "payments[].proposals[].allocations[]"
          and alloc_obj.get("seedSource", {}).get("alsoPaths") == ["payments[].applied.allocations[]"]
          and len(proposal_deds) == 2 and len(applied_deds) == 0 and ded_obj.get("count") == 2
          and ded_obj.get("seedSource", {}).get("path") == "payments[].proposals[].deductions[]"
          and ded_obj.get("seedSource", {}).get("alsoPaths") == ["payments[].applied.deductions[]"],
          f"proposal={len(proposal_allocs)} applied={len(applied_allocs)} ded={len(proposal_deds)} mirror={mirror_ok}")
    alloc_types = Counter(a["type"] for a in proposal_allocs)
    check("OBJ-9", "allocation composition: 28 proposal allocations = 19 settlement + 9 partial (11 in applied proposals + 17 in review proposals)",
          len(proposal_allocs) == 28 and alloc_types == {"settlement": 19, "partial": 9}
          and applied_prop_allocs == 11 and review_prop_allocs == 17 and prop_count == 27
          and "19 settlement" in alloc_obj.get("countNote", "") and "9 partial" in alloc_obj.get("countNote", ""),
          str(dict(alloc_types)))
    ded_records = object_records("deduction")
    ded_ok = (any(d["txnId"] == "TXN90004" and d["type"] == "tds" and d["amount"] == 830 and d["status"] == "approved_now"
                  and d["invoiceNo"] == "INV-119" for d in ded_records)
              and any(d["txnId"] == "TXN90020" and d["type"] == "credit_note" and d["amount"] == 35000
                      and d["status"] == "pending_document" and d["invoiceNo"] == "INV-135" for d in ded_records))
    check("OBJ-10", "the 2 deductions are TXN90004 TDS ₹830 approved_now on INV-119 and TXN90020 credit note ₹35,000 pending_document on INV-135",
          ded_ok and len(ded_records) == 2 and "TXN90004" in ded_obj.get("countNote", "") and "TXN90020" in ded_obj.get("countNote", ""), "")
    storage_expected = {
        "customer": "stored", "contact": "embedded", "invoice": "stored", "playbook": "stored",
        "sequence_run": "derived", "reply": "stored", "extraction": "embedded", "promise": "stored",
        "payment": "stored", "allocation": "embedded", "deduction": "embedded", "memory_rule": "stored",
        "activity_event": "stored", "pending_suggestion": "stored",
    }
    storage_model = {o["id"]: o["storage"] for o in all_objs}
    check("OBJ-11", "storage classification is explicit: 9 stored objects, 4 embedded (contact, extraction, allocation, deduction) and 1 derived (sequence run)",
          storage_model == storage_expected, str(storage_model))
    route_paths = {r["path"] for r in ia.get("routes", {}).get("map", [])}

    def route_matches(p: str) -> bool:
        """True when a concrete path matches a static route or a [param] route pattern."""
        if p in route_paths:
            return True
        for rp in route_paths:
            if "[" in rp:
                pat = "^" + "/".join("[^/]+" if (x.startswith("[") and x.endswith("]")) else re.escape(x) for x in rp.split("/")) + "$"
                if re.match(pat, p):
                    return True
        return False
    lives_bad = [f"{o['id']}:{p}" for o in all_objs for p in o["livesOn"] if p not in route_paths]
    check("OBJ-12", "every livesOn route exists in the route map", not lives_bad, "; ".join(lives_bad[:8]))
    id_bad = []
    for o in all_objs:
        f = o["idField"]
        if f in ("replyId",) and o["id"] == "extraction":
            if len({r["id"] for r in replies}) != 41:
                id_bad.append("extraction.replyId")
            continue
        if "+" in f:
            continue
        recs = object_records(o["id"])
        vals = [rec.get(f) for rec in recs]
        if any(v is None for v in vals) or len(set(vals)) != len(vals):
            id_bad.append(f"{o['id']}:{f}")
    check("OBJ-13", "idField values are present and unique on every stored/embedded object (composite IDs declared for allocation/deduction, derived replyId for extraction)",
          not id_bad, str(id_bad))
    sup = ia.get("supportingObjects", [])
    check("OBJ-14", "the 2 pending suggestions are accounted for as a supporting object sourced from rules.json suggestions[]",
          len(objs) == 13 and len(sup) == 1 and sup[0]["id"] == "pending_suggestion" and sup[0]["name"] == "Pending suggestion"
          and sup[0]["count"] == 2 and sup[0]["seedSource"]["file"] == "rules.json" and sup[0]["seedSource"]["rootKey"] == "suggestions"
          and set(sugg_by_id) == {"SUG-1", "SUG-2"}, str([o["id"] for o in sup]))
    dn_needles = ["| Customers | 20 |", "| Contacts | 22", "| Invoices | 43", "| Replies | 41",
                  "| Bank credits | 24", "| Promises | 23", "| Memory rules | 10", "| Pending suggestions | 2",
                  "| Activity events | 32", "| Active sequence runs | 5"]
    missing_dn = [n for n in dn_needles if n not in data_notes]
    check("OBJ-15", "data-notes §2 inventory lists the same object counts as the model",
          not missing_dn, str(missing_dn))

    # ------------------------------------------------------------- 3. shell
    set_section("3. Shell: sidebar, top bar, Ask, settings and badges")
    sec22 = plan_range("#### 2.2 Navigation and global shell", "#### 2.3")
    sidebar_rows = []
    for line in sec22.splitlines():
        if line.startswith("| ") and not line.startswith("| Sidebar item") and not line.startswith("|---"):
            cells = [c.strip() for c in line.strip("|").split("|")]
            if len(cells) == 4:
                sidebar_rows.append(cells)
    sidebar = ia.get("shell", {}).get("sidebar", [])
    expected_side_ids = ["today", "replies", "payments", "invoices", "followups", "memory"]
    check("SHL-1", "sidebar has the 6 destinations of plan §2.2 in order (Today, Replies, Payments, Invoices, Follow-ups, Memory)",
          [s["label"] for s in sidebar] == [r[0] for r in sidebar_rows]
          and [s["id"] for s in sidebar] == expected_side_ids and len(sidebar_rows) == 6,
          str([s["label"] for s in sidebar]))
    side_bad = []
    for i, s in enumerate(sidebar):
        if i < len(sidebar_rows):
            _, _, question, landing = sidebar_rows[i]
            if s["question"] != question:
                side_bad.append(f"{s['id']}.question")
            if s["landingView"] != landing:
                side_bad.append(f"{s['id']}.landingView")
        if s["route"] not in route_paths:
            side_bad.append(f"{s['id']}.route")
    check("SHL-2", "every sidebar item has icon, question, route and landing view matching plan §2.2, and its route exists in the route map",
          not side_bad and all(s.get("icon") for s in sidebar), "; ".join(side_bad))
    check("SHL-3", "sidebar icons are Sun, Inbox, Banknote, FileText, Send, Sparkles (lucide names for the plan §2.2 icon ideas)",
          [s["icon"] for s in sidebar] == ["Sun", "Inbox", "Banknote", "FileText", "Send", "Sparkles"],
          str([s["icon"] for s in sidebar]))
    beh_side = {s["id"]: s for s in behaviour["attention"]["badgeRules"]["sidebar"]}
    expected_badges = [None, "sidebar_replies", "sidebar_payments", None, None, "sidebar_memory"]
    check("SHL-4", "badgeSourceId maps Replies→sidebar_replies, Payments→sidebar_payments, Memory→sidebar_memory and is null elsewhere; ids exist in behaviour.json",
          [s["badgeSourceId"] for s in sidebar] == expected_badges
          and all(b in beh_side for b in expected_badges if b), str([s["badgeSourceId"] for s in sidebar]))
    ia_badges = {b["badgeSourceId"]: b for b in ia["shell"]["badgeRules"]["sidebar"]}
    badge_ok = (ia_badges["sidebar_replies"]["seedCount"] == beh_side["sidebar_replies"]["seedCount"] == len(review_replies) == 30
                and ia_badges["sidebar_payments"]["seedCount"] == beh_side["sidebar_payments"]["seedCount"] == len(needs_review) == 11
                and ia_badges["sidebar_memory"]["seedCount"] == beh_side["sidebar_memory"]["seedCount"] == len(suggestions) == 2
                and ia_badges["sidebar_memory"].get("seedItems") == ["SUG-1", "SUG-2"])
    check("SHL-5", "sidebar badge counts equal behaviour.json and the recomputed lists: Replies 30, Payments 11, Memory 2 (SUG-1, SUG-2)",
          badge_ok, str({k: v["seedCount"] for k, v in ia_badges.items()}))
    topbar = ia["shell"]["topBar"]
    check("SHL-6", "top bar items are ordered page title/breadcrumb, Ask input, sync chip, date chip, avatar; breadcrumb example and Ask placeholder match plan",
          [t["id"] for t in topbar] == ["page-title", "ask-input", "sync-chip", "date-chip", "avatar"]
          and "Customers › Trident Hardware Mart" in topbar[0].get("description", "")
          and topbar[1].get("placeholder") == "Ask ProcWing or search… ⌘K",
          str([t["id"] for t in topbar]))
    sync = topbar[2]
    pop = sync.get("popover", {})
    scripted = dt.date.fromisoformat(meta_seed["scriptedDate"])
    date_text = f"{scripted.strftime('%a')} {scripted.day} {scripted.strftime('%b')}"
    check("SHL-7", "sync chip text and popover (600 ms, Refresh now, No new transactions), date chip 'Tue 22 Dec' matching the seed date, and avatar/settings links",
          sync.get("text") == "Bank feed updated 21 Dec, 11:59 pm"
          and pop.get("lastRefresh") == "21 Dec, 11:59 pm" and pop.get("action") == "Refresh now"
          and pop.get("refreshMs") == 600 and pop.get("result") == "No new transactions"
          and sync.get("opens") == "sync-popover"
          and topbar[3].get("text") == "Tue 22 Dec" == date_text
          and topbar[4].get("opens") == "avatar-menu" and topbar[4].get("linksTo") == "/settings",
          f"date={date_text}")
    ask = ia["shell"]["ask"]
    qs = ["What's due next week?", "Show open disputes", "Which promises are broken?", "What's Trident's full position?",
          "What changed since yesterday?", "What should I focus on today?", "How much will we collect this month?"]
    ask_ok = (ask.get("placeholder") == "Ask ProcWing or search… ⌘K"
              and any("top-bar" in x for x in ask.get("inputLocations", []))
              and any("sidebar foot" in x for x in ask.get("inputLocations", []))
              and "Enter" in ask.get("enterBehaviour", "") and ask.get("panel") == "ask-panel"
              and ask.get("openFullView", {}).get("label") == "Open full view"
              and ask.get("openFullView", {}).get("to") == "/ask" and "/ask" in route_paths
              and ask.get("deepLink", {}).get("example") == "/ask?q=outlook"
              and ask.get("suggestedQuestions") == qs
              and all(q in plan_text for q in qs))
    check("SHL-8", "Ask: persistent top-bar and sidebar-foot input, Enter opens the side panel, 'Open full view' → /ask, /ask?q=outlook deep link, 7 plan §4.8 questions",
          ask_ok, f"questions={len(ask.get('suggestedQuestions', []))}")
    settings = ia["shell"]["settings"]
    item_ids = [i["id"] for i in settings.get("items", [])]
    fnc = settings.get("finalNoticeConfirmation", {})
    settings_ok = (settings.get("isWorkDestination") is False and settings.get("inSidebar") is False
                   and "avatar" in settings.get("behind", "") and settings.get("route") == "/settings" and "/settings" in route_paths
                   and all(x in item_ids for x in ["autonomy-defaults", "sending-window", "notifications", "reset-demo", "data-notes"])
                   and fnc.get("seedAffectedCount") == len(awaiting_runs) == 3
                   and "confirmation" in fnc.get("confirmation", "").lower() and "3" in fnc.get("confirmation", "")
                   and all(x in fnc.get("confirmation", "") for x in ("INV-118", "INV-136", "INV-137"))
                   and settings.get("componentGallery", {}).get("route") == "/settings/components"
                   and settings.get("componentGallery", {}).get("inNavigation") is False
                   and settings.get("componentGallery", {}).get("linkedFrom") == "/settings")
    check("SHL-9", "settings live behind the avatar (not a sidebar destination) with autonomy defaults, sending window, notifications, reset demo and data notes; final-notice confirmation names 3 affected sequences",
          settings_ok, f"items={item_ids}")
    br = ia["shell"]["badgeRules"]
    top_ids = [s["id"] for s in behaviour["attention"]["badgeRules"]["topBarSources"]]
    check("SHL-10", "badgeRules reference behaviour.json sidebar ids and the 3 top-bar source ids without contradicting them; Memory is not a seventh work destination and /settings/components is not in the sidebar",
          [b["badgeSourceId"] for b in br["sidebar"]] == ["sidebar_replies", "sidebar_payments", "sidebar_memory"]
          and all(i in br.get("topBarRef", "") for i in top_ids)
          and "same query" in br.get("rule", "") and "vanity" in br.get("rule", "")
          and set(s["route"] for s in sidebar) == {"/today", "/replies", "/payments", "/invoices", "/followups", "/memory"}
          and "/settings/components" not in {s["route"] for s in sidebar},
          str(top_ids))

    # ------------------------------------------------------------- 4. routes
    set_section("4. Route map and static-export rules")
    sec23 = plan_range("#### 2.3 Route map", "#### 2.4")
    plan_routes = []
    for line in sec23.splitlines():
        mt = re.match(r"^\| `([^`]+)` \| `([^`]+)` \| ([^|]+) \| ([^|]+) \|$", line)
        if mt:
            path, file, screen, _notes = mt.groups()
            plan_routes.append((path, file.replace("app/", "", 1), screen.strip().replace("`", "")))
    rmap = ia["routes"]["map"]
    check("RTE-1", "all 14 routes of plan §2.3 are present in order with matching paths",
          len(plan_routes) == 14 and [r["path"] for r in rmap] == [p[0] for p in plan_routes],
          str([r["path"] for r in rmap]))
    check("RTE-2", "every route file matches plan §2.3 (relative to prototype/src/app/: page.tsx, today/page.tsx, payments/[txnId]/page.tsx, ...)",
          [r["file"] for r in rmap] == [p[1] for p in plan_routes],
          str([r["file"] for r in rmap if r["file"] not in [p[1] for p in plan_routes]]))
    screen_bad = [(r["path"], r["screen"], p[2]) for r, p in zip(rmap, plan_routes) if r["screen"] != p[2]]
    check("RTE-3", "every route screen label matches plan §2.3", not screen_bad, str(screen_bad[:3]))
    sec52 = plan_range("#### 5.2 Project layout", "#### 5.3")
    missing_tree = [r["file"] for r in rmap if r["file"] not in sec52]
    check("RTE-4", "every route file appears in the plan §5.2 project layout tree", not missing_tree, str(missing_tree))
    kinds = {r["path"]: r["kind"] for r in rmap}
    params = {r["path"]: r["params"] for r in rmap}
    dynamic_expected = {"/payments/[txnId]": ["txnId"], "/invoices/[invoiceNo]": ["invoiceNo"],
                        "/customers/[slug]": ["slug"], "/followups/playbooks/[id]": ["id"]}
    check("RTE-5", "kinds are 1 redirect (/), 4 dynamic routes with the right params, and 9 static routes with empty params",
          kinds.get("/") == "redirect"
          and {k: v for k, v in kinds.items() if v == "dynamic"} == {k: "dynamic" for k in dynamic_expected}
          and params["/"] == [] and all(params[k] == v for k, v in dynamic_expected.items())
          and all(params[r["path"]] == [] for r in rmap if r["kind"] == "static")
          and sum(1 for r in rmap if r["kind"] == "static") == 9,
          str(Counter(kinds.values())))
    root = rmap[0]
    check("RTE-6", "/ redirects to /today via client-side router.replace (static export has no server redirects); /today is the default landing",
          root.get("redirectTo") == "/today" and "/today" in route_paths
          and 'router.replace("/today")' in root.get("notes", "")
          and "no server redirects" in root.get("notes", "")
          and "default landing" in rmap[1].get("notes", "").lower(), root.get("notes", ""))
    dyn_ok = True
    dyn_detail = []
    for r in rmap:
        if r["kind"] != "dynamic":
            continue
        g = r.get("generateStaticParams", {})
        try:
            fdata = load_seed(g["seedFile"])
            recs = [fdata] if g["rootKey"] == "$" else fdata[g["rootKey"]]
            vals = [rec[g["idField"]] for rec in (recs if isinstance(recs, list) else [recs])]
            expect_count = {"payments.json": 24, "invoices.json": 43, "customers.json": 20, "playbook.json": 1}[g["seedFile"]]
            if g["count"] != len(vals) or g["count"] != expect_count or g["example"] not in vals:
                dyn_ok = False
            dyn_detail.append(f"{r['path']}:{g['count']}:{g['example']}")
        except Exception as exc:  # noqa: BLE001
            dyn_ok = False
            dyn_detail.append(f"{r['path']}:{exc}")
    check("RTE-7", "generateStaticParams counts recomputed from the seed (payments 24, invoices 43, customers 20, playbooks 1) and example IDs/slugs exist",
          dyn_ok and len(dyn_detail) == 4, ", ".join(dyn_detail))
    unk = ia["routes"]["unknownIdState"]
    check("RTE-8", "unknown dynamic IDs render a small 'not in this workspace' state and never fail the build",
          "not in this workspace" in unk.get("text", "") and "not in this workspace" in unk.get("behaviour", "")
          and ("never fails" in unk.get("behaviour", "") or "never throws" in unk.get("behaviour", "")), unk.get("text", ""))
    flags = {f["flag"]: f for f in ia["routes"]["queryFlags"]}
    check("RTE-9", "query flags ?fresh=1 (clean demo start, clears saved localStorage) and ?presenter=1 (presenter mode, hides demo chip) work on any route",
          set(flags) == {"fresh", "presenter"} and flags["fresh"]["query"] == "?fresh=1"
          and flags["presenter"]["query"] == "?presenter=1"
          and all(f.get("appliesTo") == "any route" for f in flags.values())
          and "localStorage" in flags["fresh"]["purpose"] and "router.replace" in flags["fresh"]["purpose"]
          and "demo chip" in flags["presenter"]["purpose"], str(sorted(flags)))
    url_examples = [u["example"] for u in ia["routes"]["urlState"]]
    url_ok = ("/replies?filter=needs-review&id=R-27" in url_examples and "/ask?q=outlook" in url_examples
              and ia["routes"].get("urlStateWrittenWith") == "router.replace"
              and all(u["example"].split("?")[0] in route_paths for u in ia["routes"]["urlState"])
              and reply_by_id["R-27"]["state"] == "needs_review")
    check("RTE-10", "urlState keeps filters/selection in query (e.g. /replies?filter=needs-review&id=R-27, /ask?q=outlook) and writes with router.replace; examples resolve",
          url_ok, str(url_examples))
    rules_txt = " ".join(r["rule"] for r in ia["routes"]["staticExportRules"]).lower()
    rule_needles = ["output: 'export'", "trailingslash: true", "unoptimized", "no route handlers", "server actions",
                    "cookies()", "headers()", "middleware", "isr", "redirects/rewrites", "router.replace('/today')",
                    "generatestaticparams", "not in this workspace", "usesearchparams()", "<suspense>",
                    "router.replace()", "skip" + "hydration", "rehydrate()", "hydrated",
                    "?fresh=1", "next/font/google", "fonts.googleapis.com"]
    missing_rules = [n for n in rule_needles if n not in rules_txt]
    check("RTE-11", "static-export rules cover output export/trailingSlash/unoptimized images, no server features, client redirect, generateStaticParams, Suspense, router.replace, hydration, ?fresh=1 and next/font",
          not missing_rules and len(ia["routes"]["staticExportRules"]) >= 8, str(missing_rules[:6]))
    gallery = next(r for r in rmap if r["path"] == "/settings/components")
    check("RTE-12", "/settings/components exists, is linked only from Settings and is not in navigation or the sidebar",
          gallery["kind"] == "static" and "not linked in navigation" in gallery.get("notes", "").lower()
          and "/settings/components" not in {s["route"] for s in sidebar}
          and settings.get("componentGallery", {}).get("inNavigation") is False,
          gallery.get("notes", ""))

    # -------------------------------------------------------- 5. cross-links
    set_section("5. Cross-links and reverses")
    links = ia["crossLinks"]
    link_by_id = {l["id"]: l for l in links}
    overlay_ids = {o["id"] for o in ia["overlays"]}
    shape_bad = []
    for l in links:
        for f in ("id", "from", "click", "to", "toKind", "carries", "seedRefs"):
            if f not in l or (isinstance(l[f], str) and not l[f].strip()):
                shape_bad.append(f"{l.get('id', '?')}.{f}")
        if l.get("toKind") not in ("route", "overlay"):
            shape_bad.append(f"{l['id']}.toKind")
        has_rev = "reverseLinkId" in l and l["reverseLinkId"]
        has_cut = "reverseCut" in l and l["reverseCut"]
        if has_rev == has_cut:
            shape_bad.append(f"{l['id']}.reverse")
        if has_cut and not str(l["reverseCut"].get("reason", "")).strip():
            shape_bad.append(f"{l['id']}.reason")
    check("XL-1", "every cross-link has id, from, click, to, toKind, carries and seedRefs, and exactly one of reverseLinkId or reverseCut{reason}",
          not shape_bad, "; ".join(shape_bad[:8]))
    sec24 = plan_range("#### 2.4 How the screens connect", "#### 2.5")
    plan24_rows = [l for l in sec24.splitlines() if l.startswith("| ") and not l.startswith("| From") and not l.startswith("|---")]
    by_row = {}
    for l in links:
        if "planRow" in l:
            by_row.setdefault(l["planRow"], []).append(l)
    row_map = {
        1: ("today-card-review-split", "/payments/TXN90006", "route"),
        2: ("today-outlook-how-worked-out", "ask-panel", "overlay"),
        3: ("invoice-start-followup", "start-followup-sheet", "overlay"),
        4: ("reply-understood-invoice-chip", "/invoices/INV-127", "route"),
        5: ("reply-already-paid-view-bank-credit", "/payments/TXN90002", "route"),
        6: ("payments-step1-continue-step2", "/payments/TXN90006", "route"),
        7: ("allocator-record-payment", "/invoices/INV-133", "route"),
        8: ("memory-rule-where-from", "/replies?filter=all&id=R-40", "route"),
        9: ("ask-answer-entity-row", "/invoices/INV-132", "route"),
        10: ("correction-toast-see-learned", "/memory?highlight=<newRuleId>", "route"),
    }
    rows_ok = len(plan24_rows) == 10 and all(len(by_row.get(n, [])) == 1 for n in range(1, 11))
    rows_detail = []
    for n in range(1, 11):
        if len(by_row.get(n, [])) == 1:
            l = by_row[n][0]
            cid, target, kind = row_map[n]
            if l["id"] != cid or l["to"] != target or l["toKind"] != kind:
                rows_ok = False
                rows_detail.append(f"row{n}:{l['id']}->{l['to']}")
        else:
            rows_ok = False
    check("XL-2", "all 10 rows of plan §2.4 are represented once each by planRow 1-10 with the right Today/Invoice/Reply/Payments targets",
          rows_ok and len(plan24_rows) == 10, "; ".join(rows_detail) or f"rows={len(plan24_rows)}")
    row_extras = {
        1: ("carries", ["TXN90006", "selected"]),
        2: ("carries", ["Ask", "outlook"]),
        3: ("carries", ["pre-selected"]),
        4: ("carries", ["Invoice selected"]),
        5: ("carries", ["applied", "TXN90002"]),
        6: ("carries", ["customer", "Step 2"]),
        7: ("viaOverlay", ["record-payment-toast"]),
        8: ("carries", ["highlighted"]),
        9: ("carries", ["Entity selected"]),
        10: ("carries", ["highlighted"]),
    }
    extra_bad = []
    for n, (field, needles) in row_extras.items():
        if len(by_row.get(n, [])) != 1:
            extra_bad.append(f"row{n}")
            continue
        l = by_row[n][0]
        if field == "viaOverlay":
            if l.get("viaOverlay") not in needles:
                extra_bad.append(f"row{n}.viaOverlay")
        else:
            for nd in needles:
                if nd.lower() not in l.get(field, "").lower():
                    extra_bad.append(f"row{n}.{field}:{nd}")
    check("XL-3", "each §2.4 row carries the promised context: payment selected, same outlook figures, invoice pre-selected, toast with Undo, highlighted source, entity selected",
          not extra_bad, "; ".join(extra_bad))
    target_bad = []
    for l in links:
        to = l["to"]
        if l["toKind"] == "route":
            if not route_matches(to.split("?")[0]):
                target_bad.append(f"{l['id']}:{to}")
        else:
            if to not in overlay_ids:
                target_bad.append(f"{l['id']}:{to}")
        if l.get("viaOverlay") and l["viaOverlay"] not in overlay_ids:
            target_bad.append(f"{l['id']}:via:{l['viaOverlay']}")
    check("XL-4", "every route target exists in routes.map, every overlay target exists in overlays, and every viaOverlay is declared",
          not target_bad, "; ".join(target_bad[:8]))
    sym_bad = []
    paired = 0
    cuts = 0
    for l in links:
        if l.get("reverseLinkId"):
            paired += 1
            other = link_by_id.get(l["reverseLinkId"])
            if not other or other.get("reverseLinkId") != l["id"]:
                sym_bad.append(l["id"])
        else:
            cuts += 1
    check("XL-5", "reverse links pair symmetrically or carry a conscious cut reason (8 pairs = 16 links, 3 cuts, 19 links in all)",
          not sym_bad and paired == 16 and cuts == 3 and len(links) == 19,
          f"pairs={paired // 2} pairedLinks={paired} cuts={cuts} bad={sym_bad}")
    ref_bad = []
    for l in links:
        for ref in l.get("seedRefs", []):
            if ref not in seed_universe:
                ref_bad.append(f"{l['id']}:{ref}")
    check("XL-6", "every seedRef cited by a cross-link resolves to a real seed object (customer, contact, invoice, reply, payment, promise, rule, suggestion, event, playbook)",
          not ref_bad, "; ".join(ref_bad[:8]))
    specific_ok = (
        pay_by_id["TXN90002"]["state"] == "applied"
        and pay_by_id["TXN90002"]["applied"]["allocations"][0]["invoiceNo"] == "INV-104"
        and reply_by_id["R-05"]["reading"]["bankMatch"]["txnId"] == "TXN90002"
        and rule_by_id["R10"]["source"].get("replyId") == "R-40"
        and "INV-127" in reply_by_id["R-27"]["invoiceNos"]
        and inv_by_no["INV-132"]["amount"] == 584590
        and {a["invoiceNo"] for a in next(p for p in payments if p["txnId"] == "TXN90006")["proposals"][0]["allocations"]} == {"INV-133", "INV-134"}
    )
    check("XL-7", "the seeded evidence behind the links is real: TXN90002 applied to INV-104 matching R-05's UTR; R10 came from R-40; R-27 is on INV-127; TXN90006 fits INV-133+INV-134",
          specific_ok, "")
    pairs_expected = [
        ("invoice-start-followup", "start-followup-sheet-invoice-chip"),
        ("reply-understood-invoice-chip", "invoice-timeline-reply"),
        ("reply-already-paid-view-bank-credit", "payment-applied-evidence-reply"),
        ("payments-step1-continue-step2", "payments-step2-back-step1"),
        ("allocator-record-payment", "invoice-paid-history-view-payment"),
        ("memory-rule-where-from", "reply-rule-learned"),
        ("ask-answer-entity-row", "entity-ask-about-this"),
        ("correction-toast-see-learned", "memory-new-rule-where-from"),
    ]
    pair_bad = []
    for a, b in pairs_expected:
        if a not in link_by_id or b not in link_by_id or link_by_id[a].get("reverseLinkId") != b or link_by_id[b].get("reverseLinkId") != a:
            pair_bad.append(f"{a}<->{b}")
    pair_targets = (
        link_by_id["invoice-timeline-reply"]["to"].endswith("id=R-27")
        and link_by_id["reply-understood-invoice-chip"]["to"] == "/invoices/INV-127"
        and link_by_id["payment-applied-evidence-reply"]["to"].endswith("id=R-05")
        and link_by_id["reply-already-paid-view-bank-credit"]["to"] == "/payments/TXN90002"
        and link_by_id["reply-rule-learned"]["to"] == "/memory?highlight=R10"
        and link_by_id["memory-rule-where-from"]["to"].endswith("id=R-40")
        and link_by_id["invoice-paid-history-view-payment"]["to"] == "/payments/TXN90006"
        and link_by_id["allocator-record-payment"]["to"] == "/invoices/INV-133"
        and link_by_id["entity-ask-about-this"]["toKind"] == "overlay"
        and link_by_id["ask-answer-entity-row"]["to"] == "/invoices/INV-132"
        and link_by_id["memory-new-rule-where-from"]["to"] == "/payments/TXN90006"
        and link_by_id["start-followup-sheet-invoice-chip"]["to"] == "/invoices/[invoiceNo]"
    )
    check("XL-8", "the 8 reverse pairs are present, mutual and point at the right objects (invoice timeline↔reply, payment evidence↔reply, paid history↔payment, memory↔source, entity↔Ask, sheet↔invoice)",
          not pair_bad and pair_targets, str(pair_bad))
    needed_overlays = ["ask-panel", "start-followup-sheet", "nudge-draft-sheet", "record-payment-toast",
                       "correction-toast", "sync-popover", "avatar-menu", "data-notes-drawer"]
    check("XL-9", "all 8 declared overlays/sheets/toasts/popovers exist with a kind, name and note (ask panel, start follow-up sheet, nudge sheet, record toast, correction toast, sync popover, avatar menu, data notes drawer)",
          all(o in overlay_ids for o in needed_overlays) and all(o.get("kind") in overlay_kinds for o in ia["overlays"]),
          str(sorted(overlay_ids)))
    extra = link_by_id.get("ask-input-open-panel", {})
    check("XL-10", "the persistent Ask input on every screen is a declared cross-link to the Ask panel, with a conscious reverse cut; all carries text is substantial",
          extra.get("to") == "ask-panel" and extra.get("toKind") == "overlay" and bool(extra.get("reverseCut", {}).get("reason"))
          and "every screen" in extra.get("from", "") and all(len(l["carries"]) >= 20 for l in links),
          extra.get("id", ""))

    # -------------------------------------------------------------- 6. story
    set_section("6. Story of the scripted day")
    story = ia["story"]
    bt = story["beforeToday"]
    applied_txns = [p["txnId"] for p in applied]
    bt_pay = bt["paymentsApplied"]
    check("STO-1", "before today: 10 payments applied by ProcWing, total ₹19,37,160 and the exact 10 TXN IDs from the seed",
          bt_pay["count"] == 10 and bt_pay["total"] == sum(p["amount"] for p in applied) == 1937160
          and bt_pay["items"] == applied_txns and all(p["applied"]["by"] == "procwing" for p in applied),
          f"{bt_pay['count']} / {inr(bt_pay['total'])}")
    fu_events = [e for e in events if e["type"] == "followup_sent"]
    fu_invs = sorted({e["refs"]["invoiceNo"] for e in fu_events})
    bt_fu = bt["followupsSent"]
    check("STO-2", "before today: 14 follow-ups sent across 11 invoices, matching the 14 followup_sent activity events from 9-21 Dec",
          bt_fu["count"] == len(fu_events) == 14 and bt_fu["invoices"] == len(fu_invs) == 11
          and bt_fu["invoicesList"] == fu_invs and all("2026-12-09" <= e["at"][:10] <= "2026-12-21" for e in fu_events),
          f"{bt_fu['count']} sends / {bt_fu['invoices']} invoices")
    check("STO-3", "before today: 30 replies still in Needs review (11 auto-closed of 41); 11 credits waiting (₹15,24,940); 3 unidentified (₹1,22,500) match the seed",
          bt["repliesStillInNeedsReview"] == {"count": 30, "autoClosed": 11, "total": 41}
          and len(review_replies) == 30 and len(replies) == 41
          and bt["paymentsWaitingInNeedsReview"]["count"] == len(needs_review) == 11
          and bt["paymentsWaitingInNeedsReview"]["total"] == sum(p["amount"] for p in needs_review) == 1524940
          and bt["paymentsWaitingInNeedsReview"]["items"] == [p["txnId"] for p in needs_review]
          and bt["unidentifiedCredits"]["count"] == len(unidentified) == 3
          and bt["unidentifiedCredits"]["total"] == sum(p["amount"] for p in unidentified) == 122500
          and bt["unidentifiedCredits"]["items"] == [p["txnId"] for p in unidentified],
          "30/11/3")
    check("STO-4", "before today: 2 broken promises (₹2,59,070: P6, P8), sequence states 5 active / 2 on track / 3 awaiting / 25 paused / 2 stopped / 32 open, 32 activity events",
          bt["brokenPromises"] == {"count": 2, "total": 259070, "items": ["P6", "P8"]}
          and sum(p["amount"] for p in promises if p["status"] == "broken") == 259070
          and bt["sequenceStates"] == {"active": 5, "onTrack": 2, "awaitingApproval": 3, "paused": 25, "stopped": 2, "openInvoices": 32}
          and len(active_runs) == 5 and len(awaiting_runs) == 3 and len(open_invoices) == 32
          and derived_paused == 25 and derived_stopped == 2
          and bt["activityEvents"] == len(events) == 32, str(bt["sequenceStates"]))
    yd = story["yesterday"]
    yp_seed = [p for p in payments if p["date"] == "2026-12-21"]
    yp_items = yd["paymentsIn"]["items"]
    yp_ok = (yd["paymentsIn"]["count"] == 3 and yd["paymentsIn"]["total"] == sum(p["amount"] for p in yp_seed) == 144620
             and {i["txnId"] for i in yp_items} == {p["txnId"] for p in yp_seed}
             and all(pay_by_id[i["txnId"]]["amount"] == i["amount"] and pay_by_id[i["txnId"]]["state"] == i["state"] for i in yp_items)
             and {i["txnId"] for i in yp_items} == {"TXN90022", "TXN90024", "TXN90023"})
    check("STO-5", "yesterday's 3 credits TXN90022 ₹78,110, TXN90024 ₹54,010, TXN90023 ₹12,500 total ₹1,44,620 and match seed dates/amounts/states",
          yp_ok, str([(i["txnId"], i["amount"]) for i in yp_items]))
    yr_seed = sorted([r for r in replies if r["receivedAt"].startswith("2026-12-21")], key=lambda r: r["receivedAt"])
    yr_items = yd["repliesIn"]["items"]
    yr_ok = (yd["repliesIn"]["count"] == len(yr_seed) == 5
             and [i["replyId"] for i in yr_items] == [r["id"] for r in yr_seed] == ["R-04", "R-35", "R-23", "R-10", "R-39"]
             and all(reply_by_id[i["replyId"]]["receivedAt"] == i["receivedAt"]
                     and reply_by_id[i["replyId"]]["intent"] == i["intent"]
                     and reply_by_id[i["replyId"]]["customerName"] == i["customer"]
                     and i["invoiceNo"] in reply_by_id[i["replyId"]]["invoiceNos"] for i in yr_items))
    check("STO-6", "yesterday's 5 replies R-04, R-35, R-23, R-10, R-39 match the seed timestamps, intents, customers and invoices",
          yr_ok, str([i["replyId"] for i in yr_items]))
    yf_items = yd["followupsDelivered"]["items"]
    yf_events = sorted([e for e in events if e["type"] == "followup_sent" and e["at"].startswith("2026-12-21")], key=lambda e: e["id"])
    yf_ok = (yd["followupsDelivered"]["count"] == len(yf_events) == 4
             and [i["eventId"] for i in yf_items] == [e["id"] for e in yf_events] == ["A-22", "A-23", "A-24", "A-25"]
             and all(event_by_id[i["eventId"]]["refs"]["invoiceNo"] == i["invoiceNo"]
                     and event_by_id[i["eventId"]]["refs"]["step"] == i["step"]
                     and inv_by_no[i["invoiceNo"]]["customerName"] == i["customer"] for i in yf_items))
    check("STO-7", "yesterday's 4 follow-ups (A-22 Ganga INV-120, A-23 Bharat Glass INV-136, A-24 Eastern Jute INV-137, A-25 Mehta INV-108) match activity.json",
          yf_ok, str([i["eventId"] for i in yf_items]))
    rl_events = [e for e in events if e["type"] == "rule_learned" and e["at"].startswith("2026-12-21")]
    sg_events = [e for e in events if e["type"] == "suggestion_raised" and e["at"].startswith("2026-12-21")]
    kept_dates = {p.get("keptOn") for p in promises if p.get("keptOn")}
    st8 = (yd["rulesLearned"]["count"] == 1 and yd["rulesLearned"]["items"] == ["R3"]
           and rule_by_id["R3"]["learnedOn"] == "2026-12-21" and [e["refs"]["ruleId"] for e in rl_events] == ["R3"]
           and yd["suggestionsRaised"]["count"] == 2 and yd["suggestionsRaised"]["items"] == ["SUG-1", "SUG-2"]
           and sorted(e["refs"]["suggestionId"] for e in sg_events) == ["SUG-1", "SUG-2"]
           and all(s["raisedOn"].startswith("2026-12-21") for s in suggestions)
           and "2026-12-21" not in kept_dates and "None kept" in yd["promises"])
    check("STO-8", "yesterday's 1 rule learned (R3, 21 Dec) and 2 suggestions raised (SUG-1, SUG-2); no promise kept or broken on 21 Dec",
          st8, f"rules={yd['rulesLearned']['items']} suggestions={yd['suggestionsRaised']['items']}")
    tm = story["thisMorning"]
    beh_check = behaviour["attention"]["seedStateCheck"]
    replies_19_21 = [r for r in replies if "2026-12-19" <= r["receivedAt"][:10] <= "2026-12-21"]
    replies_rec_21 = [e for e in events if e["type"] == "reply_recorded" and e["at"].startswith("2026-12-21")]
    check("STO-9", "this morning's brief, headline, total ₹6,97,470 and total label equal behaviour.json; '9 replies' are the 9 replies received 19-21 Dec while activity records 5 on 21 Dec",
          tm["headline"] == beh_check["headline"] and tm["brief"] == f"{tm['greeting']} {tm['headline']}"
          and tm["greeting"] == "Good morning, Meera."
          and tm["headlineTotal"] == beh_check["headlineTotal"] == 697470
          and tm["headlineTotalLabel"] == beh_check["headlineTotalLabel"]
          and len(replies_19_21) == 9 and len(replies_rec_21) == 5 and "19–21 Dec" in tm["headlineBasis"],
          f"replies19-21={len(replies_19_21)} recorded21={len(replies_rec_21)}")
    # Recompute outlook from the seed.
    ob = behaviour["outlook"]["buckets"]
    beh_fig = {b["id"]: b["figure"] for b in ob}
    in_bank = sum(p["amount"] for p in applied)
    in_review = sum(p["amount"] for p in needs_review)
    promised_31 = sum(p["amount"] for p in promises if p["firmness"] == "firm" and p["status"] == "active" and p["promisedFor"] and p["promisedFor"] <= "2026-12-31")
    likely_31 = sum(p["amount"] for p in promises if p["status"] == "likely")
    at_risk = sum(r["reading"].get("amountDisputed") or 0 for r in replies if r["reading"].get("outlookTreatment") == "open_dispute")
    pend_ded = sum(r["reading"].get("amountDisputed") or 0 for r in replies if r["reading"].get("outlookTreatment") == "open_dispute_deduction")
    not_receipt = sum(p["amount"] for p in unidentified)
    jan_firm = sum(p["amount"] for p in promises if p["firmness"] == "firm" and p["status"] == "active" and p["promisedFor"] and p["promisedFor"] >= "2027-01-01")
    broken = sum(p["amount"] for p in promises if p["status"] == "broken")
    total_book = sum(i["amount"] for i in invoices)
    figs = tm["outlookCard"]["figures"]
    recomputed = {
        "inBank": in_bank, "inReview": in_review, "promisedBy31Dec": promised_31, "likelyBy31Dec": likely_31,
        "atRisk": at_risk, "atRiskPendingDeduction": pend_ded, "atRiskIncludingPendingDeduction": at_risk + pend_ded,
        "notCustomerReceipt": not_receipt, "januaryFirmPromises": jan_firm, "brokenPromises": broken,
        "afterReviewCleared": in_bank + in_review, "withPromisedBalance": in_bank + in_review + promised_31,
        "totalBook": total_book, "outsideThisMonth": total_book - (in_bank + in_review + promised_31),
    }
    beh_ok = (beh_fig["in_bank"] == in_bank and beh_fig["in_review"] == in_review
              and beh_fig["promised_by_31_dec"] == promised_31 and beh_fig["likely_by_31_dec"] == likely_31
              and beh_fig["at_risk"] == at_risk and beh_fig["not_customer_receipt"] == not_receipt
              and beh_fig["january_firm_promises"] == jan_firm and beh_fig["broken_promises"] == broken)
    check("STO-10", "this morning's outlook card figures recompute from the seed and equal behaviour.json (₹19,37,160 in bank; ₹15,24,940 in review; ₹1,70,900 promised; ₹3,79,700 likely; ₹14,04,050 + ₹35,000 at risk; bridge ₹34,62,100 / ₹36,33,000 / ₹62,55,360 outside)",
          figs == recomputed and beh_ok and tm["outlookCard"]["headline"] == "₹19.4L in the bank so far."
          and "₹19.4L" in tm["outlookCard"]["headlineBridge"] and "₹34.6L" in tm["outlookCard"]["headlineBridge"]
          and "₹36.3L" in tm["outlookCard"]["headlineBridge"],
          f"inBank={in_bank} inReview={in_review} atRisk={at_risk}")
    sp = tm["slippedPromises"]
    sp_ok = (len(sp) == 2 and [x["promiseId"] for x in sp] == ["P6", "P8"]
             and all(x["amount"] == prom_by_id[x["promiseId"]]["amount"]
                     and x["promisedFor"] == prom_by_id[x["promiseId"]]["promisedFor"]
                     and x["daysLate"] == (TODAY - dt.date.fromisoformat(x["promisedFor"])).days
                     == prom_by_id[x["promiseId"]]["brokenDays"]
                     and x["customer"] == cust_by_id[prom_by_id[x["promiseId"]]["customerId"]]["name"]
                     and x["invoiceNo"] in prom_by_id[x["promiseId"]]["invoiceNos"] for x in sp)
             and sp[0]["daysLate"] == 7 and sp[1]["daysLate"] == 3 and "Priya" in sp[0]["note"])
    check("STO-11", "the two slipped promises are P6 Mehta ₹50,000 by 15 Dec (7 days late, Priya out until 2 Jan) and P8 Vardhman ₹2,09,070 by 19 Dec (3 days late)",
          sp_ok, str([(x["promiseId"], x["daysLate"]) for x in sp]))
    cs = {x["id"]: x for x in tm["changedSinceYesterday"]}
    cs_ok = (cs.get("payments-in", {}).get("items") == ["TXN90022", "TXN90024", "TXN90023"]
             and "₹1,44,620" in cs.get("payments-in", {}).get("text", "")
             and cs.get("replies-in", {}).get("items") == ["R-04", "R-35", "R-23", "R-10", "R-39"]
             and cs.get("followups-delivered", {}).get("items") == ["INV-120", "INV-136", "INV-137", "INV-108"]
             and cs.get("rule-learned", {}).get("items") == ["R3"]
             and cs.get("suggestions-raised", {}).get("items") == ["SUG-1", "SUG-2"]
             and cs.get("promise-late", {}).get("items") == ["P8", "INV-118"]
             and all(r in seed_universe for x in cs.values() for r in x["items"]))
    check("STO-12", "changed since yesterday lists 3 payments ₹1,44,620, 5 replies, 4 follow-ups, R3, SUG-1/SUG-2 and the late P8 on INV-118; every cited ID exists",
          cs_ok, str(sorted(cs)))
    dp = story["demoPath"]
    sec25 = plan_range("#### 2.5 The story of the scripted day", "#### 2.6")
    plan_steps = re.findall(r"^\d+\. \*\*(.+?)\.\*\*", sec25, flags=re.M)
    expected_steps = ["Today", "Trident split", "Ganga TDS and Bharat Glass credit note", 'Payments "Not sure"',
                      "Replies", "Follow-ups", "Memory", "Ask ProcWing", "Return to Today"]
    step_fields_ok = all(all(s.get(f) for f in ("step", "name", "route", "whatMeeraDoes", "whatHappens", "entities", "scenarioRefs"))
                         for s in dp)
    step_routes_ok = all(route_matches(s["route"]) and all(route_matches(r) for r in s.get("alsoRoutes", [])) for s in dp)
    check("STO-13", "demoPath has exactly 9 steps numbered 1-9 whose names match plan §2.5 and whose routes exist in the route map",
          len(dp) == 9 and [s["step"] for s in dp] == list(range(1, 10)) and [s["name"] for s in dp] == plan_steps == expected_steps
          and step_fields_ok and step_routes_ok, str([s["name"] for s in dp]))
    ent_bad = sorted({e for s in dp for e in s["entities"] if e not in seed_universe})
    sc_bad = sorted({sc for s in dp for sc in s["scenarioRefs"] if sc not in scenario_ids})
    key_sc_ok = (set(dp[1]["scenarioRefs"]) >= {"S1"} and set(dp[2]["scenarioRefs"]) >= {"S2", "S3"}
                 and {"S5", "S6", "S10", "S11", "S16"} <= set(dp[4]["scenarioRefs"])
                 and "S12" in dp[3]["scenarioRefs"] and "S1" in dp[7]["scenarioRefs"])
    check("STO-14", "every demoPath entity exists in the seed and every scenarioRef exists in scenarios.json (S1, S2, S3, S5, S6, S10, S11, S12, S16 at minimum)",
          not ent_bad and not sc_bad and key_sc_ok,
          f"bad_entities={ent_bad[:5]} bad_scenarios={sc_bad}")
    # Step 2 post-state against plan Appendix B step 3 and the seed.
    s2 = dp[1]["postState"]
    tx6 = pay_by_id["TXN90006"]
    rec6 = tx6["proposals"][0]
    rec6_map = {a["invoiceNo"]: a["amount"] for a in rec6["allocations"]}
    s2_ok = (rec6["recommended"] and rec6["id"] == "exact" and rec6_map == {"INV-133": 35950, "INV-134": 131660}
             and inv_by_no["INV-133"]["amount"] == 35950 and inv_by_no["INV-134"]["amount"] == 131660
             and inv_by_no["INV-132"]["amount"] == 584590 and s2["invoices"]["INV-132"]["outstanding"] == 584590
             and s2["invoices"]["INV-133"]["status"] == "paid" and s2["invoices"]["INV-134"]["status"] == "paid"
             and prom_by_id["P18"]["amount"] == 584590 and "INV-132" in prom_by_id["P18"]["invoiceNos"]
             and prom_by_id["P18"]["promisedFor"] == "2027-01-31"
             and s2["today"] == {"countBefore": 6, "countAfter": 5, "totalBefore": 697470, "totalAfter": 529860}
             and s2["outlook"]["inBank"] == {"before": 1937160, "after": 2104770}
             and s2["outlook"]["inReview"] == {"before": 1524940, "after": 1357330}
             and s2["payment"] == {"txnId": "TXN90006", "stateBefore": "needs_review", "stateAfter": "applied"}
             and 697470 - 167610 == 529860 and 1937160 + 167610 == 2104770 and 1524940 - 167610 == 1357330)
    b_needles = ["₹21,04,770", "₹13,57,330", "₹5,84,590", "Today count 5"]
    check("STO-15", "Trident step post-state matches plan Appendix B step 3 and recomputes: INV-133/INV-134 Paid, INV-132 open ₹5,84,590 (P18), Today 6→5 (₹6,97,470→₹5,29,860), In the bank ₹21,04,770, In review ₹13,57,330",
          s2_ok and all(n in plan_text for n in b_needles), str(s2["outlook"]))
    s2_rule = s2.get("ruleLearned", {})
    check("STO-16", "Trident step shows the plan §2.5 learning toast and the customer-scoped rule (source TXN90006, scope Trident only); plan §2.5 now states the scripted demo rule explicitly",
          s2.get("toast") == "Got it. For Trident, I'll prefer exact amount matches over oldest-first."
          and s2_rule.get("scope") == "Trident only" and s2_rule.get("source") == "TXN90006"
          and "optional new rule in §5.5" in plan_text.replace("§5.5", "§5.5")
          and "customer-scoped Trident rule" in plan_text,
          s2.get("toast", ""))
    s3 = dp[2]["postState"]
    s3_ok = (40670 + 830 == inv_by_no["INV-119"]["amount"] == 41500
             and s3["invoices"]["INV-119"]["cash"] == 40670 and s3["invoices"]["INV-119"]["deduction"] == 830
             and s3["invoices"]["INV-119"]["deductionStatus"] == "approved_now"
             and 385180 + 35000 == inv_by_no["INV-135"]["amount"] == 420180
             and s3["invoices"]["INV-135"]["cash"] == 385180 and s3["invoices"]["INV-135"]["deduction"] == 35000
             and s3["invoices"]["INV-135"]["deductionStatus"] == "pending_document"
             and any(d["type"] == "tds" and d["amount"] == 830 and d["status"] == "approved_now" for p in [pay_by_id["TXN90004"]] for pr in p["proposals"] for d in pr["deductions"])
             and any(d["type"] == "credit_note" and d["amount"] == 35000 and d["status"] == "pending_document" for p in [pay_by_id["TXN90020"]] for pr in p["proposals"] for d in pr["deductions"])
             and s3["today"] == {"countBefore": 5, "countAfter": 3, "totalBefore": 529860, "totalAfter": 104010}
             and s3["outlook"]["inBank"] == {"before": 2104770, "after": 2530620}
             and s3["outlook"]["inReview"] == {"before": 1357330, "after": 931480}
             and "29 Dec" in s3["task"])
    check("STO-17", "Ganga and Bharat Glass step: ₹40,670 + ₹830 TDS closes INV-119; ₹3,85,180 + ₹35,000 pending credit note closes INV-135 and creates a task by 29 Dec; Today 5→3, In the bank ₹25,30,620, In review ₹9,31,480",
          s3_ok, str(s3["today"]))
    s4 = dp[3]["postState"]
    s4_ok = (pay_by_id["TXN90016"]["unidentified"]["reason"] == "not_customer_payment"
             and s4["excluded"] == ["TXN90016"] and s4["unidentified"] == ["TXN90009", "TXN90023"]
             and {p["txnId"]: p["unidentified"]["reason"] for p in unidentified}
             == {"TXN90009": "unknown_party", "TXN90016": "not_customer_payment", "TXN90023": "unknown_party"}
             and s4["r3Usage"] == {"before": rule_by_id["R3"]["usage"]["count"], "after": rule_by_id["R3"]["usage"]["count"] + 1}
             and s4["r3Usage"] == {"before": 1, "after": 2}
             and s4["upiReminder"] == "2026-12-29"
             and "used 2 times" in plan_text)
    check("STO-18", "Payments 'Not sure' step: TXN90016 cash deposit marked not a customer payment (excluded), TXN90009/TXN90023 stay unidentified, R3 usage 1→2, UPI reminder 29 Dec",
          s4_ok, str(s4["r3Usage"]))
    s5 = dp[4]["postState"]
    s5_ok = (reply_by_id["R-27"]["intent"] == "unclear" and reply_by_id["R-27"]["state"] == "needs_review"
             and "INV-127" in reply_by_id["R-27"]["invoiceNos"] and s5["resolved"] == ["R-27"]
             and s5["softFollowup"] == {"invoiceNo": "INV-127", "date": "2026-12-28"}
             and s5["deccanInstallments"] == [
                 {"promiseId": "P3", "amount": 20000, "date": "2026-12-25"},
                 {"promiseId": "P4", "amount": 18470, "date": "2027-01-15"}]
             and prom_by_id["P3"]["promisedFor"] == "2026-12-25" and prom_by_id["P4"]["promisedFor"] == "2027-01-15"
             and s5["indusConflict"] == {"replyId": "R-23", "txnId": "TXN90024", "invoiceNo": "INV-123"}
             and s5["kaveriThread"] == {"replyIds": ["R-03", "R-04"], "txnId": "TXN90022", "invoiceNo": "INV-103"})
    check("STO-19", "Replies step: Konkan R-27 soft follow-up 28 Dec on INV-127; Deccan P3 ₹20,000 25 Dec + P4 ₹18,470 15 Jan; Indus conflict R-23/TXN90024/INV-123; Kaveri thread R-03, R-04, TXN90022",
          s5_ok, "")
    s6 = dp[5]["postState"]
    fin = next(st for st in pb["steps"] if st["name"] == "Final notice")
    seq_by_inv = {r["invoiceNo"]: r for r in active_runs}
    aff = {x["invoiceNo"]: x for x in s6["affectedSequences"]}
    s6_ok = (pb["id"] == "standard-3-step" and pb["version"] == 3 and fin["day"] == 7 and fin["tone"] == "standard"
             and "3" in pb["toneVariants"] and "firm" in pb["toneVariants"]["3"]
             and s6["playbook"]["versionBefore"] == 3 and s6["playbook"]["versionAfter"] == 4
             and all(x in s6["playbook"]["changes"] for x in ["Day 7", "Day 5", "Standard", "Firm"])
             and set(aff) == {r["invoiceNo"] for r in awaiting_runs} == {"INV-118", "INV-136", "INV-137"}
             and all(aff[no]["amount"] == inv_by_no[no]["amount"] and aff[no]["oldNextSendDate"] == seq_by_inv[no]["nextSendDate"]
                     for no in aff)
             and s6["startedSequence"]["invoiceNo"] == "INV-120" and s6["startedSequence"]["customerId"] == "ganga-fertilisers"
             and s6["startedSequence"]["excluded"] == ["INV-119"]
             and prom_by_id["P10"]["firmness"] == "vague" and "INV-120" in prom_by_id["P10"]["invoiceNos"])
    check("STO-20", "Follow-ups step: standard-3-step v3 (Final notice Day 7, Standard) saved as v4 with Day 5/Firm; impact names INV-118, INV-137, INV-136 with their amounts and seed dates; Ganga start excludes INV-119 and warns on P10",
          s6_ok, str(sorted(aff)))
    s7 = dp[6]["postState"]
    s7_ok = (rule_by_id["R7"]["consequenceNote"] == s7["toggledOff"]["consequenceNote"]
             and s7["toggledOff"]["ruleId"] == "R7"
             and s7["testedRule"]["input"] == "CASH DEPOSIT-BRANCH 0451-"
             and s7["testedRule"]["ruleId"] == "R3" and "not a customer payment" in s7["testedRule"]["result"]
             and s7["newRule"] == {"scope": "Trident only", "source": "TXN90006"}
             and s7["pendingSuggestion"] == "SUG-1" and "exact-amount match" in sugg_by_id["SUG-1"]["statement"])
    check("STO-21", "Memory step: R7 consequence note matches the seed verbatim; test rule 'CASH DEPOSIT-BRANCH 0451-' cites R3; SUG-1 is pending; new Trident rule source TXN90006",
          s7_ok, s7["toggledOff"]["consequenceNote"][:60])
    s8 = dp[7]["postState"]
    due_next = sum(p["amount"] for p in promises if p["id"] in {"P12", "P16"})
    s8_ok = (due_next == 450670 and s8["seededFigures"]["dueNextWeekFirm"] == due_next
             and s8["seededFigures"]["openDisputesTotal"] == at_risk + pend_ded == 1439050
             and s8["seededFigures"]["brokenPromisesTotal"] == broken == 259070
             and s8["seededFigures"]["outlookBridge"] == {"inBank": 1937160, "afterReviewCleared": 3462100,
                                                          "withPromisedBalance": 3633000, "outsideThisMonth": 6255360}
             and s8["answersAfterTridentSplit"] == {"tridentOutstanding": 584590, "outlookInBank": 2104770, "outlookInReview": 1357330}
             and inv_by_no["INV-132"]["amount"] + inv_by_no["INV-133"]["amount"] + inv_by_no["INV-134"]["amount"] == 752200)
    check("STO-22", "Ask step figures recompute: due next week firm ₹4,50,670; open disputes ₹14,39,050; broken promises ₹2,59,070; Trident ₹7,52,200 → ₹5,84,590; outlook bridge ₹34.6L/₹36.3L",
          s8_ok, f"due_next={due_next}")
    s9 = dp[8]["postState"]
    s9_ok = (s9["todayCards"] == {"seed": 6, "afterTrident": 5, "afterGangaAndBharatGlass": 3}
             and s9["todayTotal"] == {"seed": 697470, "afterTrident": 529860, "afterGangaAndBharatGlass": 104010}
             and s9["outlook"] == {
                 "seed": {"inBank": 1937160, "inReview": 1524940},
                 "afterTrident": {"inBank": 2104770, "inReview": 1357330},
                 "afterGangaAndBharatGlass": {"inBank": 2530620, "inReview": 931480}}
             and "this session" in s9["handledForYou"])
    check("STO-23", "Return to Today step ladder: 6→5→3 cards, totals ₹6,97,470→₹5,29,860→₹1,04,010, In the bank →₹25,30,620, In review →₹9,31,480; Handled includes this session",
          s9_ok, str(s9["todayCards"]))
    dn11 = data_notes.split("## 11. Storyline", 1)[1].split("## 12.", 1)[0] if "## 11. Storyline" in data_notes else ""
    dn_needed = ["₹1,44,620", "TXN90022", "TXN90024", "TXN90023", "R-04", "R-35", "R-23", "R-10", "R-39",
                 "R3", "SUG-1", "SUG-2", "₹6,97,470", "6 decisions", "₹19.4L"]
    missing_dn11 = [n for n in dn_needed if n not in dn11]
    check("STO-24", "the story never contradicts data-notes §11: 3 credits ₹1,44,620, 5 replies, 4 follow-ups, R3, SUG-1/SUG-2, 6 decisions ₹6,97,470 and ₹19.4L all appear",
          not missing_dn11, str(missing_dn11))

    # -------------------------------------------------------- 7. Today queue
    set_section("7. Today's queue in the seed state")
    tq = ia["todayQueue"]
    check("TQ-1", "todayQueue date is 2026-12-22 and its headline, headlineTotal, headlineTotalLabel and maxIndividualCards equal behaviour.json attention.seedStateCheck",
          tq.get("date") == beh_check["date"] == "2026-12-22"
          and tq.get("headline") == beh_check["headline"]
          and tq.get("headlineTotal") == beh_check["headlineTotal"] == 697470
          and tq.get("headlineTotalLabel") == beh_check["headlineTotalLabel"]
          and tq.get("maxIndividualCards") == behaviour["attention"]["maxIndividualCards"] == 6,
          tq.get("headlineTotalLabel", ""))
    check("TQ-2", "todayQueue decideNow has the 6 cards in order and is deep-equal to behaviour.json attention.seedStateCheck.decideNow",
          len(tq.get("decideNow", [])) == 6 and tq.get("decideNow") == beh_check["decideNow"]
          and [c["cardId"] for c in tq["decideNow"]] == ["trident-split", "bharat-glass-credit-note", "ganga-tds", "indus-conflict", "mehta-broken-promise", "konkan-ok"],
          str([c["cardId"] for c in tq.get("decideNow", [])]))
    cards_by_id = {c["cardId"]: c for c in tq.get("decideNow", [])}
    vals = sum(c["valueAtStake"] for c in tq.get("decideNow", []) if c["valueAtStake"] is not None)
    ref_vals = {
        "trident-split": pay_by_id["TXN90006"]["amount"],
        "bharat-glass-credit-note": pay_by_id["TXN90020"]["amount"],
        "ganga-tds": pay_by_id["TXN90004"]["amount"],
        "indus-conflict": pay_by_id["TXN90024"]["amount"],
        "mehta-broken-promise": prom_by_id["P6"]["amount"],
    }
    check("TQ-3", "card values at stake recompute from the seed (₹1,67,610 + ₹3,85,180 + ₹40,670 + ₹54,010 + ₹50,000 = ₹6,97,470) and slot 6 carries INV-127's ₹4,74,070 without a value at stake",
          vals == tq.get("headlineTotal") == 697470
          and all(cards_by_id[k]["valueAtStake"] == v for k, v in ref_vals.items())
          and cards_by_id["konkan-ok"]["valueAtStake"] is None
          and cards_by_id["konkan-ok"]["invoiceNo"] == "INV-127"
          and cards_by_id["konkan-ok"]["invoiceValue"] == inv_by_no["INV-127"]["amount"] == 474070,
          inr(vals))
    card_ref_bad = []
    for c in tq.get("decideNow", []):
        for ref in c["refs"]:
            if ref not in seed_universe:
                card_ref_bad.append(ref)
    card_ref_ok = (
        cards_by_id["trident-split"]["refs"] == ["TXN90006"]
        and pay_by_id["TXN90006"]["state"] == "needs_review"
        and cards_by_id["bharat-glass-credit-note"]["refs"] == ["TXN90020", "R-33"]
        and "INV-135" in reply_by_id["R-33"]["invoiceNos"]
        and cards_by_id["ganga-tds"]["refs"] == ["TXN90004", "R-19"]
        and "INV-119" in reply_by_id["R-19"]["invoiceNos"]
        and cards_by_id["indus-conflict"]["refs"] == ["TXN90024", "R-23"]
        and "INV-123" in reply_by_id["R-23"]["invoiceNos"]
        and cards_by_id["mehta-broken-promise"]["refs"] == ["P6", "R-10"]
        and "INV-108" in reply_by_id["R-10"]["invoiceNos"] and "INV-108" in prom_by_id["P6"]["invoiceNos"]
        and cards_by_id["konkan-ok"]["refs"] == ["R-27"]
    )
    check("TQ-4", "every card ref exists and points at the right object (TXN90006; TXN90020/R-33; TXN90004/R-19; TXN90024/R-23; P6/R-10; R-27 on INV-127)",
          not card_ref_bad and card_ref_ok, str(card_ref_bad))
    check("TQ-5", "todayQueue groups (4 Also waiting rows) are deep-equal to behaviour.json attention.seedStateCheck.groups",
          tq.get("groups") == beh_check["groups"]
          and [g["id"] for g in tq.get("groups", [])] == ["more_payments", "unidentified_credits", "disputes_and_requests", "final_notice_drafts"],
          str([g["id"] for g in tq.get("groups", [])]))
    groups_by_id = {g["id"]: g for g in tq.get("groups", [])}
    featured = {"TXN90006", "TXN90020", "TXN90004", "TXN90024"}
    recomputed_more = [p["txnId"] for p in needs_review if p["txnId"] not in featured]
    disputes_requests = sorted(r["id"] for r in review_replies if r["intent"] in {"dispute", "request"})
    grp_ok = (
        groups_by_id["more_payments"]["items"] == recomputed_more and len(recomputed_more) == 7
        and groups_by_id["more_payments"]["total"] == sum(pay_by_id[t]["amount"] for t in recomputed_more) == 877470
        and groups_by_id["unidentified_credits"]["items"] == ["TXN90009", "TXN90016", "TXN90023"]
        and groups_by_id["unidentified_credits"]["total"] == 122500
        and groups_by_id["disputes_and_requests"]["items"] == disputes_requests and len(disputes_requests) == 10
        and sum(1 for x in disputes_requests if reply_by_id[x]["intent"] == "dispute") == 7
        and sum(1 for x in disputes_requests if reply_by_id[x]["intent"] == "request") == 3
        and "R-25" in disputes_requests and reply_by_id["R-25"]["reading"].get("requestType") == "extension_request"
        and groups_by_id["final_notice_drafts"]["items"] == [r["invoiceNo"] for r in awaiting_runs] == ["INV-118", "INV-136", "INV-137"]
    )
    check("TQ-6", "the 4 groups recompute from the seed: 7 more payments ₹8,77,470; 3 unidentified ₹1,22,500; 10 disputes/requests (7 disputes, 3 requests, R-25 extension); 3 final-notice drafts",
          grp_ok, f"more={len(recomputed_more)} disputes_requests={len(disputes_requests)}")
    sec26 = plan_range("#### 2.6 Today's queue in the seed state", "#### 2.7")
    dn55 = data_notes.split("### 5.5", 1)[1].split("## 6.", 1)[0] if "### 5.5" in data_notes else ""
    titles_in_plan = all(c["title"] in sec26 for c in tq.get("decideNow", []))
    labels_in_plan = all(g["label"] in sec26 for g in tq.get("groups", []))
    check("TQ-7", "Today's queue matches plan §2.6 and data-notes §5.5 (all 6 card titles, 4 group labels, ₹6,97,470 headline total)",
          titles_in_plan and labels_in_plan and "₹6,97,470" in sec26
          and "₹6,97,470" in dn55 and "6 things need you today, worth ₹6,97,470 in payments and promises" in dn55
          and "7 more payments to review (₹8,77,470)" in dn55 and "3 unidentified credits (₹1,22,500)" in dn55
          and "10 disputes and requests" in dn55 and "3 final-notice drafts awaiting approval" in dn55,
          f"titles={titles_in_plan} labels={labels_in_plan}")

    # ----------------------------------------------------------- 8. docs
    set_section("8. Human doc, plan and data-notes consistency")
    check("DOC-1", "docs/information-architecture.md exists, is substantial, names ia.json as its machine-readable twin, and is aimed at Phase 4, Phase 5 and Phase 8",
          doc_path.exists() and len(doc.splitlines()) >= 150 and "ia.json" in doc
          and "Phase 4" in doc and "Phase 5" in doc and "Phase 8" in doc and "validate_ia.py" in doc,
          f"{len(doc.splitlines())} lines")
    headings = ["## 1. Objects", "## 2. Shell", "## 3. Route map", "## 4. Cross-links",
                "## 5. Story of the scripted day", "## 6. Today's queue seed state", "## 7. Verification",
                "## 8. Decisions and reconciliations"]
    missing_headings = [h for h in headings if h not in doc]
    check("DOC-2", "the human doc carries the 8 required sections: Objects, Shell, Route map, Cross-links, Story of the scripted day, Today's queue seed state, Verification, Decisions and reconciliations",
          not missing_headings, str(missing_headings))
    missing_doc_obj = []
    for o in all_objs:
        if o["id"] not in doc:
            missing_doc_obj.append("id:" + o["id"])
        if o["name"] not in doc:
            missing_doc_obj.append("name:" + o["name"])
    for o in ia["overlays"]:
        if o["id"] not in doc:
            missing_doc_obj.append("overlay:" + o["id"])
    check("DOC-3", "the human doc names every object id and name (13 + pending suggestion) and every overlay id",
          not missing_doc_obj, "; ".join(missing_doc_obj[:8]))
    missing_doc_shell = []
    for s in sidebar:
        if s["id"] not in doc:
            missing_doc_shell.append("sidebar-id:" + s["id"])
        if s["label"] not in doc:
            missing_doc_shell.append("sidebar-label:" + s["label"])
    for r in rmap:
        if r["path"] not in doc:
            missing_doc_shell.append("route:" + r["path"])
        if r["file"] not in doc:
            missing_doc_shell.append("file:" + r["file"])
    for l in links:
        if l["id"] not in doc:
            missing_doc_shell.append("link:" + l["id"])
    check("DOC-4", "the human doc names every sidebar id/label, every route path and file, and every cross-link id",
          not missing_doc_shell, "; ".join(missing_doc_shell[:8]))
    missing_doc_story = []
    for s in dp:
        if s["name"] not in doc:
            missing_doc_story.append("step:" + s["name"])
    for c in tq["decideNow"]:
        if c["cardId"] not in doc:
            missing_doc_story.append("card:" + c["cardId"])
    for g in tq["groups"]:
        if g["id"] not in doc:
            missing_doc_story.append("group:" + g["id"])
    if tq["headline"] not in doc:
        missing_doc_story.append("headline")
    if tq["headlineTotalLabel"] not in doc:
        missing_doc_story.append("headlineTotalLabel")
    if "₹6,97,470" not in doc:
        missing_doc_story.append("total")
    check("DOC-5", "the human doc names every demo step, cardId, group id, the Today headline, the headline total label and ₹6,97,470",
          not missing_doc_story, "; ".join(missing_doc_story[:8]))
    doc_figs = [inr(x) for x in (697470, 877470, 122500, 144620, 584590, 1937160, 1524940, 2104770, 1357330, 3462100, 3633000, 9888360, 6255360)]
    doc_figs += ["₹19.4L", "₹34.6L", "₹36.3L", "₹1,44,620"]
    missing_doc_figs = [f for f in doc_figs if f not in doc]
    check("DOC-6", "the human doc carries the headline figures: Today total, groups, yesterday ₹1,44,620, outlook buckets, bridge, book and Trident post-state",
          not missing_doc_figs, "; ".join(missing_doc_figs))
    sec27 = plan_range("#### 2.7 Outputs and exit checklist", "\n---")
    tree52 = plan_range("#### 5.2 Project layout", "#### 5.3")
    tree_needles = ["information-architecture.md", "ia-verification.md", "validate_ia.py", "ia.json", "ia-types.ts", "ia.ts"]
    missing_tree_ia = [n for n in tree_needles if n not in tree52]
    check("DOC-7", "plan §2.7 has all 6 checkboxes ticked with output locations, and plan §5.2 tree lists information-architecture.md, ia-verification.md, validate_ia.py, ia.json, ia-types.ts and ia.ts",
          sec27.count("- [x]") == 6 and "- [ ]" not in sec27
          and "docs/information-architecture.md" in sec27 and "ia.json" in sec27 and "behaviour.json" in sec27
          and not missing_tree_ia, f"ticked={sec27.count('- [x]')} missing_tree={missing_tree_ia}")
    phase2_rows = data_notes.split("## 14.", 1)[1].split("## 15.", 1)[0] if "## 14." in data_notes else ""
    p2_count = phase2_rows.count("**Phase 2**")
    check("DOC-8", "plan.md reconciles the Trident demo rule, the §2.6 headline total and the Memory Suggestions count (2 not 1), and data-notes §14 logs the Phase 2 reconciliation rows",
          "customer-scoped Trident rule" in plan_text and "optional new rule in §5.5" in plan_text
          and "Suggestions (2)" in plan_text and "Suggestions (1)" not in plan_text
          and p2_count >= 2 and "**Phase 2** · Trident" in phase2_rows and "**Phase 2** · Memory Suggestions chip" in phase2_rows,
          f"phase2 rows={p2_count}")
    dn133 = data_notes.split("### 13.3", 1)[1].split("## 14.", 1)[0] if "### 13.3" in data_notes else ""
    check("DOC-9", "data-notes §13.3 lists python -I -X utf8 scripts/validate_ia.py and docs/ia-verification.md",
          "python -I -X utf8 scripts/validate_ia.py" in dn133 and "docs/ia-verification.md" in dn133
          and "Phase 2" in dn133, "present" if "validate_ia.py" in dn133 else "missing")
    check("DOC-10", "the human doc states the validator command and quotes docs/ia-verification.md",
          "python -I -X utf8 scripts/validate_ia.py" in doc and "docs/ia-verification.md" in doc,
          "")
    shell_strings = ["Ask ProcWing or search… ⌘K", "Bank feed updated 21 Dec, 11:59 pm", "Tue 22 Dec",
                     "No new transactions", "6 things need you today"]
    missing_shell_strings = [x for x in shell_strings if x not in doc]
    check("DOC-11", "the human doc carries the pinned shell copy: Ask placeholder, sync chip text, date chip, 'No new transactions' and the Today headline",
          not missing_shell_strings, str(missing_shell_strings))
    # Last check: expected total includes this check itself.
    expected_total = len(results) + 1
    phrase_doc = f"{expected_total}/{expected_total} checks passed"
    phrase_dn = f"Phase 2 information architecture: **{expected_total} of {expected_total} checks passed**"
    check("DOC-12", "the human doc quotes this report's result (N/N checks passed) and data-notes §13.3 carries the same latest-run count",
          phrase_doc in doc and phrase_dn in data_notes,
          f"expected: {phrase_doc} / {phrase_dn}")

    # ================================================================== report
    passed = sum(1 for r in results if r[3])
    failed = [r for r in results if not r[3]]
    lines = []
    lines.append("# Phase 2 verification report")
    lines.append("")
    lines.append("Generated by `scripts/validate_ia.py` against `prototype/src/data/ia.json`, the Phase 0 seed, `prototype/src/data/behaviour.json` and the documentation.")
    lines.append("")
    lines.append(f"**Result: {passed} of {len(results)} checks passed.**" + ("" if not failed else f" {len(failed)} failed."))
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
    lines.append("## Information architecture at a glance")
    lines.append("")
    lines.append("| Item | Value |")
    lines.append("|---|---|")
    lines.append(f"| Objects | {len(objs)} plan §2.1 objects + {len(ia.get('supportingObjects', []))} supporting (pending suggestions) |")
    lines.append(f"| Seed counts | 20 customers · 22 contacts · 43 invoices · 1 playbook · 32 open sequence runs · 41 replies · 41 extractions · 23 promises · 24 payments · 39 allocations (28 distinct) · 2 deductions · 10 rules · 32 events |")
    lines.append(f"| Shell | {len(sidebar)} sidebar destinations · {len(topbar)} top-bar items · Ask panel + /ask · settings behind the avatar |")
    lines.append(f"| Routes | {len(rmap)} routes: 1 redirect · 9 static · 4 dynamic (24 payments, 43 invoices, 20 customers, 1 playbook) |")
    lines.append(f"| Cross-links | {len(links)} links: 10 plan §2.4 rows · 8 reverse pairs · 3 conscious cuts (incl. persistent Ask input) |")
    lines.append(f"| Story | 9 demo steps · before today 10 applied / 14 follow-ups / 30 replies open · yesterday 3 credits {inr(144620)} / 5 replies / 4 follow-ups / R3 / 2 suggestions |")
    lines.append(f"| Today | 6 cards worth {inr(697470)}; also waiting: 7 payments {inr(877470)} · 3 unidentified {inr(122500)} · 10 disputes/requests · 3 final notices |")
    lines.append("")
    (DOCS / "ia-verification.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    for sec, cid, desc, ok, detail in failed:
        print(f"FAIL [{cid}] {desc} :: {detail}")
    print(f"{passed}/{len(results)} checks passed -> docs/ia-verification.md")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
