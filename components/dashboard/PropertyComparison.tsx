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
import { SecondaryButton } from "./cards";
import { EmptyState, Skeleton, SkeletonShape } from "./states";
import { combineSources, usePortfolioSource, usePropertiesSource } from "./usePropertyData";
import { SectionHeader } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const LOADING = (
  <Skeleton label="Loading your saved properties">
    <SkeletonShape variant="rows" rows={3} />
    <SkeletonShape variant="table" rows={3} columns={8} />
  </Skeleton>
);

const LIVE_DESCRIPTION =
  "Every property you've saved, on the same measures. Figures come from each property's own live data and the mortgage details you've entered for it.";
/** Homes saved in the browser are compared on their own page, not here. */
const DEMO_DESCRIPTION = "Example homes, on the same measures. To compare homes you've saved with your own numbers, open All properties.";

export default function PropertyComparison({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const portfolio = usePortfolioSource();
  const sourced = { ...combineSources(portfolio, usePropertiesSource()), canWrite: portfolio.canWrite, liveError: portfolio.liveError };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        className=""
        level="view"
        eyebrow="Compare homes"
        title="Which of your properties is the better investment?"
        description={sourced.isDemo ? DEMO_DESCRIPTION : LIVE_DESCRIPTION}
      />
      <div>
        <SourcedContent sourced={sourced} subject="your saved properties" skeleton={LOADING} onNavigate={onNavigate}>
          {({ first, second }, isDemo) => {
            const rows = buildComparisonRows(first.properties, second);
            if (rows.length < 2) return <TooFewProperties count={rows.length} onNavigate={onNavigate} />;
            return (
              <ComparisonBoard
                rows={rows}
                activeId={connectedProperty.propertyId}
                // A demo home has no record to open, so the action is not offered.
                onOpen={isDemo ? undefined : (id) => { connectedProperty.open(id); onNavigate("overview"); }}
              />
            );
          }}
        </SourcedContent>
      </div>
    </div>
  );
}

function TooFewProperties({ count, onNavigate }: { count: number; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <EmptyState
      title={count === 0 ? "You haven't saved any properties yet" : "You've saved one property"}
      action={<SecondaryButton onClick={() => onNavigate("properties")}>Connect a property</SecondaryButton>}
    >
      Comparisons need at least two. Add another and it will appear here.
    </EmptyState>
  );
}
