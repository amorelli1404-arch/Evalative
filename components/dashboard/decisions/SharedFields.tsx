"use client";

/**
 * components/dashboard/decisions/SharedFields.tsx
 *
 * The shared figures a decision needs, each with what it is and where the
 * value on screen came from. The few that matter for a first answer stand in
 * the open; the rest have starting values and wait under "Advanced
 * assumptions".
 */

import type { ReactNode } from "react";
import { ASSUMPTION_HELP } from "../../../lib/assumptionHelp";
import type { AssumptionKey } from "../../../lib/assumptionStorage";
import { ADVANCED_TITLE } from "../../../lib/decisionFigures";
import { figureKindOf, type FigureKind } from "../../../lib/figureKinds";
import { ASSUMPTION_FIELDS, useAssumptions } from "../AssumptionsContext";
import FigureMark from "../FigureMark";
import { useInputProvenance } from "../Lever";
import { Disclosure, NumberField } from "../ui";
import { useIsSampleHome } from "../workspace/useOpenProperty";

/** One field to a row on a phone, so the text under it stays easy to read. */
export const FIELD_GRID = "grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 items-start";

export function FieldNote({ kind, children }: { kind: FigureKind; children: ReactNode }) {
  return (
    <>
      <span className="block"><FigureMark kind={kind} /></span>
      <span className="mt-0.5 block">{children}</span>
    </>
  );
}

/** For figures of this app's shared model, on whichever home is open. */
export function SharedFields({ keys, labels = {} }: { keys: readonly AssumptionKey[]; labels?: Partial<Record<AssumptionKey, string>> }) {
  const { assumptions, setAssumption } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  return (
    <>
      {keys.map((key) => {
        const { label, step, min, max } = ASSUMPTION_FIELDS[key];
        return (
          <NumberField
            key={key}
            label={labels[key] ?? label}
            value={assumptions[key]}
            step={step}
            min={min}
            max={max}
            onChange={(value) => setAssumption(key, value)}
            note={<FieldNote kind={figureKindOf(provenance[key], isSampleHome)}>{ASSUMPTION_HELP[key]}</FieldNote>}
          />
        );
      })}
    </>
  );
}

/** Printed open: a report without the figures behind it says too little. */
export function AdvancedFields({ children }: { children: ReactNode }) {
  return (
    <Disclosure summary={ADVANCED_TITLE} isOpenInPrint>
      <div className={`${FIELD_GRID} pt-2`}>{children}</div>
    </Disclosure>
  );
}
