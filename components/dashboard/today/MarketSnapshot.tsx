"use client";

/**
 * components/dashboard/today/MarketSnapshot.tsx
 *
 * What changed in the chosen area, from the agency's own market records
 * (lib/marketSnapshot.ts): the medians and the number of sales, each beside
 * the equally long period before where both have enough sales.
 */

import { MARKET_PERIODS, MIN_SAMPLE, type MarketFigure, type MarketPeriod } from "../../../lib/marketRecords";
import { daysChangeText, percentChangeText, type MarketSnapshot as Snapshot } from "../../../lib/marketSnapshot";
import { Card, StatGrid, StatTile } from "../cards";
import { dayText, daysText } from "../listings/listingText";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { SourceNote, TextAction, formatCurrency } from "../ui";

const PERIOD_TABS = MARKET_PERIODS.map((months) => ({ key: String(months), label: `${months} months` }));
const saleCount = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "sale" : "sales"}`;
const direction = (difference: number): string => (difference > 0 ? "Up" : "Down");

function Median({ label, figure, format, change, missing }: { label: string; figure: MarketFigure; format: (value: number) => string; change: string | null; missing: string }) {
  if (figure.value === null) {
    return (
      <StatTile label={label} detail={`${saleCount(figure.count)}${missing}. It takes ${MIN_SAMPLE} to show a median.`}>
        <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>Too few sales</span>
      </StatTile>
    );
  }
  return (
    <StatTile label={label} detail={<><Change text={change} />{`From ${saleCount(figure.count)}${missing}`}</>}>{format(figure.value)}</StatTile>
  );
}

const Change = ({ text }: { text: string | null }) => (text === null ? null : <span className="block" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{text}</span>);

/** What the figures are compared with, or why they are not. */
function comparisonText({ price, sales, beforeFrom, beforeTo }: Snapshot): string {
  const period = `${dayText(beforeFrom)} to ${dayText(beforeTo)}`;
  if (price.now.value === null) return "";
  if (price.before.value === null) return `Not compared with ${period}: your files have ${saleCount(sales.before)} then, and it takes ${MIN_SAMPLE}.`;
  return `Compared with ${period}, ${saleCount(sales.before)}.${sales.difference === null ? " The number of sales is not compared, because your files may not cover all of both periods." : ""}`;
}

interface MarketSnapshotProps {
  snapshot: Snapshot;
  isSample: boolean;
  onPeriod: (months: MarketPeriod) => void;
  onOpenMarket: () => void;
}

export default function MarketSnapshot({ snapshot, isSample, onPeriod, onOpenMarket }: MarketSnapshotProps) {
  const { area, months, from, to, price, pricePerSqft, days, sales, sources, importedOn } = snapshot;
  const source = [
    sources.length > 0 ? `Source: ${sources.join(", ")}.` : "",
    importedOn === null ? "" : `Last file imported ${dayText(importedOn)}.`,
    "These are the sales in your files, which may not be every sale in the area.",
  ].filter(Boolean).join(" ");
  const salesChange = sales.difference === null ? null : sales.difference === 0 ? `No change from ${sales.before}` : `${direction(sales.difference)} ${Math.abs(sales.difference)} from ${sales.before}`;
  return (
    <Card headingLevel={2} titleId="market-title" title={`${area} market`} tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={onOpenMarket}>Open Market</TextAction>}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p style={{ ...TYPE.body, color: COLORS.ink }}>Homes sold {dayText(from)} to {dayText(to)}</p>
          <div className="no-print"><SlidingTabs label="Sold in the last" options={PERIOD_TABS} active={String(months)} onChange={(key) => onPeriod(Number(key) as MarketPeriod)} /></div>
        </div>
        <StatGrid label={`Homes sold in ${area}`} isPaired>
          <Median label="Median sold price" figure={price.now} format={formatCurrency} change={percentChangeText(price, formatCurrency)} missing="" />
          <Median label="Median price per sq ft" figure={pricePerSqft.now} format={formatCurrency} change={percentChangeText(pricePerSqft, formatCurrency)} missing=" with a size" />
          <Median label="Median days on market" figure={days.now} format={daysText} change={daysChangeText(days)} missing=" with days recorded" />
          <StatTile label="Number of sales" detail={<Change text={salesChange} />}>{sales.now.toLocaleString("en-US")}</StatTile>
        </StatGrid>
        <SourceNote>{[comparisonText(snapshot), source].filter(Boolean).join(" ")}</SourceNote>
      </div>
    </Card>
  );
}
