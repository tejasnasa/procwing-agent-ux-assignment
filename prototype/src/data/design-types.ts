/**
 * Design-system contract for the ProcWing AR workspace prototype.
 *
 * Authored in design.json (Phase 3) and checked against plan.md §3, the
 * Phase 0 seed figures quoted in gallery examples, tokens.css, globals.css,
 * components.css, fonts.ts, gallery.html, keyboard.js and
 * docs/design-system.md by scripts/validate_design.py. The keyboard resolver
 * is tested by scripts/test_gallery_keyboard.cjs.
 * docs/design-system.md is the readable twin.
 *
 * Later phases import the typed object through design.ts. The design tokens
 * live in prototype/src/styles/tokens.css; where this contract and the CSS
 * disagree, validate_design.py fails.
 */

// ---------------------------------------------------------------------------
// meta
// ---------------------------------------------------------------------------

export interface DesignMeta {
  version: "phase3-1.0" | string;
  phase: string;
  title: string;
  scriptedDate: string;
  authoredBy: string;
  humanDoc: string;
  gallery: string;
  checkedBy: string;
  note: string;
}

// ---------------------------------------------------------------------------
// direction (plan §3.1)
// ---------------------------------------------------------------------------

export interface DirectionPrinciple {
  id: string;
  title: string;
  detail: string;
}

export interface VisualDirection {
  summary: string;
  principles: DirectionPrinciple[];
  antiPatterns: string[];
  desktopFirst: {
    designWidthPx: number;
    designHeightPx: number;
    minUsableWidthPx: number;
    below1024: string;
    phoneLayoutPromised: boolean;
  };
  density: {
    baseFontPx: number;
    tableRowPx: number;
    cardPaddingPx: number;
  };
  surfaces: {
    borderPx: number;
    borderToken: string;
    cardRadiusPx: number;
    controlRadiusPx: number;
    shadowsOnlyOn: string[];
    gradients: boolean;
    glassmorphism: boolean;
    neon: boolean;
  };
  hero: {
    rule: string;
    face: string;
    usedOncePerScreen: boolean;
  };
}

// ---------------------------------------------------------------------------
// colours (plan §3.2)
// ---------------------------------------------------------------------------

export type ColorGroup = "surface" | "ink" | "line" | "brand" | "semantic";
export type ContrastKind = "text" | "large" | "ui";

export interface ColorToken {
  /** CSS custom property name, e.g. "--canvas". */
  token: string;
  /** Name without the leading dashes, e.g. "canvas". */
  name: string;
  hex: string;
  /** RGB channels as [r, g, b], each 0-255. */
  value: [number, number, number];
  group: ColorGroup;
  usedFor: string;
  rules?: string[];
}

export interface SemanticRole {
  id: "clear" | "call" | "unsure" | "conflict" | "info" | string;
  name: string;
  meaning: string;
  /** Foreground token name, e.g. "--brand". */
  color: string;
  /** Background token name, e.g. "--brand-tint". */
  background: string;
  bands: string[];
}

export interface ContrastPair {
  id: string;
  foreground: string;
  background: string;
  kind: ContrastKind;
  minRatio: number;
  /** WCAG 2.1 contrast ratio of the two hexes, rounded to 2 decimals. */
  ratio: number;
  passes: boolean;
  usedFor: string;
}

export interface ColorSystem {
  tokens: ColorToken[];
  semanticRoles: SemanticRole[];
  usageRules: string[];
  contrast: ContrastPair[];
}

// ---------------------------------------------------------------------------
// typography (plan §3.3)
// ---------------------------------------------------------------------------

export interface FontSpec {
  id: "display" | "sans" | "mono" | string;
  name: string;
  kind: string;
  role: string;
  fallback: string[];
  /** CSS font-family stack that consumes the next/font variable with a fallback. */
  stack: string;
  /** Export name in prototype/src/styles/fonts.ts (Fraunces, Inter, IBM_Plex_Mono). */
  nextFontImport: string;
  nextFontVariable: string;
  nextFontModule: string;
  note: string;
}

export interface TypeRole {
  id: string;
  name: string;
  face: string;
  /** Key into fonts[].id. */
  font: string;
  sizePx: number | string;
  sizeRange?: number[];
  weight: number;
  totalWeight?: number;
  labelWeight?: number;
  labelSizePx?: number;
  lineHeight?: number;
  uiLineHeight?: number;
  eyebrowSizePx?: number;
  eyebrowTrackingEm?: number;
  numeric?: string;
  align?: string;
  container?: string;
  notes: string;
  sample: string;
}

export interface ScaleSize {
  token: string;
  px: number;
  usedFor: string;
}

export interface TypeScale {
  sizes: ScaleSize[];
  weights: { regular: number; medium: number; semibold: number };
  lineHeights: { display: number; body: number; ui: number; email: number };
  tracking: { eyebrowEm: number; tightEm: number };
}

export interface TypographySystem {
  fonts: FontSpec[];
  selfHosting: string;
  roles: TypeRole[];
  scale: TypeScale;
}

// ---------------------------------------------------------------------------
// layout (plan §3.4)
// ---------------------------------------------------------------------------

export interface ShadowSpec {
  token: string;
  value: string;
  usedFor: string;
}

export interface ColumnSplit {
  screen: string;
  columns: number[];
  note: string;
}

export interface StickyRule {
  id: string;
  rule: string;
  thresholdRows?: number;
}

