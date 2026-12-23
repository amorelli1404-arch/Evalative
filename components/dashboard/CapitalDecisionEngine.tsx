"use client";

import { motion } from "framer-motion";
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  renovateVsSellInputsFrom,
  type DecisionId,
  type DecisionReport,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "../../lib/decisions";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../lib/premiumTypes";
import { decisionFromSearch } from "../../lib/viewUrl";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { Card, ChangingFigure, StatGrid, StatTile } from "./cards";
import DecisionReportCard from "./DecisionReportCard";
import { MARKER_MOVE } from "./motion";
import type { PanelProps } from "./PremiumDashboard";
import { DataTag } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { EngineHeader, INPUT_STYLE, NumberField, TextAction, formatCurrency } from "./ui";
import { useOpenProperty } from "./workspace/useOpenProperty";

const TAB_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Arrow keys move along the decisions, wrapping at the ends, and open the one they land on. */
function handleTabKeys(event: KeyboardEvent<HTMLElement>): void {
  const step = TAB_STEP[event.key];
  if (!step) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const current = tabs.findIndex((tab) => tab === document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const next = tabs[(current + step + tabs.length) % tabs.length];
  next.focus();
  next.click();
}

/** The four decisions as tiles: each shows its answer, and picking one opens it in full below. */
function DecisionChooser({ reports, active, onSelect }: { reports: DecisionReport[]; active: DecisionId; onSelect: (id: DecisionId) => void }) {
  return (
    <div role="tablist" aria-label="Decisions" onKeyDown={handleTabKeys} className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {reports.map((report) => {
        const isActive = report.id === active;
        const answer = report.status === "ok" ? report.recommendation : "Needs more information";
        const detail = report.status === "ok" ? `${formatCurrency(report.advantage)} ahead ${report.horizon}` : `${report.missing.length} figure${report.missing.length === 1 ? "" : "s"} missing`;
        return (
          <button
            key={report.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`decision-panel-${report.id}`}
            id={`decision-tab-${report.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(report.id)}
            className="ws-panel ws-lift relative flex items-start text-left p-4"
          >
            {isActive && <motion.span layoutId="ws-decision-marker" layoutDependency={active} aria-hidden="true" className="ws-tab-marker" style={{ borderRadius: "calc(var(--ws-radius-panel) - 1px)" }} transition={MARKER_MOVE} />}
            <span className="relative flex flex-col gap-1">
              <span style={{ ...TYPE.fieldLabel, color: isActive ? COLORS.accent : COLORS.inkMuted }}>{report.title}</span>
              <span style={{ ...TYPE.subTitle, color: report.status === "ok" ? COLORS.ink : COLORS.ochre }}>{answer}</span>
              <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One decision's panel; closed ones are hidden on screen but still print. */
function DecisionPanel({ id, active, children }: { id: DecisionId; active: DecisionId; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`decision-panel-${id}`} aria-labelledby={`decision-tab-${id}`} className={id === active ? "ws-tabpanel" : "ws-tabpanel ws-tabpanel-closed"}>
      {children}
    </div>
  );
}

const DEFAULT_MONTHS_OF_WORK = 3;

/** Bottom-aligned, so a label that wraps does not push its field out of the row. */
const FIELD_GRID = "grid grid-cols-2 gap-x-3 gap-y-4 md:gap-x-4 items-end";

const FIRST_DECISION: DecisionId = "rent_vs_buy";

/** The decision a link asks for (`&decision=refinance`), else the first. This view only ever mounts in the browser. */
const openingDecision = (): DecisionId => (typeof window === "undefined" ? null : decisionFromSearch(window.location.search)) ?? FIRST_DECISION;

/** The figures all four decisions read, with what owning costs a month beside them. */
function SharedFigures({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { capitalInputs } = useAssumptions();
  return (
    <Card titleId="decision-figures-title" title="The figures all four share">
      <div className="grid lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-8 min-w-0">
          <AssumptionFields keys={["homeValue", "monthlyRent", "annualAppreciationPercent", "holdingYears", "sellingCostPercent", "closingCostPercent"]} className={`${FIELD_GRID} sm:grid-cols-3`} />
        </div>
        <StatGrid className="lg:col-span-4">
          <StatTile
            isMain
            label="Monthly cost of owning"
            tag={<DataTag kind="Modeled" />}
            detail={
              <>
                Mortgage, tax, insurance, HOA and maintenance, calculated from your financing numbers.{" "}
                <TextAction onClick={() => onNavigate("financial")}>Edit financing</TextAction>
              </>
            }
          >
            <ChangingFigure value={capitalInputs.monthlyOwnCost} format={formatCurrency} />
          </StatTile>
        </StatGrid>
      </div>
    </Card>
  );
}

interface RenovationFieldsProps {
  projectType: ProjectType;
  onProjectChange: (type: ProjectType) => void;
  inputs: RenovateVsSellInputs;
  edit: (key: keyof RenovateVsSellInputs) => (value: number) => void;
}

function RenovationFields({ projectType, onProjectChange, inputs, edit }: RenovationFieldsProps) {
  return (
    <>
      <div className={`${FIELD_GRID} sm:grid-cols-3`}>
        <label className="block col-span-2 sm:col-span-1 min-w-0">
          <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Project</span>
          <select value={projectType} onChange={(event) => onProjectChange(event.target.value as ProjectType)} className="ws-input w-full px-3 h-11 border" style={{ ...INPUT_STYLE, ...TYPE.body }}>
            {PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>{NATIONAL_ROI_BY_PROJECT[type].label}</option>
            ))}
          </select>
        </label>
        <NumberField label="Renovation cost ($)" value={inputs.renovationCost} step={1000} min={0} onChange={edit("renovationCost")} />
        <NumberField label="Value the work adds ($)" value={inputs.valueAdded} step={1000} min={0} onChange={edit("valueAdded")} />
        <NumberField label="Months of work" value={inputs.monthsOfWork} step={1} min={0} max={36} onChange={edit("monthsOfWork")} />
        <NumberField label="Carrying cost per month ($)" value={inputs.monthlyCarryingCost} step={50} min={0} onChange={edit("monthlyCarryingCost")} />
        <NumberField label="Still owed on the loan ($)" value={inputs.loanBalance} step={1000} min={0} onChange={edit("loanBalance")} />
      </div>
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Cost and value start from national averages for this project ({NATIONAL_ROI_BY_PROJECT[projectType].source.name}). Replace them with a contractor&apos;s quote and a local agent&apos;s view.
      </p>
    </>
  );
}

interface RefinanceFieldsProps {
  inputs: RefinanceInputs;
  edit: (key: keyof RefinanceInputs) => (value: number) => void;
  onRollCostsChange: (isRolled: boolean) => void;
}

function RefinanceFields({ inputs, edit, onRollCostsChange }: RefinanceFieldsProps) {
  return (
    <>
      <div className={`${FIELD_GRID} sm:grid-cols-4`}>
        <NumberField label="Still owed ($)" value={inputs.balance} step={1000} min={0} onChange={edit("balance")} />
        <NumberField label="Current rate (%)" value={inputs.currentRatePercent} step={0.125} min={0} max={25} onChange={edit("currentRatePercent")} />
        <NumberField label="Years left" value={inputs.remainingYears} step={1} min={1} max={40} onChange={edit("remainingYears")} />
        <NumberField label="New rate (%)" value={inputs.newRatePercent} step={0.125} min={0} max={25} onChange={edit("newRatePercent")} />
        <NumberField label="New term (years)" value={inputs.newTermYears} step={1} min={1} max={40} onChange={edit("newTermYears")} />
        <NumberField label="Refinancing fees ($)" value={inputs.closingCosts} step={250} min={0} onChange={edit("closingCosts")} />
        <NumberField label="Years you plan to stay" value={inputs.yearsPlanned} step={1} min={1} max={30} onChange={edit("yearsPlanned")} />
        <label className="flex items-center gap-2.5 h-11 cursor-pointer" style={{ ...TYPE.caption, color: COLORS.ink }}>
          <input
            type="checkbox"
            className="flex-none"
            style={{ width: 18, height: 18, accentColor: COLORS.accent }}
            checked={inputs.rollCostsIntoLoan}
            onChange={(event) => onRollCostsChange(event.target.checked)}
          />
          Add fees to the loan
        </label>
      </div>
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        The new rate starts at your current rate. Enter a lender&apos;s quote to see a real comparison.
      </p>
    </>
  );
}

/**
 * The four decisions from one shared set of assumptions (lib/decisions.ts).
 * Renovation and refinance need figures the shared assumptions do not hold;
 * those start from the shared home, loan and published project costs, and
 * only what the user actually changes is kept, so they keep following the
 * shared figures everywhere else.
 */
function DecisionEngine({ onNavigate }: PanelProps) {
  const { assumptions } = useAssumptions();
  const [projectType, setProjectType] = useState<ProjectType>("kitchen_minor");
  const [renovationEdits, setRenovationEdits] = useState<Partial<RenovateVsSellInputs>>({});
  const [refinanceEdits, setRefinanceEdits] = useState<Partial<RefinanceInputs>>({});

  const renovation = useMemo(
    () => ({ ...renovateVsSellInputsFrom(assumptions, projectType, DEFAULT_MONTHS_OF_WORK), ...renovationEdits }),
    [assumptions, projectType, renovationEdits],
  );
  const refinance = useMemo(() => ({ ...refinanceInputsFrom(assumptions), ...refinanceEdits }), [assumptions, refinanceEdits]);

  const rentVsBuy = useMemo(() => decideRentVsBuy(assumptions), [assumptions]);
  const sellVsRent = useMemo(() => decideSellVsRent(assumptions), [assumptions]);
  const renovateVsSell = useMemo(() => decideRenovateVsSell(renovation), [renovation]);
  const refinanceReport = useMemo(() => decideRefinance(refinance), [refinance]);

  const editRenovation = (key: keyof RenovateVsSellInputs) => (value: number) => setRenovationEdits((edits) => ({ ...edits, [key]: value }));
  const editRefinance = (key: keyof RefinanceInputs) => (value: number) => setRefinanceEdits((edits) => ({ ...edits, [key]: value }));
  const changeProject = (type: ProjectType) => {
    setProjectType(type);
    // A new project brings its own published cost and resale share.
    setRenovationEdits(({ renovationCost: _cost, valueAdded: _value, ...rest }) => rest);
  };
  const [activeDecision, setActiveDecision] = useState<DecisionId>(openingDecision);

  return (
    <div className={SPACE.block}>
      <EngineHeader
        className=""
        level="view"
        eyebrow="Capital decisions"
        title="Four decisions, one set of numbers"
        description="Buy or rent, sell or rent out, renovate or sell as-is, refinance or not: what each costs, where it breaks even, and which way your figures point."
      />
      <SharedFigures onNavigate={onNavigate} />
      <DecisionChooser reports={[rentVsBuy, sellVsRent, renovateVsSell, refinanceReport]} active={activeDecision} onSelect={setActiveDecision} />

      <div>
        <DecisionPanel id="rent_vs_buy" active={activeDecision}><DecisionReportCard report={rentVsBuy} /></DecisionPanel>
        <DecisionPanel id="sell_vs_rent" active={activeDecision}><DecisionReportCard report={sellVsRent} /></DecisionPanel>
        <DecisionPanel id="renovate_vs_sell" active={activeDecision}>
          <DecisionReportCard report={renovateVsSell}>
            <RenovationFields projectType={projectType} onProjectChange={changeProject} inputs={renovation} edit={editRenovation} />
          </DecisionReportCard>
        </DecisionPanel>
        <DecisionPanel id="refinance" active={activeDecision}>
          <DecisionReportCard report={refinanceReport}>
            <RefinanceFields inputs={refinance} edit={editRefinance} onRollCostsChange={(isRolled) => setRefinanceEdits((edits) => ({ ...edits, rollCostsIntoLoan: isRolled }))} />
          </DecisionReportCard>
        </DecisionPanel>
      </div>
    </div>
  );
}

/** Keyed on the open home, so a loan or a project cost typed for one home never decides another's. */
export default function CapitalDecisionEngine(props: PanelProps) {
  return <DecisionEngine key={useOpenProperty().id ?? "sample"} {...props} />;
}
