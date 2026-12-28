"use client";

/**
 * components/dashboard/valuations/StepNav.tsx
 *
 * The seven steps of a valuation, each a press away. A step with everything
 * it needs is checked off. A phone shows the numbers, with the open step
 * named above them.
 */

import { VALUATION_STEPS, stepIndex, type Valuation, type ValuationStep } from "../../../lib/valuations";
import { isStepDone } from "../../../lib/valuationRange";
import { COLORS, TYPE } from "../theme";

export default function StepNav({ valuation, onOpen }: { valuation: Valuation; onOpen: (step: ValuationStep) => void }) {
  const open = stepIndex(valuation.step);
  return (
    <nav aria-label="Steps of the valuation" className="no-print">
      <p aria-hidden="true" className="xl:hidden mb-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        Step {open + 1} of {VALUATION_STEPS.length}: <span style={{ fontWeight: 600, color: COLORS.ink }}>{VALUATION_STEPS[open].label}</span>
      </p>
      <ol className="flex gap-1.5 xl:gap-2">
        {VALUATION_STEPS.map(({ key, label }, index) => {
          const isOpen = index === open;
          const isDone = isStepDone(valuation, key);
          return (
            <li key={key} className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => onOpen(key)}
                aria-current={isOpen ? "step" : undefined}
                className="ws-quick w-full min-h-[44px] flex items-center justify-center xl:justify-start gap-2 px-1 xl:px-2.5"
                style={{ ...TYPE.body, lineHeight: 1.25, fontWeight: isOpen ? 600 : 500, color: isOpen ? COLORS.ink : COLORS.inkMuted, border: `1px solid ${isOpen ? COLORS.accent : COLORS.hairline}`, backgroundColor: isOpen ? COLORS.accentSoft : COLORS.paper, borderRadius: "var(--ws-radius)" }}
              >
                <span aria-hidden="true" className="tabular-nums" style={{ color: isDone ? COLORS.moss : undefined }}>{isDone ? "✓" : index + 1}</span>
                <span className="sr-only xl:not-sr-only xl:text-left xl:min-w-0">{label}</span>
                {isDone && <span className="sr-only">, done</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
