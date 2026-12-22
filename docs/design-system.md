# Design system — ProcWing AR workspace

| | |
|---|---|
| Phase | 3 — Visual design system and interaction patterns |
| Scripted day | Tuesday, 22 December 2026 |
| Model version | `phase3-1.0` |
| Machine-readable twin | `prototype/src/data/design.json` (single source of truth) |
| TypeScript contract | `prototype/src/data/design-types.ts`; `prototype/src/data/design.ts` exports `DESIGN` |
| Style files | `prototype/src/styles/tokens.css`, `globals.css`, `components.css`, `fonts.ts` |
| Static gallery | `prototype/design/gallery.html` + `gallery.css`, `keyboard.js`, `gallery.js` — open the file directly in a browser (`file://`); no build, no network. Static stand-in for `/settings/components`, not linked in navigation |
| Validator | `scripts/validate_design.py` → `docs/design-verification.md` (93 of 93 checks passed) |
| Keyboard test | `node scripts/test_gallery_keyboard.cjs` (87/87 keyboard assertions passed) |
| Seed / behaviour / IA | `prototype/src/data/seed/*.json`, `behaviour.json`, `ia.json`; `docs/data-notes.md` |

**What this is.** Phase 3 of `plan.md`: the visual and interaction language for the ProcWing workspace. It fixes the colour tokens and their proven contrast, the typography and number conventions, the layout, spacing, radii, shadows and motion, the 14 core components of plan §3.5 with every state, the base primitives, the accessibility rules and the keyboard map for the three main flows. The same design system exists three ways: as the authored model `design.json`, as real CSS/TypeScript files the Phase 5 build will consume, and as a static component gallery that renders every component in every state.

**Who it is for.** Phase 4 (screen-by-screen specification) quotes the classes, states and copy patterns here. Phase 5 (the clickable prototype) consumes `tokens.css`, `globals.css`, `components.css` and `fonts.ts` and turns the gallery into the `/settings/components` route. Phase 6 (microcopy and polish) keeps to the same voice and type rules. Every hex, ratio, class name, state id and key binding below is checked against `design.json`, the CSS files, `gallery.html`, `keyboard.js` and the keyboard test by `scripts/validate_design.py` (see §10 and `docs/design-verification.md`).

**Rule of precedence.** The seed in `prototype/src/data/seed/` is the data, `behaviour.json` is the agent behaviour model and `ia.json` is the information architecture. Where a gallery example, this document or `design.json` disagrees with them on a figure, ID or label, they win. Where this document and the CSS disagree, `validate_design.py` fails.

---

## 1. Visual direction

The reference feeling is **a well-kept ledger on warm paper with a calm, precise assistant sitting beside it**. The workspace borrows spreadsheets' virtues — density, alignment, tabular numbers — and removes their vices: no status, no explanation, everything equally loud.

| Principle | What it means in practice |
|---|---|
| Warm-paper ledger, not a dashboard | `--canvas` `#FAF8F4` paper, `--surface` cards, ink-green brand. One decision or number leads each screen. |
| Not these things | Not a generic analytics dashboard, not a consumer chat app, not a sci-fi AI product. No wall of KPI tiles, no speech bubbles for emails, no glowing mascot. |
| Desktop-first | Designed at 1440 × 900 and usable down to 1024 px wide. Below 1024 px the sidebar collapses to icons; under 1280 px the Replies context rail moves below the thread. No phone layout is promised. |
| Ledger density | 14 px base text, 48 px table rows, 20 px card padding. Comfortable enough for reading emails, tight enough for a ledger. |
| Flat surfaces | 1 px `--line` borders, radius 12 px on cards and 8 px on inputs and buttons. Shadow appears only on overlays, popovers and the active decision card. No gradients, no glassmorphism, no neon. |
| The hero is the decision or the number | Every screen sets its decision or headline number in Fraunces (the serif display face); everything else stays quiet in Inter. |

---

## 2. Colour

Sixteen tokens, exact hexes from plan §3.2, grouped as 3 surfaces, 2 inks, 1 line, 2 brand and 8 semantic. Colour carries meaning and is always paired with a word or icon. Green means money confirmed or received; amber means Meera's call; violet means the agent is unsure; red means conflict, overdue or at risk; blue is for links and sources. Brand is a deep ink green, not purple. Tint tokens are **backgrounds only and never text colours on white**.

| Token | Hex | RGB | Group | Used for |
|---|---|---|---|---|
| `--canvas` | `#FAF8F4` | 250, 248, 244 | surface | App background, warm paper |
| `--surface` | `#FFFFFF` | 255, 255, 255 | surface | Cards, tables, reading pane |
| `--surface-sunk` | `#F4F0E8` | 244, 240, 232 | surface | Grouped rows, inset panels, code-like narration |
| `--ink` | `#1C1917` | 28, 25, 23 | ink | Headings, amounts, primary text |
| `--ink-muted` | `#6B655D` | 107, 101, 93 | ink | Metadata, labels, secondary text |
| `--line` | `#E7E1D8` | 231, 225, 216 | line | Borders and dividers |
| `--brand` | `#0E5E45` | 14, 94, 69 | brand | Primary buttons, selected nav, confirmed money |
| `--brand-tint` | `#E6F1EC` | 230, 241, 236 | brand | Confirmed chips, success toasts (background only) |
| `--attention` | `#A85508` | 168, 85, 8 | semantic | Needs your call, vague promises, soon-due |
| `--attention-tint` | `#FBF0DD` | 251, 240, 221 | semantic | Needs-review backgrounds and chips (background only) |
| `--conflict` | `#B42318` | 180, 35, 24 | semantic | Conflicting signals, overdue, broken promise |
| `--conflict-tint` | `#FCEBE8` | 252, 235, 232 | semantic | Conflict cards and tags (background only) |
| `--unsure` | `#5B4BD6` | 91, 75, 214 | semantic | Not sure band, unclear replies, pending suggestions |
| `--unsure-tint` | `#EEEBFA` | 238, 235, 250 | semantic | Not-sure panels and chips (background only) |
| `--info` | `#1D5FA8` | 29, 95, 168 | semantic | Links, informational chips, ask answers citing sources |
| `--info-tint` | `#E7F0FA` | 231, 240, 250 | semantic | Source chips on hover (background only) |

