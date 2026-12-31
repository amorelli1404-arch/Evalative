/**
 * components/dashboard/today/ListingPipeline.tsx
 *
 * The six stages of a listing in one slim row, each with how many there are
 * and what their list prices add up to. Listings without a list price are
 * counted and said, never read as zero. Closed counts what sold; what ended
 * without a sale is said beside it.
 */

import { pipeline, type Listing, type StageFilter, type StageSummary } from "../../../lib/listings";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency } from "../ui";

function totalText({ count, endedCount, totalValue }: StageSummary): string {
  if (count === endedCount) return "";
  return totalValue === null ? "No list price" : formatCurrency(totalValue);
}

function Stage({ summary, onOpen }: { summary: StageSummary; onOpen: () => void }) {
  const { label, endedCount, pricedCount, totalValue } = summary;
  const count = summary.count - endedCount;
  const unpriced = totalValue === null ? 0 : count - pricedCount;
  return (
    <li style={{ backgroundColor: COLORS.paper }}>
      <button type="button" onClick={onOpen} className="ws-row flex h-full min-h-[44px] w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left">
        <span style={{ ...TYPE.body, color: COLORS.inkMuted }}>{label}</span>
        <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums" style={{ ...TYPE.body, color: COLORS.ink }}>
          <span style={{ fontWeight: 600, color: count === 0 ? COLORS.inkMuted : COLORS.ink }}>{count}<span className="sr-only">{count === 1 ? " listing, " : " listings, "}</span></span>
          <span>{totalText(summary)}</span>
        </span>
        {unpriced > 0 && <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{unpriced} without a price</span>}
        {endedCount > 0 && <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{endedCount} ended without a sale</span>}
      </button>
    </li>
  );
}

interface ListingPipelineProps {
  listings: readonly Listing[];
  /** There are some, whoever looks after them. */
  hasAny: boolean;
  isSample: boolean;
  onOpenListings: (stage?: StageFilter) => void;
}

export default function ListingPipeline({ listings, hasAny, isSample, onOpenListings }: ListingPipelineProps) {
  const { name, nothing } = usePeopleChoice();
  return (
    <Card headingLevel={2} titleId="pipeline-title" title={titled("Pipeline", name)} tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={() => onOpenListings()}>Open the pipeline</TextAction>}>
      {listings.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{(hasAny ? nothing : null) ?? "No listings yet. Each one appears here by stage, with the total of the list prices."}</p> : (
        // The lines between the stages are the ground showing through.
        <ol className="grid grid-cols-2 gap-px overflow-hidden sm:grid-cols-3 xl:grid-cols-6" style={{ backgroundColor: COLORS.hairline, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
          {pipeline(listings).map((summary) => <Stage key={summary.stage} summary={summary} onOpen={() => onOpenListings(summary.stage)} />)}
        </ol>
      )}
    </Card>
  );
}
