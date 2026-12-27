"use client";

/**
 * components/dashboard/decisions/SharedFields.tsx
 *
 * The shared figures a decision needs, each with where the value on screen
 * came from and what it is: in a line under the box, or behind the question
 * mark beside its name where the word itself needs explaining. The few that
 * matter for a first answer stand in the open; the rest have starting values
 * and wait under "Advanced settings".
 */

import type { ReactNode } from "react";
import { ASSUMPTION_HELP } from "../../../lib/assumptionHelp";
import type { AssumptionKey } from "../../../lib/assumptionStorage";
import { ADVANCED_TITLE } from "../../../lib/decisionFigures";
import { FIELD_NOTES } from "../../../lib/fieldNotes";
import { FIELD_TERMS } from "../../../lib/fieldTerms";
import { figureKindOf, type FigureKind } from "../../../lib/figureKinds";
import { ASSUMPTION_FIELDS, useAssumptions } from "../AssumptionsContext";
import FigureMark from "../FigureMark";
import { marketNote, useInputProvenance } from "../Lever";
import { TermHelp } from "../Term";
import { Disclosure, NumberField } from "../ui";
import { useIsSampleHome } from "../workspace/useOpenProperty";

/** One field to a row on a phone, so the text under it stays easy to read. */
export const FIELD_GRID = "grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 items-start";

interface FieldNoteProps {
  kind: FigureKind;
  /** The question mark beside the name says this already. Paper has nothing to press, so there it is printed. */
  isExplained?: boolean;
  children: ReactNode;
}

export function FieldNote({ kind, isExplained = false, children }: FieldNoteProps) {
  return (
    <>
      {/* On the sample property the form says once that its figures are samples. */}
      {kind !== "sample" && <span className="block"><FigureMark kind={kind} /></span>}
      <span className={`mt-0.5 ${isExplained ? "hidden print:block" : "block"}`}>{children}</span>
    </>
  );
}

/** For figures of this app's shared model, on whichever property is open. */
export function SharedFields({ keys, labels = {} }: { keys: readonly AssumptionKey[]; labels?: Partial<Record<AssumptionKey, string>> }) {
  const { assumptions, setAssumption } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  return (
    <>
      {keys.map((key) => {
        const { label, step, min, max } = ASSUMPTION_FIELDS[key];
        const term = FIELD_TERMS[key];
        const source = marketNote(key, provenance[key]);
        return (
          <NumberField
            key={key}
            label={labels[key] ?? label}
            value={assumptions[key]}
            step={step}
            min={min}
            max={max}
            onChange={(value) => setAssumption(key, value)}
            help={term && <TermHelp {...term} />}
            note={<FieldNote kind={figureKindOf(provenance[key], isSampleHome)} isExplained={term !== undefined}>{term ? ASSUMPTION_HELP[key] : source ?? FIELD_NOTES[key]}</FieldNote>}
          />
        );
      })}
    </>
  );
}

/** `contents`: a few words on what is inside. Printed open: a report without the figures behind it says too little. */
export function AdvancedFields({ contents, children }: { contents: string; children: ReactNode }) {
  return (
    <div data-guide="advanced">
      <Disclosure summary={`${ADVANCED_TITLE}: ${contents}`} isOpenInPrint>
        <div className={`${FIELD_GRID} pt-2`}>{children}</div>
      </Disclosure>
    </div>
  );
}
