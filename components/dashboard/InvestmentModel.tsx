"use client";

/**
 * components/dashboard/InvestmentModel.tsx
 *
 * The Investment section's live model: the shared inputs beside their
 * results, then what lies behind those results. The inputs write straight
 * into the shared AssumptionsContext, so this view, the Overview and every
 * other section move together. Outputs come from useWorkspaceMetrics -- the
 * tested calculateFinancing / calculateInvestmentScenario /
 * calculateYieldMetrics engines -- never computed inline here.
 */

import { memo, type ReactNode } from "react";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import AffordabilityCheck from "./AffordabilityCheck";
import { DeferredAssumptions, useAssumptions } from "./AssumptionsContext";
import CapitalVsReturn from "./CapitalVsReturn";
import { Card, StatTile, type Tone } from "./cards";
import Fold from "./Fold";
import InvestmentBreakdown from "./InvestmentBreakdown";
import { formatPayback } from "./ModelResults";
import ModelWorkspace from "./ModelWorkspace";
import MonthlyRentSplit from "./MonthlyRentSplit";
import PurchaseCostBreakdown from "./PurchaseCostBreakdown";
import { SPACE } from "./theme";
import { SectionHeader, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
import { useWorkspaceMetrics, type WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { PanelProps } from "./PremiumDashboard";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const LENDER_MIN_DSCR = 1.2;

interface Measure {
  label: string;
  value: ReactNode;
  note: string;
  tone?: Tone;
}

function occupancyMeasure(breakEvenPercent: number | null): Measure {
  const label = "Rented time needed to cover costs";
  if (breakEvenPercent !== null && breakEvenPercent > 100) {
    return { label, value: "Never", note: "Even fully rented, rent doesn't cover costs and the mortgage.", tone: "negative" };
  }
  return {
    label,
    value: breakEvenPercent === null ? "—" : `${breakEvenPercent.toFixed(0)}%`,
    note: "The share of the year it must be rented to cover costs and the mortgage.",
  };
}

function measuresOf({ yields, baseCase }: WorkspaceMetrics, holdingYears: number): Measure[] {
  const isBelowLenderFloor = yields.dscr !== null && yields.dscr < LENDER_MIN_DSCR;
  return [
    { label: "Return before costs", value: formatPercent(yields.grossYieldPercent), note: "A full year's rent ÷ price. Before any costs." },
    { label: "Return after costs", value: formatPercent(yields.netYieldPercent), note: "Rent after every cost except the mortgage ÷ everything paid to buy." },
    { label: "Return without a loan", value: formatPercent(yields.capRatePercent), note: "The same rent ÷ the price alone. Leaves the mortgage out." },
    {
      label: "Cash-on-cash",
      value: formatPercent(baseCase.cashOnCashReturnPercent),
      note: "The first year's cash flow ÷ the cash you put in at the start.",
      tone: baseCase.annualCashFlow < 0 ? "negative" : "neutral",
    },
    {
      label: "Mortgage covered by rent",
      value: yields.dscr !== null ? `${yields.dscr.toFixed(2)}×` : "No loan",
      note: `Rent after every other cost ÷ mortgage. Lenders look for ${LENDER_MIN_DSCR.toFixed(2)}× or more.`,
      tone: isBelowLenderFloor ? "negative" : "neutral",
    },
    occupancyMeasure(yields.breakEvenOccupancyPercent),
    { label: "Years for rent to pay you back", value: formatPayback(baseCase.breakevenYears), note: "How long the rent left over takes to return the cash you put in." },
    {
      label: `Projected return, ${holdingYears} yrs`,
      value: formatSignedPercent(baseCase.roiPercent, 0),
      note: `${formatSignedCurrency(baseCase.netProfit)} net profit if sold then ÷ all the money you put in${baseCase.cashAddedLater > 0 ? `, with the ${formatCurrency(baseCase.cashAddedLater)} added along the way` : ""}. Not guaranteed.`,
      tone: baseCase.netProfit < 0 ? "negative" : "neutral",
    },
  ];
}

function ReturnMeasures({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  return (
    <Card titleId="return-measures-title" title="How the return is measured" tag="Estimate">
      <dl aria-label="How the return is measured" className="ws-stats ws-stats-paired">
        {measuresOf(metrics, assumptions.holdingYears).map(({ label, value, note, tone }) => (
          <StatTile key={label} label={label} detail={note} tone={tone}>{value}</StatTile>
        ))}
      </dl>
    </Card>
  );
}

function OtherViews({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { connectedProperty } = useAssumptions();
  const { canConnect } = useWorkspace();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  return (
    <div className="no-print flex flex-wrap gap-x-6 gap-y-2">
      {isSynced ? (
        <TextAction onClick={() => onNavigate("metrics")}>Compare with this property&apos;s live data</TextAction>
      ) : (canConnect || connectedProperty.propertyId) && (
        <TextAction onClick={() => onNavigate("properties")}>{connectedProperty.propertyId ? "See this property's update status" : "Connect a real home"}</TextAction>
      )}
      <TextAction onClick={() => onNavigate("simulator")}>See the cautious, expected and hopeful cases</TextAction>
    </div>
  );
}

/** What lies behind the results. It only reads the numbers, so while an input moves it catches up when there is time. */
const BehindTheResults = memo(function BehindTheResults({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const metrics = useWorkspaceMetrics();
  return (
    <div className={SPACE.stack}>
      <div className="grid lg:grid-cols-2 gap-4">
        <MonthlyRentSplit metrics={metrics} />
        <CapitalVsReturn summary={metrics.capitalReturn} />
      </div>
      <div className={SPACE.folds}>
        <Fold id={WORKSPACE_ANCHORS.affordability} title="Cash to buy, and whether you can afford it" detail="What you need on the day, then your income and debts against this home">
          <div className="grid lg:grid-cols-2 gap-4">
            <PurchaseCostBreakdown />
            <AffordabilityCheck />
          </div>
        </Fold>
        <Fold title="Returns and mortgage cover" detail="Return before and after costs, how far the rent covers the mortgage, and how much of the year it must be rented">
          <ReturnMeasures metrics={metrics} />
        </Fold>
        <Fold title="Full statements" detail="Purchase, financing, rent and the long-term projection, line by line">
          <InvestmentBreakdown metrics={metrics} />
        </Fold>
      </div>
      <OtherViews onNavigate={onNavigate} />
    </div>
  );
});

export default function InvestmentModel({ onNavigate }: PanelProps) {
  const metrics = useWorkspaceMetrics();
  return (
    <div className={SPACE.view}>
      <SectionHeader
        className="max-w-3xl"
        level="view"
        eyebrow="Investment"
        title="Would this home make you money?"
        description="Change a figure and every other figure updates at once: here, on the Overview and in every scenario."
      />
      <ModelWorkspace metrics={metrics} />
      <DeferredAssumptions>
        <BehindTheResults onNavigate={onNavigate} />
      </DeferredAssumptions>
    </div>
  );
}