### Semantic pairings

| Role | Meaning | Colour on tint | Bands / examples |
|---|---|---|---|
| Clear / green | Money confirmed or received | `--brand` on `--brand-tint` | Looks clear pill, Paid chip, success toast |
| Call / amber | Attention: Meera's call | `--attention` on `--attention-tint` | Needs your call pill, needs-review chips, amber deduction line |
| Unsure / violet | The agent is unsure | `--unsure` on `--unsure-tint` | Not sure pill, unclear replies, pending suggestions |
| Conflict / red | Conflict, overdue or at risk | `--conflict` on `--conflict-tint` | Conflicting signals tag, broken-promise cards |
| Info / blue | Links, sources, informational chips | `--info` on `--info-tint` | SourceLinks, Ask answers citing sources |

### Contrast check (WCAG 2.1 AA, 4.5:1 for body text)

Ratios are computed independently from the token hexes by `validate_design.py` using the WCAG 2.1 relative-luminance formula and rounded to two decimals. **All five band/tint pairs pass text AA**, so no plan token was changed. Attention on attention-tint has the smallest margin (4.69:1); any future lightening of that tint or of `--attention` must re-run the check.

| Pair | Foreground | Background | Kind | Ratio | Result |
|---|---|---|---|---|---|
| brand on brand-tint | `--brand` | `--brand-tint` | text | 6.71 | Passes AA |
| attention on attention-tint | `--attention` | `--attention-tint` | text | 4.69 | Passes AA |
| conflict on conflict-tint | `--conflict` | `--conflict-tint` | text | 5.69 | Passes AA |
| unsure on unsure-tint | `--unsure` | `--unsure-tint` | text | 5.23 | Passes AA |
| info on info-tint | `--info` | `--info-tint` | text | 5.61 | Passes AA |
| ink on surface | `--ink` | `--surface` | text | 17.49 | Passes AA |
| ink on canvas | `--ink` | `--canvas` | text | 16.49 | Passes AA |
| ink-muted on surface | `--ink-muted` | `--surface` | text | 5.76 | Passes AA |
| ink-muted on canvas | `--ink-muted` | `--canvas` | text | 5.43 | Passes AA |
| surface on brand | `--surface` | `--brand` | text | 7.76 | Passes AA |
| ink on surface-sunk | `--ink` | `--surface-sunk` | text | 15.39 | Passes AA |
| ink-muted on surface-sunk | `--ink-muted` | `--surface-sunk` | text | 5.07 | Passes AA |
| info on surface | `--info` | `--surface` | text | 6.45 | Passes AA |

`globals.css` maps all 16 tokens into Tailwind v4's `@theme inline` as `--color-<name>: var(--<name>)`. No tint token is used with `color:` anywhere in `components.css`.

---

## 3. Typography and numbers

Three faces. `fonts.ts` configures them with `next/font/google`, which self-hosts all three at build time and exposes them as CSS variables (`--font-display`, `--font-sans`, `--font-mono`). There is no request to Google at runtime, no layout shift, and the app works fully offline; the fallback stacks still apply if a font file fails to load.

| id | Font | Kind | next/font export → variable | Fallback stack | Used for |
|---|---|---|---|---|---|
| `display` | Fraunces | variable serif | `Fraunces` → `--font-display` | `Georgia`, `serif` | Display and page titles, greeting |
| `sans` | Inter | variable sans | `Inter` → `--font-sans` | `system-ui`, `sans-serif` | UI, body, titles, metadata, amounts |
| `mono` | IBM Plex Mono | static (fixed weights 400/500/600) | `IBM_Plex_Mono` → `--font-mono` | `Consolas`, `monospace` | Bank narration, UTRs, references |

**Self-hosting timing.** The next/font configuration lives in `prototype/src/styles/fonts.ts`; Phase 5's `app/layout.tsx` applies the three `.variable` classNames on the root element. Until that build runs, the Phase 3 static gallery makes no external request and renders in the fallback stacks Georgia, system-ui and Consolas. Phase 5's build is when self-hosting takes effect. `tokens.css` never assigns `--font-display`, `--font-sans` or `--font-mono` itself: separate `--font-display-stack`, `--font-sans-stack` and `--font-mono-stack` variables consume them with the fallbacks, so there is no circular reference.

### Roles (plan §3.3)

| Role | Face | Size / weight | Notes | Sample |
|---|---|---|---|---|
| Display and page titles (`display`) | Fraunces | 26–30 px / 600; greeting 24 px / 600 | Used once per screen; line height 1.15 | Which invoices does Trident's ₹1,67,610 cover? |
| Section and card titles (`section-title`) | Inter | 15–16 px / 600 | Sentence case, no all-caps | Also waiting on you |
| Body and UI (`body-ui`) | Inter | 14 px / 400; labels 13 px / 500 | Line height 1.5 body, 1.35 UI | I think it's INV-133 and INV-134: the amount matches to the rupee. |
| Metadata and eyebrows (`metadata`) | Inter | 12–12.5 px / 500; eyebrow 11 px, 0.04em tracking | Muted ink; eyebrows may be uppercase | Payment · Waiting 10 days |
| Amounts (`amount`) | Inter, `font-variant-numeric: tabular-nums` | Inherits size; totals 600 | Right-aligned in tables | ₹1,67,610 |
| Bank narration, UTRs, references (`narration`) | IBM Plex Mono | 12.5 px / 400 | In `--surface-sunk` pills for copyability | NEFT CR-KKBK0000960-TRIDENT HW MART- |
| Email body (`email-body`) | Inter | 14.5 px / 400, line height 1.6 | Quoted message (left 3 px `--line` border), not a speech bubble | Hi team, we have released Rs 1,67,610 today. Remaining by end of January. |

