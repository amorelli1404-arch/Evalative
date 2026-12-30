"use client";

/** components/dashboard/performance/PipelineCommission.tsx: what the listings that are signed and not closed would bring in at list price, by stage. An estimate, and only from rates somebody entered. */

import type { Figure, StageCommission } from "../../../lib/agencyResults";
import { Card, StatGrid, StatTile } from "../cards";
import { FigureButton } from "../profit/parts";
import { SourceNote, formatCurrency } from "../ui";
import { WithRecords, type RecordLinks } from "./BehindRecords";
import { countText, listingsText } from "./performanceText";

const totalText = ({ total, leftOut }: Pick<StageCommission, "total" | "leftOut">): string => (total !== null ? formatCurrency(total) : leftOut.length > 0 ? "Not known yet" : "No listings");

/** How many are in the amount, and what the others miss. */
function basisText({ counted, leftOut }: Figure): string {
  const without = (what: string): number => leftOut.filter(({ reason }) => reason.includes(what)).length;
  const missing = [
    without("rate") > 0 && `${countText(without("rate"))} without a commission rate`,
    without("price") > 0 && `${countText(without("price"))} without a list price`,
  ].filter((text): text is string => text !== false);
  return [...(counted.length > 0 ? [`From ${listingsText(counted.length)}`] : []), ...missing].join(". ");
}

export default function PipelineCommission({ stages, links }: { stages: readonly StageCommission[]; links: RecordLinks }) {
  const known = stages.flatMap(({ total }) => (total === null ? [] : [total]));
  const all: StageCommission = {
    stage: "signed", label: "All three stages", counted: stages.flatMap(({ counted }) => counted), leftOut: stages.flatMap(({ leftOut }) => leftOut),
    total: known.length === 0 ? null : known.reduce((sum, total) => sum + total, 0),
  };
  return (
    <WithRecords links={links}>
      {(open) => (
        <Card headingLevel={3} titleId="performance-pipeline" title="Estimated commission in your pipeline" tag="Estimate" description="As your listings stand today, whatever period is chosen above.">
          <div className="flex flex-col gap-4">
            <StatGrid isPaired label="Estimated commission by stage">
              {[...stages, all].map((stage) => (
                <StatTile key={stage.label} label={stage.label} detail={basisText(stage)}>
                  <FigureButton label={`Estimated commission, ${stage.label}: ${totalText(stage)}. Show what is behind it`} onOpen={() => open({ title: `Estimated commission: ${stage.label}`, dayLabel: "", figure: stage, unit: "dollars", valueLabel: "Estimated commission" })}>{totalText(stage)}</FigureButton>
                </StatTile>
              ))}
            </StatGrid>
            <SourceNote>The list price times the commission rate entered on the listing, or else in its valuation. It is the total commission, before any share to a buyer&apos;s agent, agent pay and fees. A home can sell for less, or not at all.</SourceNote>
          </div>
        </Card>
      )}
    </WithRecords>
  );
}
