/**
 * components/dashboard/today/ListingPipeline.tsx
 *
 * The six stages of a listing in their order, each with how many there are
 * and what their list prices add up to. Listings without a list price are
 * counted and said, never read as zero.
 */

import { pipeline, type Listing, type StageFilter, type StageSummary } from "../../../lib/listings";
import { Card, SecondaryButton } from "../cards";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency } from "../ui";

function totalText({ count, totalValue }: StageSummary): string {
  if (count === 0) return "No listings";
  return totalValue === null ? "No list price entered" : formatCurrency(totalValue);
}

function Stage({ summary, onOpen }: { summary: StageSummary; onOpen: () => void }) {
  const { label, count, pricedCount, totalValue } = summary;
  const unpriced = totalValue === null ? 0 : count - pricedCount;
  return (
    <li style={{ backgroundColor: COLORS.paper }}>
      <button type="button" onClick={onOpen} className="ws-row flex h-full min-h-[44px] w-full items-center justify-between gap-4 px-3 py-3 text-left md:flex-col md:items-start md:justify-start md:gap-1 md:px-4">
        <span className="min-w-0" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.inkMuted }}>{label}</span>
        <span className="flex flex-wrap items-baseline justify-end gap-x-3 text-right md:block md:text-left">
          <span className="md:block tabular-nums" style={{ ...TYPE.stat, color: count === 0 ? COLORS.inkFaint : COLORS.ink }}>{count}<span className="sr-only">{count === 1 ? " listing, " : " listings, "}</span></span>
          <span className="md:mt-1.5 md:block tabular-nums" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{totalText(summary)}</span>
          {unpriced > 0 && <span className="w-full md:block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{unpriced} without a price</span>}
        </span>
      </button>
    </li>
  );
}

interface ListingPipelineProps {
  listings: readonly Listing[];
  isSample: boolean;
  onOpenListings: (stage?: StageFilter) => void;
}

export default function ListingPipeline({ listings, isSample, onOpenListings }: ListingPipelineProps) {
  if (listings.length === 0) {
    return (
      <Card headingLevel={2} titleId="pipeline-title" title="Listing pipeline">
        <EmptyState title="No listings yet" action={<SecondaryButton size="md" onClick={() => onOpenListings()}>Add a listing</SecondaryButton>}>
          Each listing appears here by stage, from lead to closed, with the total of the list prices.
        </EmptyState>
      </Card>
    );
  }
  return (
    <Card headingLevel={2} titleId="pipeline-title" title="Listing pipeline" tag={isSample ? "Sample data" : undefined} description="Listings and total list price at each stage." action={<TextAction className="no-print" onClick={() => onOpenListings()}>Open the pipeline</TextAction>}>
      {/* The lines between the stages are the ground showing through. */}
      <ol className="grid gap-px overflow-hidden md:grid-cols-3 xl:grid-cols-6" style={{ backgroundColor: COLORS.hairline, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
        {pipeline(listings).map((summary) => <Stage key={summary.stage} summary={summary} onOpen={() => onOpenListings(summary.stage)} />)}
      </ol>
    </Card>
  );
}
