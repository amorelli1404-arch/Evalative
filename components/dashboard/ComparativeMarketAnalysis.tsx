"use client";

import { useMemo, useState } from "react";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { recalculateEstimateFromComps, type CompProperty } from "../../lib/premiumTypes";
import type { ComparableSale } from "../../lib/api/client";

type Props = {
  comparables: ComparableSale[];
  // This property's real synced square footage (routes/properties.py's
  // living_area_sqft) -- null until the first sync completes. No
  // fallback/default here: recalculating "estimated value from comps"
  // using a generic assumed sqft for a property it doesn't actually match
  // would misstate the result, so that calculator is disabled with an
  // honest message instead when this is null.
  subjectSqft: number | null;
};

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

// RentCast's comparables[] entries carry a LISTED price, not a confirmed
// sale price (see services/rentcast_client.py's NormalizedComparable
// docstring on the backend) -- comps missing that field, or square
// footage (needed for the $/sqft recalculation below), are dropped rather
// than rendered with a fabricated placeholder number.
function toCompProperty(comp: ComparableSale, index: number): CompProperty | null {
  if (comp.listing_price === null || comp.square_footage === null) return null;
  return {
    id: `${comp.formatted_address}-${index}`,
    addressLabel: comp.formatted_address,
    salePrice: comp.listing_price,
    sqft: comp.square_footage,
    daysOnMarket: comp.days_on_market ?? 0,
    distanceMiles: comp.distance_miles ?? 0,
    saleDate: comp.listed_date ?? "",
    included: true,
  };
}

export default function ComparativeMarketAnalysis({ comparables, subjectSqft }: Props) {
  const usableComps = useMemo(
    () => comparables.map(toCompProperty).filter((c): c is CompProperty => c !== null),
    [comparables],
  );
  const [comps, setComps] = useState<CompProperty[]>(usableComps);

  const estimatedValue = useMemo(
    () => (subjectSqft !== null ? recalculateEstimateFromComps(comps, subjectSqft) : null),
    [comps, subjectSqft],
  );
  const includedCount = comps.filter((c) => c.included).length;

  const toggleComp = (id: string) => {
    setComps((prev) => prev.map((c) => (c.id === id ? { ...c, included: !c.included } : c)));
  };

  return (
    <div className="flex flex-col gap-10">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
            Comparable listings
          </h3>
          {comps.length > 0 && (
            <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {includedCount} of {comps.length} included
            </div>
          )}
        </div>

        {comps.length === 0 ? (
          <div className="rounded-sm border p-5" style={{ borderColor: COLORS.hairline }}>
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              No comparable listings with usable price and square footage data were found near this property yet.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-sm border overflow-hidden mb-4" style={{ borderColor: COLORS.hairline }}>
              <table className="w-full text-left">
                <thead>
                  <tr style={{ backgroundColor: COLORS.hairline }}>
                    <th className="px-3 py-2 w-10" />
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Location</th>
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>List Price</th>
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Sq Ft</th>
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>$/Sq Ft</th>
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Days on Market</th>
                    <th className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Distance</th>
                  </tr>
                </thead>
                <tbody>
                  {comps.map((comp) => (
                    <tr
                      key={comp.id}
                      style={{
                        borderTop: `1px solid ${COLORS.hairline}`,
                        opacity: comp.included ? 1 : 0.4,
                      }}
                    >
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={comp.included} onChange={() => toggleComp(comp.id)} aria-label={`Include comp ${comp.addressLabel}`} />
                      </td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{comp.addressLabel}</td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatCurrency(comp.salePrice)}</td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{comp.sqft.toLocaleString()}</td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>${Math.round(comp.salePrice / comp.sqft)}</td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{comp.daysOnMarket}d</td>
                      <td className="px-3 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{comp.distanceMiles} mi</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-sm p-4" style={{ backgroundColor: COLORS.goldSoft }}>
              <span className="text-xs uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Estimated value from included comps
              </span>
              {subjectSqft === null ? (
                <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  This property's square footage hasn't synced yet, so this recalculation isn't available --
                  it needs your property's real size, not a generic assumption.
                </span>
              ) : (
                <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                  {estimatedValue !== null ? formatCurrency(estimatedValue) : "Include at least 1 comp"}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      <div>
        <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Price history
        </h3>
        <div className="rounded-sm border p-5" style={{ borderColor: COLORS.hairline }}>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            A multi-year price trend builds up here as this property is re-evaluated over time. There isn't
            enough history yet to show one.
          </p>
        </div>
      </div>
    </div>
  );
}
