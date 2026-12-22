"use client";

import { COLORS } from "./theme";
import type { InventoryLevel, MarketVelocity } from "../../lib/premiumTypes";
import { SAMPLE_NEIGHBORHOOD, SAMPLE_VELOCITY } from "../../lib/sampleData";
import { Eyebrow, Figure, Meter, SectionTitle, Stat, Stats, ViewHeader } from "./ui";

const INVENTORY_LABEL: Record<InventoryLevel, { label: string; color: string }> = {
  low: { label: "Low", color: COLORS.moss },
  medium: { label: "Medium", color: COLORS.ochre },
  high: { label: "High", color: COLORS.clay },
};

const TREND: Record<MarketVelocity["daysOnMarketTrend"], { label: string; arrow: string; color: string }> = {
  falling: { label: "Falling", arrow: "↓", color: COLORS.moss },
  rising: { label: "Rising", arrow: "↑", color: COLORS.clay },
  stable: { label: "Stable", arrow: "→", color: COLORS.inkMuted },
};

function Score({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="ws-stat">
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <Figure size="md">
        {value}
        <span className="ml-1.5 align-baseline text-sm font-normal" style={{ fontFamily: "var(--font-montserrat)", color: COLORS.inkMuted }}>of {max}</span>
      </Figure>
      <div className="mt-3">
        <Meter percent={(value / max) * 100} thin color={COLORS.ink} />
      </div>
    </div>
  );
}

export default function NeighborhoodAnalytics() {
  const trend = TREND[SAMPLE_VELOCITY.daysOnMarketTrend];
  const inventory = INVENTORY_LABEL[SAMPLE_VELOCITY.inventoryLevel];

  return (
    <div className="flex flex-col gap-12">
      <ViewHeader title="What is the neighborhood like, and how fast does it sell?" />

      <section>
        <SectionTitle className="mb-1">Neighborhood drivers</SectionTitle>
        <Stats across={4}>
          <Score label="Walk Score" value={SAMPLE_NEIGHBORHOOD.walkScore} max={100} />
          <Score label="Transit Score" value={SAMPLE_NEIGHBORHOOD.transitScore} max={100} />
          <Score label="School rating" value={SAMPLE_NEIGHBORHOOD.schoolRating} max={10} />
          <Stat label="Zoning" value={SAMPLE_NEIGHBORHOOD.zoning} />
        </Stats>
      </section>

      <section>
        <SectionTitle className="mb-1">Market momentum</SectionTitle>
        <Stats>
          <Stat
            label="Median days on market"
            value={`${SAMPLE_VELOCITY.medianDaysOnMarket} days`}
            note={
              <span style={{ color: trend.color }}>
                <span aria-hidden="true">{trend.arrow}</span> {trend.label}
              </span>
            }
          />
          <Stat label="Inventory level" value={inventory.label} color={inventory.color} />
          <Stat label="Listings with price cuts" value={`${SAMPLE_VELOCITY.priceCutsPercent}%`} />
        </Stats>
      </section>
    </div>
  );
}
