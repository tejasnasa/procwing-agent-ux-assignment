/**
 * Typed access to the Phase 2 information architecture.
 *
 * ia.json is the single source of truth; this module only narrows its JSON
 * types to InformationArchitecture so later phases can
 * `import { IA } from "@/data/ia"` instead of casting at each use.
 *
 * The cast is safe because scripts/validate_ia.py checks every key, route,
 * cross-link, count and Today card against the seed, behaviour.json, plan.md
 * and docs/information-architecture.md. Requires `resolveJsonModule: true` in
 * tsconfig (set in Phase 5).
 */

import iaJson from "./ia.json";
import type { InformationArchitecture } from "./ia-types";

export const IA = iaJson as unknown as InformationArchitecture;

export type * from "./ia-types";
