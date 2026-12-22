"use client";

import { motion } from "framer-motion";
import { useMemo, useState, type ReactNode } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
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
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import DecisionReportCard from "./DecisionReportCard";
import { EngineHeader, Eyebrow, INPUT_STYLE, NumberField, Panel, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";
import { SLIDE_SPRING } from "./motion";
import { TYPE } from "./theme";

/** The four decisions as tiles: each shows its answer, and picking one opens it in full below. */
function DecisionChooser({ reports, active, onSelect }: { reports: DecisionReport[]; active: DecisionId; onSelect: (id: DecisionId) => void }) {
  return (
    <div role="tablist" aria-label="Decisions" className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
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
            onClick={() => onSelect(report.id)}
            className="ws-card relative text-left p-4 flex flex-col gap-1"
            style={{ backgroundColor: isActive ? COLORS.raised : COLORS.paper, border: `1px solid ${isActive ? COLORS.lineStrong : COLORS.hairline}`, borderRadius: 4 }}
          >
            {isActive && <motion.span layoutId="ws-decision-marker" aria-hidden="true" className="absolute left-0 right-0 top-0" style={{ height: 2, backgroundColor: COLORS.accent }} transition={SLIDE_SPRING} />}
            <span style={{ ...TYPE.fieldLabel, color: isActive ? COLORS.accent : COLORS.inkFaint }}>{report.title}</span>
            <span style={{ ...TYPE.body, fontWeight: 600, color: report.status === "ok" ? COLORS.ink : COLORS.ochre }}>{answer}</span>
            <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>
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

/**
 * The four decisions from one shared set of assumptions (lib/decisions.ts).
 * Renovation and refinance need figures the shared assumptions do not hold;
 * those start from the shared home, loan and published project costs, and
 * only what the user actually changes is kept, so they keep following the
 * shared figures everywhere else.
 */
export default function CapitalDecisionEngine({ onNavigate }: PanelProps) {
  const { assumptions, capitalInputs } = useAssumptions();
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
  const benchmark = NATIONAL_ROI_BY_PROJECT[projectType];
  const [activeDecision, setActiveDecision] = useState<DecisionId>("rent_vs_buy");

  return (
    <div>
      <EngineHeader
        level="view"
        eyebrow="Capital decisions"
        title="Four decisions, one set of numbers"
        description="Buy or rent, sell or rent out, renovate or sell as-is, refinance or not: what each costs, where it breaks even, and which way your figures point."
      />

      <div className="grid md:grid-cols-2 gap-4 mb-8">
        <AssumptionFields keys={["homeValue", "monthlyRent", "annualAppreciationPercent", "holdingYears", "sellingCostPercent", "closingCostPercent"]} />
        <Panel tone="accent">
          <Eyebrow className="mb-1">Monthly cost of owning</Eyebrow>
          <span className="text-2xl block mb-2" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
            {formatCurrency(capitalInputs.monthlyOwnCost)}
          </span>
          <p className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Mortgage, tax, insurance, HOA and maintenance, calculated from your financing numbers.{" "}
            <button onClick={() => onNavigate("financial")} className="underline">
              Edit financing
            </button>
          </p>
        </Panel>
      </div>

      <DecisionChooser reports={[rentVsBuy, sellVsRent, renovateVsSell, refinanceReport]} active={activeDecision} onSelect={setActiveDecision} />

      <div>
        <DecisionPanel id="rent_vs_buy" active={activeDecision}><DecisionReportCard report={rentVsBuy} /></DecisionPanel>
        <DecisionPanel id="sell_vs_rent" active={activeDecision}><DecisionReportCard report={sellVsRent} /></DecisionPanel>

        <DecisionPanel id="renovate_vs_sell" active={activeDecision}>
        <DecisionReportCard report={renovateVsSell}>
          <label className="block mb-3">
            <span className="block mb-1.5 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Project
            </span>
            <select
              value={projectType}
              onChange={(event) => {
                setProjectType(event.target.value as ProjectType);
                // A new project brings its own published cost and resale share.
                setRenovationEdits(({ renovationCost: _cost, valueAdded: _value, ...rest }) => rest);
              }}
              className="ws-input w-full px-2.5 py-2 text-sm border"
              style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
            >
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {NATIONAL_ROI_BY_PROJECT[type].label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <NumberField label="Renovation cost ($)" value={renovation.renovationCost} step={1000} min={0} onChange={editRenovation("renovationCost")} />
            <NumberField label="Value the work adds ($)" value={renovation.valueAdded} step={1000} min={0} onChange={editRenovation("valueAdded")} />
            <NumberField label="Months of work" value={renovation.monthsOfWork} step={1} min={0} max={36} onChange={editRenovation("monthsOfWork")} />
            <NumberField label="Carrying cost per month ($)" value={renovation.monthlyCarryingCost} step={50} min={0} onChange={editRenovation("monthlyCarryingCost")} />
            <NumberField label="Still owed on the loan ($)" value={renovation.loanBalance} step={1000} min={0} onChange={editRenovation("loanBalance")} />
          </div>
          <p className="text-[13px] mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Cost and value start from national averages for this project ({benchmark.source.name}). Replace them with a contractor&apos;s quote and a local agent&apos;s view.
          </p>
        </DecisionReportCard>
        </DecisionPanel>

        <DecisionPanel id="refinance" active={activeDecision}>
        <DecisionReportCard report={refinanceReport}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <NumberField label="Still owed ($)" value={refinance.balance} step={1000} min={0} onChange={editRefinance("balance")} />
            <NumberField label="Current rate (%)" value={refinance.currentRatePercent} step={0.125} min={0} max={25} onChange={editRefinance("currentRatePercent")} />
            <NumberField label="Years left" value={refinance.remainingYears} step={1} min={1} max={40} onChange={editRefinance("remainingYears")} />
            <NumberField label="New rate (%)" value={refinance.newRatePercent} step={0.125} min={0} max={25} onChange={editRefinance("newRatePercent")} />
            <NumberField label="New term (years)" value={refinance.newTermYears} step={1} min={1} max={40} onChange={editRefinance("newTermYears")} />
            <NumberField label="Refinancing fees ($)" value={refinance.closingCosts} step={250} min={0} onChange={editRefinance("closingCosts")} />
            <NumberField label="Years you plan to stay" value={refinance.yearsPlanned} step={1} min={1} max={30} onChange={editRefinance("yearsPlanned")} />
            <label className="flex items-center gap-2 text-sm self-end pb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <input
                type="checkbox"
                checked={refinance.rollCostsIntoLoan}
                onChange={(event) => setRefinanceEdits((edits) => ({ ...edits, rollCostsIntoLoan: event.target.checked }))}
              />
              Add fees to the loan
            </label>
          </div>
          <p className="text-[13px] mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            The new rate starts at your current rate. Enter a lender&apos;s quote to see a real comparison.
          </p>
        </DecisionReportCard>
        </DecisionPanel>
      </div>
    </div>
  );
}
