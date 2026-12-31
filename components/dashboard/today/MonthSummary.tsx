"use client";

/** components/dashboard/today/MonthSummary.tsx: the agency's month in three counts, each opening its records, and what it made (lib/agencyMonth.ts). Only an owner sees it. */

import { useMemo } from "react";
import { agencyMonth, type AgencyMonth } from "../../../lib/agencyMonth";
import { recordOfListing, recordOfValuation, type CountedRecord } from "../../../lib/agencyResults";
import type { Listing } from "../../../lib/listings";
import { ESTIMATE_NOTE } from "../../../lib/profit/types";
import { firstApproval, type Valuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card, StatGrid, StatTile } from "../cards";
import { WithRecords, type RecordLinks } from "../performance/BehindRecords";
import { FigureButton } from "../profit/parts";
import { monthProfitText, notCountedText } from "../profit/profitText";
import { SourceNote, TextAction } from "../ui";
import { useMonthProfit, type MonthProfitState } from "./useMonthProfit";
import type { TodayActions } from "./useTodayActions";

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

/** The records behind each count, with where they lead. */
function useMonthRecords({ records }: AgencyMonth, actions: MonthSummaryProps["actions"]) {
  const { clients } = useAgency();
  const { recordOf } = useAgencyProperties();
  const ofListing = (listing: Listing, on: string | null, note?: string): CountedRecord => ({ record: recordOfListing(listing, recordOf(listing.propertyId)), on, note });
  const approved = records.approved.map((valuation): CountedRecord => ({ record: recordOfValuation(valuation), on: firstApproval(valuation) }));
  const links: RecordLinks = {
    openRecord: ({ kind, id }) => (kind === "listing" ? actions?.openListing(id) : actions?.openValuation(id)),
    openClient: (id) => actions?.openClient(id),
    clientName: (id) => clients.find((client) => client.id === id)?.name ?? null,
  };
  return {
    links, approved,
    presentations: [...approved.map((one) => ({ ...one, note: "Made with its approved valuation" })), ...records.startedOnListing.map((listing) => ofListing(listing, listing.presentationOn, "Started on the listing"))],
    won: records.won.map((listing) => ofListing(listing, listing.signedOn)),
  };
}

interface MonthSummaryProps {
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  today: string;
  isSample: boolean;
  onOpenProfit: () => void;
  /** With it, each count opens the records behind it. */
  actions?: Pick<TodayActions, "openListing" | "openValuation" | "openClient">;
  /** Opens the page with every figure of the month, the quarter and the periods before. */
  onOpenPerformance?: () => void;
}

export default function MonthSummary({ listings, valuations, today, isSample, onOpenProfit, actions, onOpenPerformance }: MonthSummaryProps) {
  const profit = useMonthProfit(today);
  const month = useMemo(() => agencyMonth(listings, valuations, today), [listings, valuations, today]);
  const { now, before, beforeName } = month;
  const { links, approved, presentations, won } = useMonthRecords(month, actions);
  const tiles = [
    { label: "Valuations approved", count: now.approved, last: before.approved, dayLabel: "First approved", records: approved },
    { label: "Presentations created", count: now.presentations, last: before.presentations, dayLabel: "Created", records: presentations },
    { label: "Listings won", count: now.won, last: before.won, dayLabel: "Agreement signed", records: won },
  ];
  const title = `Your agency in ${month.title}, so far`;
  const hasProfit = profit.status !== "hidden";
  return (
    <WithRecords links={links}>
      {(open) => (
        <Card
          headingLevel={2} titleId="month-title" title={title} tag={isSample ? "Sample data" : undefined}
          action={(hasProfit || onOpenPerformance !== undefined) && (
            <span className="no-print flex flex-wrap gap-x-5">
              {onOpenPerformance !== undefined && <TextAction className="min-h-[44px]" onClick={onOpenPerformance}>Agency performance</TextAction>}
              {hasProfit && <TextAction className="min-h-[44px]" onClick={onOpenProfit}>Agent profit</TextAction>}
            </span>
          )}
        >
          <div className="flex flex-col gap-4">
            <StatGrid isPaired={hasProfit} label={title}>
              {tiles.map(({ label, count, last, dayLabel, records }) => {
                const text = count.toLocaleString("en-US");
                const isOpenable = actions !== undefined && count > 0;
                return (
                  <StatTile key={label} label={label} detail={`${beforeName}: ${last.toLocaleString("en-US")}`}>
                    {isOpenable ? <FigureButton label={`${label}, ${month.title}: ${text}. Show what is behind it`} onOpen={() => open({ title: `${label}, ${month.title}`, dayLabel, figure: { counted: records, leftOut: [] } })}>{text}</FigureButton> : text}
                  </StatTile>
                );
              })}
              {hasProfit && <ProfitTile state={profit} beforeName={beforeName} />}
            </StatGrid>
            <SourceNote>A valuation counts on the day it was first approved, and its presentation with it. A presentation without an approved valuation counts on the day it was started on the listing. A listing is won on the day the agreement was signed.{leftOutText(month)}{hasProfit && ` Agency profit counts deals by closing date, minus the costs put down to agents. ${ESTIMATE_NOTE}`} Only owners see this.</SourceNote>
          </div>
        </Card>
      )}
    </WithRecords>
  );
}
