"use client";

/**
 * components/dashboard/RenovationStakes.tsx
 *
 * The renovation projects in dollars: one bar per project, as long as the
 * project costs, split into the part resale returns and the part it does
 * not. Presentational -- it is given the same project figures the list
 * above it shows, so the two always agree.
 */

import { summarizeRenovationStakes, type RenovationStakeInput } from "../../lib/renovationStakes";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, formatCurrency } from "./ui";

const MIN_BAR_PERCENT = 1.5;

export default function RenovationStakes({ projects }: { projects: RenovationStakeInput[] }) {
  const summary = summarizeRenovationStakes(projects);
  if (!summary) return null;
  const { rows, largestCost, leastLost, mostLost } = summary;
  const headline =
    mostLost.notRecovered === 0
      ? "At these costs, every project pays for itself."
      : `${mostLost.label} leaves ${formatCurrency(mostLost.notRecovered)} unrecovered.`;

  return (
    <section aria-labelledby="renovation-stakes-title">
      <div className="grid lg:grid-cols-12 gap-x-10 gap-y-3 items-end mb-6">
        <div className="lg:col-span-7">
          <Eyebrow>The same projects, in dollars</Eyebrow>
          <h3 id="renovation-stakes-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.6rem", lineHeight: 1.15, color: COLORS.ink }}>
            {headline}
          </h3>
        </div>
        <p className="lg:col-span-5 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          A percentage hides the size of the bet. Each bar is as long as the project costs; the lighter part is what resale is estimated to return.
          {leastLost.type !== mostLost.type && (
            <> {leastLost.label} risks the least: {leastLost.gain > 0 ? `${formatCurrency(leastLost.gain)} ahead` : leastLost.notRecovered === 0 ? "it breaks even" : `${formatCurrency(leastLost.notRecovered)} short`}.</>
          )}
        </p>
      </div>

      <ol style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {rows.map((row) => {
          const costWidth = Math.max((row.costEstimate / largestCost) * 100, MIN_BAR_PERCENT);
          const returnedShare = Math.min(row.valueAdded / row.costEstimate, 1) * 100;
          return (
            <li key={row.type} className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{row.label}</span>
                <span className="text-xs tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {formatCurrency(row.valueAdded)} back of {formatCurrency(row.costEstimate)} ·{" "}
                  <span style={{ color: row.notRecovered > 0 ? COLORS.clay : COLORS.moss }}>
                    {row.notRecovered > 0 ? `${formatCurrency(row.notRecovered)} not recovered` : row.gain > 0 ? `${formatCurrency(row.gain)} ahead` : "breaks even"}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex" style={{ width: `${costWidth}%`, height: 10 }} aria-hidden="true">
                <div style={{ width: `${returnedShare}%`, backgroundColor: COLORS.gold }} />
                <div style={{ width: `${100 - returnedShare}%`, backgroundColor: COLORS.clay, opacity: 0.55 }} />
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block" style={{ width: 10, height: 6, backgroundColor: COLORS.gold }} />Returned at resale</span>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block" style={{ width: 10, height: 6, backgroundColor: COLORS.clay, opacity: 0.55 }} />Not recovered</span>
        <span>Uses the costs entered above and the same national recoup rates.</span>
      </p>
    </section>
  );
}