**Scale tokens (match `tokens.css`):** `--fs-eyebrow` 11 px, `--fs-meta` 12 px, `--fs-sm` 12.5 px, `--fs-label` 13 px, `--fs-base` 14 px, `--fs-email` 14.5 px, `--fs-card-title` 15 px, `--fs-section` 16 px, `--fs-greeting` 24 px, `--fs-display-sm` 26 px, `--fs-display` 30 px. Weights `--fw-regular` 400, `--fw-medium` 500, `--fw-semibold` 600. Line heights `--lh-display` 1.15, `--lh-body` 1.5, `--lh-ui` 1.35, `--lh-email` 1.6. Tracking `--track-eyebrow` 0.04em, `--track-tight` −0.01em.

---

## 4. Layout, spacing, radii, shadows and motion

- **Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40, 48 px (`--space-4` … `--space-48`).
- **Grid:** main content max width 1320 px (`--layout-max-width`) with 32 px side padding (`--layout-side-padding`), a 12-column grid (`--layout-columns`) and 24 px gutters (`--layout-gutter`).
- **Column splits:** Today uses **8 + 4** (queue + outlook rail); Payments uses **4 + 8** (list + match workspace); Replies uses **3.5 + 5.5 + 3** (list + reading pane + context rail); the Follow-ups editor uses **6 + 6** (steps + preview and impact).
- **Sticky:** sticky page headers on detail pages (invoice, customer, payment workspace); sticky table headers in ledgers with more than 12 rows (`.pw-table--sticky`, threshold 12).
- **Breakpoints:** design 1440 × 900, minimum usable 1024 px; under 1280 px the Replies context rail moves below the thread; below 1024 px the sidebar collapses to icons. No phone layout is promised.
- **Radii:** cards 12 px (`--r-card`), inputs and buttons 8 px (`--r-control`), small 4 px (`--r-sm`), pills 999 px (`--r-pill`), avatar 999 px.
- **Border:** 1 px `--line` (`--border-width: 1px`, `--border-color: var(--line)`).
- **Shadows:** exactly three elevation tokens, used **only** on overlays, popovers and the active decision card. The focus ring is an outline, not a shadow. No gradients, glassmorphism or neon; `components.css` contains no raw hex/rgb colour, no `gradient(`, no `backdrop-filter` and no `text-shadow`.

| Shadow token | Value | Used for |
|---|---|---|
| `--elevation-overlay` | `0 8px 24px rgba(28, 25, 23, 0.12), 0 2px 6px rgba(28, 25, 23, 0.06)` | Overlays: sheets, modals, side panels and the Ask panel; toasts |
| `--elevation-popover` | `0 4px 12px rgba(28, 25, 23, 0.10)` | Popovers, menus and tooltips |
| `--elevation-active-card` | `0 2px 8px rgba(28, 25, 23, 0.08)` | The active decision card only (hover or focus) |

**Z-index:** `--z-base` 0, `--z-sticky` 10, `--z-popover` 30, `--z-overlay` 40, `--z-toast` 50.

| Motion token | Duration | Easing | Used for |
|---|---|---|---|
| `--motion-hover` | 150 ms | ease-out | Hover and focus state changes |
| `--motion-toasts` | 180 ms | ease-out | Toast enter and leave |
| `--motion-sheets` | 220 ms | ease-out | Sheets, modals and the Ask panel |
| `--motion-evidence-highlight` | 300 ms | ease-out | Evidence highlight when jumping from a citation to its source |
| `--motion-agent-thinking` | 600 ms max, once | linear | “Agent thinking” shimmer on Ask answers; never loops |

Hovers, sheets and toasts run 150–220 ms ease-out; the evidence highlight runs 300 ms. There is no looping decorative animation anywhere (`infinite` appears in no CSS file). Under `prefers-reduced-motion: reduce`, all transforms, slides and shimmers are removed and transitions keep **opacity only**; both `globals.css` and `components.css` enforce this.

---

## 5. Core components

The 14 components of plan §3.5 in order. Every class is styled in `prototype/src/styles/components.css` from the tokens; every state listed is rendered in `prototype/design/gallery.html` with `data-component` and `data-state`. Props are sketches for Phase 5.

### 5.1 ConfidencePill (`confidence-pill`, `pw-confidence-pill`)

Shows how sure ProcWing is in plain words, with a colour dot and a label — never a bare percentage.

- **Anatomy:** dot · label · optional `Conflicting signals` tag · tooltip.
- **Behaviour rules:** Dot + label: Looks clear (green), Needs your call (amber), Not sure (violet); optional red tag Conflicting signals. Label is always text, never colour alone. Hover or focus shows a tooltip: what the band means and what happens on confirm. No bare percentages. Conflicts never average into a confident answer: they show Needs your call with the red tag.
- **States:** `default`, `clear`, `call`, `unsure`, `conflict`, `focus`, `disabled`.
- **Accessibility:** `role="status"`; dot `aria-hidden="true"`; tooltip linked with `aria-describedby` and shown on focus; focusable only when the tooltip adds information; tooltip closes on blur or Esc.

| Prop | Type | Required | Description |
|---|---|---|---|
| `band` | `"clear" \| "call" \| "unsure"` | yes | Confidence band from the seed record; never computed. |
| `conflict` | `boolean` | no | Shows the red Conflicting signals tag (only with `call`). |
| `disabled` | `boolean` | no | Muted rendering for resolved or read-only records. |

### 5.2 EvidenceChip (`evidence-chip`, `pw-evidence-chip`)

A single fact backing the agent's reading. Clicking a chip jumps to its source.

