"use client";

/**
 * components/dashboard/ClosestComparables.tsx
 *
 * The three real listings nearest a synced property, on the Overview, with
 * the way to the full table and map. Render it for a synced property only:
 * sample listings belong in the Valuation section, where they are labelled.
 */

import { describeListing, nearestFirst, rowsFromComparableSales } from "../../lib/comparableRows";
import type { TabKey } from "./PremiumDashboard";
import SourcedContent from "./SourcedContent";
import { SourceLine } from "./states";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, TextAction, formatCurrency } from "./ui";
import { useMarketDataSource } from "./usePropertyData";

const ROWS_SHOWN = 3;

export default function ClosestComparables({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const market = useMarketDataSource();
  const total = market.source === "live" ? market.data?.comparables.length ?? 0 : 0;
  return (
    <section aria-labelledby="closest-comparables-title">
      <SectionHeader
        id="closest-comparables-title"
        eyebrow="Nearby listings"
        title="The closest comparables"
        action={total > 0 ? <TextAction onClick={() => onNavigate("valuation")} className="no-print">{total > ROWS_SHOWN ? `See all ${total}` : "See them on the map"}</TextAction> : undefined}
      />
      <SourcedContent sourced={market} subject="comparable listings">
        {(data, isDemo) => {
          if (isDemo) return null;
          const rows = nearestFirst(rowsFromComparableSales(data.comparables)).slice(0, ROWS_SHOWN);
          if (rows.length === 0) return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No comparable listings were returned for this address.</p>;
          return (
            <>
              <ul>
                {rows.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                    <span className="min-w-0 flex-1 basis-56">
                      <span className="block" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{row.address}</span>
                      <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{describeListing(row)}</span>
                    </span>
                    <span className="sm:text-right" style={{ ...TYPE.figure, color: COLORS.ink }}>
                      {row.askingPrice === null ? "Price not reported" : formatCurrency(row.askingPrice)}
                      {row.pricePerSqft !== null && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{formatCurrency(Math.round(row.pricePerSqft))} per sq ft</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <SourceLine className="mt-3" source="RentCast valuation response" limitation="Asking prices, not confirmed sale prices" />
            </>
          );
        }}
      </SourcedContent>
    </section>
  );
}
