/** The nearest similar listings as a plain list, beside the map they are drawn on. */

import type { PropertyMarketData } from "../../../../lib/api/client";
import { describeListing, nearestFirst, rowsFromComparableSales } from "../../../../lib/comparableRows";
import { COLORS, TYPE } from "../../theme";
import { formatCurrency } from "../../ui";

const SHOWN = 4;

export default function NearbyList({ comparables }: { comparables: PropertyMarketData["comparables"] }) {
  const rows = nearestFirst(rowsFromComparableSales(comparables)).slice(0, SHOWN);
  if (rows.length === 0) return <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>No similar listings were returned for this address.</p>;
  // "Nearest" is only true when every listing came with its distance.
  const isRanked = comparables.every((comparable) => comparable.distance_miles !== null);
  return (
    <div className="ws-fade mt-2">
      <ul>
        {rows.map((row, index) => (
          <li key={row.id} className="py-2.5" style={{ borderTop: index === 0 ? undefined : `1px solid ${COLORS.lineStrong}` }}>
            <span className="flex flex-wrap items-baseline justify-between gap-x-3" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>
              <span className="min-w-0">{row.address}</span>
              <span style={{ ...TYPE.figure }}>{row.askingPrice === null ? "Price not reported" : formatCurrency(row.askingPrice)}</span>
            </span>
            <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{describeListing(row)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {comparables.length > rows.length ? `${isRanked ? "The nearest " : ""}${rows.length} of ${comparables.length}${isRanked ? "" : " similar listings"}. ` : ""}Asking prices, not confirmed sale prices.
      </p>
    </div>
  );
}