- **Anatomy:** icon · one fact · collapsed `+N more` button · expanded evidence list.
- **Behaviour rules:** Small icon + one fact, e.g. `Bank narration · TRIDENT HW MART`, `Reply · 12 Dec`, `₹1,67,610 = INV-133 + INV-134`. Clicking a chip jumps to its source and highlights it for 300 ms. Max three chips visible; `+2 more` expands a full evidence list. Facts never truncate mid-figure. Each chip names its source type and fact in its accessible name.
- **States:** `default`, `hover`, `focus`, `collapsed`, `expanded`.
- **Accessibility:** list semantics for an evidence set; the `+2 more` button has `aria-expanded` and `aria-controls`; strength labels (Strong, Medium, Weak) are words as well as colours; Tab reaches each chip, Enter or Space jumps.

| Prop | Type | Required | Description |
|---|---|---|---|
| `icon` | `ReactNode` | no | Small leading icon (lucide in Phase 5). |
| `fact` | `string` | yes | One fact, e.g. `Bank narration · TRIDENT HW MART`. |
| `href` / `onJump` | `string` / `() => void` | no | Route target, or side-peek/highlight handler. |
| `evidence` | `EvidenceItem[]` | no | Full evidence list; enables the max-three + `+N more` collapse. |
| `maxVisible` | `number` | no | Defaults to 3. |

### 5.3 AgentNote (`agent-note`, `pw-agent-note`)

ProcWing's first-person explanation of what it thinks and why.

- **Anatomy:** left border in band colour · small `ProcWing` mark · one or two first-person sentences.
- **Behaviour rules:** Left border in the band colour (brand for clear, attention for call, unsure for unsure). Small ProcWing mark names the speaker. One or two sentences in the first person: always states what the agent thinks and why. Never used for marketing, empty praise or exclamation marks. Says what it does not know and explains the consequence of each choice.
- **States:** `default`, `clear`, `call`, `unsure`, `loading`.
- **Accessibility:** `aria-label="Note from ProcWing"`; the speaker mark is text; the left border is supplementary; not focusable.

| Prop | Type | Required | Description |
|---|---|---|---|
| `band` | `"clear" \| "call" \| "unsure"` | yes | Sets the left border colour. |
| `children` | `ReactNode` | yes | One or two sentences in the agent's voice. |
| `mark` | `string` | no | Speaker label; defaults to `ProcWing`. |
| `loading` | `boolean` | no | Shows two skeleton lines. |

### 5.4 DecisionCard (`decision-card`, `pw-decision-card`)

The unit of Today's queue: one decision with its evidence, explanation and actions.

- **Anatomy:** eyebrow (category · urgency) · confidence pill · serif headline question · amount · agent note · evidence chips · primary and secondary actions · overflow menu (`Not today` / `Why am I seeing this?`).
- **Behaviour rules:** Eyebrow names category and urgency, e.g. `Payment · Waiting 10 days`. Headline is a question in Fraunces; the amount is tabular numerals. Shows an AgentNote and max three EvidenceChips with `+N more`. Whole card is clickable to open; the primary button stops propagation and goes straight to the action. Primary plus secondary action; overflow holds Not today (Tomorrow, Next week, Pick a date) and Why am I seeing this?. Resolved cards animate out and the queue count drops by one; focus lands on the next card. Conflicts show the red Conflicting signals tag; the Not sure card orders interpretations as radio options. At most six individual cards render on Today.
- **States:** `default`, `hover`, `focus`, `conflict`, `broken-promise`, `not-sure`, `resolved`, `loading`, `disabled`.
- **Accessibility:** `article` with `aria-labelledby` pointing at the headline; the headline is a real link/button rather than a div click handler; overflow button has `aria-haspopup="menu"`; J/K move between cards, Enter opens, S snoozes; Esc closes the overflow menu.

| Prop | Type | Required | Description |
|---|---|---|---|
| `cardId` | `string` | yes | Today card id from `ia.json`. |
| `eyebrow` / `headline` | `string` | yes | Category · urgency, and the serif question. |
| `amount` | `number \| null` | no | Value at stake in whole rupees. |
| `band` / `conflict` | band / `boolean` | yes / no | Band for pill and note; conflict tag. |
| `note` / `evidence` | `string` / `EvidenceItem[]` | yes | AgentNote copy and chips. |
| `primaryAction` / `secondaryAction` | `{ label, onClick, href? }` | yes / no | Primary stops propagation. |
| `onOpen` | `() => void` | yes | Whole-card click handler. |
| `status` | `"active" \| "resolved" \| "loading" \| "disabled"` | no | Visual state. |

### 5.5 SourceLink (`source-link`, `pw-source-link`)

Inline link to an entity that opens a side peek when one is available, otherwise navigates.

- **Anatomy:** optional entity icon · entity type + identifier · optional date/context.
- **Behaviour rules:** Inline link with entity type and identifier, e.g. `INV-134`, `TXN90006 · 12 Dec`, `Email · 12 Dec`. Opens the entity in a side peek when one is available; otherwise navigates to its route. Every figure or entity mention in an answer, evidence line or timeline is a SourceLink. Links are `--info` blue with an identifier as text.
- **States:** `default`, `hover`, `focus`, `disabled`.
- **Accessibility:** native anchor; side-peek triggers use `aria-haspopup="dialog"`; accessible name includes the entity type; Tab, Enter to open, Esc closes the peek and returns focus.

| Prop | Type | Required | Description |
|---|---|---|---|
| `entityType` | `"invoice" \| "payment" \| "reply" \| "customer" \| "promise" \| "rule" \| "email"` | yes | Used in the accessible name. |
| `id` | `string` | yes | Visible link text, e.g. `TXN90006 · 12 Dec`. |
| `to` / `peekId` | `string` | no | Route fallback and side-peek target. |
| `disabled` | `boolean` | no | Identifier with no target in this workspace. |

### 5.6 MoneyInput (`money-input`, `pw-money-input`)

Right-aligned rupee input with Indian grouping on blur, tabular numerals and a live balance check.

