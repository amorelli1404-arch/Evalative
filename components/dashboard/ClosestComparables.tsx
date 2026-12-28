"use client";

/**
 * components/dashboard/ClosestComparables.tsx
 *
 * The three real listings nearest a synced property, on the Overview, with
 * the way to the full table and map. Render it for a synced property only:
 * sample listings belong in the Valuation section, where they are labelled.
 */

import { nearestFirst, rowsFromComparableSales } from "../../lib/comparableRows";
import { Card } from "./cards";
import ListingRow, { figuresFromRow } from "./ListingRow";
import LookupLine from "./LookupLine";
import type { TabKey } from "./PremiumDashboard";
import SourcedContent from "./SourcedContent";
import { Skeleton } from "./states";
import { COLORS, TYPE } from "./theme";
import { TextAction } from "./ui";
import { useMarketDataSource } from "./usePropertyData";

const ROWS_SHOWN = 3;

export default function ClosestComparables({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const market = useMarketDataSource();
  const total = market.source === "live" ? market.data?.comparables.length ?? 0 : 0;
  return (
    <Card
      titleId="closest-comparables-title"
      title="The closest comparables"
      description="What sellers nearby are asking. No sold prices are available."
      action={total > 0 ? <TextAction onClick={() => onNavigate("valuation")} className="no-print">{total > ROWS_SHOWN ? `See all ${total}` : "See them on the map"}</TextAction> : undefined}
    >
      {market.isLoading ? <Skeleton label="Loading comparables" variant="rows" rows={ROWS_SHOWN} /> : (
        <SourcedContent sourced={market} subject="comparables">
          {(data, isDemo) => {
            if (isDemo) return null;
            const rows = nearestFirst(rowsFromComparableSales(data.comparables)).slice(0, ROWS_SHOWN);
            if (rows.length === 0) return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No comparable listings were returned for this address.</p>;
            return (
              <>
                <ul>
                  {rows.map((row) => (
                    <li key={row.id} className="flex py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}><ListingRow listing={figuresFromRow(row)} hasMark={false} /></li>
                  ))}
                </ul>
                <LookupLine className="mt-2" source="RentCast comparable listings" asOf={data.current_avm_as_of} limitation="Asking prices, not confirmed sale prices" />
              </>
            );
          }}
        </SourcedContent>
      )}
    </Card>
  );
}