export interface ZIndexToken {
  token: string;
  value: number;
  usedFor: string;
}

export interface LayoutSystem {
  spacingScale: number[];
  grid: {
    maxWidthPx: number;
    sidePaddingPx: number;
    columns: number;
    gutterPx: number;
  };
  radii: {
    cardPx: number;
    controlPx: number;
    pillPx: number;
    smallPx: number;
    avatarPx: number;
    rules: string;
  };
  border: { widthPx: number; token: string; rule: string };
  shadows: ShadowSpec[];
  splits: ColumnSplit[];
  sticky: StickyRule[];
  breakpoints: {
    designPx: number;
    minUsablePx: number;
    repliesRailBelowPx: number;
    sidebarCollapseBelowPx: number;
    rules: string[];
  };
  zIndex: ZIndexToken[];
}

// ---------------------------------------------------------------------------
// motion (plan §3.4)
// ---------------------------------------------------------------------------

export interface MotionDuration {
  id: string;
  ms: number;
  easing: string;
  usedFor: string;
}

export interface MotionSystem {
  durations: MotionDuration[];
  rangeRule: string;
  loopingDecorativeAnimation: boolean;
  reducedMotion: {
    mediaQuery: string;
    rule: string;
    css: string;
  };
}

// ---------------------------------------------------------------------------
// components (plan §3.5) and primitives
// ---------------------------------------------------------------------------

export interface ComponentState {
  id: string;
  label: string;
  description: string;
}

export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface ComponentAccessibility {
  role: string;
  aria: string[];
  textPlusColour: string;
  keyboard: string;
}

export interface ComponentSpec {
  /** Kebab-case id, e.g. "confidence-pill". */
  id: string;
  /** PascalCase component name, e.g. "ConfidencePill". */
  name: string;
  purpose: string;
  anatomy: string[];
  behaviourRules: string[];
  states: ComponentState[];
  props: ComponentProp[];
  accessibility: ComponentAccessibility;
  /** Class in components.css that styles the component root. */
  cssClass: string;
  /** Section id in prototype/design/gallery.html. */
  galleryAnchor: string;
}

export interface PrimitiveSpec {
  id: string;
  name: string;
  purpose: string;
  cssClass: string;
  variants: string[];
  states: ComponentState[];
  behaviourRules: string[];
  accessibility: {
    role: string;
    aria: string[];
    textPlusColour: string;
    keyboard: string;
  };
}

// ---------------------------------------------------------------------------
// accessibility (plan §3.6)
// ---------------------------------------------------------------------------

export interface AccessibilitySystem {
  focusRing: {
    outlinePx: number;
    outlineToken: string;
    outlineStyle: string;
    offsetPx: number;
    selector: string;
    rule: string;
  };
  keyboardPaths: string;
  escape: string;
  modK: string;
  tables: string;
  status: string;
  iconButtons: string;
  targets: { minWidthPx: number; minHeightPx: number; rule: string };
  toastLiveRegion: string;
  contrast: string;
  reducedMotion: string;
  rules: string[];
}

// ---------------------------------------------------------------------------
// keyboard (plan §3.6)
// ---------------------------------------------------------------------------

export type Modifier = "mod" | "shift" | "alt" | string;

export interface KeyboardBinding {
  /** KeyboardEvent.key value, or a lowercase letter for character keys. */
  key: string;
  /** Keycap label for the gallery table. */
  display: string;
  /** "mod" means Meta (⌘) on macOS or Ctrl on Windows and Linux. */
  mods: Modifier[];
  /** Action id emitted by keyboard.js, e.g. "today.next". */
  action: string;
  when: string;
}

export interface KeyboardAction {
  id: string;
  description: string;
}

export interface KeyboardFlow {
  /** Stable flow id: "today-queue" | "replies" | "split-allocator". */
  id: string;
  name: string;
  route: string;
  context: string;
  bindings: KeyboardBinding[];
}

export interface KeyboardInputGuard {
  rule: string;
  editableTags: string[];
  editableAttribute: string;
  stillActive: string[];
  flowExceptions: { flow: string; action: string; reason: string }[];
}

export interface KeyboardMap {
  modifierNote: string;
  actions: KeyboardAction[];
  global: KeyboardBinding[];
  flows: KeyboardFlow[];
  inputGuard: KeyboardInputGuard;
  testScript: string;
}

// ---------------------------------------------------------------------------
// gallery
// ---------------------------------------------------------------------------

export interface GallerySection {
  id: string;
  title: string;
}

export interface GalleryConfig {
  path: string;
  stylesheet: string;
  scripts: string[];
  linksStylesheets: string[];
  title: string;
  standInFor: string;
  inNavigation: boolean;
  howToOpen: string;
  dataAttributes: { component: string; state: string };
  coverageRule: string;
  sections: GallerySection[];
}

// ---------------------------------------------------------------------------
// decisions and root
// ---------------------------------------------------------------------------

export interface DesignDecision {
  id: string;
  decision: string;
  why: string;
}

export interface DesignSystem {
  meta: DesignMeta;
  direction: VisualDirection;
  colors: ColorSystem;
  typography: TypographySystem;
  layout: LayoutSystem;
  motion: MotionSystem;
  /** The 14 core components of plan.md §3.5, in order. */
  components: ComponentSpec[];
  primitives: PrimitiveSpec[];
  accessibility: AccessibilitySystem;
  keyboard: KeyboardMap;
  gallery: GalleryConfig;
  decisions: DesignDecision[];
}