- **Anatomy:** rupee prefix ₹ · numeric input · quick links (Full / Balance) · live remainder line · inline error line · helper tooltip.
- **Behaviour rules:** Right-aligned rupee input with Indian grouping on blur and tabular numerals. Select-all on focus. Live remainder updates on every keystroke. Never lets allocation exceed the payment; shows the inline error `₹2,000 more than the payment`. No row can receive more than its outstanding; typing more clamps the value and shows `INV-133 has only ₹35,950 outstanding.` Whole rupees only; paise are rounded with a tooltip.
- **States:** `default`, `focus`, `error`, `disabled`.
- **Accessibility:** `inputmode="numeric"`; `aria-invalid="true"` and `aria-describedby` pointing at the error; visible label names the invoice; errors are words plus a red border; Enter applies the suggestion in the split allocator.

| Prop | Type | Required | Description |
|---|---|---|---|
| `value` / `onChange` | `number` / `(value: number) => void` | yes | Whole rupees; fires on every keystroke. |
| `max` | `number` | no | Invoice outstanding; values above it are clamped. |
| `paymentRemaining` | `number` | no | Drives the over-payment error. |
| `quickLinks` / `disabled` | `boolean` | no | Show Full/Balance while focused; read-only applied state. |
| `error` | `string` | no | Inline error message; derived when omitted. |

### 5.7 AllocationBar (`allocation-bar`, `pw-allocation-bar`)

Shows how a payment splits between allocated and unallocated cash, with non-cash deductions on a separate amber line.

- **Anatomy:** stacked bar: Allocated (green) · Unallocated (hatched) · balanced check · labels under the bar · balance equation line · amber deduction line.
- **Behaviour rules:** Horizontal stacked bar of the payment: Allocated (green) · Unallocated (hatched). Deductions settle an invoice on top of cash and appear as an amber line beneath, e.g. `+ ₹830 TDS → ₹41,500 settled on INV-119`. Deductions never consume part of the payment: the bar is payment = allocated + unallocated. Labels under the bar show each amount. Turns green with a check when Unallocated is ₹0. Allocated plus advance cannot exceed the payment; the excess stays visible and the primary action stays disabled until it is resolved.
- **States:** `default`, `unallocated`, `balanced`, `over-limit`, `with-deduction`.
- **Accessibility:** `role="img"` with an `aria-label` summarising the split; the equation and deduction line are real text; hatching (not only colour) marks unallocated; the balanced tick sits beside the words “Fully allocated”.

| Prop | Type | Required | Description |
|---|---|---|---|
| `paymentAmount` / `allocated` | `number` | yes | Total bank credit and cash applied. |
| `advance` | `number` | no | Cash parked as advance; counts as allocated. |
| `deductions` | `{ label, amount, invoiceNo }[]` | no | Non-cash credits on the amber line. |
| `compact` | `boolean` | no | Hides labels for the sticky payment strip. |

### 5.8 DeductionLine (`deduction-line`, `pw-deduction-line`)

A non-cash deduction recorded against an invoice inside the split allocator.

- **Anatomy:** type select · amount input · reference or note field · status tag · remove action.
- **Behaviour rules:** Fields: type select (TDS, Credit note, Short payment or damage, Bank charge, Round-off, Other), amount, note/reference and status tag. Two status tags: Approved now (TDS and bank charges) and Pending credit note / Pending document (credit note, damage claim). Cash plus deductions on an invoice cannot exceed its outstanding; an excess shows an inline error and blocks confirm. A pending credit note creates a task (Bharat Glass: no credit note for ₹35,000 on record, task to raise by Tue 29 Dec). Deductions never consume part of the payment; they settle on top of cash.
- **States:** `default`, `approved-now`, `pending-document`, `error`, `disabled`.
- **Accessibility:** `role="group"` labelled by the invoice; visible labels; the status tag is text; inline error linked with `aria-describedby`; Esc closes without saving.

| Prop | Type | Required | Description |
|---|---|---|---|
| `invoiceNo` | `string` | yes | Invoice the deduction settles against. |
| `type` | `"tds" \| "credit_note" \| "short_payment" \| "bank_charge" \| "round_off" \| "other"` | yes | Seed deduction type. |
| `amount` / `note` | `number` / `string` | yes / no | Whole rupees and reference. |
| `status` | `"approved_now" \| "pending_document"` | yes | Maps to the status tag. |
| `remainingAfterCash` | `number` | yes | Caps the deduction. |
| `onChange` / `onRemove` | handlers | yes | Edit and remove. |

### 5.9 Timeline (`timeline`, `pw-timeline`)

Chronological list of events on an invoice, customer or reply thread.

- **Anatomy:** event icon · actor label (ProcWing or Meera) · event text · time · optional SourceLink · `Coming up` divider.
- **Behaviour rules:** Vertical list of events with icon, actor (ProcWing or Meera), text, time and an optional link. Used on invoice, customer and reply threads. Auto events are muted; Meera's decisions carry her avatar dot. Upcoming scheduled steps appear muted below a Coming up divider.
- **States:** `populated`, `empty`, `loading`.
- **Accessibility:** ordered-list semantics; actor is text, not colour or avatar alone; the Coming up divider is a heading for the upcoming rows; links inside events are tabbable.

| Prop | Type | Required | Description |
|---|---|---|---|
| `events` | `TimelineEvent[]` | yes | id, at, actor, text, icon, optional link, upcoming flag. |
| `emptyText` | `string` | no | Empty-state copy. |
| `loading` | `boolean` | no | Shows three skeleton rows. |

### 5.10 DiffView (`diff-view`, `pw-diff-view`)

Word-level red/green diff used for tone rewrites in the playbook editor.

- **Anatomy:** column headings (Current wording / Suggested wording) · removed phrases struck in red · added phrases underlined in green · per-change `Keep original` · `Use this wording` / `Keep my wording`.
- **Behaviour rules:** Two-column or inline red/green word diff. Used for tone rewrites in the playbook editor; each change has Keep original. Tone never silently destroys custom text: a confirm asks before rewriting hand-edited steps. Removed phrases are struck in `--conflict` on `--conflict-tint`; added phrases are underlined in `--brand` on `--brand-tint`; both carry del/ins semantics and − / + markers so colour is never alone.
- **States:** `changes`, `no-changes`.
- **Accessibility:** del/ins semantics with visually hidden “Removed” / “Added”; real text buttons; Tab reaches Keep original and the wording buttons.

