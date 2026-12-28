"use client";

/**
 * components/dashboard/decisions/OwnFields.tsx
 *
 * The figures only the renovation needs: the work and its cost. They start
 * from the shared property, its loan and published project costs, and each is marked with where its
 * value came from (lib/ownFigures.ts).
 */

import { RENOVATION_NOTES } from "../../../lib/fieldNotes";
import { CLIENT_FIGURE_LABELS, DECISION_FIGURES } from "../../../lib/decisionFigures";
import type { RenovateVsSellInputs } from "../../../lib/decisions";
import { renovationFigureKind, type RenovationField } from "../../../lib/ownFigures";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../../lib/premiumTypes";
import { useInputProvenance } from "../Lever";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, NumberField } from "../ui";
import { useIsSampleHome } from "../workspace/useOpenProperty";
import { AdvancedFields, FIELD_GRID, FieldNote, SharedFields } from "./SharedFields";

type Edit<Inputs> = (key: keyof Inputs) => (value: number) => void;

interface RenovationFieldsProps {
  projectType: ProjectType;
  onProjectChange: (type: ProjectType) => void;
  inputs: RenovateVsSellInputs;
  edits: Partial<RenovateVsSellInputs>;
  edit: Edit<RenovateVsSellInputs>;
  /** On its own page the property's value and the selling costs are asked for here too. */
  isAlone: boolean;
}

export function RenovationFields({ projectType, onProjectChange, inputs, edits, edit, isAlone }: RenovationFieldsProps) {
  const isSampleHome = useIsSampleHome();
  const provenance = useInputProvenance();
  const note = (field: RenovationField) => <FieldNote kind={renovationFigureKind(field, edits, provenance, isSampleHome)}>{RENOVATION_NOTES[field]}</FieldNote>;
  return (
    <>
      <div className={FIELD_GRID}>
        <div className="min-w-0">
          <label className="block">
            <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.ink }}>Project</span>
            <select value={projectType} onChange={(event) => onProjectChange(event.target.value as ProjectType)} aria-describedby="renovation-project-note" className="ws-input w-full px-3 h-11 border" style={{ ...INPUT_STYLE, ...TYPE.body }}>
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>{NATIONAL_ROI_BY_PROJECT[type].label}</option>
              ))}
            </select>
          </label>
          <p id="renovation-project-note" className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{RENOVATION_NOTES.project}</p>
        </div>
        <NumberField label="Renovation cost ($)" value={inputs.renovationCost} step={1000} min={0} onChange={edit("renovationCost")} note={note("renovationCost")} />
        <NumberField label="Value the work adds ($)" value={inputs.valueAdded} step={1000} min={0} onChange={edit("valueAdded")} note={note("valueAdded")} />
        {isAlone && <SharedFields keys={DECISION_FIGURES.renovate_vs_sell.essential} labels={CLIENT_FIGURE_LABELS.renovate_vs_sell} />}
      </div>
      <AdvancedFields contents={isAlone ? "time, loan, selling costs" : "time and loan"}>
        <NumberField label="Months of work" value={inputs.monthsOfWork} step={1} min={0} max={36} onChange={edit("monthsOfWork")} note={note("monthsOfWork")} />
        <NumberField label="Monthly cost during the work ($)" value={inputs.monthlyCarryingCost} step={50} min={0} onChange={edit("monthlyCarryingCost")} note={note("monthlyCarryingCost")} />
        <NumberField label="Still owed on the loan ($)" value={inputs.loanBalance} step={1000} min={0} onChange={edit("loanBalance")} note={note("loanBalance")} />
        {isAlone && <SharedFields keys={DECISION_FIGURES.renovate_vs_sell.advanced} />}
      </AdvancedFields>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Cost and value start from national averages for this project ({NATIONAL_ROI_BY_PROJECT[projectType].source.name}). Replace them with a contractor&apos;s quote and your own view of the local market.
      </p>
    </>
  );
}
