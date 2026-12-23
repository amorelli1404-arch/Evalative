"use client";

/**
 * components/dashboard/decisions/OwnFields.tsx
 *
 * The figures only one decision needs: the work and its cost for a
 * renovation, both loans for a refinance. They start from the shared home,
 * its loan and published project costs, and are marked until changed.
 */

import { REFINANCE_HELP, RENOVATION_HELP } from "../../../lib/assumptionHelp";
import { DECISION_FIGURES } from "../../../lib/decisionFigures";
import type { RefinanceInputs, RenovateVsSellInputs } from "../../../lib/decisions";
import type { FigureKind } from "../../../lib/figureKinds";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../../lib/premiumTypes";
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
  /** On its own page the home's value and the selling costs are asked for here too. */
  isAlone: boolean;
}

export function RenovationFields({ projectType, onProjectChange, inputs, edits, edit, isAlone }: RenovationFieldsProps) {
  const isSampleHome = useIsSampleHome();
  /** Published averages are estimates on any home; what follows from the sample home is sample data. */
  const note = (key: keyof RenovateVsSellInputs & keyof typeof RENOVATION_HELP, untouched: FigureKind) => <FieldNote kind={key in edits ? "yours" : untouched}>{RENOVATION_HELP[key]}</FieldNote>;
  const fromHome: FigureKind = isSampleHome ? "sample" : "estimate";
  return (
    <>
      <div className={FIELD_GRID}>
        <div className="min-w-0">
          <label className="block">
            <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Project</span>
            <select value={projectType} onChange={(event) => onProjectChange(event.target.value as ProjectType)} aria-describedby="renovation-project-note" className="ws-input w-full px-3 h-11 border" style={{ ...INPUT_STYLE, ...TYPE.body }}>
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>{NATIONAL_ROI_BY_PROJECT[type].label}</option>
              ))}
            </select>
          </label>
          <p id="renovation-project-note" className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{RENOVATION_HELP.project}</p>
        </div>
        <NumberField label="Renovation cost ($)" value={inputs.renovationCost} step={1000} min={0} onChange={edit("renovationCost")} note={note("renovationCost", "estimate")} />
        <NumberField label="Value the work adds ($)" value={inputs.valueAdded} step={1000} min={0} onChange={edit("valueAdded")} note={note("valueAdded", "estimate")} />
        {isAlone && <SharedFields keys={DECISION_FIGURES.renovate_vs_sell.essential} labels={DECISION_FIGURES.renovate_vs_sell.labels} />}
      </div>
      <AdvancedFields>
        <NumberField label="Months of work" value={inputs.monthsOfWork} step={1} min={0} max={36} onChange={edit("monthsOfWork")} note={note("monthsOfWork", "estimate")} />
        <NumberField label="Carrying cost per month ($)" value={inputs.monthlyCarryingCost} step={50} min={0} onChange={edit("monthlyCarryingCost")} note={note("monthlyCarryingCost", fromHome)} />
        <NumberField label="Still owed on the loan ($)" value={inputs.loanBalance} step={1000} min={0} onChange={edit("loanBalance")} note={note("loanBalance", fromHome)} />
        {isAlone && <SharedFields keys={DECISION_FIGURES.renovate_vs_sell.advanced} />}
      </AdvancedFields>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Cost and value start from national averages for this project ({NATIONAL_ROI_BY_PROJECT[projectType].source.name}). Replace them with a contractor&apos;s quote and a local agent&apos;s view.
      </p>
    </>
  );
}

interface RefinanceFieldsProps {
  inputs: RefinanceInputs;
  edits: Partial<RefinanceInputs>;
  edit: Edit<RefinanceInputs>;
  onRollCostsChange: (isRolled: boolean) => void;
}

export function RefinanceFields({ inputs, edits, edit, onRollCostsChange }: RefinanceFieldsProps) {
  const untouched: FigureKind = useIsSampleHome() ? "sample" : "estimate";
  const note = (key: keyof typeof REFINANCE_HELP) => <FieldNote kind={key in edits ? "yours" : untouched}>{REFINANCE_HELP[key]}</FieldNote>;
  return (
    <>
      <div className={FIELD_GRID}>
        <NumberField label="Still owed ($)" value={inputs.balance} step={1000} min={0} onChange={edit("balance")} note={note("balance")} />
        <NumberField label="Current rate (%)" value={inputs.currentRatePercent} step={0.125} min={0} max={25} onChange={edit("currentRatePercent")} note={note("currentRatePercent")} />
        <NumberField label="Years left" value={inputs.remainingYears} step={1} min={1} max={40} onChange={edit("remainingYears")} note={note("remainingYears")} />
        <NumberField label="New rate (%)" value={inputs.newRatePercent} step={0.125} min={0} max={25} onChange={edit("newRatePercent")} note={note("newRatePercent")} />
        <NumberField label="Refinancing fees ($)" value={inputs.closingCosts} step={250} min={0} onChange={edit("closingCosts")} note={note("closingCosts")} />
        <NumberField label="Years you plan to stay" value={inputs.yearsPlanned} step={1} min={1} max={30} onChange={edit("yearsPlanned")} note={note("yearsPlanned")} />
      </div>
      <AdvancedFields>
        <NumberField label="New term (years)" value={inputs.newTermYears} step={1} min={1} max={40} onChange={edit("newTermYears")} note={note("newTermYears")} />
        <div className="min-w-0">
          <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer sm:mt-[26px]" style={{ ...TYPE.caption, color: COLORS.ink }}>
            <input
              type="checkbox"
              className="flex-none"
              style={{ width: 18, height: 18, accentColor: COLORS.accent }}
              checked={inputs.rollCostsIntoLoan}
              aria-describedby="refinance-roll-note"
              onChange={(event) => onRollCostsChange(event.target.checked)}
            />
            Add fees to the loan
          </label>
          <p id="refinance-roll-note" className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{REFINANCE_HELP.rollCostsIntoLoan}</p>
        </div>
      </AdvancedFields>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        The new rate starts at your current rate. Enter a lender&apos;s quote to see a real comparison.
      </p>
    </>
  );
}