| Prop | Type | Required | Description |
|---|---|---|---|
| `before` / `after` | `string` | yes | Current and rewritten step body. |
| `beforeLabel` / `afterLabel` | `string` | no | Default to Current wording / Suggested wording. |
| `onUse` / `onKeepOriginal` | `() => void` | yes | Wording handlers. |

### 5.11 RuleCard (`rule-card`, `pw-rule-card`)

One learned rule in Memory: plain-English statement, scope, provenance, usage and controls.

- **Anatomy:** rule statement · scope, category and status chips · provenance line with SourceLink · usage line and `See where` · toggle · Edit and Delete · optional consequence note.
- **Behaviour rules:** Statement in plain English, 15 px, one or two lines; scope chip (Trident only / All customers); source link; `Used 6 times · last 2 days ago`; toggle, Edit, Delete. Toggle off keeps the rule visible with a muted style and `Off since today` so Meera can turn it back on. The toggle has an accessible label naming the rule, e.g. `Turn off rule: Trident narration`. Toggling off shows an amber consequence note where the rule carries one (R7) and a toast with Undo. Status chips: On green, Off grey, Waiting for your approval violet for pending suggestions. Deleting opens a confirm and is soft and logged.
- **States:** `default`, `on`, `off`, `loading`, `error`, `disabled`.
- **Accessibility:** `article` labelled by the statement; toggle `role="switch"` with `aria-checked` and a named label; the muted off card also says “Off since today”; Space toggles.

| Prop | Type | Required | Description |
|---|---|---|---|
| `rule` | `MemoryRule` | yes | Seed record from `rules.json`. |
| `onToggle` | `(id, on) => void` | yes | Persists the toggle and records Activity. |
| `onEdit` / `onDelete` | `(id) => void` | no | Open edit or delete confirm. |
| `highlighted` / `pending` / `loading` | `boolean` | no | Two-second highlight; pending suggestion; skeleton. |
| `error` | `string` | no | Inline retry message for usage. |

### 5.12 Toast (`toast`, `pw-toast`)

Bottom-left confirmation with Undo or a learn link that leaves on its own after 6 seconds.

- **Anatomy:** status icon · one-line message · up to two links · dismiss button.
- **Behaviour rules:** Bottom-left, 6 s auto-dismiss, one line plus up to two links (Undo, See what I learned). Never stacks more than two; a third toast replaces the oldest. Announced via `aria-live="polite"`. Undo applies the inverse action and appends an activity event. Sending is simulated; toasts never claim a real email was sent.
- **States:** `default`, `success-undo`, `learned-see`, `stacked-two`.
- **Accessibility:** region has `aria-live="polite"` and `role="status"`; dismiss button is icon-only with `aria-label="Dismiss notification"`; auto-dismiss pauses while focus is inside; focus is not moved into the toast.

| Prop | Type | Required | Description |
|---|---|---|---|
| `id` / `message` | `string` | yes | Stable key and one-line copy. |
| `tone` | `"neutral" \| "success" \| "learned"` | no | Icon and border accent. |
| `links` | `{ label, onClick }[]` | no | Up to two links. |
| `durationMs` | `number` | no | Defaults to 6000. |

### 5.13 EmptyState (`empty-state`, `pw-empty-state`)

A calm empty or all-clear state with a small ticked-ledger line drawing and up to two actions.

- **Anatomy:** small line drawing of a ticked ledger · serif one-liner · one sentence of what the agent is doing instead · up to two actions.
- **Behaviour rules:** Serif one-liner, one sentence of what the agent is doing instead, up to two suggested actions. No illustrations of sad robots; a small line drawing of a ticked ledger is enough. Used for the Today all-clear, empty reply filters, a customer with no open invoices and search with no results. Loading and error variants keep the same layout so nothing jumps.
- **States:** `default`, `loading`, `error`.
- **Accessibility:** inline SVG drawing is `aria-hidden="true"`; title is a real heading; loading sets `aria-busy="true"`; actions are buttons and none are focused automatically.

| Prop | Type | Required | Description |
|---|---|---|---|
| `title` / `body` | `string` | yes | Serif one-liner and what the agent is doing instead. |
| `actions` | `{ label, onClick, primary? }[]` | no | Up to two actions. |
| `variant` | `"default" \| "loading" \| "error"` | no | Defaults to default. |

### 5.14 AnswerBlock (`answer-block`, `pw-answer-block`)

A rich Ask ProcWing answer: direct answer, structured evidence, sources, actions and follow-up chips.

- **Anatomy:** direct answer sentence · structured table or cards · collapsed `How I got this` sources line · action buttons · follow-up chips.
- **Behaviour rules:** Direct answer sentence first, one or two sentences with the headline number, in the agent's voice. Structure follows the question: table, cards or short timeline. Every figure traces to a SourceLink. `How I got this` line: “From 43 invoices, 41 replies, 24 bank credits and 6 recorded promises · as of 21 Dec, 11:59 pm”. One to three action buttons, then two or three follow-up chips. Used in the Ask panel and the full page; long answers clamp at two blocks with `Open full answer`. Unknown questions get the honest fallback and prompt chips; the agent never invents an answer outside the data.
- **States:** `answer`, `loading`, `empty-unknown`, `error`.
- **Accessibility:** `article` labelled by the question; the `How I got this` disclosure is a button with `aria-expanded`; loading sets `aria-busy="true"` and announces politely; Tab through source links, actions and chips; Esc closes the Ask panel.

