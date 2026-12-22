"use client";

import { COLORS, FONT_FAMILY } from "./theme";
import { calculateRentVsBuy, calculateSellVsRent } from "../../lib/premiumTypes";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { EngineHeader, Eyebrow, Figure, Meter, Panel, SectionTitle, Text, TextAction, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

export default function CapitalDecisionEngine({ onNavigate }: PanelProps) {
  const { capitalInputs } = useAssumptions();
  const results = [
    { title: "Rent or buy", favorable: "Buy", result: calculateRentVsBuy(capitalInputs) },
    { title: "Sell or rent it out", favorable: "Rent it out", result: calculateSellVsRent(capitalInputs) },
  ];

  return (
    <div>
      <EngineHeader
        title="Automated capital decision engine"
        description="Confidence-scored recommendations across both major capital decisions, from one shared set of assumptions."
      />

      <div className="grid gap-6 md:grid-cols-2">
        {results.map(({ title, favorable, result }) => (
          <Panel key={title} tone="gold">
            <Eyebrow className="mb-1">{title}</Eyebrow>
            {/* The same colours as on the Overview: green keeps or buys the home, amber sells or waits. */}
            <Figure color={result.recommendedAction === favorable ? COLORS.moss : COLORS.ochre}>{result.recommendedAction}</Figure>
            <Text tone="ink" className="mt-3">{result.reasoning}</Text>
            <div className="mt-5 flex items-center gap-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <span>Confidence</span>
              <div className="flex-1"><Meter percent={result.confidenceScore} thin color={COLORS.ink} /></div>
              <span className="font-semibold" style={{ color: COLORS.ink }}>{result.confidenceScore}%</span>
            </div>
          </Panel>
        ))}
      </div>

      <div className="mt-12 grid items-start gap-x-14 gap-y-10 md:grid-cols-2">
        <section>
          <SectionTitle>Your assumptions</SectionTitle>
          <AssumptionFields keys={["homeValue", "monthlyRent", "annualAppreciationPercent", "holdingYears", "sellingCostPercent"]} />
        </section>
        <section>
          <SectionTitle>Monthly cost of owning</SectionTitle>
          <Figure>{formatCurrency(capitalInputs.monthlyOwnCost)}</Figure>
          <Text className="mt-2">
            Mortgage, tax, insurance, HOA and maintenance, calculated from your financing numbers.{" "}
            <TextAction inline onClick={() => onNavigate("financial")}>Edit financing</TextAction>
          </Text>
        </section>
      </div>
    </div>
  );
}
