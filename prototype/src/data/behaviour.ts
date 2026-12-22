/**
 * Typed access to the Phase 1 behaviour model.
 *
 * behaviour.json is the single source of truth; this module only narrows its
 * JSON types to BehaviourModel so later phases can `import { BEHAVIOUR } from
 * "@/data/behaviour"` instead of casting at each use.
 *
 * The cast is safe because scripts/validate_behaviour.py checks every key and
 * enum against the seed and docs/behaviour-model.md. Requires
 * `resolveJsonModule: true` in tsconfig (set in Phase 5).
 */

import behaviourJson from "./behaviour.json";
import type { BehaviourModel } from "./behaviour-types";

export const BEHAVIOUR = behaviourJson as unknown as BehaviourModel;

export type * from "./behaviour-types";
