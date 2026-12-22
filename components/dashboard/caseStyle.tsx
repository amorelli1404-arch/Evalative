/**
 * components/dashboard/caseStyle.tsx
 *
 * One color and one line per case, the same on the cards and in the charts:
 * the expected case solid, the two around it dashed. The line carries the
 * difference on its own, so the color is never the only sign.
 */

import type { ScenarioCase } from "../../lib/premiumTypes";
import { COLORS } from "./theme";

export const CASE_STYLE: Record<ScenarioCase, { color: string; isDashed: boolean }> = {
  pessimistic: { color: COLORS.clay, isDashed: true },
  base: { color: COLORS.accent, isDashed: false },
  optimistic: { color: COLORS.moss, isDashed: true },
};

/** The case's line as the charts draw it, beside its name. */
export function CaseMark({ scenarioCase }: { scenarioCase: ScenarioCase }) {
  const { color, isDashed } = CASE_STYLE[scenarioCase];
  return (
    <svg width="18" height="6" aria-hidden="true" className="shrink-0">
      <line x1="0" x2="18" y1="3" y2="3" stroke={color} strokeWidth="2.5" strokeDasharray={isDashed ? "4 3" : undefined} />
    </svg>
  );
}
