"use client";

/** components/dashboard/today/MonthSummary.tsx: the agency's month in three counts, and what it made (lib/agencyMonth.ts). Only an owner sees it. */

import { agencyMonth, type AgencyMonth } from "../../../lib/agencyMonth";
import type { Listing } from "../../../lib/listings";
import { ESTIMATE_NOTE } from "../../../lib/profit/types";
import type { Valuation } from "../../../lib/valuations";
import { Card, StatGrid, StatTile } from "../cards";
import { monthProfitText, notCountedText } from "../profit/profitText";
import { SourceNote, TextAction } from "../ui";
import { useMonthProfit, type MonthProfitState } from "./useMonthProfit";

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

function ProfitTile({ state, beforeName }: { state: Exclude<MonthProfitState, { status: "hidden" }>; beforeName: string }) {
  const label = "Agency profit";
  if (state.status === "loading") return <StatTile label={label} detail={`${beforeName}: loading`}>Loading…</StatTile>;
  if (state.status === "failed") return <StatTile label={label} detail={<TextAction className="min-h-[44px]" onClick={state.retry}>Try again</TextAction>}>Not loaded</StatTile>;
  const { profit: { now, before }, isOld } = state;
  const notes = [notCountedText(now.incomplete), now.deals + now.incomplete === 0 && now.costs > 0 ? "No deals, only costs" : "", isOld ? "May be out of date" : ""].filter((note) => note !== "");
  return (
    <StatTile label={label} tone={now.profit < 0 ? "negative" : "neutral"} detail={<>{beforeName}: {monthProfitText(before)}{notes.map((note) => <span key={note} className="block">{note}</span>)}</>}>
      {monthProfitText(now)}
    </StatTile>
  );
}

interface MonthSummaryProps {
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  today: string;
  isSample: boolean;
  onOpenProfit: () => void;
}

export default function MonthSummary({ listings, valuations, today, isSample, onOpenProfit }: MonthSummaryProps) {
  const profit = useMonthProfit(today);
  const month = agencyMonth(listings, valuations, today);
  const { now, before, beforeName } = month;
  const tiles = [
    { label: "Valuations approved", count: now.approved, last: before.approved },
    { label: "Presentations created", count: now.presentations, last: before.presentations },
    { label: "Listings won", count: now.won, last: before.won },
  ];
  return (
    <Card
      headingLevel={2} titleId="month-title" title={`Your agency in ${month.title}`} tag={isSample ? "Sample data" : undefined}
      action={profit.status !== "hidden" && <TextAction className="no-print min-h-[44px]" onClick={onOpenProfit}>Agent profit</TextAction>}
    >
      <div className="flex flex-col gap-4">
        <StatGrid isPaired={profit.status !== "hidden"} label={`Your agency in ${month.title}`}>
          {tiles.map(({ label, count, last }) => <StatTile key={label} label={label} detail={`${beforeName}: ${last.toLocaleString("en-US")}`}>{count.toLocaleString("en-US")}</StatTile>)}
          {profit.status !== "hidden" && <ProfitTile state={profit} beforeName={beforeName} />}
        </StatGrid>
        <SourceNote>A valuation counts on the day it was last approved, and its presentation with it. A presentation without an approved valuation counts on the day it was started on the listing. A listing is won on the day the agreement was signed.{leftOutText(month)}{profit.status !== "hidden" && ` Agency profit counts deals by closing date, minus the costs put down to agents. ${ESTIMATE_NOTE}`} Only owners see this.</SourceNote>
      </div>
    </Card>
  );
}