| Prop | Type | Required | Description |
|---|---|---|---|
| `question` / `answer` | `string` / `AskAnswer` | yes | Meera's question and the seeded answer (blocks, sourcesLine, actions, followUps). |
| `state` | `"answer" \| "loading" \| "empty-unknown" \| "error"` | no | Defaults to answer. |
| `compact` | `boolean` | no | Side-panel mode: clamps at two blocks. |
| `onAction` / `onFollowUp` | handlers | no | Runs a workspace action; replaces the answer with a follow-up. |

---

## 6. Base primitives

Seven base controls in `components.css` and the gallery's Primitives section.

| Primitive | Class | Variants / states | Notes |
|---|---|---|---|
| Button | `pw-btn` | `pw-btn--primary`, `--secondary`, `--ghost`, `--danger`, `--loading`, disabled, focus | 32 × 32 px minimum; `aria-busy` while loading. |
| Chip / tag | `pw-chip` | neutral, `--brand`, `--attention`, `--conflict`, `--unsure`, `--info`, `--selected` | Filter chips are buttons with `aria-pressed`; tags are spans. |
| Toggle | `pw-toggle` | on, off, focus, disabled | `role="switch"` with `aria-checked` and a named accessible label. |
| Tabs | `pw-tabs` / `pw-tab` | default, focus, disabled | `role="tablist"`, `aria-selected`, `aria-controls`, arrow keys. |
| Input / text field | `pw-input` | default, focus, error, disabled | Error linked with `aria-invalid` and `aria-describedby`. |
| Table | `pw-table` | default, hover, empty, loading | Real `<table>`, `<caption>`, `<th scope="col">`, 48 px rows, tabular numerals right-aligned; `.pw-table--sticky` for ledgers over 12 rows. |
| Link | `pw-link` | default, hover, focus, disabled | Underline on hover/focus; actions are buttons, navigation is links. |

---

## 7. Accessibility

- **Focus ring:** 2 px `--brand` outline with a 2 px offset on every interactive element via `:focus-visible`; never removed (no `outline: none` exists in the CSS).
- **Full keyboard paths** for Today queue, Replies and the split allocator (see §8).
- **Esc** closes sheets, popovers, menus and the Ask panel. **⌘K / Ctrl+K** focuses Ask from anywhere.
- **Tables** use real `<table>` semantics with `<th scope="col">` and a caption.
- **Status is text plus colour:** band labels, the Conflicting signals tag and status chips always carry words.
- **Icon-only buttons** carry `aria-label`; decorative icons are `aria-hidden="true"`.
- **Targets at least 32 × 32 px** (`--target-min`), even on this desktop-first product.
- **Toasts** live in an `aria-live="polite"` region; focus is never moved into them.
- **Contrast:** WCAG AA 4.5:1 for body text; all five band/tint pairs pass (lowest 4.69:1).
- **Reduced motion:** `prefers-reduced-motion: reduce` removes transforms and keeps opacity only; no looping decorative animation.

---

## 8. Keyboard map

Implemented in `prototype/design/keyboard.js` (classic UMD script; `globalThis.PWKeyboard` and `module.exports`) and tested by `scripts/test_gallery_keyboard.cjs` (87/87 keyboard assertions passed). `mod` is Meta (⌘) on macOS and Ctrl on Windows and Linux.

**Input guard.** Single-key shortcuts (J, K, S, R) and plain Enter are ignored while focus is in an `input`, `textarea`, `select` or `contenteditable` element. Esc (`global.closeOverlay`) and Mod+K (`global.focusAsk`) still resolve; Mod+Enter (`replies.sendDraft`) still resolves from the draft textarea; and the split allocator's Tab and Enter resolve inside its MoneyInputs.

| Key | Action id | What it does | When |
|---|---|---|---|
| Esc | `global.closeOverlay` | Close the top-most sheet, popover, menu or the Ask panel | Anywhere; still active while typing |
| ⌘K / Ctrl+K | `global.focusAsk` | Focus the Ask input | Anywhere; still active while typing |

| Flow | Key | Action id | What it does |
|---|---|---|---|
| Today queue (`today-queue`, `/today`) | J | `today.next` | Move to the next decision card |
| Today queue | K | `today.prev` | Move to the previous decision card |
| Today queue | Enter | `today.open` | Open the focused decision card |
| Today queue | S | `today.snooze` | Open the snooze menu (Tomorrow, Next week, Pick a date) |
| Replies (`replies`, `/replies`) | J | `replies.next` | Move to the next reply |
| Replies | K | `replies.prev` | Move to the previous reply |
| Replies | R | `replies.markReviewed` | Mark the focused reply as reviewed |
| Replies | ⌘↵ / Ctrl+Enter | `replies.sendDraft` | Send the drafted reply (simulated); works inside the draft textarea |
| Split allocator (`split-allocator`, `/payments/[txnId]`) | Tab | `allocator.nextField` | Move to the next invoice amount field (native Tab stays in place) |
| Split allocator | Enter | `allocator.applySuggestion` | Apply the suggested amount to the focused invoice row |

---

## 9. Gallery

**Open `prototype/design/gallery.html` directly in a browser (`file://`).** No build step, no network requests: the page links `../src/styles/tokens.css`, `../src/styles/components.css` and its own `gallery.css`, and loads `keyboard.js` and `gallery.js` as classic scripts. It is the Phase 3 static stand-in for the future `/settings/components` route and is **not linked in navigation** (the route is reached only from Settings in Phase 5).

What it shows:

