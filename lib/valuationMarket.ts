/**
 * lib/valuationMarket.ts
 *
 * The market around a valued home, for its listing presentation: what the
 * agency's own imported sales say about the area, then what was looked up
 * around the property. Every figure has its dates and the number of sales
 * behind it, and too few sales give no figure at all.
 */

import { emptySection, money, widerMarket, type PresentationMarket, type PresentationSection } from "./listingPresentation";
import { MIN_SAMPLE, areasOf, areasOfProperty, sampleText, type MarketFigure, type MarketPeriod, type MarketRecord } from "./marketRecords";
import { daysChangeText, marketSnapshot, percentChangeText, type MarketSnapshot } from "./marketSnapshot";
import { formatAsOf } from "./sourceMeta";

/** In months, the one tried first in front. */
const PERIODS: readonly MarketPeriod[] = [6, 12];

type Row = PresentationSection["rows"][number];

export interface ValuationMarket {
  section: PresentationSection;
  sources: string[];
}

export interface ValuationMarketInput {
  number: number;
  property: { address: string; locality: string };
  records: readonly MarketRecord[];
  /** What was looked up around the property, and who published it. */
  lookedUp: PresentationMarket;
  lookupSource: string | null;
  /** YYYY-MM-DD */
  today: string;
}

const daysText = (days: number): string => `${days.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${days === 1 ? "day" : "days"}`;

/** The closest area with enough sales for a median, over the shorter period where that has enough of them. */
function ownMarket({ records, property, today }: ValuationMarketInput): MarketSnapshot | null {
  const areas = areasOfProperty({ title: property.address, locality: property.locality }, areasOf(records));
  return areas.flatMap((area) => PERIODS.map((months) => marketSnapshot(records, area, months, today))).find(({ price }) => price.now.value !== null) ?? null;
}

function medianRow(label: string, figure: MarketFigure, format: (value: number) => string, change: string | null): Row[] {
  if (figure.value === null) return [];
  return [{ label, value: format(figure.value), note: [change, sampleText(figure)].filter(Boolean).map((part) => `${part}.`).join(" ") }];
}

export function ownRows({ area, months, price, pricePerSqft, days }: MarketSnapshot): Row[] {
  const before = ` in the ${months} months before`;
  const since = (change: string | null): string | null => (change === null ? null : `${change}${before}`);
  return [
    ...medianRow(`Median sold price in ${area}, last ${months} months`, price.now, money, since(percentChangeText(price, money))),
    ...medianRow("Median price per sq ft", pricePerSqft.now, money, since(percentChangeText(pricePerSqft, money))),
    ...medianRow("Median days on market, homes that sold", days.now, daysText, since(daysChangeText(days))),
  ];
}

export function ownSources({ area, sources, importedOn }: MarketSnapshot): string[] {
  const from = sources.length === 0 ? "imported by your agent, source not named" : `${sources.join(", ")}, imported by your agent`;
  return [`Sales in ${area}: ${from}${importedOn === null ? "" : `, last on ${formatAsOf(importedOn) ?? importedOn}`}. They may not be every sale in the area.`];
}

export function valuationMarket(input: ValuationMarketInput): ValuationMarket {
  const own = ownMarket(input);
  const wider = widerMarket(input.lookedUp, input.lookupSource);
  const rows = [...(own === null ? [] : ownRows(own)), ...wider.flatMap((part) => part.rows)];
  return {
    section: {
      ...emptySection(input.number, "Market summary"),
      lines: rows.length === 0 ? ["There are too few recent sales on file for this area to summarize the market."] : [],
      rows,
      notes: own === null ? [] : ["A median is the middle one: half of the sales are above it and half below."],
      screenNote: own === null ? `Import at least ${MIN_SAMPLE} recent sales in this area under Market, and their medians are shown here.` : null,
    },
    sources: [...(own === null ? [] : ownSources(own)), ...wider.flatMap(({ sources }) => sources).map((source) => (source.endsWith(".") ? source : `${source}.`))],
  };
}
