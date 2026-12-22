/**
 * Typed access to the Phase 3 design system.
 *
 * design.json is the single source of truth; this module only narrows its JSON
 * types to DesignSystem so later phases can
 * `import { DESIGN } from "@/data/design"` instead of casting at each use.
 *
 * The cast is safe because scripts/validate_design.py checks every token,
 * ratio, component, state, keyboard binding and gallery block against
 * plan.md §3, the CSS files, fonts.ts, gallery.html, keyboard.js and
 * docs/design-system.md. Requires `resolveJsonModule: true` in tsconfig
 * (set in Phase 5).
 */

import designJson from "./design.json";
import type { DesignSystem } from "./design-types";

export const DESIGN = designJson as unknown as DesignSystem;

export type * from "./design-types";
