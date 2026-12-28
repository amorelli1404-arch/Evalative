"use client";

/** components/dashboard/today/MonthSummary.tsx: the agency's month in three counts (lib/agencyMonth.ts). Only an owner sees it. */

import { agencyMonth, type AgencyMonth } from "../../../lib/agencyMonth";
import type { Listing } from "../../../lib/listings";
import type { Valuation } from "../../../lib/valuations";
import { Card, StatGrid, StatTile } from "../cards";
import { SourceNote } from "../ui";

const some = (count: number, one: string, many: string): string => (count === 1 ? `1 ${one}` : `${count.toLocaleString("en-US")} ${many}`);

/** What is not in the counts, and what to do about it. */
function leftOutText({ leftOut: { unsignedDay, notSignedYet, futureDay, undatedPresentations } }: AgencyMonth): string {
  const reasons = [
    unsignedDay > 0 && `${some(unsignedDay, "signed listing", "signed listings")} without the day of the agreement`,
    notSignedYet > 0 && `${some(notSignedYet, "listing with a signing day that is", "listings with a signing day that are")} still a lead or an appointment`,
    futureDay > 0 && `${some(futureDay, "listing", "listings")} with a signing day still to come`,
    undatedPresentations > 0 && `${some(undatedPresentations, "older presentation", "older presentations")} without a date`,
  ].filter((reason): reason is string => reason !== false);
  if (reasons.length === 0) return "";
  return ` Not counted: ${reasons.join("; ")}.${unsignedDay + notSignedYet + futureDay > 0 ? " Correct the day or the stage on the listing to count it." : ""}`;
}

export default function MonthSummary({ listings, valuations, today, isSample }: { listings: readonly Listing[]; valuations: readonly Valuation[]; today: string; isSample: boolean }) {
  const month = agencyMonth(listings, valuations, today);
  const { now, before, beforeName } = month;
  const tiles = [
    { label: "Valuations approved", count: now.approved, last: before.approved },
    { label: "Presentations created", count: now.presentations, last: before.presentations },
    { label: "Listings won", count: now.won, last: before.won },
  ];
  return (
    <Card headingLevel={2} titleId="month-title" title={`Your agency in ${month.title}`} tag={isSample ? "Sample data" : undefined}>
      <div className="flex flex-col gap-4">
        <StatGrid label={`Your agency in ${month.title}`}>
          {tiles.map(({ label, count, last }) => <StatTile key={label} label={label} detail={`${beforeName}: ${last.toLocaleString("en-US")}`}>{count.toLocaleString("en-US")}</StatTile>)}
        </StatGrid>
        <SourceNote>A valuation counts on the day it was last approved, and its presentation with it. A presentation without an approved valuation counts on the day it was started on the listing. A listing is won on the day the agreement was signed.{leftOutText(month)} Only owners see this.</SourceNote>
      </div>
    </Card>
  );
}
