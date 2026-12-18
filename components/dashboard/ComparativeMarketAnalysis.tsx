"use client";

import { COLORS, FONT_FAMILY } from "./theme";
import { recalculateEstimateFromComps } from "../../lib/premiumTypes";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Panel, SectionTitle, formatCurrency } from "./ui";

const HEADERS = ["Location", "Sale Price", "Sq Ft", "$/Sq Ft", "Days on Market", "Distance"];

export default function ComparativeMarketAnalysis() {
  const { assumptions, comps, toggleComp } = useAssumptions();
  const estimatedValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const includedCount = comps.filter((c) => c.included).length;
  const cell = "px-3 py-2 text-sm";

  return (
    <div className="flex flex-col gap-10">
      <div>
        <div className="flex items-center justify-between mb-4">
          <SectionTitle className="">Comparable sales</SectionTitle>
          <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {includedCount} of {comps.length} included
          </span>
        </div>

        <div className="rounded-sm border overflow-x-auto mb-4" style={{ borderColor: COLORS.hairline }}>
          <table className="w-full text-left">
            <thead>
              <tr style={{ backgroundColor: COLORS.hairline }}>
                <th className="px-3 py-2 w-10" />
                {HEADERS.map((h) => (
                  <th key={h} className="px-3 py-2 text-[11px] uppercase tracking-wide font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
              {comps.map((comp) => (
                <tr key={comp.id} style={{ borderTop: `1px solid ${COLORS.hairline}`, opacity: comp.included ? 1 : 0.4 }}>
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={comp.included} onChange={() => toggleComp(comp.id)} aria-label={`Include comp ${comp.addressLabel}`} />
                  </td>
                  <td className={cell} style={{ fontFamily: FONT_FAMILY.body }}>{comp.addressLabel}</td>
                  <td className={cell}>{formatCurrency(comp.salePrice)}</td>
                  <td className={cell}>{comp.sqft.toLocaleString("en-US")}</td>
                  <td className={cell}>${Math.round(comp.salePrice / comp.sqft)}</td>
                  <td className={cell} style={{ color: COLORS.inkMuted }}>{comp.daysOnMarket}d</td>
                  <td className={cell} style={{ color: COLORS.inkMuted }}>{comp.distanceMiles} mi</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Panel tone="gold">
            <Eyebrow className="mb-1">Estimated value from included comps</Eyebrow>
            <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
              {estimatedValue !== null ? formatCurrency(estimatedValue) : "Include at least 1 comp"}
            </span>
            {estimatedValue !== null && (
              <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Average price per sq ft of the included sales × your {assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.
              </p>
            )}
          </Panel>
          <AssumptionFields keys={["livingAreaSqft", "homeValue"]} />
        </div>
      </div>

    </div>
  );
}
