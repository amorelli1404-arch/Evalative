"use client";

/**
 * components/dashboard/PropertyValuation.tsx
 *
 * Task 2's dedicated valuation section: estimated value, low/high range,
 * confidence score, comparable sales and the subject property's own
 * characteristics -- all read straight from GET /properties/{id} and
 * GET /properties/{id}/market-data (routes/properties.py), never computed
 * or guessed client-side. Every figure is labeled with its source and
 * as-of date; a field the backend has no data for renders as "not
 * available," never a fabricated placeholder.
 */

import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import type { ComparableSale, Property, PropertyMarketData } from "../../lib/api/client";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Meter, Panel, SectionTitle, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function formatDate(value: string | null): string {
  if (!value) return "unknown date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function formatPricePerSqft(listingPrice: number | null, squareFootage: number | null): string {
  if (listingPrice === null || squareFootage === null || squareFootage === 0) return "—";
  return `${formatCurrency(Math.round(listingPrice / squareFootage))}/sqft`;
}

function formatSimilarity(correlation: number | null): string {
  if (correlation === null) return "—";
  const pct = correlation <= 1 ? correlation * 100 : correlation;
  return `${Math.round(pct)}%`;
}

function ValueRangeBar({ low, high, value }: { low: number; high: number; value: number }) {
  const span = high - low;
  const position = span > 0 ? ((Math.min(Math.max(value, low), high) - low) / span) * 100 : 50;
  return (
    <div className="mt-2">
      <div className="h-2 rounded-full w-full relative" style={{ backgroundColor: COLORS.hairline }}>
        <div
          className="absolute top-1/2 w-2.5 h-2.5 rounded-full -translate-y-1/2 -translate-x-1/2"
          style={{ left: `${position}%`, backgroundColor: COLORS.gold, border: `2px solid ${COLORS.ink}` }}
        />
      </div>
      <div className="flex justify-between mt-1.5">
        <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
          {formatCurrency(low)}
        </span>
        <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
          {formatCurrency(high)}
        </span>
      </div>
    </div>
  );
}

function CharacteristicsPanel({ property }: { property: Property }) {
  const items: { label: string; value: string }[] = [
    { label: "Bedrooms", value: property.bedrooms !== null ? String(property.bedrooms) : "—" },
    { label: "Bathrooms", value: property.bathrooms !== null ? String(property.bathrooms) : "—" },
    { label: "Year built", value: property.year_built !== null ? String(property.year_built) : "—" },
    { label: "Living area", value: property.living_area_sqft !== null ? `${property.living_area_sqft.toLocaleString("en-US")} sqft` : "—" },
  ];
  return (
    <Panel>
      <Eyebrow className="mb-3">Property characteristics</Eyebrow>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {items.map((item) => (
          <div key={item.label}>
            <span className="block text-[10px] uppercase tracking-wide mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {item.label}
            </span>
            <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
              {item.value}
            </span>
          </div>
        ))}
      </div>
      <p className="text-[11px] mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Synced from public records via RentCast. Fields show "—" when RentCast did not report a value for this
        property, not a guess.
      </p>
    </Panel>
  );
}

function ComparablesTable({ comparables }: { comparables: ComparableSale[] }) {
  if (comparables.length === 0) {
    return (
      <Panel>
        <Eyebrow className="mb-1">Comparable sales</Eyebrow>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          No comparable sales found yet for this property.
        </p>
      </Panel>
    );
  }

  return (
    <Panel padding="p-0">
      <div className="p-5 pb-3">
        <Eyebrow className="mb-0">Comparable sales</Eyebrow>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
          <thead>
            <tr className="border-t" style={{ borderColor: COLORS.hairline }}>
              {["Address", "Sale price", "$/sqft", "Distance", "Sale date", "Similarity"].map((h) => (
                <th
                  key={h}
                  className="text-left px-5 py-2 text-[10px] uppercase tracking-wide"
                  style={{ color: COLORS.inkMuted, fontWeight: 500 }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comparables.map((comp, i) => (
              <tr key={`${comp.formatted_address}-${i}`} className="border-t" style={{ borderColor: COLORS.hairline }}>
                <td className="px-5 py-2.5" style={{ color: COLORS.ink }}>
                  {comp.formatted_address}
                </td>
                <td className="px-5 py-2.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                  {comp.listing_price !== null ? formatCurrency(comp.listing_price) : "—"}
                </td>
                <td className="px-5 py-2.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {formatPricePerSqft(comp.listing_price, comp.square_footage)}
                </td>
                <td className="px-5 py-2.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {comp.distance_miles !== null ? `${comp.distance_miles.toFixed(1)} mi` : "—"}
                </td>
                <td className="px-5 py-2.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {comp.listed_date ? formatDate(comp.listed_date) : "—"}
                </td>
                <td className="px-5 py-2.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {formatSimilarity(comp.correlation)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] px-5 py-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Comparable sales come directly from RentCast's AVM response for this property. Similarity reflects
        RentCast's own correlation score, ordered highest first — nothing here is estimated locally.
      </p>
    </Panel>
  );
}

function ValuationPanels({ property, marketData }: { property: Property; marketData: PropertyMarketData }) {
  const hasValue = marketData.current_avm_value !== null;
  const hasRange = marketData.current_avm_value_low !== null && marketData.current_avm_value_high !== null;

  return (
    <div className="flex flex-col gap-5">
      <Panel tone="gold">
        <Eyebrow className="mb-1">Estimated value</Eyebrow>
        {hasValue ? (
          <span className="text-3xl block mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
            {formatCurrency(marketData.current_avm_value as number)}
          </span>
        ) : (
          <span className="text-sm block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Not available yet.
          </span>
        )}

        {hasValue && (
          <>
            {hasRange ? (
              <>
                <span className="text-xs block mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  Likely range
                </span>
                <ValueRangeBar
                  low={marketData.current_avm_value_low as number}
                  high={marketData.current_avm_value_high as number}
                  value={marketData.current_avm_value as number}
                />
              </>
            ) : (
              <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Valuation range not available for this property.
              </p>
            )}

            <div className="flex items-center gap-3 mt-4">
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Confidence
              </span>
              <div className="flex-1 max-w-[160px]">
                <Meter percent={(marketData.current_avm_confidence ?? 0) * 100} thin />
              </div>
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {marketData.current_avm_confidence !== null ? `${Math.round(marketData.current_avm_confidence * 100)}%` : "—"}
              </span>
            </div>
            <p className="text-[11px] mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              As of {formatDate(marketData.current_avm_as_of)} · modeled from public records and market data using
              an automated valuation model (RentCast) — not an appraisal.
            </p>
          </>
        )}
      </Panel>

      <CharacteristicsPanel property={property} />
      <ComparablesTable comparables={marketData.comparables} />
      <DisclaimerBanner variant="compact" />
    </div>
  );
}

export default function PropertyValuation({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionTitle className="mb-1">Property valuation</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Know what a property is actually worth before you commit — real value, range, comps and characteristics
          for your connected property, with the source and age of every figure.
        </p>
      </div>

      {!connectedProperty.propertyId || !isSynced || !connectedProperty.property || !connectedProperty.marketData ? (
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            Connect and sync a real property first — this section shows real valuation data for your actual
            property, not sample numbers.
          </p>
          <button
            onClick={() => onNavigate("overview")}
            className="mt-3 text-xs underline"
            style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
          >
            Go to the Overview tab to connect a property
          </button>
        </Panel>
      ) : (
        <ValuationPanels property={connectedProperty.property} marketData={connectedProperty.marketData} />
      )}
    </div>
  );
}
