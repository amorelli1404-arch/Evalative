"use client";

/**
 * components/dashboard/SellingSpeed.tsx
 *
 * How long each comparable listing has been for sale: one dot per listing
 * along a days axis, with the median and the fast and slow marks the market
 * reading uses. Only listings that report their days on market are drawn.
 */

import type { ComparableSale } from "../../lib/api/client";
import { MARKET_RULES } from "../../lib/marketInterpretation";
import { summarizeSellingSpeed } from "../../lib/sellingSpeed";
import { Card, StatGrid, StatTile } from "./cards";
import LookupLine from "./LookupLine";
import DistributionChart, { type DistributionMarker } from "./charts/DistributionChart";
import { COLORS, TYPE } from "./theme";
import { SourceNote, formatCurrency } from "./ui";

const CARD = { titleId: "selling-speed-title", title: "Days on market of the comparables", className: "h-full" } as const;

const formatDays = (value: number) => `${Math.round(value)} day${Math.round(value) === 1 ? "" : "s"}`;

interface SellingSpeedProps {
  comparables: ComparableSale[];
  /** The median the sync reported, so this chart and the statistic above it cannot disagree. */
  medianDaysOnMarket: number | null;
  /** The day the listings were looked up. */
  asOf: string | null;
  isDemo?: boolean;
}

export default function SellingSpeed({ comparables, medianDaysOnMarket, asOf, isDemo = false }: SellingSpeedProps) {
  const summary = summarizeSellingSpeed(comparables.map((c) => c.days_on_market), MARKET_RULES);

  if (!summary) {
    return (
      <Card {...CARD}>
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          None of the comparable listings report how long they have been for sale, so there is nothing to chart.
        </p>
      </Card>
    );
  }

  const dots = comparables
    .map((c, i) => ({ comparable: c, id: `dom-${i}` }))
    .filter((entry): entry is { comparable: ComparableSale & { days_on_market: number }; id: string } => entry.comparable.days_on_market !== null && entry.comparable.days_on_market >= 0)
    .map(({ comparable, id }) => ({
      id,
      label: comparable.formatted_address,
      detail: comparable.listing_price !== null ? `Listed at ${formatCurrency(comparable.listing_price)}` : "Listing price not reported",
      value: comparable.days_on_market,
    }));

  const markers: DistributionMarker[] = [
    { key: "fast", label: "Quick", value: MARKET_RULES.fastSaleDays, color: COLORS.inkMuted, dashed: true },
    { key: "slow", label: "Slow", value: MARKET_RULES.slowSaleDays, color: COLORS.inkMuted, dashed: true },
    ...(medianDaysOnMarket !== null ? [{ key: "median", label: "Median", value: medianDaysOnMarket, color: COLORS.accent }] : []),
  ];

  const groups = [
    { label: `${MARKET_RULES.fastSaleDays} days or fewer`, count: summary.fastCount },
    { label: `${MARKET_RULES.fastSaleDays + 1} to ${MARKET_RULES.slowSaleDays - 1} days`, count: summary.betweenCount },
    { label: `${MARKET_RULES.slowSaleDays} days or more`, count: summary.slowCount },
  ];

  return (
    <Card {...CARD}>
      <StatGrid label="Listings by time on the market" minWidth={92} className="mb-4">
        {groups.map((group) => <StatTile key={group.label} label={group.label} detail={group.count === 1 ? "listing" : "listings"}>{group.count}</StatTile>)}
      </StatGrid>
      <DistributionChart dots={dots} markers={markers} metric="Days on the market" axisCaption="Time listed so far, days" isDemo={isDemo} formatValue={formatDays} formatTick={(value) => `${Math.round(value)}`} tickStep={1} />
      <div className="mt-2">
        <SourceNote>
          One dot per {isDemo ? "demo" : "RentCast"} comparable listing that reports its days on market: {summary.count} listing{summary.count === 1 ? "" : "s"}, from{" "}
          {formatDays(summary.shortest)} to {formatDays(summary.longest)}. This is time listed so far, not time taken to sell. The {MARKET_RULES.fastSaleDays} and{" "}
          {MARKET_RULES.slowSaleDays} day marks are the ones the market reading uses. Hover or tab to a dot for its details.
        </SourceNote>
        <LookupLine source="RentCast comparable listings" asOf={asOf} isDemo={isDemo} />
      </div>
    </Card>
  );
}
