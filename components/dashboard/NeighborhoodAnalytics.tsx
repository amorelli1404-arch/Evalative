"use client";

import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import type { MarketVelocity } from "../../lib/api/client";

const INVENTORY_LABEL: Record<"low" | "medium" | "high", { label: string; color: string }> = {
  low: { label: "Low", color: COLORS.moss },
  medium: { label: "Medium", color: COLORS.ochre },
  high: { label: "High", color: COLORS.clay },
};

type Props = {
  marketVelocity: MarketVelocity;
};

function NotYetAvailableCard({ label }: { label: string }) {
  return (
    <div className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
      <div className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {label}
      </div>
      <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Not yet available
      </div>
    </div>
  );
}

export default function NeighborhoodAnalytics({ marketVelocity }: Props) {
  const { median_days_on_market, comp_count, estimated_inventory_level } = marketVelocity;
  const inventory = estimated_inventory_level ? INVENTORY_LABEL[estimated_inventory_level] : null;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Neighborhood drivers
        </h3>
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Walk Score, transit, school ratings, and zoning require paid third-party data licenses we have not yet
          added -- shown honestly as unavailable rather than guessed.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <NotYetAvailableCard label="Walk Score" />
          <NotYetAvailableCard label="Transit Score" />
          <NotYetAvailableCard label="School Rating" />
          <NotYetAvailableCard label="Zoning" />
        </div>
      </div>

      <div>
        <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Market momentum
        </h3>
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Derived from the {comp_count} comparable listing{comp_count === 1 ? "" : "s"} found near this property.
        </p>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
            <div className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Median days on market
            </div>
            {median_days_on_market !== null ? (
              <div className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                {median_days_on_market}d
              </div>
            ) : (
              <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Not yet available</div>
            )}
          </div>
          <div className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
            <div className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Nearby comp count
            </div>
            {inventory ? (
              <div className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, color: inventory.color }}>
                {inventory.label} <span className="text-sm" style={{ color: COLORS.inkMuted }}>({comp_count})</span>
              </div>
            ) : (
              <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Not yet available</div>
            )}
          </div>
          <NotYetAvailableCard label="Listings with price cuts" />
        </div>
      </div>
    </div>
  );
}
