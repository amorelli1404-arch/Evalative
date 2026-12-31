"use client";

/**
 * components/dashboard/performance/PeriodFigures.tsx
 *
 * One period beside the one before it: what was valued, won, sold and ended,
 * how many valued homes were signed, and the time and price of what sold.
 */

import { ENDINGS_SINCE, SIGNED_WITHIN_DAYS, shareOf, soldShare, type Figure, type Measured, type PeriodResults, type ValuedHomes } from "../../../lib/agencyResults";
import { MIN_SAMPLE } from "../../../lib/marketRecords";
import type { Period } from "../../../lib/profit/periods";
import { Card, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import { FigureButton } from "../profit/parts";
import { SourceNote } from "../ui";
import { WithRecords, type OpenFigure, type RecordLinks } from "./BehindRecords";
import { countText, medianText, notCounted, sampleText, shareText, some, type Unit } from "./performanceText";

export interface PeriodPair {
  period: Period;
  previous: Period;
  now: PeriodResults;
  before: PeriodResults;
}

type Lines = readonly (string | false)[];
const Detail = ({ lines }: { lines: Lines }) => <>{lines.filter((line) => line !== false && line !== "").map((line) => <span key={String(line)} className="block">{line}</span>)}</>;

interface TileProps {
  label: string;
  dayLabel: string;
  text: string;
  figure: Figure;
  period: Period;
  lines: Lines;
  open: OpenFigure;
  unit?: Unit;
  valueLabel?: string;
}

/** A figure that opens its records. */
function Tile({ label, dayLabel, text, figure, period, lines, open, unit, valueLabel }: TileProps) {
  return (
    <StatTile label={label} detail={<Detail lines={[...lines, notCounted(figure.leftOut.length)]} />}>
      <FigureButton label={`${label}, ${period.title}: ${text}. Show what is behind it`} onOpen={() => open({ title: `${label}, ${period.title}`, dayLabel, figure, unit, valueLabel })}>{text}</FigureButton>
    </StatTile>
  );
}

function soldText(results: PeriodResults, period: Period): string {
  const { finished, percent } = soldShare(results, period);
  if (finished === 0) return "None finished";
  const counts = `${countText(results.sold.counted.length)} of ${countText(finished)}`;
  return percent === null ? counts : `${counts}, ${shareText(percent)}`;
}

function SoldTile({ pair: { period, previous, now, before }, open }: { pair: PeriodPair; open: OpenFigure }) {
  const { finished, isRecorded } = soldShare(now, period);
  // The two halves say which was which.
  const figure: Figure = {
    counted: [...now.sold.counted.map((one) => ({ ...one, note: "Sold" })), ...now.ended.counted.map((one) => ({ ...one, note: `Ended without a sale${one.note ? `: ${one.note.toLowerCase()}` : ""}` }))],
    leftOut: [...now.sold.leftOut, ...now.ended.leftOut],
  };
  const why = !isRecorded ? `No percentage: endings are recorded since ${dayText(ENDINGS_SINCE)}` : finished > 0 && finished < MIN_SAMPLE && `A percentage needs ${MIN_SAMPLE} finished listings`;
  return <Tile label="Sold of finished" dayLabel="Closed or ended" text={soldText(now, period)} figure={figure} period={period} open={open} lines={[`${previous.title}: ${soldText(before, previous)}`, why]} />;
}

function Counts({ pair, open }: { pair: PeriodPair; open: OpenFigure }) {
  const { period, previous, now, before } = pair;
  const tiles: { key: "approved" | "won" | "sold" | "ended"; label: string; dayLabel: string }[] = [
    { key: "approved", label: "Valuations approved", dayLabel: "First approved" },
    { key: "won", label: "Listings won", dayLabel: "Agreement signed" },
    { key: "sold", label: "Listings sold", dayLabel: "Closed" },
    { key: "ended", label: "Ended without a sale", dayLabel: "Ended" },
  ];
  return (
    <Card headingLevel={3} titleId="performance-counts" title="Valuations and listings" description="Listing side only. The deals under Agent profit also hold homes your buyers bought, so the two counts can differ.">
      <div className="flex flex-col gap-4">
        <StatGrid label={`Valuations and listings, ${period.title}`}>
          {tiles.map(({ key, label, dayLabel }) => <Tile key={key} label={label} dayLabel={dayLabel} text={countText(now[key].counted.length)} figure={now[key]} period={period} open={open} lines={[`${previous.title}: ${countText(before[key].counted.length)}`]} />)}
          <SoldTile pair={pair} open={open} />
        </StatGrid>
        <SourceNote>A valuation counts on the day it was first approved, a listing won on the day the agreement was signed, one sold on its closing day and one that ended on the day it ended. A listing that was not won is not counted as ended. Listings that were removed are not counted. How a listing ended is recorded since {dayText(ENDINGS_SINCE)}.</SourceNote>
      </div>
    </Card>
  );
}

const outOf = (count: number, total: number): string => {
  const percent = shareOf(count, total);
  return `${countText(count)} of ${countText(total)}${percent === null ? "" : `, ${shareText(percent)}`}`;
};
const signedText = ({ signed, counted }: ValuedHomes): string => (counted.length === 0 ? "No homes" : outOf(signed, counted.length));
const withinText = ({ counted, within: { signed, homes } }: ValuedHomes): string => (counted.length === 0 ? "No homes" : homes === 0 ? "Too early" : outOf(signed, homes));

function Conversion({ pair: { period, previous, now, before }, open }: { pair: PeriodPair; open: OpenFigure }) {
  const { valued } = now;
  const { homes } = valued.within;
  return (
    <Card headingLevel={3} titleId="performance-conversion" title="From valuation to listing" description="Homes valued for the first time in the period, each once per client, and how many were signed afterwards.">
      <div className="flex flex-col gap-4">
        <StatGrid label={`From valuation to listing, ${period.title}`}>
          <Tile label="Signed later" dayLabel="First valued" text={signedText(valued)} figure={valued} period={period} open={open} lines={[`${previous.title}: ${signedText(before.valued)}`, valued.counted.length > 0 && `${countText(valued.notWon)} not won, ${countText(valued.open)} not signed yet`]} />
          <Tile label={`Signed within ${SIGNED_WITHIN_DAYS} days`} dayLabel="First valued" text={withinText(valued)} figure={{ counted: valued.within.counted, leftOut: [] }} period={period} open={open} lines={[`${previous.title}: ${withinText(before.valued)}`, valued.counted.length > 0 && (homes === 0 ? `No home was valued ${SIGNED_WITHIN_DAYS} days ago or longer` : `Of the homes valued at least ${SIGNED_WITHIN_DAYS} days ago`)]} />
        </StatGrid>
        <SourceNote>Compare periods by the homes signed within {SIGNED_WITHIN_DAYS} days: older valuations have had more time. A percentage needs {MIN_SAMPLE} homes. For valuations from before {dayText(ENDINGS_SINCE)} the first approval is the oldest one still on record.</SourceNote>
      </div>
    </Card>
  );
}

function TimeAndPrice({ pair: { period, previous, now, before }, open }: { pair: PeriodPair; open: OpenFigure }) {
  const tiles: { key: "toContract" | "toClosing" | "priceKept"; label: string; unit: Unit; valueLabel: string }[] = [
    { key: "toContract", label: "Listed to under contract", unit: "days", valueLabel: "Days" },
    { key: "toClosing", label: "Listed to closing", unit: "days", valueLabel: "Days" },
    { key: "priceKept", label: "Sold against original price", unit: "percent", valueLabel: "Sold price of original" },
  ];
  const lines = (figure: Measured, last: Measured, unit: Unit): Lines => [sampleText(figure, unit), `${previous.title}: ${medianText(last, unit)}${last.median === null ? "" : ` from ${some(last.counted.length, "listing", "listings")}`}`];
  return (
    <Card headingLevel={3} titleId="performance-time" title="Time and price of your sold listings" description={`Listings that closed in ${period.title}. Each figure is the median.`}>
      <div className="flex flex-col gap-4">
        <StatGrid label={`Time and price, ${period.title}`} minWidth={220}>
          {tiles.map(({ key, label, unit, valueLabel }) => <Tile key={key} label={label} dayLabel="Closed" text={medianText(now[key], unit)} figure={now[key]} period={period} open={open} unit={unit} valueLabel={valueLabel} lines={lines(now[key], before[key], unit)} />)}
        </StatGrid>
        <SourceNote>From the days and prices on your listings. Without a sold price on the listing, the same sale in your imported files is used and named. The original price is the one you entered, or the first in the price history when it reaches back to the day the home was listed. An MLS can count days on market differently.</SourceNote>
      </div>
    </Card>
  );
}

export default function PeriodFigures({ pair, links }: { pair: PeriodPair; links: RecordLinks }) {
  return (
    <>
      <WithRecords links={links}>{(open) => <Counts pair={pair} open={open} />}</WithRecords>
      <WithRecords links={links}>{(open) => <Conversion pair={pair} open={open} />}</WithRecords>
      <WithRecords links={links}>{(open) => <TimeAndPrice pair={pair} open={open} />}</WithRecords>
    </>
  );
}
