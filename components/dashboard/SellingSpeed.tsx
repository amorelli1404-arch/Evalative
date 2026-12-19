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
import DistributionChart, { type DistributionMarker } from "./charts/DistributionChart";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, formatCurrency } from "./ui";

const formatDays = (value: number) => `${Math.round(value)} day${Math.round(value) === 1 ? "" : "s"}`;

interface SellingSpeedProps {
  comparables: ComparableSale[];
  /** The median the sync reported, so this chart and the statistic above it cannot disagree. */
  medianDaysOnMarket: number | null;
  isDemo?: boolean;
}

export default function SellingSpeed({ comparables, medianDaysOnMarket, isDemo = false }: SellingSpeedProps) {
  const summary = summarizeSellingSpeed(comparables.map((c) => c.days_on_market), MARKET_RULES);

  if (!summary) {
    return (
      <div>
        <Eyebrow>Time on the market</Eyebrow>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          None of the comparable listings report how long they have been for sale, so there is nothing to chart.
        </p>
      </div>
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
    { key: "fast", label: "Quick", value: MARKET_RULES.fastSaleDays, color: COLORS.inkFaint, dashed: true },
    { key: "slow", label: "Slow", value: MARKET_RULES.slowSaleDays, color: COLORS.inkFaint, dashed: true },
    ...(medianDaysOnMarket !== null ? [{ key: "median", label: "Median", value: medianDaysOnMarket, color: COLORS.gold }] : []),
  ];

  const groups = [
    { label: `${MARKET_RULES.fastSaleDays} days or fewer`, count: summary.fastCount },
    { label: `${MARKET_RULES.fastSaleDays + 1}–${MARKET_RULES.slowSaleDays - 1} days`, count: summary.betweenCount },
    { label: `${MARKET_RULES.slowSaleDays} days or more`, count: summary.slowCount },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 mb-6">
        <div>
          <Eyebrow>Time on the market · {summary.count} listing{summary.count === 1 ? "" : "s"}</Eyebrow>
          <h3 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.6rem", lineHeight: 1.15, color: COLORS.ink }}>
            How long nearby homes have been for sale.
          </h3>
        </div>
        <dl className="flex gap-8">
          {groups.map((group) => (
            <div key={group.label}>
              <dd style={{ fontFamily: FONT_FAMILY.display, fontSize: "1.5rem", lineHeight: 1, color: COLORS.ink }}>{group.count}</dd>
              <dt className="mt-1 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{group.label}</dt>
            </div>
          ))}
        </dl>
      </div>
      <DistributionChart dots={dots} markers={markers} metric="Days on the market" axisCaption="Days listed so far" isDemo={isDemo} formatValue={formatDays} formatTick={(value) => `${Math.round(value)}`} />
      <div className="mt-3">
        <SourceNote>
          One dot per {isDemo ? "demo" : "RentCast"} comparable listing that reports its days on market, from {formatDays(summary.shortest)} to {formatDays(summary.longest)}.
          This is time listed so far, not time taken to sell. The {MARKET_RULES.fastSaleDays} and {MARKET_RULES.slowSaleDays} day marks are the ones
          the market reading above uses. Hover or tab to a dot for its details.
        </SourceNote>
      </div>
    </div>
  );
}
