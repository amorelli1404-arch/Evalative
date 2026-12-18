"use client";

/**
 * components/dashboard/PropertyComparison.tsx
 *
 * Comparisons section: loads every property the user has saved and hands
 * the rows to ComparisonBoard (leaders, ranking, side-by-side table). Figures come only from
 * GET /portfolio and GET /properties; nothing is shown until the user has
 * actually saved properties, and a property without a figure shows "—"
 * and ranks last.
 */

import { useProperties, usePortfolio } from "../../lib/api/hooks";
import { buildComparisonRows } from "../../lib/propertyComparison";
import { useAssumptions } from "./AssumptionsContext";
import ComparisonBoard from "./ComparisonBoard";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, TextAction } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

export default function PropertyComparison({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const { portfolio, isLoading: portfolioLoading, error: portfolioError } = usePortfolio();
  const { properties, isLoading: propertiesLoading, error: propertiesError } = useProperties();

  const header = (
    <header className="grid lg:grid-cols-12 gap-8 items-end">
      <div className="lg:col-span-7">
        <Eyebrow>Comparisons</Eyebrow>
        <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08, color: COLORS.ink }}>
          Which of your properties is the better investment?
        </h2>
      </div>
      <p className="lg:col-span-5 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Every property you&apos;ve saved, on the same measures. Figures come from each property&apos;s own synced data and the
        mortgage details you&apos;ve entered for it.
      </p>
    </header>
  );

  if (portfolioLoading || propertiesLoading) {
    return <div className="flex flex-col gap-10">{header}<p className="text-sm" style={{ color: COLORS.inkMuted, fontFamily: FONT_FAMILY.body }}>Loading your properties…</p></div>;
  }
  if (portfolioError || propertiesError || !portfolio || !properties) {
    return <div className="flex flex-col gap-10">{header}<p className="text-sm" style={{ color: COLORS.ink, fontFamily: FONT_FAMILY.body }}>Could not load your saved properties right now. Try again shortly.</p></div>;
  }

  const rows = buildComparisonRows(portfolio.properties, properties);

  if (rows.length < 2) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <div className="max-w-xl">
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            {rows.length === 0 ? "You haven't saved any properties yet." : "You've saved one property."} Comparisons need at least two —
            connect another address on the Overview and it will appear here.
          </p>
          <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property</TextAction>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-14">
      {header}

      <ComparisonBoard rows={rows} activeId={connectedProperty.propertyId} onOpen={(id) => { connectedProperty.open(id); onNavigate("overview"); }} />
    </div>
  );
}
