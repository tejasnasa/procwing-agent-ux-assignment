#!/usr/bin/env python3
"""Phase 3 design-system validator.

Independently re-reads plan.md §3, docs/design-system.md, docs/data-notes.md,
the Phase 0 seed figures quoted in the gallery, and the Phase 3 artefacts:
prototype/src/data/design.json, tokens.css, globals.css, components.css,
fonts.ts, prototype/design/gallery.html, gallery.css, keyboard.js and
gallery.js, and scripts/test_gallery_keyboard.cjs. Recomputes WCAG 2.1
contrast ratios from the plan's hexes, parses the gallery HTML for
component/state coverage, runs the keyboard test and Node syntax checks when
Node is available, writes docs/design-verification.md and exits non-zero if
any check fails.

Run from the repository root:  python -I -X utf8 scripts/validate_design.py
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "prototype" / "src" / "data"
STYLES = ROOT / "prototype" / "src" / "styles"
DESIGN_DIR = ROOT / "prototype" / "design"
SCRIPTS = ROOT / "scripts"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)

results: list[tuple[str, str, str, bool, str]] = []
section = "General"
plan_text = ""
kb_test_summary = "not run"
node_check_detail = "not run"

REQUIRED_SECTIONS = ["meta", "direction", "colors", "typography", "layout", "motion",
                     "components", "primitives", "accessibility", "keyboard", "gallery", "decisions"]
COMPONENT_ORDER = [
    ("confidence-pill", "ConfidencePill"),
    ("evidence-chip", "EvidenceChip"),
    ("agent-note", "AgentNote"),
    ("decision-card", "DecisionCard"),
    ("source-link", "SourceLink"),
    ("money-input", "MoneyInput"),
    ("allocation-bar", "AllocationBar"),
    ("deduction-line", "DeductionLine"),
    ("timeline", "Timeline"),
    ("diff-view", "DiffView"),
    ("rule-card", "RuleCard"),
    ("toast", "Toast"),
    ("empty-state", "EmptyState"),
    ("answer-block", "AnswerBlock"),
]
KEYBOARD_ACTIONS = [
    "global.closeOverlay", "global.focusAsk", "today.next", "today.prev", "today.open", "today.snooze",
    "replies.next", "replies.prev", "replies.markReviewed", "replies.sendDraft",
    "allocator.nextField", "allocator.applySuggestion",
]
BAND_PAIRS = [("brand", "brand-tint"), ("attention", "attention-tint"), ("conflict", "conflict-tint"),
              ("unsure", "unsure-tint"), ("info", "info-tint")]
REQUIRED_CONTRAST_PAIRS = BAND_PAIRS + [
    ("ink", "surface"), ("ink", "canvas"), ("ink-muted", "surface"), ("ink-muted", "canvas"),
    ("surface", "brand"),
]


def set_section(name: str) -> None:
    global section
    section = name


def check(cid: str, desc: str, cond: bool, detail: str = "") -> None:
    results.append((section, cid, desc, bool(cond), detail))


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""


def _no_duplicate_keys(pairs):
    keys = [k for k, _ in pairs]
    dupes = sorted(k for k, c in Counter(keys).items() if c > 1)
    if dupes:
        raise ValueError("duplicate JSON keys: " + ", ".join(dupes))
    return dict(pairs)


def plan_range(start: str, end: str) -> str:
    if start not in plan_text:
        return ""
    after = plan_text.split(start, 1)[1]
    return after.split(end, 1)[0] if end in after else after


def hex_to_rgb(hex_value: str) -> tuple[int, int, int]:
    h = hex_value.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _lin(channel: int) -> float:
    c = channel / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(hex_value: str) -> float:
    r, g, b = hex_to_rgb(hex_value)
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def contrast_ratio(hex_a: str, hex_b: str) -> float:
    la, lb = luminance(hex_a), luminance(hex_b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def parse_plan_colors() -> list[tuple[str, str, str]]:
    sec = plan_range("#### 3.2 Colour tokens", "#### 3.3")
    rows = []
    for line in sec.splitlines():
        m = re.match(r"^\|\s*`(--[a-z-]+)`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*(.+?)\s*\|$", line)
        if m:
            rows.append((m.group(1), m.group(2).upper(), m.group(3)))
    return rows


def parse_plan_type_rows() -> list[tuple[str, str, str, str]]:
    sec = plan_range("#### 3.3 Typography and numbers", "#### 3.4")
    rows = []
    for line in sec.splitlines():
        if line.startswith("| ") and not line.startswith("| Role") and not line.startswith("|---"):
            cells = [c.strip() for c in line.strip("|").split("|")]
            if len(cells) == 4:
                rows.append(tuple(cells))
    return rows


def parse_plan_components() -> list[tuple[str, str, str]]:
    sec = plan_range("#### 3.5 Core components", "#### 3.6")
    rows = []
    for line in sec.splitlines():
        m = re.match(r"^\|\s*`([A-Za-z]+)`\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|$", line)
        if m:
            rows.append((m.group(1), m.group(2), m.group(3)))
    return rows


def parse_css_hex_tokens(text: str) -> dict[str, str]:
    out = {}
    for m in re.finditer(r"^\s*(--[a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;", text, flags=re.M):
        out[m.group(1)] = m.group(2).upper()
    return out


def parse_css_px_vars(text: str) -> dict[str, float]:
    out = {}
    for m in re.finditer(r"^\s*(--[a-z0-9-]+)\s*:\s*([0-9.]+)px\s*;", text, flags=re.M):
        out[m.group(1)] = float(m.group(2))
    return out


class GalleryParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.doctype = False
        self.html_lang = None
        self.title = ""
        self._in_title = False
        self.metas: list[dict] = []
        self.stylesheets: list[str] = []
        self.scripts: list[tuple[str, dict]] = []
        self.ids: set[str] = set()
        self.wrappers: list[tuple[str, str]] = []
        self.section_components: list[tuple[str, str]] = []
        self.th_scope_col = 0
        self.tables = 0
        self.aria_live_polite: list[dict] = []
        self.buttons: list[dict] = []
        self._button: dict | None = None
        self.img_tags = 0
        self.svg_tags = 0
        self.anchors: list[str] = []
        self.tags_seen: Counter = Counter()

    def handle_decl(self, decl: str) -> None:
        if decl.strip().lower().startswith("doctype html"):
            self.doctype = True

    def _start(self, tag: str, attrs) -> None:
        d = {k.lower(): (v if v is not None else "") for k, v in attrs}
        tag = tag.lower()
        self.tags_seen[tag] += 1
        if "id" in d and d["id"]:
            self.ids.add(d["id"])
        if tag == "html":
            self.html_lang = d.get("lang")
        if tag == "title":
            self._in_title = True
        if tag == "meta":
            self.metas.append(d)
        if tag == "link" and "stylesheet" in d.get("rel", "").lower():
            self.stylesheets.append(d.get("href", ""))
        if tag == "script":
            self.scripts.append((d.get("src", ""), d))
        if tag == "a" and d.get("href"):
            self.anchors.append(d["href"])
        if "data-component" in d and "data-state" in d:
            self.wrappers.append((d["data-component"], d["data-state"]))
        if "data-component" in d and "data-state" not in d and tag == "section":
            self.section_components.append((d.get("id", ""), d["data-component"]))
        if tag == "th" and d.get("scope", "").lower() == "col":
            self.th_scope_col += 1
        if tag == "table":
            self.tables += 1
        if d.get("aria-live", "").lower() == "polite":
            self.aria_live_polite.append(d)
        if tag == "button":
            self._button = {"attrs": d, "text": ""}
        if tag == "img":
            self.img_tags += 1
        if tag == "svg":
            self.svg_tags += 1

    def handle_starttag(self, tag, attrs):
        self._start(tag, attrs)

    def handle_startendtag(self, tag, attrs):
        self._start(tag, attrs)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag == "title":
            self._in_title = False
        if tag == "button" and self._button is not None:
            self.buttons.append(self._button)
            self._button = None

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self._button is not None:
            self._button["text"] += data


def run_node(args: list[str], timeout: int = 60) -> subprocess.CompletedProcess | None:
    node = shutil.which("node")
    if not node:
        return None
    try:
        return subprocess.run([node] + args, cwd=str(ROOT), capture_output=True, text=True,
                              timeout=timeout, encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001
        return None


def main() -> int:
    global plan_text, kb_test_summary, node_check_detail

    # ------------------------------------------------------------------ load
    seed_dir = DATA / "seed"
    invoices = {i["invoiceNo"]: i for i in json.loads(read(seed_dir / "invoices.json") or "{}").get("invoices", [])}
    payments = {p["txnId"]: p for p in json.loads(read(seed_dir / "payments.json") or "{}").get("payments", [])}

    design = None
    design_text = ""
    parse_error = ""
    try:
        design_text = read(DATA / "design.json")
        design = json.loads(design_text, object_pairs_hook=_no_duplicate_keys)
    except Exception as exc:  # noqa: BLE001
        parse_error = str(exc)
    if design is None:
        design = {k: {} for k in REQUIRED_SECTIONS}
        design["components"] = []
        design["primitives"] = []
        design["decisions"] = []
        design["colors"] = {"tokens": [], "semanticRoles": [], "usageRules": [], "contrast": []}
        design["typography"] = {"fonts": [], "roles": [], "scale": {"sizes": []}}
        design["layout"] = {"shadows": [], "splits": [], "sticky": [], "breakpoints": {}, "zIndex": []}
        design["motion"] = {"durations": [], "reducedMotion": {}}
        design["keyboard"] = {"actions": [], "global": [], "flows": [], "inputGuard": {}}
        design["gallery"] = {"sections": []}
        design["accessibility"] = {"rules": [], "focusRing": {}, "targets": {}}
        design["meta"] = {}
        design["direction"] = {}

    doc_path = DOCS / "design-system.md"
    doc = read(doc_path)
    data_notes = read(DOCS / "data-notes.md")
    plan_text = read(ROOT / "plan.md")

    types_text = read(DATA / "design-types.ts")
    design_ts_text = read(DATA / "design.ts")
    tokens_css = read(STYLES / "tokens.css")
    globals_css = read(STYLES / "globals.css")
    components_css = read(STYLES / "components.css")
    fonts_ts = read(STYLES / "fonts.ts")
    gallery_html = read(DESIGN_DIR / "gallery.html")
    gallery_css = read(DESIGN_DIR / "gallery.css")
    gallery_js = read(DESIGN_DIR / "gallery.js")
    keyboard_js = read(DESIGN_DIR / "keyboard.js")
    test_cjs = read(SCRIPTS / "test_gallery_keyboard.cjs")

    meta = design.get("meta", {})
    colors = design.get("colors", {})
    tokens = colors.get("tokens", [])
    token_by_name = {t.get("name"): t for t in tokens}
    token_by_token = {t.get("token"): t for t in tokens}
    typography = design.get("typography", {})
    layout = design.get("layout", {})
    motion = design.get("motion", {})
    comps = design.get("components", [])
    comp_by_id = {c.get("id"): c for c in comps}
    prims = design.get("primitives", [])
    a11y = design.get("accessibility", {})
    keyboard = design.get("keyboard", {})
    gallery_cfg = design.get("gallery", {})
    plan_colors = parse_plan_colors()
    plan_hex = {tok.lstrip("-"): hx for tok, hx, _ in plan_colors}
    plan_type_rows = parse_plan_type_rows()
    plan_components = parse_plan_components()

    # Parse gallery.html independently.
    gp = GalleryParser()
    html_error = ""
    try:
        gp.feed(gallery_html)
        gp.close()
    except Exception as exc:  # noqa: BLE001
        html_error = str(exc)

    # =====================================================================
    set_section("1. Design model files and shape")

    check("DS-1", "design.json parses with no duplicate keys and has all 12 required top-level sections in order",
          not parse_error and list(design.keys()) == REQUIRED_SECTIONS,
          parse_error or str(list(design.keys())))
    check("DS-2", "meta names Phase 3, version phase3-1.0, the 22 Dec scripted date, the hand-authored note, human doc, gallery and checker",
          meta.get("version") == "phase3-1.0" and "Phase 3" in str(meta.get("phase", ""))
          and meta.get("scriptedDate") == "2026-12-22"
          and meta.get("humanDoc") == "docs/design-system.md"
          and meta.get("gallery") == "prototype/design/gallery.html"
          and "hand-authored" in str(meta.get("authoredBy", "")).lower()
          and "validate_design.py" in str(meta.get("checkedBy", ""))
          and "docs/design-verification.md" in str(meta.get("checkedBy", ""))
          and "test_gallery_keyboard.cjs" in str(meta.get("checkedBy", ""))
          and bool(meta.get("title")) and bool(meta.get("note")),
          f"{meta.get('version')} {meta.get('scriptedDate')}")
    lines_json = design_text.splitlines()
    check("DS-3", "design.json is pretty-printed with 2-space indentation, no tabs and substantial content",
          bool(design_text) and not any("\t" in l for l in lines_json) and len(lines_json) > 600
          and any(l.startswith('  "meta": {') for l in lines_json),
          f"{len(lines_json)} lines")
    needed_ifaces = ["DesignSystem", "DesignMeta", "VisualDirection", "ColorSystem", "TypographySystem",
                     "LayoutSystem", "MotionSystem", "ComponentSpec", "PrimitiveSpec", "AccessibilitySystem",
                     "KeyboardMap", "GalleryConfig", "DesignDecision"]
    missing_ifaces = [n for n in needed_ifaces if f"interface {n}" not in types_text]
    check("DS-4", "design-types.ts declares DesignSystem and every section interface; design.ts imports ./design.json, exports DESIGN and re-exports types (resolveJsonModule noted)",
          bool(types_text) and not missing_ifaces
          and 'import designJson from "./design.json"' in design_ts_text
          and "export const DESIGN = designJson as unknown as DesignSystem" in design_ts_text
          and 'export type * from "./design-types"' in design_ts_text
          and "resolveJsonModule" in design_ts_text,
          f"missing={missing_ifaces}")
    id_collections = [
        [t.get("token") for t in tokens],
        [r.get("id") for r in colors.get("semanticRoles", [])],
        [c.get("id") for c in colors.get("contrast", [])],
        [f.get("id") for f in typography.get("fonts", [])],
        [r.get("id") for r in typography.get("roles", [])],
        [s.get("token") for s in typography.get("scale", {}).get("sizes", [])],
        [s.get("token") for s in layout.get("shadows", [])],
        [c.get("id") for c in comps],
        [p.get("id") for p in prims],
        [a.get("id") for a in keyboard.get("actions", [])],
        [f.get("id") for f in keyboard.get("flows", [])],
        [d.get("id") for d in design.get("decisions", [])],
        [s.get("id") for s in gallery_cfg.get("sections", [])],
        [t.get("token") for t in layout.get("zIndex", [])],
    ]
    id_dupes = []
    for coll in id_collections:
        id_dupes.extend(sorted(k for k, c in Counter(coll).items() if c > 1 and k))
    all_ids = [x for coll in id_collections for x in coll]
    state_dupes = []
    for c in comps:
        ids = [s.get("id") for s in c.get("states", [])]
        state_dupes.extend(f"{c.get('id')}:{k}" for k, n in Counter(ids).items() if n > 1)
    check("DS-5", "all ids are unique across tokens, roles, contrast pairs, fonts, components, primitives, actions, flows, decisions and gallery sections; state ids are unique within each component",
          not id_dupes and not state_dupes and len(all_ids) > 120,
          f"{len(all_ids)} ids, dupes={id_dupes[:5]} state_dupes={state_dupes[:5]}")
    check("DS-6", "the 14 core components of plan §3.5 are present in order with matching names and kebab-case ids",
          len(plan_components) == 14 and [c.get("name") for c in comps] == [p[0] for p in plan_components]
          and [(c.get("id"), c.get("name")) for c in comps] == COMPONENT_ORDER,
          str([c.get("id") for c in comps]))
    shape_bad = []
    for c in comps:
        if not (c.get("purpose") and isinstance(c.get("anatomy"), list) and len(c["anatomy"]) >= 3
                and isinstance(c.get("behaviourRules"), list) and len(c["behaviourRules"]) >= 2
                and all(isinstance(r, str) and len(r) >= 10 for r in c["behaviourRules"])
                and isinstance(c.get("states"), list) and len(c["states"]) >= 2
                and all(s.get("id") and s.get("label") and s.get("description") for s in c["states"])
                and isinstance(c.get("props"), list) and len(c["props"]) >= 2
                and all(all(k in p for k in ("name", "type", "required", "description")) and isinstance(p["required"], bool) for p in c["props"])
                and c.get("cssClass") == "pw-" + c.get("id", "")
                and c.get("galleryAnchor") == "cmp-" + c.get("id", "")
                and c.get("accessibility", {}).get("role")
                and len(c.get("accessibility", {}).get("aria", [])) >= 2
                and c.get("accessibility", {}).get("textPlusColour")
                and c.get("accessibility", {}).get("keyboard")):
            shape_bad.append(c.get("id", "?"))
    check("DS-7", "every component has purpose, anatomy (>=3), substantial behaviour rules, states, props (>=2 with boolean required), accessibility, cssClass pw-<id> and galleryAnchor cmp-<id>",
          not shape_bad and len(comps) == 14, str(shape_bad))
    prim_ids = [p.get("id") for p in prims]
    prim_bad = [p.get("id", "?") for p in prims
                if not (p.get("name") and p.get("purpose") and p.get("cssClass", "").startswith("pw-")
                        and len(p.get("variants", [])) >= 3 and len(p.get("states", [])) >= 3
                        and len(p.get("behaviourRules", [])) >= 2 and p.get("accessibility", {}).get("role"))]
    check("DS-8", "primitives cover Button, Chip/tag, Toggle, Tabs, Input/Text field, Table and Link with cssClass, variants, states, rules and accessibility",
          prim_ids == ["button", "chip", "toggle", "tabs", "input", "table", "link"] and not prim_bad,
          str(prim_ids))
    decisions_ok = len(design.get("decisions", [])) >= 8 and all(
        d.get("id") and d.get("decision") and d.get("why") for d in design.get("decisions", []))
    check("DS-9", "decisions record at least 8 design-system judgement calls with id, decision and why",
          decisions_ok, f"{len(design.get('decisions', []))} decisions")
    required_files = {
        "design.json": DATA / "design.json", "design-types.ts": DATA / "design-types.ts", "design.ts": DATA / "design.ts",
        "tokens.css": STYLES / "tokens.css", "globals.css": STYLES / "globals.css",
        "components.css": STYLES / "components.css", "fonts.ts": STYLES / "fonts.ts",
        "gallery.html": DESIGN_DIR / "gallery.html", "gallery.css": DESIGN_DIR / "gallery.css",
        "keyboard.js": DESIGN_DIR / "keyboard.js", "gallery.js": DESIGN_DIR / "gallery.js",
        "test_gallery_keyboard.cjs": SCRIPTS / "test_gallery_keyboard.cjs",
        "docs/design-system.md": DOCS / "design-system.md",
    }
    missing_files = [n for n, p in required_files.items() if not p.exists() or p.stat().st_size < 200]
    check("DS-10", "all Phase 3 deliverable files exist and are non-trivial (model, TS contract, 4 style files, gallery html/css/js, keyboard.js, test, human doc)",
          not missing_files, str(missing_files))

    # =====================================================================
    set_section("2. Colour tokens and WCAG contrast")
    check("COL-1", "plan §3.2 table parses to 16 colour tokens and design.json lists the same 16 tokens in order with matching hexes and usage text",
          len(plan_colors) == 16 and len(tokens) == 16
          and [(t.get("token"), t.get("hex")) for t in tokens] == [(p[0], p[1]) for p in plan_colors]
          and [t.get("usedFor") for t in tokens] == [p[2] for p in plan_colors],
          f"plan={len(plan_colors)} model={len(tokens)}")
    group_counts = Counter(t.get("group") for t in tokens)
    bad_tokens = []
    for t in tokens:
        hx = t.get("hex", "")
        try:
            rgb = hex_to_rgb(hx)
        except Exception:  # noqa: BLE001
            bad_tokens.append(f"{t.get('name')}:hex")
            continue
        if not re.fullmatch(r"#[0-9A-F]{6}", hx) or list(rgb) != t.get("value") \
                or t.get("token") != "--" + str(t.get("name")) \
                or t.get("group") not in ("surface", "ink", "line", "brand", "semantic"):
            bad_tokens.append(str(t.get("name")))
    tints = [t for t in tokens if t.get("name", "").endswith("-tint")]
    tint_rule_bad = [t["name"] for t in tints if not any("background" in r.lower() and "never" in r.lower() for r in t.get("rules", []))]
    check("COL-2", "every token hex is #RRGGBB, value equals its RGB channels, groups follow the 3/2/1/2/8 split, and all 5 tint tokens declare background-only rules",
          not bad_tokens and group_counts == {"surface": 3, "ink": 2, "line": 1, "brand": 2, "semantic": 8}
          and len(tints) == 5 and not tint_rule_bad,
          f"bad={bad_tokens} groups={dict(group_counts)} tintRules={tint_rule_bad}")
    css_hex = parse_css_hex_tokens(tokens_css)
    missing_css_colors = [tok for tok, hx in plan_hex.items() if css_hex.get("--" + tok) != hx]
    check("COL-3", "tokens.css defines all 16 colour custom properties with the exact plan §3.2 hexes",
          not missing_css_colors and len(css_hex) >= 16, str(missing_css_colors))
    theme_block = ""
    if "@theme inline" in globals_css:
        theme_block = globals_css.split("@theme inline", 1)[1].split("}", 1)[0]
    missing_theme_colors = [f"--color-{t['name']}" for t in tokens if f"--color-{t['name']}: var(--{t['name']});" not in theme_block]
    check("COL-4", "globals.css @theme inline maps every colour token (--color-<name>: var(--<name>))",
          not missing_theme_colors and len(missing_theme_colors) == 0
          and theme_block.count("--color-") >= 16, str(missing_theme_colors))
    roles = colors.get("semanticRoles", [])
    expected_roles = [("clear", "--brand", "--brand-tint"), ("call", "--attention", "--attention-tint"),
                      ("unsure", "--unsure", "--unsure-tint"), ("conflict", "--conflict", "--conflict-tint"),
                      ("info", "--info", "--info-tint")]
    roles_ok = [(r.get("id"), r.get("color"), r.get("background")) for r in roles] == expected_roles
    usage = " ".join(colors.get("usageRules", [])).lower()
    usage_ok = all(k in usage for k in ["paired with a word or icon", "green means money confirmed", "amber means", "violet means", "red means", "deep ink green", "not purple", "backgrounds only", "never used as text"])
    check("COL-5", "semantic roles pair clear/call/unsure/conflict/info with their tint and usage rules cover word-or-icon, meaning mapping, ink-green brand and background-only tints",
          roles_ok and usage_ok, str([r.get("id") for r in roles]))
    contrast = colors.get("contrast", [])
    pair_index = {(c.get("foreground"), c.get("background")): c for c in contrast}
    missing_pairs = [(a, b) for a, b in REQUIRED_CONTRAST_PAIRS if (f"--{a}", f"--{b}") not in pair_index]
    check("COL-6", "contrast array covers the 5 band/tint pairs plus ink/surface, ink/canvas, ink-muted/surface, ink-muted/canvas and surface/brand",
          not missing_pairs and len(contrast) >= 10, str(missing_pairs))
    ratio_bad = []
    computed = {}
    for c in contrast:
        fg_tok, bg_tok = c.get("foreground", "").lstrip("-"), c.get("background", "").lstrip("-")
        if fg_tok not in plan_hex or bg_tok not in plan_hex:
            ratio_bad.append(f"{c.get('id')}:token")
            continue
        r = round(contrast_ratio(plan_hex[fg_tok], plan_hex[bg_tok]), 2)
        computed[(fg_tok, bg_tok)] = r
        if abs(r - float(c.get("ratio", -1))) > 0.005 or c.get("passes") != (r >= float(c.get("minRatio", 4.5))) \
                or c.get("minRatio") != 4.5 or c.get("kind") != "text":
            ratio_bad.append(f"{c.get('id')}:{r}!={c.get('ratio')}")
    band_ok = all(computed.get(p, 0) >= 4.5 for p in BAND_PAIRS)
    check("COL-7", "WCAG 2.1 ratios recomputed independently from the plan hexes equal design.json to 0.01 and all five band/tint pairs reach text AA (4.5:1)",
          not ratio_bad and band_ok and all(p in computed for p in BAND_PAIRS),
          "; ".join(f"{a}/{b}={computed.get((a, b))}" for a, b in BAND_PAIRS) + ("" if not ratio_bad else f" bad={ratio_bad}"))
    doc_ratio_bad = []
    for a, b in BAND_PAIRS:
        r = computed.get((a, b))
        if not r or f"--{a}" not in doc or f"--{b}" not in doc or f"{r:.2f}" not in doc:
            doc_ratio_bad.append(f"{a}/{b}")
    check("COL-8", "docs/design-system.md prints the five band/tint pairs with the independently computed two-decimal ratios and an AA pass",
          not doc_ratio_bad and "4.5" in doc and "AA" in doc and "4.69" in doc, str(doc_ratio_bad))
    color_decls = [m.group(1) for m in re.finditer(r"(?<![a-z-])color\s*:\s*var\((--[a-z-]+)\)", components_css)]
    tint_text_uses = sorted({d for d in color_decls if d.endswith("-tint")})
    tint_defined_bad = [t["name"] for t in tints if any("text" in r.lower() and "never" in r.lower() for r in t.get("rules", [])) is False]
    check("COL-9", "no tint token is declared or used as a text colour: tint tokens are background-only and components.css never sets color to a tint variable",
          not tint_text_uses and not tint_defined_bad
          and "never used as text colours on white" in usage,
          f"text-colour tints={tint_text_uses} declared-bad={tint_defined_bad}")
    body_bad = []
    for pair in [("ink", "surface"), ("ink", "canvas"), ("ink-muted", "surface"), ("ink-muted", "canvas"), ("surface", "brand"), ("info", "surface"),
                 ("ink", "surface-sunk"), ("ink-muted", "surface-sunk")]:
        r = round(contrast_ratio(plan_hex[pair[0]], plan_hex[pair[1]]), 2)
        entry = pair_index.get((f"--{pair[0]}", f"--{pair[1]}"))
        if not entry or abs(entry.get("ratio", 0) - r) > 0.005 or r < 4.5 or not entry.get("passes"):
            body_bad.append(f"{pair[0]}/{pair[1]}:{r}")
    check("COL-10", "body-text pairs (ink and ink-muted on surface/canvas/surface-sunk, surface on brand, info on surface) all recompute to >= 4.5:1 and match the model",
          not body_bad, str(body_bad))
    missing_css_match = [t.get("token") for t in tokens
                         if css_hex.get(t.get("token", "")) != t.get("hex")]
    check("COL-11", "tokens.css hexes equal design.json hexes for all 16 tokens (no transcription drift between CSS and model)",
          not missing_css_match and len(css_hex) == 16, str(missing_css_match))
    check("COL-12", "brand is the plan's deep ink green #0E5E45 (not purple) and the doc repeats the colour rule (paired with word or icon; tints backgrounds only; AA 4.5:1)",
          token_by_name.get("brand", {}).get("hex") == "#0E5E45"
          and "not purple" in doc.lower() and "4.5:1" in doc and "paired with a word or icon" in doc.lower()
          and "4.5:1" in str(a11y.get("contrast", "")),
          token_by_name.get("brand", {}).get("hex", ""))

    # =====================================================================
    set_section("3. Typography and fonts")
    expected_role_names = ["Display and page titles", "Section and card titles", "Body and UI",
                           "Metadata and eyebrows", "Amounts", "Bank narration, UTRs, references", "Email body"]
    role_names = [r.get("name") for r in typography.get("roles", [])]
    check("TYP-1", "plan §3.3 has 7 role rows and design.json models all 7 in order (display, section, body, metadata, amounts, narration, email body)",
          len(plan_type_rows) == 7 and [row[0] for row in plan_type_rows] == expected_role_names
          and role_names == expected_role_names,
          f"plan={len(plan_type_rows)} model={len(role_names)}")
    fonts = typography.get("fonts", [])
    fonts_ok = [(f.get("name"), f.get("nextFontImport"), f.get("nextFontVariable"), f.get("fallback"))
                for f in fonts] == [
        ("Fraunces", "Fraunces", "--font-display", ["Georgia", "serif"]),
        ("Inter", "Inter", "--font-sans", ["system-ui", "sans-serif"]),
        ("IBM Plex Mono", "IBM_Plex_Mono", "--font-mono", ["Consolas", "monospace"]),
    ]
    check("TYP-2", "three fonts: Fraunces → Georgia, serif; Inter → system-ui, sans-serif; IBM Plex Mono → Consolas, monospace; next/font imports and variables match",
          fonts_ok and all(f.get("nextFontModule") == "prototype/src/styles/fonts.ts" for f in fonts)
          and "variable serif" in fonts[0].get("kind", "") and "static" in fonts[2].get("kind", ""),
          str([(f.get("name"), f.get("nextFontVariable")) for f in fonts]))
    role_by_id = {r.get("id"): r for r in typography.get("roles", [])}
    disp, sect, body, meta_r, amt, narr, email = (role_by_id.get(k, {}) for k in
        ["display", "section-title", "body-ui", "metadata", "amount", "narration", "email-body"])
    roles_ok = (disp.get("face") == "Fraunces" and disp.get("sizeRange") == [26, 30] and disp.get("weight") == 600
                and "24" in str(disp.get("notes", ""))
                and sect.get("face") == "Inter" and sect.get("sizeRange") == [15, 16] and sect.get("weight") == 600
                and "sentence case" in sect.get("notes", "").lower()
                and body.get("face") == "Inter" and body.get("sizePx") == 14 and body.get("weight") == 400
                and body.get("labelSizePx") == 13 and body.get("labelWeight") == 500
                and body.get("lineHeight") == 1.5 and body.get("uiLineHeight") == 1.35
                and meta_r.get("sizeRange") == [12, 12.5] and meta_r.get("weight") == 500
                and meta_r.get("eyebrowSizePx") == 11 and meta_r.get("eyebrowTrackingEm") == 0.04
                and amt.get("numeric") == "tabular-nums" and amt.get("totalWeight") == 600
                and "right" in str(amt.get("align", "")).lower()
                and narr.get("face") == "IBM Plex Mono" and narr.get("sizePx") == 12.5
                and "--surface-sunk" in str(narr.get("container", ""))
                and email.get("face") == "Inter" and email.get("sizePx") == 14.5 and email.get("lineHeight") == 1.6
                and "not" in email.get("notes", "").lower() and "speech bubble" in email.get("notes", "").lower())
    check("TYP-3", "role sizes, weights, line heights and notes match plan §3.3 (Fraunces 26–30/600, greeting 24; Inter 15–16/600; 14/400, labels 13/500; 12–12.5/500 eyebrow 11/0.04em; tabular amounts; mono 12.5 in sunk pill; email 14.5/1.6 quoted)",
          roles_ok, str([r.get("id") for r in typography.get("roles", [])]))
    css_px = parse_css_px_vars(tokens_css)
    scale_bad = []
    for s in typography.get("scale", {}).get("sizes", []):
        tok = s.get("token", "")
        if tok not in tokens_css or abs(css_px.get(tok, -1) - float(s.get("px", -1))) > 0.001:
            scale_bad.append(f"{tok}:{s.get('px')}/{css_px.get(tok)}")
    scale = typography.get("scale", {})
    scale_bad += [f"weights:{scale.get('weights')}"] if scale.get("weights") != {"regular": 400, "medium": 500, "semibold": 600} else []
    scale_bad += [f"lh:{scale.get('lineHeights')}"] if scale.get("lineHeights") != {"display": 1.15, "body": 1.5, "ui": 1.35, "email": 1.6} else []
    scale_bad += [f"track:{scale.get('tracking')}"] if scale.get("tracking") != {"eyebrowEm": 0.04, "tightEm": -0.01} else []
    css_lh_bad = [v for v in ["--lh-display: 1.15;", "--lh-body: 1.5;", "--lh-ui: 1.35;", "--lh-email: 1.6;",
                              "--fw-regular: 400;", "--fw-medium: 500;", "--fw-semibold: 600;",
                              "--track-eyebrow: 0.04em;"] if v not in tokens_css]
    check("TYP-4", "design.json scale tokens (11 sizes, weights, line heights, tracking) match tokens.css values exactly",
          not scale_bad and not css_lh_bad and len(typography.get("scale", {}).get("sizes", [])) == 11,
          f"bad={scale_bad + css_lh_bad}")
    stacks_ok = ('--font-display-stack: var(--font-display, "Fraunces"), Georgia, serif;' in tokens_css
                 and '--font-sans-stack: var(--font-sans, "Inter"), system-ui, sans-serif;' in tokens_css
                 and '--font-mono-stack: var(--font-mono, "IBM Plex Mono"), Consolas, monospace;' in tokens_css)
    check("TYP-5", "tokens.css stacks consume --font-display, --font-sans and --font-mono with the plan fallbacks Georgia, system-ui and Consolas",
          stacks_ok, "stacks present" if stacks_ok else "missing stack")
    circular = [name for name in ["--font-display", "--font-sans", "--font-mono"]
                if re.search(rf"^\s*{re.escape(name)}\s*:", tokens_css, flags=re.M)]
    check("TYP-6", "no circular definition: tokens.css never assigns --font-display, --font-sans or --font-mono itself (only the -stack variables reference them)",
          not circular and "var(--font-display-stack)" not in tokens_css.split("--font-display-stack", 1)[1].split(";", 1)[0],
          str(circular))
    imports_ok = ('import { Fraunces, Inter, IBM_Plex_Mono } from "next/font/google";' in fonts_ts
                  and not re.search(r"^import .*fonts\.(googleapis|gstatic)", fonts_ts, flags=re.M))
    calls_ok = (all(x in fonts_ts for x in ['Fraunces({', 'Inter({', 'IBM_Plex_Mono({', 'subsets: ["latin"]',
                                         'variable: "--font-display"', 'variable: "--font-sans"', 'variable: "--font-mono"',
                                         'display: "swap"'])
                and 'weight: ["400", "500", "600"]' in fonts_ts
                and "app/layout.tsx" in fonts_ts and ".variable" in fonts_ts and "tokens.css" in fonts_ts)
    check("TYP-7", "fonts.ts imports exactly Fraunces, Inter and IBM_Plex_Mono from next/font/google with latin subset, the three variables, swap display and explicit weights for the static mono face; header explains app/layout.tsx",
          imports_ok and calls_ok and fonts_ts.count('from "next/font/google"') == 1,
          "ok" if imports_ok and calls_ok else "fonts.ts mismatch")
    external_files = {"gallery.html": gallery_html, "gallery.css": gallery_css, "gallery.js": gallery_js,
                      "keyboard.js": keyboard_js, "tokens.css": tokens_css, "globals.css": globals_css,
                      "components.css": components_css, "fonts.ts": fonts_ts}
    ext_bad = [name for name, txt in external_files.items()
               if re.search(r"https?://|fonts\.googleapis|fonts\.gstatic|@import\s+url\(", txt, flags=re.I)]
    check("TYP-8", "no external URL, Google Fonts request or remote @import appears in the gallery files, keyboard.js or any CSS/font file",
          not ext_bad, str(ext_bad))
    gallery_links_ok = ([h for h in gp.stylesheets] == ["../src/styles/tokens.css", "../src/styles/components.css", "gallery.css"]
                        and [s for s, _ in gp.scripts] == ["keyboard.js", "gallery.js"]
                        and all("module" not in attrs.get("type", "").lower() for _, attrs in gp.scripts)
                        and (STYLES / "tokens.css").exists() and (STYLES / "components.css").exists())
    check("TYP-9", "gallery.html links ../src/styles/tokens.css, ../src/styles/components.css and gallery.css, and loads keyboard.js and gallery.js as classic scripts (no ES modules)",
          gallery_links_ok, f"css={gp.stylesheets} js={[s for s, _ in gp.scripts]}")
    specimens_missing = [r.get("id") for r in typography.get("roles", []) if r.get("sample") and r["sample"] not in gallery_html]
    check("TYP-10", "the gallery renders a typography specimen for every one of the 7 roles using the sample copy in design.json",
          not specimens_missing and gallery_html.count("gallery__type-") >= 14, str(specimens_missing))
    check("TYP-11", "next/font self-hosting is documented accurately: next/font/google self-hosts at build time with no runtime Google request, no layout shift and offline fallbacks; the static gallery makes no external request",
          all(k in typography.get("selfHosting", "") for k in ["next/font/google", "self-hosts", "no request to Google at runtime", "no layout shift", "offline", "fallback"])
          and "static gallery" in typography.get("selfHosting", "").lower()
          and "self-hosts" in doc and "next/font/google" in doc and "--font-display" in doc,
          "documented")
    theme_fonts_ok = all(x in theme_block for x in [
        "--font-proc-display: var(--font-display-stack);", "--font-proc-sans: var(--font-sans-stack);",
        "--font-proc-mono: var(--font-mono-stack);"]) and not re.search(
        r"^\s*--font-(display|sans|mono)\s*:", globals_css, flags=re.M)
    check("TYP-12", "globals.css @theme maps font families to the stack variables without redefining the next/font names --font-display/--font-sans/--font-mono",
          theme_fonts_ok, "ok" if theme_fonts_ok else "theme font mapping incomplete")

    # =====================================================================
    set_section("4. Layout, motion and visual constraints")
    check("LAY-1", "spacing scale is [4, 8, 12, 16, 20, 24, 32, 40, 48] and tokens.css defines --space-N for each",
          layout.get("spacingScale") == [4, 8, 12, 16, 20, 24, 32, 40, 48]
          and all(css_px.get(f"--space-{n}") == float(n) for n in layout.get("spacingScale", [])),
          str(layout.get("spacingScale")))
    grid = layout.get("grid", {})
    check("LAY-2", "main content max width 1320 px, 32 px side padding, 12-column grid, 24 px gutter match tokens.css (--layout-max-width, --layout-side-padding, --layout-columns, --layout-gutter)",
          grid == {"maxWidthPx": 1320, "sidePaddingPx": 32, "columns": 12, "gutterPx": 24}
          and css_px.get("--layout-max-width") == 1320 and css_px.get("--layout-side-padding") == 32
          and re.search(r"--layout-columns:\s*12\s*;", tokens_css) is not None
          and css_px.get("--layout-gutter") == 24
          and "1320" in doc and "24 px" in doc and "12-column" in doc.lower(),
          str(grid))
    radii = layout.get("radii", {})
    check("LAY-3", "radii: cards 12 px (--r-card), inputs and buttons 8 px (--r-control); components.css uses the radius tokens on cards and controls",
          radii.get("cardPx") == 12 and radii.get("controlPx") == 8
          and css_px.get("--r-card") == 12 and css_px.get("--r-control") == 8
          and "border-radius: var(--r-card)" in components_css and "border-radius: var(--r-control)" in components_css,
          f"card={radii.get('cardPx')} control={radii.get('controlPx')}")
    border = layout.get("border", {})
    check("LAY-4", "flat surfaces use a 1 px --line border, declared in layout.border and tokens.css (--border-width: 1px, --border-color: var(--line))",
          border.get("widthPx") == 1 and border.get("token") == "--line"
          and "--border-width: 1px;" in tokens_css and "--border-color: var(--line);" in tokens_css
          and "1px solid var(--line)" in components_css,
          str(border))
    shadows = layout.get("shadows", [])
    shadow_tokens = [s.get("token") for s in shadows]
    shadow_used = " ".join(s.get("usedFor", "") for s in shadows).lower()
    shadows_ok = (shadow_tokens == ["--elevation-overlay", "--elevation-popover", "--elevation-active-card"]
                  and all(s.get("value") in tokens_css for s in shadows)
                  and "overlay" in shadow_used and "popover" in shadow_used and "active decision card" in shadow_used)
    check("LAY-5", "exactly three elevation tokens (overlay, popover, active decision card) with values matching tokens.css and allowed uses stated",
          shadows_ok, str(shadow_tokens))
    allowed_shadow_selectors = (".pw-decision-card", ".pw-toast", ".pw-tooltip", ".pw-popover", ".pw-menu")
    shadow_lines = components_css.splitlines()
    bad_shadow = []
    shadow_count = 0
    for idx, line in enumerate(shadow_lines):
        if re.search(r"^\s*box-shadow\s*:", line):
            shadow_count += 1
            if not re.search(r"var\(--elevation-(overlay|popover|active-card)\)", line):
                bad_shadow.append(line.strip())
                continue
            context = "\n".join(shadow_lines[max(0, idx - 12):idx])
            selector_lines = [l for l in context.splitlines() if "{" in l]
            selector = selector_lines[-1] if selector_lines else ""
            if not any(sel in selector for sel in allowed_shadow_selectors):
                bad_shadow.append(f"{selector.strip()} -> {line.strip()}")
    check("LAY-6", "components.css declares box-shadow only for the active decision card, toast overlay and tooltip/popover, always via elevation tokens",
          not bad_shadow and shadow_count == 3, f"count={shadow_count} bad={bad_shadow}")
    splits = {s.get("screen"): s.get("columns") for s in layout.get("splits", [])}
    check("LAY-7", "the four column splits are Today 8+4, Payments 4+8, Replies 3.5+5.5+3 and Follow-ups editor 6+6, and the doc repeats them",
          splits == {"today": [8, 4], "payments": [4, 8], "replies": [3.5, 5.5, 3], "followups-editor": [6, 6]}
          and all(x in doc for x in ["8 + 4", "4 + 8", "3.5 + 5.5 + 3", "6 + 6"]),
          str(splits))
    sticky = layout.get("sticky", [])
    sticky_txt = " ".join(s.get("rule", "") for s in sticky).lower()
    check("LAY-8", "sticky rules: page headers on detail pages and table headers in ledgers with more than 12 rows (thresholdRows 12); CSS provides a sticky table header",
          "sticky page headers" in sticky_txt and "more than 12 rows" in sticky_txt
          and any(s.get("thresholdRows") == 12 for s in sticky)
          and ".pw-table--sticky th" in components_css and "position: sticky" in components_css
          and "sticky" in doc.lower(),
          f"{len(sticky)} sticky rules")
    bp = layout.get("breakpoints", {})
    check("LAY-9", "breakpoints: 1440 design, 1024 minimum usable, Replies rail moves below 1280 and sidebar collapses to icons below 1024; CSS media queries at 1280px and 1024px",
          bp.get("designPx") == 1440 and bp.get("minUsablePx") == 1024
          and bp.get("repliesRailBelowPx") == 1280 and bp.get("sidebarCollapseBelowPx") == 1024
          and "@media (max-width: 1280px)" in components_css and "@media (max-width: 1024px)" in components_css
          and "--layout-replies-rail-below: 1280px;" in tokens_css and "--layout-sidebar-collapse-below: 1024px;" in tokens_css,
          str(bp))
    durs = {d.get("id"): d.get("ms") for d in motion.get("durations", [])}
    motion_css_bad = [f"--motion-{k}: {v}ms;" for k, v in durs.items() if f"--motion-{k}: {v}ms;" not in tokens_css]
    ease_ok = all(d.get("easing") in ("ease-out", "linear") for d in motion.get("durations", []))
    check("LAY-10", "motion durations: hover 150, toasts 180, sheets 220 (150–220 ms ease-out), evidence highlight 300, agent thinking 600 max; tokens.css matches; no looping animation (no 'infinite')",
          durs == {"hover": 150, "toasts": 180, "sheets": 220, "evidence-highlight": 300, "agent-thinking": 600}
          and not motion_css_bad and ease_ok and motion.get("loopingDecorativeAnimation") is False
          and "infinite" not in components_css and "infinite" not in globals_css
          and "300 ms" in doc and "600 ms" in doc,
          f"{durs} bad={motion_css_bad}")
    rm = motion.get("reducedMotion", {})
    check("LAY-11", "prefers-reduced-motion: reduce removes transforms and keeps opacity only; present in tokens motion, globals.css and components.css",
          rm.get("mediaQuery") == "prefers-reduced-motion: reduce"
          and "remove transforms" in rm.get("rule", "").lower() and "opacity" in rm.get("rule", "").lower()
          and "prefers-reduced-motion: reduce" in components_css and "prefers-reduced-motion: reduce" in globals_css
          and "transform: none !important" in components_css and "transition-property: opacity !important" in components_css,
          str(rm.get("rule", "")))
    raw_hex_components = re.findall(r"#[0-9A-Fa-f]{3,8}\b", components_css)
    raw_rgb_components = re.findall(r"\brgba?\(", components_css)
    forbidden_css = [frag for frag in ["gradient(", "backdrop-filter", "text-shadow"]
                      if frag in components_css.lower()]
    raw_hex_gallery_css = re.findall(r"#[0-9A-Fa-f]{3,8}\b", gallery_css)
    check("LAY-12", "components.css is built only from tokens (no raw hex or rgb colours) and contains no gradient, backdrop-filter or text-shadow; gallery.css also has no raw hex",
          not raw_hex_components and not raw_rgb_components and not forbidden_css and not raw_hex_gallery_css,
          f"hex={raw_hex_components[:3]} rgb={raw_rgb_components[:3]} forbidden={forbidden_css} galleryHex={raw_hex_gallery_css[:3]}")

    # =====================================================================
    set_section("5. Core components and primitives")
    anatomy_keywords = {
        "confidence-pill": ["dot", "label", "conflict", "tooltip"],
        "evidence-chip": ["icon", "fact", "+n more", "evidence list"],
        "agent-note": ["border", "procwing", "sentence"],
        "decision-card": ["eyebrow", "headline", "amount", "agent note", "evidence chips", "actions", "overflow"],
        "source-link": ["identifier", "entity"],
        "money-input": ["rupee", "input", "remainder", "error"],
        "allocation-bar": ["bar", "deduction", "labels", "equation"],
        "deduction-line": ["type select", "amount", "note", "status"],
        "timeline": ["icon", "actor", "text", "time", "link"],
        "diff-view": ["column", "removed", "added", "keep original"],
        "rule-card": ["statement", "scope", "provenance", "usage", "toggle", "edit"],
        "toast": ["icon", "message", "links", "dismiss"],
        "empty-state": ["ledger", "one-liner", "sentence", "actions"],
        "answer-block": ["direct answer", "structured", "how i got this", "action", "follow-up"],
    }
    anatomy_bad = []
    for c in comps:
        joined = " | ".join(c.get("anatomy", [])).lower()
        for kw in anatomy_keywords.get(c.get("id"), []):
            if kw not in joined:
                anatomy_bad.append(f"{c.get('id')}:{kw}")
    check("CMP-1", "every component's anatomy lists the parts from its plan §3.5 row (dot/label/tooltip, chips + '+2 more', note border/mark, card question/amount/actions, etc.)",
          not anatomy_bad, str(anatomy_bad))
    rules_keywords = {
        "confidence-pill": ["looks clear", "not sure", "conflicting signals", "tooltip", "never colour alone"],
        "evidence-chip": ["jumps to its source", "max three", "+2 more", "full evidence list"],
        "agent-note": ["first person", "marketing", "band colour"],
        "decision-card": ["stops propagation", "animate out", "queue count", "not today", "why am i seeing this"],
        "source-link": ["side peek", "otherwise navigates", "entity type"],
        "money-input": ["select-all on focus", "never lets allocation exceed", "₹2,000 more than the payment", "indian grouping", "live remainder"],
        "allocation-bar": ["hatched", "deductions never consume", "amber line", "unallocated is ₹0", "labels under the bar"],
        "deduction-line": ["tds", "credit note", "short payment or damage", "bank charge", "round-off", "pending credit note", "approved now"],
        "timeline": ["procwing", "meera", "muted", "coming up"],
        "diff-view": ["red/green", "keep original", "never silently destroys"],
        "rule-card": ["muted", "trident only", "all customers", "used 6 times", "edit", "delete", "accessible label"],
        "toast": ["6 s", "up to two links", "never stacks more than two", "aria-live", "activity event"],
        "empty-state": ["serif one-liner", "sad robots", "ticked ledger", "up to two"],
        "answer-block": ["direct answer", "how i got this", "follow-up chips", "sourcelink", "unknown questions"],
    }
    rules_bad = []
    total_rules = 0
    for c in comps:
        joined = " | ".join(c.get("behaviourRules", [])).lower()
        total_rules += len(c.get("behaviourRules", []))
        for kw in rules_keywords.get(c.get("id"), []):
            if kw not in joined:
                rules_bad.append(f"{c.get('id')}:{kw}")
    check("CMP-2", "behaviour rules carry every key rule from the plan §3.5 rows (allocation never exceeds payment, deductions never consume cash, toast 6 s + max two + aria-live, rule toggle off stays muted, no sad robots, every figure traces to a source link, ...)",
          not rules_bad and total_rules >= 45, f"rules={total_rules} bad={rules_bad[:8]}")
    union_states = {s.get("id") for c in comps for s in c.get("states", [])}
    generic_needed = ["default", "hover", "focus", "empty", "loading", "error", "disabled"]
    check("CMP-3", "across the 14 components the state union covers default, hover, focus, empty, loading, error and disabled",
          all(g in union_states for g in generic_needed), str(sorted(union_states)))

    def state_ids(cid):
        return {s.get("id"): s for s in comp_by_id.get(cid, {}).get("states", [])}

    def desc(cid, sid):
        s = state_ids(cid).get(sid)
        return (s.get("description", "") + " " + s.get("label", "")) if s else ""

    def has_all(cid, ids):
        return all(i in state_ids(cid) for i in ids)

    spec_ok = (
        has_all("confidence-pill", ["clear", "call", "unsure", "conflict"])
        and has_all("evidence-chip", ["collapsed", "expanded"]) and "+2 more" in desc("evidence-chip", "collapsed")
        and has_all("agent-note", ["clear", "call", "unsure"])
        and has_all("decision-card", ["default", "conflict", "broken-promise", "not-sure", "resolved", "focus", "loading", "disabled"])
        and has_all("money-input", ["default", "focus", "error", "disabled"]) and "₹2,000 more than the payment" in desc("money-input", "error")
        and has_all("allocation-bar", ["balanced", "unallocated", "over-limit", "with-deduction"])
        and "₹830 TDS" in desc("allocation-bar", "with-deduction")
        and has_all("deduction-line", ["approved-now", "pending-document", "error", "disabled"])
        and "pending credit note" in desc("deduction-line", "pending-document").lower()
    )
    check("CMP-4", "component-specific states exist for ConfidencePill (clear/call/unsure/conflict), EvidenceChip (+2 more collapsed + expanded), AgentNote (clear/call/unsure), DecisionCard (conflict/broken-promise/not-sure/resolved/focus/loading/disabled), MoneyInput (focus/error/disabled), AllocationBar (balanced/unallocated/over-limit/with-deduction) and DeductionLine (approved-now/pending-document/error/disabled)",
          spec_ok, "ok" if spec_ok else "missing component-specific state")
    spec2_ok = (
        has_all("timeline", ["populated", "empty", "loading"])
        and has_all("diff-view", ["changes", "no-changes"])
        and has_all("rule-card", ["on", "off", "loading", "error", "disabled"])
        and has_all("toast", ["success-undo", "learned-see", "stacked-two"])
        and has_all("empty-state", ["default", "loading", "error"])
        and has_all("answer-block", ["answer", "loading", "empty-unknown", "error"])
    )
    check("CMP-5", "component-specific states exist for Timeline (populated/empty/loading), DiffView (changes/no-changes), RuleCard (on/off/loading/error/disabled), Toast (success-undo/learned-see/stacked-two), EmptyState (default/loading/error) and AnswerBlock (answer/loading/empty-unknown/error)",
          spec2_ok, "ok" if spec2_ok else "missing component-specific state")
    check("CMP-6", "components render realistic seed copy in their state descriptions (Trident ₹1,67,610, Ganga ₹830 TDS, Bharat Glass ₹35,000 credit note, Konkan 'Ok', Mehta ₹50,000 broken promise, Indus conflict, R1/R3/R7, TXN90006)",
          all(any(x in json.dumps(c, ensure_ascii=False) for c in comps) for x in
              ["₹1,67,610", "₹830", "₹35,000", "Ok", "₹50,000", "TXN90006", "TXN90004", "TXN90020", "INV-133", "INV-134", "R-27", "P6"]),
          "seed figures present")
    css_classes = [c.get("cssClass") for c in comps] + [p.get("cssClass") for p in prims]
    missing_css_cls = [cl for cl in css_classes if f".{cl}" not in components_css]
    missing_html_cls = [cl for cl in css_classes if cl not in gallery_html]
    check("CMP-7", "every component and primitive cssClass appears in components.css and in gallery.html",
          not missing_css_cls and not missing_html_cls, f"css={missing_css_cls} html={missing_html_cls}")
    prim_states = {p.get("id"): [s.get("id") for s in p.get("states", [])] for p in prims}
    prim_ok = (
        all(s in prim_states.get("button", []) for s in ["primary", "secondary", "ghost", "danger", "loading", "disabled", "focus"])
        and all(s in prim_states.get("chip", []) for s in ["default", "brand", "attention", "conflict", "unsure", "info", "selected"])
        and all(s in prim_states.get("toggle", []) for s in ["default", "off", "focus", "disabled"])
        and all(s in prim_states.get("tabs", []) for s in ["default", "focus", "disabled"])
        and all(s in prim_states.get("input", []) for s in ["default", "focus", "error", "disabled"])
        and all(s in prim_states.get("table", []) for s in ["default", "hover", "empty", "loading"])
        and all(s in prim_states.get("link", []) for s in ["default", "hover", "focus", "disabled"])
    )
    check("CMP-8", "primitives declare the required states: Button primary/secondary/ghost/danger/loading/disabled/focus; Chip variants; Toggle on/off/focus/disabled; Tabs default/focus/disabled; Input default/focus/error/disabled; Table default/hover/empty/loading; Link default/hover/focus/disabled",
          prim_ok, str(prim_states))
    gallery_section_ids = [s.get("id") for s in gallery_cfg.get("sections", [])]
    anchors_missing = []
    for c in comps:
        anchor = c.get("galleryAnchor")
        if anchor not in gallery_section_ids or f'id="{anchor}"' not in gallery_html \
                or (anchor, c.get("id")) not in gp.section_components:
            anchors_missing.append(str(anchor))
    check("CMP-9", "every component galleryAnchor is a declared gallery section, exists as an id in gallery.html and that section carries data-component=<component id>",
          not anchors_missing, str(anchors_missing))
    state_id_bad = [f"{c.get('id')}:{s.get('id')}" for c in comps for s in c.get("states", [])
                    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", str(s.get("id", "")))]
    check("CMP-10", "component and state ids are lowercase kebab-case and the component list has no duplicates",
          not state_id_bad and len({c.get("id") for c in comps}) == 14, str(state_id_bad[:6]))
    prop_specific = {
        "confidence-pill": ["band"], "evidence-chip": ["fact"], "decision-card": ["cardId", "primaryAction", "onOpen"],
        "money-input": ["value", "onChange"], "allocation-bar": ["paymentAmount", "allocated"],
        "rule-card": ["rule", "onToggle"], "toast": ["message", "links"], "answer-block": ["question", "answer"],
    }
    prop_bad = []
    for cid, names in prop_specific.items():
        pnames = [p.get("name") for p in comp_by_id.get(cid, {}).get("props", [])]
        for n in names:
            if n not in pnames:
                prop_bad.append(f"{cid}.{n}")
    check("CMP-11", "props sketches carry the key Phase 5 props (ConfidencePill band, DecisionCard cardId/primaryAction/onOpen, MoneyInput value/onChange, AllocationBar paymentAmount/allocated, RuleCard rule/onToggle, Toast message/links, AnswerBlock question/answer)",
          not prop_bad, str(prop_bad))
    a11y_bad = []
    for c in comps:
        a = c.get("accessibility", {})
        if not a.get("keyboard") or len(a.get("keyboard", "")) < 20:
            a11y_bad.append(f"{c.get('id')}:keyboard")
        if not any(isinstance(x, str) and len(x) > 8 for x in a.get("aria", [])):
            a11y_bad.append(f"{c.get('id')}:aria")
    check("CMP-12", "every component has an accessibility block with role, at least two aria notes, a text-plus-colour rule and keyboard notes",
          not a11y_bad, str(a11y_bad))

    # =====================================================================
    set_section("6. Static component gallery")
    check("GAL-1", "gallery.html parses with html.parser, has <!doctype html>, lang='en', a viewport meta, the expected <title> and the stand-in note",
          not html_error and gp.doctype and gp.html_lang == "en"
          and any(m.get("name", "").lower() == "viewport" for m in gp.metas)
          and gp.title.strip() == gallery_cfg.get("title")
          and "not linked in navigation" in gallery_html.lower()
          and "/settings/components" in gallery_html,
          html_error or gp.title.strip())
    check("GAL-2", "gallery links ../src/styles/tokens.css and ../src/styles/components.css (both files exist), gallery.css and classic scripts keyboard.js and gallery.js",
          (STYLES / "tokens.css").exists() and (STYLES / "components.css").exists()
          and "../src/styles/tokens.css" in gp.stylesheets and "../src/styles/components.css" in gp.stylesheets
          and "gallery.css" in gp.stylesheets and "keyboard.js" in [s for s, _ in gp.scripts]
          and "gallery.js" in [s for s, _ in gp.scripts] and (DESIGN_DIR / "keyboard.js").exists()
          and (DESIGN_DIR / "gallery.js").exists(),
          str(gp.stylesheets))
    expected_pairs = [(c.get("id"), s.get("id")) for c in comps for s in c.get("states", [])]
    got_pairs = list(gp.wrappers)
    missing_pairs = [p for p in expected_pairs if p not in got_pairs]
    extra_pairs = [p for p in got_pairs if p not in expected_pairs]
    dup_pairs = sorted(k for k, n in Counter(got_pairs).items() if n > 1)
    check("GAL-3", "every (component, state) pair declared in design.json appears exactly once as a wrapper with data-component and data-state; no missing, extra or duplicate pairs",
          not missing_pairs and not extra_pairs and not dup_pairs and len(expected_pairs) == len(got_pairs)
          and len(got_pairs) == sum(len(c.get("states", [])) for c in comps),
          f"expected={len(expected_pairs)} got={len(got_pairs)} missing={missing_pairs[:6]} extra={extra_pairs[:4]} dupes={dup_pairs[:4]}")
    required_sections_html = ["foundations", "components", "primitives", "keyboard", "accessibility"] + [c.get("galleryAnchor") for c in comps]
    missing_sections_html = [sid for sid in required_sections_html if sid not in gp.ids]
    check("GAL-4", "gallery.html contains the Foundations, Components, all 14 anchored component sections, Primitives, Keyboard map and Accessibility notes sections",
          not missing_sections_html, str(missing_sections_html))
    check("GAL-5", "gallery.html uses real <table> elements with <th scope=\"col\"> headers (contrast, type, keyboard and primitive tables)",
          gp.tables >= 6 and gp.th_scope_col >= 20,
          f"tables={gp.tables} th-scope-col={gp.th_scope_col}")
    live_ok = any(a.get("aria-live", "").lower() == "polite" for a in gp.aria_live_polite) \
        and 'id="gallery-toasts"' in gallery_html and 'aria-live="polite"' in gallery_html
    check("GAL-6", "gallery.html has an aria-live='polite' toast region (id gallery-toasts) and aria-live='polite' output elements for the keyboard demo",
          live_ok, f"aria-live polite elements={len(gp.aria_live_polite)}")
    icon_buttons = []
    for b in gp.buttons:
        txt = b["text"].strip()
        if txt == "" or len(txt) == 1 and not txt.isalnum():
            if not (b["attrs"].get("aria-label") or b["attrs"].get("title")):
                icon_buttons.append(b["attrs"].get("class", ""))
    labeled = sum(1 for b in gp.buttons if b["attrs"].get("aria-label"))
    check("GAL-7", "every icon-only button (empty or glyph-only text such as × or ⋯) carries aria-label; switches and toggles are labelled; at least 8 buttons carry aria-label",
          not icon_buttons and labeled >= 8,
          f"unlabelled={icon_buttons[:5]} labelled={labeled} buttons={len(gp.buttons)}")
    ext_gallery = [name for name, txt in [("gallery.html", gallery_html), ("gallery.js", gallery_js),
                                          ("keyboard.js", keyboard_js), ("gallery.css", gallery_css)]
                   if re.search(r"https?://|//fonts\.|@import\s+url\(", txt, flags=re.I)]
    check("GAL-8", "gallery.html, gallery.css, gallery.js and keyboard.js contain no external URLs, remote fonts or remote images (no <img>; inline SVG only)",
          not ext_gallery and gp.img_tags == 0, str(ext_gallery))
    placeholder_hits = [name for name, txt in [("gallery.html", gallery_html), ("gallery.js", gallery_js), ("gallery.css", gallery_css)]
                        if re.search(r"lorem|todo|placeholder text|dummy text", txt, flags=re.I)]
    seed_strings = ["INV-133", "INV-134", "INV-132", "TXN90006", "₹1,67,610", "₹35,950", "₹1,31,660", "₹830",
                    "₹40,670", "₹35,000", "₹3,85,180", "₹4,20,180", "₹50,000", "₹2,59,070", "TXN90004", "TXN90020",
                    "Ganga", "Bharat Glass", "Mehta", "Konkan", "Trident", "R-27", "R7", "SUG-1"]
    missing_seed = [s for s in seed_strings if s not in gallery_html]
    check("GAL-9", "gallery uses realistic seed copy (Trident INV-133/134, TXN90006, Ganga TDS ₹830, Bharat Glass ₹35,000 CN, Mehta P6, Konkan 'Ok', rules R1/R3/R7, SUG-1) and no lorem/TODO/placeholder text",
          not placeholder_hits and not missing_seed and "Ok" in gallery_html, f"bad={placeholder_hits} missing={missing_seed[:8]}")
    data_attr_ok = (gallery_cfg.get("dataAttributes") == {"component": "data-component", "state": "data-state"}
                    and gallery_cfg.get("standInFor") == "/settings/components"
                    and gallery_cfg.get("inNavigation") is False
                    and "file://" in gallery_cfg.get("howToOpen", "")
                    and "no network" in gallery_cfg.get("howToOpen", "").lower()
                    and gallery_cfg.get("path") == "prototype/design/gallery.html")
    check("GAL-10", "design.json gallery config names the path, title, stand-in /settings/components, inNavigation false, file:// how-to-open and the data-component/data-state mapping",
          data_attr_ok, str(gallery_cfg.get("standInFor")))
    toc_ok = all(f'href="#{sid}"' in gallery_html for sid in ["foundations", "components", "primitives", "keyboard", "accessibility", "cmp-decision-card"])
    check("GAL-11", "the gallery header has a table of contents linking Foundations, Components, Primitives, Keyboard map and Accessibility, and the page includes inline SVG (ledger art and hatch pattern) with no external image",
          toc_ok and gp.svg_tags >= 6 and "pw-empty-state__art" in gallery_html and "pw-hatch" in gallery_html,
          f"svgs={gp.svg_tags}")
    check("GAL-12", "rendered example count equals the number of state pairs declared in design.json, and the 14 component sections appear in plan §3.5 order in the HTML",
          len(got_pairs) == len(expected_pairs) and len(expected_pairs) >= 60
          and [pid for _, pid in sorted(gp.section_components, key=lambda x: gallery_html.find(f'id="{x[0]}"'))][:14]
          == [c.get("id") for c in comps],
          f"examples={len(got_pairs)}")

    # =====================================================================
    set_section("7. Accessibility and keyboard")
    focus = a11y.get("focusRing", {})
    rules_txt = " | ".join(a11y.get("rules", [])).lower()
    need_a11y = ["focus ring", "2 px --brand", "2 px offset", "never removed", "esc closes", "⌘k / ctrl+k",
                 "<table>", "<th scope=\"col\">", "text plus colour", "aria-label", "32 × 32", "aria-live=\"polite\"",
                 "wcag aa", "reduced motion"]
    missing_rules = [n for n in need_a11y if n not in rules_txt + " " + str(a11y).lower()]
    check("A11Y-1", "design.json accessibility block covers focus ring 2 px --brand with 2 px offset (never removed), keyboard paths, Esc, Mod+K, table semantics, text + colour, aria-label, 32 × 32 targets, aria-live polite toasts, AA contrast and reduced motion",
          focus.get("outlinePx") == 2 and focus.get("outlineToken") == "--brand" and focus.get("offsetPx") == 2
          and focus.get("selector") == ":focus-visible"
          and a11y.get("targets", {}).get("minWidthPx") == 32 and a11y.get("targets", {}).get("minHeightPx") == 32
          and a11y.get("toastLiveRegion") == 'aria-live="polite"' and not missing_rules,
          str(missing_rules[:5]))
    focus_css_ok = ("outline: 2px solid var(--brand);" in components_css and "outline-offset: 2px;" in components_css
                    and ":focus-visible" in components_css
                    and "--focus-ring-width: 2px;" in tokens_css and "--focus-ring-offset: 2px;" in tokens_css
                    and "--focus-ring-color: var(--brand);" in tokens_css
                    and "outline: var(--focus-ring-width) solid var(--focus-ring-color);" in globals_css
                    and "outline-offset: var(--focus-ring-offset);" in globals_css)
    no_outline_removal = not re.search(r"outline\s*:\s*(none|0)\b", components_css + globals_css + gallery_css)
    check("A11Y-2", "focus ring implemented as 2 px --brand outline with 2 px offset for :focus-visible in components.css and globals.css; no rule removes outlines anywhere",
          focus_css_ok and no_outline_removal, f"ring={focus_css_ok} removed={not no_outline_removal}")
    check("A11Y-3", "32 × 32 px minimum target: --target-min: 32px token exists and components.css uses it for interactive controls",
          "--target-min: 32px;" in tokens_css and "--target-min" in components_css
          and components_css.count("var(--target-min)") >= 8 and "32 × 32" in doc,
          f"uses={components_css.count('var(--target-min)')}")
    check("A11Y-4", "reduced motion rule is present in both CSS files (transforms removed, opacity kept) and no infinite looping animation exists in the CSS",
          "prefers-reduced-motion: reduce" in components_css and "prefers-reduced-motion: reduce" in globals_css
          and "transform: none !important" in globals_css and "infinite" not in components_css
          and "animation-iteration-count: 1 !important" in components_css,
          "present")
    globals_kb = keyboard.get("global", [])
    flows = keyboard.get("flows", [])
    flow_by_id = {f.get("id"): f for f in flows}
    def has_binding(bindings, key, mods, action):
        return any(b.get("key") == key and b.get("mods") == mods and b.get("action") == action for b in bindings)
    kb_map_ok = (
        len(globals_kb) == 2
        and has_binding(globals_kb, "Escape", [], "global.closeOverlay")
        and has_binding(globals_kb, "k", ["mod"], "global.focusAsk")
        and [f.get("id") for f in flows] == ["today-queue", "replies", "split-allocator"]
        and has_binding(flow_by_id["today-queue"].get("bindings", []), "j", [], "today.next")
        and has_binding(flow_by_id["today-queue"].get("bindings", []), "k", [], "today.prev")
        and has_binding(flow_by_id["today-queue"].get("bindings", []), "Enter", [], "today.open")
        and has_binding(flow_by_id["today-queue"].get("bindings", []), "s", [], "today.snooze")
        and has_binding(flow_by_id["replies"].get("bindings", []), "j", [], "replies.next")
        and has_binding(flow_by_id["replies"].get("bindings", []), "k", [], "replies.prev")
        and has_binding(flow_by_id["replies"].get("bindings", []), "r", [], "replies.markReviewed")
        and has_binding(flow_by_id["replies"].get("bindings", []), "Enter", ["mod"], "replies.sendDraft")
        and has_binding(flow_by_id["split-allocator"].get("bindings", []), "Tab", [], "allocator.nextField")
        and has_binding(flow_by_id["split-allocator"].get("bindings", []), "Enter", [], "allocator.applySuggestion")
    )
    guard = keyboard.get("inputGuard", {})
    guard_txt = str(guard).lower()
    guard_ok = (guard.get("editableTags") == ["input", "textarea", "select"]
                and "contenteditable" in guard_txt and "global.closeoverlay" in str(guard.get("stillActive", [])).lower()
                and "global.focusask" in str(guard.get("stillActive", [])).lower()
                and "input, textarea, select or contenteditable" in guard.get("rule", ""))
    check("A11Y-5", "keyboard map has global Esc + Mod+K and the three flows with the required bindings (Today J/K/Enter/S, Replies J/K/R/Mod+Enter, allocator Tab/Enter); input guard covers input, textarea, select and contenteditable while Esc and Mod+K stay active",
          kb_map_ok and guard_ok, f"flows={[f.get('id') for f in flows]}")
    declared_actions = [a.get("id") for a in keyboard.get("actions", [])]
    bound_actions = [b.get("action") for b in globals_kb] + [b.get("action") for f in flows for b in f.get("bindings", [])]
    binding_shape_ok = all(b.get("key") and b.get("display") and isinstance(b.get("mods"), list) and b.get("action") and b.get("when")
                           for b in globals_kb + [b for f in flows for b in f.get("bindings", [])])
    check("A11Y-6", "keyboard actions list declares all 12 action ids, every binding is well-formed, and keyboard.testScript points to scripts/test_gallery_keyboard.cjs",
          declared_actions == KEYBOARD_ACTIONS and sorted(bound_actions) == sorted(KEYBOARD_ACTIONS)
          and binding_shape_ok and keyboard.get("testScript") == "scripts/test_gallery_keyboard.cjs"
          and (SCRIPTS / "test_gallery_keyboard.cjs").exists(),
          f"declared={len(declared_actions)} bound={len(bound_actions)}")
    kb_js_mentions = all(a in keyboard_js for a in KEYBOARD_ACTIONS)
    umd_ok = ("module.exports" in keyboard_js and "globalThis" in keyboard_js and "PWKeyboard" in keyboard_js
              and "function resolveShortcut" in keyboard_js and "resolve: resolveShortcut" in keyboard_js)
    classic_ok = not re.search(r"^\s*(import|export)\s", keyboard_js, flags=re.M)
    check("A11Y-7", "keyboard.js is a classic UMD script exporting KEYBOARD_MAP and a pure resolveShortcut/resolve resolver, and mentions every action id from design.json",
          kb_js_mentions and umd_ok and classic_ok, f"actions={kb_js_mentions} umd={umd_ok} classic={classic_ok}")
    test_mentions = all(a in test_cjs for a in KEYBOARD_ACTIONS)
    test_nodes = ["today-queue", "replies", "split-allocator", "Escape", "metaKey", "ctrlKey", "tagName", "contenteditable",
                  "test_gallery_keyboard", "prototype", "keyboard.js"]
    test_ok = bool(test_cjs) and test_mentions and all(n in test_cjs for n in test_nodes if n != "test_gallery_keyboard")
    node_proc = run_node([str(SCRIPTS / "test_gallery_keyboard.cjs")])
    if node_proc is None:
        kb_ok = False
        kb_test_summary = "node not found"
    else:
        kb_ok = node_proc.returncode == 0
        kb_test_summary = (node_proc.stdout.strip().splitlines() or ["no output"])[-1]
    check("A11Y-8", "scripts/test_gallery_keyboard.cjs covers all three flows, globals and the input guard; running it with Node exits 0 and reports N/N keyboard assertions passed",
          test_ok and kb_ok and re.search(r"\d+/\d+ keyboard assertions passed", kb_test_summary) is not None,
          kb_test_summary)
    kb_html_ok = all(a in gallery_html for a in KEYBOARD_ACTIONS) and all(fid in gallery_html for fid in ["today-queue", "replies", "split-allocator"])
    check("A11Y-9", "the gallery keyboard section lists the global shortcuts and all three flows with every action id and keycaps, plus the interactive demo region",
          kb_html_ok and 'id="kb-demo"' in gallery_html and "gallery__kbd" in gallery_html and gallery_html.count("gallery__kbd") >= 12,
          f"keycaps={gallery_html.count('gallery__kbd')}")
    gallery_js_ok = (all(k in gallery_js for k in ["PWKeyboard", "resolveShortcut", "gallery-toasts", "aria-checked",
                                                    "pw-rule-card--off", "more than the payment", "MAX_TOASTS", "TOAST_MS", "getElementById"])
                     and "MAX_TOASTS = 2" in gallery_js and "TOAST_MS = 6000" in gallery_js
                     and "data-snooze" in gallery_js and "demo-tabs" in gallery_js and "kb-demo" in gallery_js
                     and not re.search(r"^\s*(import|export)\s", gallery_js, flags=re.M))
    check("A11Y-10", "gallery.js wires the keyboard demo, toast demo (6 s, max two), tabs, rule toggle (muted off + consequence), MoneyInput over-payment error and snooze demo as a guarded classic script",
          gallery_js_ok, "ok" if gallery_js_ok else "gallery.js missing a demo hook")
    node = shutil.which("node")
    if node:
        checks = [STYLES / "fonts.ts", DATA / "design-types.ts", DATA / "design.ts",
                  DESIGN_DIR / "keyboard.js", DESIGN_DIR / "gallery.js"]
        syntax_bad = []
        for p in checks:
            proc = run_node(["--check", str(p)])
            if proc is None or proc.returncode != 0:
                syntax_bad.append(p.name)
        node_check_detail = f"node --check: {len(checks) - len(syntax_bad)}/{len(checks)} files parse"
        check("A11Y-11", "`node --check` parses fonts.ts, design-types.ts, design.ts, keyboard.js and gallery.js cleanly",
              not syntax_bad, node_check_detail)
    else:
        node_check_detail = "node not found"
        check("A11Y-11", "`node --check` parses fonts.ts, design-types.ts, design.ts, keyboard.js and gallery.js cleanly",
              False, "node not found")

    # =====================================================================
    set_section("8. Human doc, plan and data-notes consistency")
    check("DOC-1", "docs/design-system.md exists, is substantial, names design.json as the machine-readable twin, and is aimed at Phase 4, Phase 5 and Phase 6",
          doc_path.exists() and len(doc.splitlines()) >= 220 and "design.json" in doc
          and "Phase 4" in doc and "Phase 5" in doc and "Phase 6" in doc and "validate_design.py" in doc,
          f"{len(doc.splitlines())} lines")
    headings = ["Visual direction", "Colour", "Typography and numbers", "Layout, spacing, radii, shadows and motion",
                "Core components", "Base primitives", "Accessibility", "Keyboard map", "Gallery", "Verification", "Decisions"]
    missing_headings = [h for h in headings if h not in doc]
    check("DOC-2", "the human doc carries the 11 required sections: Visual direction, Colour, Typography and numbers, Layout/spacing/radii/shadows/motion, Core components, Base primitives, Accessibility, Keyboard map, Gallery, Verification, Decisions",
          not missing_headings, str(missing_headings))
    color_doc_bad = []
    for tok, hx, _ in plan_colors:
        if not re.search(rf"`{re.escape(tok)}`[^\n]*{re.escape(hx)}", doc):
            color_doc_bad.append(f"{tok}/{hx}")
    check("DOC-3", "the human doc's colour table names all 16 tokens with their exact plan hexes",
          not color_doc_bad, str(color_doc_bad))
    # component subsections
    parts = re.split(r"(?m)^(#{2,3}) ", doc)
    doc_sections: list[tuple[str, str]] = []
    i = 1
    while i + 1 < len(parts) + 1 and i + 1 <= len(parts) - 1:
        title = parts[i + 1].splitlines()[0] if parts[i + 1].splitlines() else ""
        body = "\n".join(parts[i + 1].splitlines())
        doc_sections.append((title, body))
        i += 2
    comp_doc_bad = []
    for c in comps:
        body = next((b for t, b in doc_sections if c.get("name") in t), "")
        if not body:
            comp_doc_bad.append(f"{c.get('name')}:section")
            continue
        for s in c.get("states", []):
            if s.get("id") not in body:
                comp_doc_bad.append(f"{c.get('name')}:{s.get('id')}")
        if c.get("cssClass") not in body:
            comp_doc_bad.append(f"{c.get('name')}:cssClass")
    check("DOC-4", "the human doc has one subsection per component (14) naming its cssClass and every state id declared in design.json",
          not comp_doc_bad, str(comp_doc_bad[:10]))
    kb_doc_bad = [a for a in KEYBOARD_ACTIONS if a not in doc]
    kb_doc_bad += [f for f in ["today-queue", "replies", "split-allocator", "Mod+K", "Esc", "contenteditable"] if f not in doc]
    check("DOC-5", "the human doc's Keyboard map names the three flows, all 12 action ids, Esc, Mod+K and the input guard (single-key shortcuts ignored in input, textarea, select or contenteditable)",
          not kb_doc_bad, str(kb_doc_bad))
    gallery_doc_bad = [x for x in ["prototype/design/gallery.html", "/settings/components", "file://", "not linked in navigation", "66"]
                       if x not in doc]
    check("DOC-6", "the human doc's Gallery section names the path, the /settings/components stand-in, file:// opening, not linked in navigation and the 66 rendered states",
          not gallery_doc_bad, str(gallery_doc_bad))
    verification_bad = [x for x in ["python -I -X utf8 scripts/validate_design.py", "node scripts/test_gallery_keyboard.cjs",
                                    "docs/design-verification.md", "next/font", "Georgia", "system-ui", "Consolas",
                                    kb_test_summary] if x not in doc]
    check("DOC-7", "the human doc's Verification section quotes the validator command, the keyboard test command, docs/design-verification.md, the keyboard test result and the font fallbacks",
          not verification_bad, str(verification_bad))
    sec37 = plan_range("#### 3.7 Outputs and exit checklist", "\n---")
    plan37_bad = []
    if sec37.count("- [x]") != 5 or "- [ ]" in sec37:
        plan37_bad.append("checkbox-count")
    for needle in ["tokens.css", "globals.css", "gallery.html", "contrast", "fonts.ts", "next/font", "keyboard.js",
                   "test_gallery_keyboard.cjs", "Phase 5"]:
        if needle not in sec37:
            plan37_bad.append(needle)
    check("DOC-8", "plan §3.7 has all five checkboxes ticked with output locations, including an accurate next/font note (fonts.ts written, static gallery makes no external request, self-hosting effective when the Phase 5 build applies it)",
          not plan37_bad, str(plan37_bad))
    tree52 = plan_range("#### 5.2 Project layout", "#### 5.3")
    tree_needles = ["design.json", "design-types.ts", "design.ts", "tokens.css", "globals.css", "components.css",
                    "fonts.ts", "gallery.html", "gallery.css", "gallery.js", "keyboard.js", "validate_design.py",
                    "test_gallery_keyboard.cjs", "design-system.md", "design-verification.md"]
    missing_tree = [n for n in tree_needles if n not in tree52]
    check("DOC-9", "plan §5.2 project layout tree lists every Phase 3 file: design model + TS, four style files, gallery html/css/js, keyboard.js, validator, keyboard test and both docs",
          not missing_tree, str(missing_tree))
    dn133 = data_notes.split("### 13.3", 1)[1].split("## 14.", 1)[0] if "### 13.3" in data_notes else ""
    dn14 = data_notes.split("## 14.", 1)[1].split("## 15.", 1)[0] if "## 14." in data_notes else ""
    check("DOC-10", "data-notes §13.3 lists the Phase 3 validator and keyboard-test commands with latest results, and §14 carries Phase 3 reconciliation rows",
          "python -I -X utf8 scripts/validate_design.py" in dn133 and "node scripts/test_gallery_keyboard.cjs" in dn133
          and "docs/design-verification.md" in dn133 and "Phase 3" in dn133
          and kb_test_summary in dn133 and dn14.count("**Phase 3**") >= 1,
          f"phase3 rows={dn14.count('**Phase 3**')}")
    check("DOC-11", "the human doc quotes the seed figures used in gallery examples (₹1,67,610, ₹35,950, ₹1,31,660, ₹830, ₹40,670, ₹35,000, ₹3,85,180, ₹50,000, ₹2,59,070)",
          all(x in doc for x in ["₹1,67,610", "₹35,950", "₹1,31,660", "₹830", "₹40,670", "₹35,000", "₹3,85,180", "₹50,000", "₹2,59,070"]),
          "")
    expected_total = len(results) + 1
    phrase_doc = f"{expected_total}/{expected_total} checks passed"
    phrase_dn = f"Phase 3 visual design system: **{expected_total} of {expected_total} checks passed**"
    check("DOC-12", "the human doc quotes this report's result (N/N checks passed) and data-notes §13.3 carries the same latest-run count",
          phrase_doc in doc and phrase_dn in data_notes,
          f"expected: {phrase_doc} / {phrase_dn}")

    # ================================================================== report
    passed = sum(1 for r in results if r[3])
    failed = [r for r in results if not r[3]]
    lines = []
    lines.append("# Phase 3 verification report")
    lines.append("")
    lines.append("Generated by `scripts/validate_design.py` against `prototype/src/data/design.json`, `plan.md` §3, the CSS and font files, the static gallery, `keyboard.js`, the keyboard test and the documentation.")
    lines.append("")
    lines.append(f"**Result: {passed} of {len(results)} checks passed.**" + ("" if not failed else f" {len(failed)} failed."))
    cur = None
    for sec, cid, desc_txt, ok, detail in results:
        if sec != cur:
            lines.append("")
            lines.append(f"## {sec}")
            lines.append("")
            lines.append("| Check | What is verified | Result | Detail |")
            lines.append("|---|---|---|---|")
            cur = sec
        lines.append(f"| {cid} | {desc_txt} | {'PASS' if ok else 'FAIL'} | {detail.replace('|', '/')} |")
    lines.append("")
    lines.append("## Design system at a glance")
    lines.append("")
    lines.append("| Item | Value |")
    lines.append("|---|---|")
    lines.append(f"| Model | version {meta.get('version')} · {len(comps)} components · {len(prims)} primitives · {len(design.get('decisions', []))} decisions |")
    lines.append(f"| Colour | 16 tokens · 5 semantic roles · {len(contrast)} contrast pairs · lowest band/tint ratio {min(computed.get(p, 0) for p in BAND_PAIRS):.2f}:1 (attention on attention-tint) |")
    lines.append(f"| Typography | 3 fonts (Fraunces, Inter, IBM Plex Mono) · {len(typography.get('roles', []))} roles · {len(typography.get('scale', {}).get('sizes', []))} size tokens |")
    lines.append(f"| Layout | max 1320 px · 32 px side padding · 12 columns / 24 px gutter · 4 splits · breakpoints 1440 / 1280 / 1024 |")
    lines.append(f"| Gallery | {gallery_cfg.get('path')} · {len(got_pairs)} rendered component-state examples of {len(expected_pairs)} declared · stand-in for /settings/components |")
    lines.append(f"| Keyboard | global Esc + Mod+K · 3 flows · {len(KEYBOARD_ACTIONS)} actions · test: {kb_test_summary} |")
    lines.append(f"| Node | {node_check_detail} |")
    lines.append("")
    (DOCS / "design-verification.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    for sec, cid, desc_txt, ok, detail in failed:
        print(f"FAIL [{cid}] {desc_txt} :: {detail}")
    print(f"{passed}/{len(results)} checks passed -> docs/design-verification.md")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
