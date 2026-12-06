"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { calculateMicroMarketSensitivity } from "../../lib/premiumTypes";
import type { MortgageRateSnapshot } from "../../lib/api/client";

type Props = {
  mortgageRate: MortgageRateSnapshot;
};

function RateSparkline({ currentRate, priorRate }: { currentRate: number; priorRate: number | null }) {
  const width = 480;
  const height = 100;
  const padding = 20;

  // Only two real points exist (now, and ~30 days ago, when available) --
  // this draws a straight line between them rather than fabricating an
  // 8-week series the way the old SAMPLE_RATE_HISTORY constant did.
  if (priorRate === null) {
    return (
      <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Building rate history -- check back in a few weeks for a trend line.
      </div>
    );
  }

  const values = [priorRate, currentRate];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;
  const yFor = (v: number) => height - padding - ((v - minVal) / range) * (height - padding * 2);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="30-day rate trend">
      <path d={`M ${padding} ${yFor(priorRate)} L ${width - padding} ${yFor(currentRate)}`} fill="none" stroke={COLORS.gold} strokeWidth="2" />
      <circle cx={padding} cy={yFor(priorRate)} r="2.5" fill={COLORS.gold} />
      <circle cx={width - padding} cy={yFor(currentRate)} r="2.5" fill={COLORS.gold} />
    </svg>
  );
}

export default function MicroMarketSensitivity({ mortgageRate }: Props) {
  const [sensitivityCoefficient, setSensitivityCoefficient] = useState(1.3);
  const currentRate = mortgageRate.current_rate_percent;
  const rateChange30d = mortgageRate.change_30_days_percent;

  const result =
    currentRate !== null
      ? calculateMicroMarketSensitivity(sensitivityCoefficient, currentRate, rateChange30d ?? 0)
      : null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm" style={{ backgroundColor: COLORS.goldSoft, color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.06em" }}>
          Max exclusive
        </span>
      </div>
      <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Micro-Market Sensitivity & Rate Tracking
      </h3>
      <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        How much your specific market moves — up or down — for every 1% change in mortgage rates. Rate data is
        real (Freddie Mac PMMS, synced weekly); the sensitivity coefficient below is a slider you control, not a
        measured number -- we don't yet have enough local data to calculate it automatically.
      </p>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <span className="text-xs uppercase tracking-wide block mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            30-year fixed rate
          </span>
          <div className="rounded-sm border p-4 mb-4" style={{ borderColor: COLORS.hairline }}>
            {currentRate !== null ? (
              <RateSparkline currentRate={currentRate} priorRate={mortgageRate.rate_30_days_ago_percent} />
            ) : (
              <div className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Rate data has not synced yet.
              </div>
            )}
          </div>
          <div className="flex justify-between text-sm mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <span>Current rate</span>
            <span style={{ fontFamily: FONT_FAMILY.mono }}>{currentRate !== null ? `${currentRate}%` : "—"}</span>
          </div>
          <div className="flex justify-between text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <span>30-day change</span>
            <span style={{ fontFamily: FONT_FAMILY.mono, color: (rateChange30d ?? 0) < 0 ? COLORS.moss : COLORS.clay }}>
              {rateChange30d !== null ? `${rateChange30d >= 0 ? "+" : ""}${Math.round(rateChange30d * 100) / 100}%` : "Not yet available"}
            </span>
          </div>
        </div>

        <div>
          <div className="mb-4">
            <div className="flex justify-between mb-1">
              <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Local sensitivity coefficient</span>
              <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{sensitivityCoefficient.toFixed(1)}x</span>
            </div>
            <input
              type="range" min={0.4} max={2.0} step={0.1} value={sensitivityCoefficient}
              onChange={(e) => setSensitivityCoefficient(parseFloat(e.target.value))}
              className="w-full" style={{ accentColor: COLORS.gold }}
            />
          </div>
          <div className="rounded-sm p-5" style={{ backgroundColor: COLORS.goldSoft }}>
            <span className="text-xs uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Projected local price impact
            </span>
            {result ? (
              <>
                <span className="text-2xl block mb-3" style={{ fontFamily: FONT_FAMILY.mono, color: result.projectedLocalPriceImpactPercent >= 0 ? COLORS.moss : COLORS.clay }}>
                  {result.projectedLocalPriceImpactPercent >= 0 ? "+" : ""}{result.projectedLocalPriceImpactPercent}%
                </span>
                <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                  {result.interpretation}
                </p>
              </>
            ) : (
              <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                Waiting on rate data to sync before this can be calculated.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
