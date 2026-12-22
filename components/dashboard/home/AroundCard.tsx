"use client";

/**
 * components/dashboard/home/AroundCard.tsx
 *
 * The open home on the map with the listings its valuation was compared
 * with, and the conditions around it. Only for a synced home whose location
 * is known; nothing is placed on the map by guesswork.
 */

import dynamic from "next/dynamic";
import type { PropertyMarketData } from "../../../lib/api/client";
import { formatAsOf } from "../../../lib/sourceMeta";
import { LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, TextAction, formatEstimate } from "../ui";

const ComparableSalesMap = dynamic(() => import("../ComparableSalesMap"), { ssr: false, loading: () => <div className="p-6"><LoadingState label="Loading the map" /></div> });

function Condition({ label, value, note }: { label: string; value: string; note: string | null }) {
  return (
    <div className="p-4" style={{ backgroundColor: COLORS.raised, borderRadius: "calc(var(--ws-radius) + 3px)" }}>
      <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="mt-1">
        <span className="block" style={{ ...TYPE.stat, color: COLORS.ink }}>{value}</span>
        {note && <span className="block mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{note}</span>}
      </dd>
    </div>
  );
}

function rateNote(rate: PropertyMarketData["mortgage_rate"]): string | null {
  const change = rate.change_30_days_percent;
  if (change !== null && change !== 0) return `${change > 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(2)} points in 30 days`;
  const date = formatAsOf(rate.current_as_of);
  return date ? `As of ${date}` : null;
}

export default function AroundCard({ title, market, onOpenComparables }: { title: string; market: PropertyMarketData; onOpenComparables: () => void }) {
  const { subject_latitude: latitude, subject_longitude: longitude, current_avm_value_low: low, current_avm_value_high: high, mortgage_rate: rate } = market;
  if (latitude === null || longitude === null) return null;
  const days = market.market_velocity.median_days_on_market;
  return (
    <section aria-labelledby="around-title" className="ws-panel p-5 md:p-6">
      <SectionHeader id="around-title" title={`Around ${title}`} action={<TextAction onClick={onOpenComparables}>Compare the listings</TextAction>} className="mb-5" />
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 isolate overflow-hidden" style={{ height: 340, borderRadius: "calc(var(--ws-radius) + 3px)", border: `1px solid ${COLORS.hairline}` }}>
          <ComparableSalesMap subjectLatitude={latitude} subjectLongitude={longitude} saleComparables={market.comparables} rentalComparables={[]} height="100%" subjectLabel={title} />
        </div>
        <dl className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3 content-between">
          {low !== null && high !== null && <Condition label="Likely value range" value={`${formatEstimate(low)} to ${formatEstimate(high)}`} note="From the automated valuation" />}
          {rate.current_rate_percent !== null && <Condition label="30-year mortgage rate" value={`${rate.current_rate_percent.toFixed(2)}%`} note={rateNote(rate)} />}
          {days !== null && <Condition label="Typical time to sell" value={`${Math.round(days)} days`} note={`Median of ${market.comparables.length} comparable listings`} />}
        </dl>
      </div>
    </section>
  );
}
