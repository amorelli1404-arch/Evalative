"use client";

/**
 * components/dashboard/PropertyComparison.tsx
 *
 * Comparisons section: loads every property the user has saved and hands
 * the rows to ComparisonBoard (leaders, ranking, side-by-side table). Figures come only from
 * GET /portfolio and GET /properties. If neither can be loaded and no property
 * is connected, three labelled demo homes are compared instead; they cannot be
 * opened. A property without a figure shows "—" and ranks last.
 */

import { buildComparisonRows } from "../../lib/propertyComparison";
import { useAssumptions } from "./AssumptionsContext";
import ComparisonBoard from "./ComparisonBoard";
import SourcedContent from "./SourcedContent";
import { combineSources, usePortfolioSource, usePropertiesSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, TextAction } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

export default function PropertyComparison({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const portfolio = usePortfolioSource();
  const sourced = { ...combineSources(portfolio, usePropertiesSource()), canWrite: portfolio.canWrite, liveError: portfolio.liveError };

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

  return (
    <div className="flex flex-col gap-10">
      {header}
      <SourcedContent sourced={sourced} subject="your saved properties" lines={5} onNavigate={onNavigate}>
        {({ first, second }, isDemo) => {
          const rows = buildComparisonRows(first.properties, second);
          if (rows.length < 2) return <TooFewProperties count={rows.length} onNavigate={onNavigate} />;
          return (
            <div className="flex flex-col gap-14">
              <ComparisonBoard
                rows={rows}
                activeId={connectedProperty.propertyId}
                // A demo home has no record to open, so the action is not offered.
                onOpen={isDemo ? undefined : (id) => { connectedProperty.open(id); onNavigate("overview"); }}
              />
            </div>
          );
        }}
      </SourcedContent>
    </div>
  );
}

function TooFewProperties({ count, onNavigate }: { count: number; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <div className="max-w-xl">
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        {count === 0 ? "You haven't saved any properties yet." : "You've saved one property."} Comparisons need at least two —
        connect another address on the Overview and it will appear here.
      </p>
      <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property</TextAction>
    </div>
  );
}