- **Foundations:** all 16 colour swatches with hex and usage, the five semantic pairings, the contrast table with computed ratios and AA results, typography specimens for all seven roles, the spacing scale, radii and shadow specimens, and the motion table.
- **Components:** one anchored section per component (`cmp-confidence-pill` … `cmp-answer-block`) in plan §3.5 order, with anatomy, purpose and **66 rendered states** across the 14 components (7 + 5 + 5 + 9 + 4 + 4 + 5 + 5 + 3 + 2 + 6 + 4 + 3 + 4). Every rendered example is a wrapper with `data-component="<id>"` and `data-state="<state-id>"`; every component section carries `data-component`.
- **Primitives:** buttons, chips, toggle, tabs, input, table (a real `<table>` with `<th scope="col">`) and links, including disabled, loading and error variants.
- **Keyboard map:** the global shortcuts and three flows as keycap tables plus an interactive demo (flow selector, focus pad, input and textarea) that prints the resolved action id and shows the input guard ignoring single-key shortcuts while typing.
- **Accessibility notes and interactive demos:** focus ring, targets, text + colour, the `aria-live="polite"` toast region (6 s auto-dismiss, max two), the rule toggle keeping an off rule visible muted with its consequence note, the MoneyInput live-remainder / over-payment error (₹1,67,610 against ₹35,950 + ₹1,31,660, error at ₹2,000 over) and the DecisionCard snooze menu.

Examples use real seed content: Trident INV-133 ₹35,950 + INV-134 ₹1,31,660 = ₹1,67,610 (TXN90006), Ganga ₹40,670 with ₹830 TDS on ₹41,500 (TXN90004), Bharat Glass ₹3,85,180 net of a ₹35,000 credit note on ₹4,20,180 (TXN90020), Mehta Logistics' broken ₹50,000 promise (P6, INV-108), Konkan's “Ok” (R-27, INV-127), Indus Pharma's ₹54,010 conflict, the two broken promises worth ₹2,59,070, and rules R1, R3, R7 and suggestion SUG-1. No lorem ipsum, no TODO text, no external image or font.

---

## 10. Verification

```text
python -I -X utf8 scripts/validate_design.py        # 93 independent checks, writes docs/design-verification.md
node scripts/test_gallery_keyboard.cjs              # 87/87 keyboard assertions passed
node --check prototype/src/styles/fonts.ts
node --check prototype/src/data/design-types.ts
node --check prototype/src/data/design.ts
node --check prototype/design/keyboard.js
node --check prototype/design/gallery.js
```

Latest run: **93/93 checks passed** (`93 of 93 checks passed` in `docs/design-verification.md`). The keyboard test prints **87/87 keyboard assertions passed** and exits 0. The validator independently recomputes the 13 contrast ratios from the plan hexes, parses `gallery.html` with `html.parser` to confirm all 66 component-state pairs, checks that every `cssClass` is in `components.css` and the gallery, runs the keyboard test and the `node --check` syntax checks, and verifies the sibling reports. Existing Phase 0–2 validators remain green: 77/77 seed, 110/110 behaviour, 96/96 information architecture.

---

## 11. Decisions

| id | Decision | Why |
|---|---|---|
| `ds-01-roles` | Seven typographic roles are modelled, matching the seven rows of plan §3.3 (display, section-title, body-ui, metadata, amount, narration, email-body). | The brief calls them six but lists seven and the plan table has seven rows; all seven are specified and rendered. |
| `ds-02-contrast` | All five band/tint pairs pass AA with the plan's exact hexes; no token changed. Lowest is attention on attention-tint at 4.69:1. | Compute the ratios rather than adjust fixed plan tokens; record the narrow margin for future changes. |
| `ds-03-next-font` | `fonts.ts` configures `next/font/google`; the Phase 3 static gallery makes no external request and renders in fallbacks (Georgia, system-ui, Consolas). Self-hosting takes effect when Phase 5's `app/layout.tsx` applies the font variables. | There is no Next.js app before Phase 5; the plan §3.7 checkbox is ticked with that timing stated. |
| `ds-04-toast-stack` | At most two toasts; a third replaces the oldest (FIFO eviction at two). | Makes “never stacks more than two; the newest replaces the oldest” unambiguous. |
| `ds-05-allocation-equation` | AllocationBar shows payment = allocated + unallocated; deductions are a separate amber line, never part of the bar. | Matches `data-notes.md` §13.2 and the Phase 0 reconciliation. |
| `ds-06-keyboard-mod` | Bindings use `mods: ["mod"]` = Meta (⌘) on macOS or Ctrl elsewhere. Single-character shortcuts and plain Enter are ignored in inputs, textareas, selects and contenteditable; Esc and Mod+K always resolve; Mod+Enter sends a reply draft; allocator Tab/Enter resolve inside MoneyInputs. | Meera works on Windows and the demo may run on macOS; the guard keeps typing safe without breaking the allocator. |
| `ds-07-generic-states` | Generic state ids `default`, `hover`, `focus`, `empty`, `loading`, `error`, `disabled` are used verbatim alongside each component's named states. | The union can be checked mechanically and every state has one gallery block. |
| `ds-08-gallery-stand-in` | The Phase 3 gallery is static HTML at `prototype/design/gallery.html`, not linked in navigation; no package.json, Next.js app, tsconfig or React components exist before Phase 5. | The Next.js scaffold is scheduled in Phase 5; the gallery is the stand-in for `/settings/components`. |
| `ds-09-shadows` | Three elevation tokens only (overlay, popover, active-card), mapped to Tailwind's shadow namespace; the focus ring is an outline, not a shadow. | Plan §3.1 allows shadow only on overlays, popovers and the active decision card. |
| `ds-10-no-dark-theme` | No dark theme tokens in Phase 3. | Plan §2 lists dark mode as a stretch goal only. |
| `ds-11-icons` | Gallery uses inline SVG and text glyphs only; Phase 5 uses lucide-react. | The gallery must open from `file://` with no network. |
| `ds-12-tints-background-only` | No tint token is used as a text colour in `components.css`; all five tints are background fills paired with their dark token. | Plan §3.2 makes amber and violet tints backgrounds only; the same rule applies to all five for one consistent system. |

**Reconciliations recorded in `docs/data-notes.md` §14:** the plan §3.3 typography table has seven roles (the brief's “six” was a miscount, all seven modelled); the next/font checkbox in §3.7 records that self-hosting is configured in `fonts.ts` and takes effect in the Phase 5 build, while the static gallery makes no external request.
