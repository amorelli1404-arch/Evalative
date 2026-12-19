"use client";

/**
 * Valuation › adjusted comparison grid.
 *
 * Presents the backend's appraiser-style sales comparison
 * (core/sales_comparison.py via /valuation-report): each comparable listing
 * adjusted for market movement since it was listed, living area, bedrooms
 * and bathrooms; weighted into an asking-price indicated value; then
 * reconciled with the automated valuation. RentCast comparables are asking
 * prices, not completed sales, and every label here says so.
 */

import SourcedContent from "./SourcedContent";
import { DataTag } from "./states";
import { useValuationReportSource } from "./usePropertyData";
import { formatPercent } from "../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "./theme";
import type { ValuationReport } from "../../lib/api/client";
import { SALES_COMPARISON_RULES as RULES, reconciliationShares, timeAdjustmentLabel, weightShares } from "../../lib/salesComparison";
import { Disclosure, Eyebrow, Figure, SourceNote, formatCurrency, formatEstimate } from "./ui";

type SalesComparison = ValuationReport["sales_comparison"];

function signedMoney(value: number): string {
  if (value === 0) return "—";
  return `${value > 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

function adjColor(value: number): string {
  return value === 0 ? COLORS.inkFaint : value > 0 ? COLORS.moss : COLORS.clay;
}

function Reconciliation({ sales, isDemo }: { sales: SalesComparison; isDemo: boolean }) {
  const shares = reconciliationShares(sales);
  const rows: { label: string; value: string; note?: string }[] = [
    {
      label: isDemo ? "Automated valuation (demo)" : "Automated valuation (RentCast)",
      value: sales.avm_value !== null ? formatEstimate(sales.avm_value) : "Not available",
      note: `${shares.avmPercent}% of the reconciled value`,
    },
    {
      label: "Asking-price indicated value",
      value: sales.indicated_value !== null ? formatEstimate(sales.indicated_value) : "Not available",
      note:
        sales.indicated_value_low !== null && sales.indicated_value_high !== null
          ? `Adjusted range ${formatEstimate(sales.indicated_value_low)}–${formatEstimate(sales.indicated_value_high)} · ${shares.compsPercent}% of the reconciled value`
          : `${shares.compsPercent}% of the reconciled value`,
    },
  ];
  return (
    <div className="grid lg:grid-cols-12 gap-8 items-end">
      <div className="lg:col-span-5">
        <Eyebrow>Reconciled value</Eyebrow>
        <Figure size="lg">{sales.reconciled_value !== null ? formatEstimate(sales.reconciled_value) : "Not available"}</Figure>
      </div>
      <div className="lg:col-span-7">
        {rows.map((r) => (
          <div key={r.label} className="py-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="flex justify-between gap-4 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <span>{r.label}</span>
              <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{r.value}</span>
            </div>
            {r.note && <p className="text-xs mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

const HEADERS = ["Comparable listing", "Asking", "Market", "Size", "Beds", "Baths", "Adjusted", "Net / gross", "Weight"];

function Grid({ sales }: { sales: SalesComparison }) {
  const shares = weightShares(sales.comparables);
  const mono = { fontFamily: FONT_FAMILY.mono };
  return (
    <div className="overflow-x-auto" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <table className="w-full text-sm whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {HEADERS.map((h, i) => (
              <th key={h} scope="col" className={`py-2.5 pr-4 text-[10.5px] uppercase font-medium ${i > 0 ? "text-right" : "text-left"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.1em" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sales.comparables.map((c, i) => (
            <tr key={`${c.address}-${i}`} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <td className="py-3 pr-4 whitespace-normal" style={{ color: COLORS.ink, minWidth: 200 }}>
                {c.address}
                <span className="block text-xs" style={{ color: COLORS.inkMuted }}>
                  {[c.distance_miles !== null ? `${c.distance_miles.toFixed(1)} mi` : null, c.listed_date ? `listed ${c.listed_date}` : null].filter(Boolean).join(" · ")}
                </span>
              </td>
              <td className="py-3 pr-4 text-right" style={{ ...mono, color: COLORS.ink }}>{formatCurrency(c.asking_price)}</td>
              {[c.time_adjustment, c.living_area_adjustment, c.bedroom_adjustment, c.bathroom_adjustment].map((v, j) => (
                <td key={j} className="py-3 pr-4 text-right" style={{ ...mono, color: adjColor(v) }}>{signedMoney(v)}</td>
              ))}
              <td className="py-3 pr-4 text-right" style={{ ...mono, color: COLORS.ink, fontWeight: 600 }}>{formatCurrency(c.adjusted_price)}</td>
              <td className="py-3 pr-4 text-right" style={{ ...mono, color: c.within_adjustment_guidelines ? COLORS.inkMuted : COLORS.ochre }}>
                {formatPercent(c.net_adjustment_pct)} / {c.gross_adjustment_pct.toFixed(1)}%
                {!c.within_adjustment_guidelines && <span className="block text-[11px]" style={{ fontFamily: FONT_FAMILY.body }}>beyond guidelines</span>}
              </td>
              <td className="py-3 text-right" style={{ ...mono, color: COLORS.inkMuted }}>{shares[i]}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Presentational: one sales comparison section. Exported so it can be shown with a captured response. */
export function AdjustedComparisonGrid({ sales, isDemo = false }: { sales: SalesComparison; isDemo?: boolean }) {
  if (sales.comparables.length === 0) {
    return (
      <p className="text-sm max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        No comparable listings with an asking price could be adjusted for this property yet, so the value rests on the automated
        valuation alone{sales.avm_value !== null ? ` (${formatEstimate(sales.avm_value)})` : ""}.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {isDemo && <DataTag kind="Demo data" className="self-start" />}
      <Reconciliation sales={sales} isDemo={isDemo} />
      <Grid sales={sales} />
      <div>
        <SourceNote>{timeAdjustmentLabel(sales.time_adjustment_source)} Prices are asking prices, not completed sales.</SourceNote>
        <Disclosure summary="How each listing is adjusted, weighted and reconciled">
          Each listing is adjusted toward this home, the way an appraiser&apos;s sales grid works. Market: its price is moved by
          how much the local price index has changed since it was listed. Size: differences of {RULES.glaToleranceSqft} sq ft or
          more are valued at {RULES.glaSharePercentOfPricePerSqft}% of the listings&apos; median price per sq ft (land and fixed
          costs don&apos;t scale with size). Bedrooms: {RULES.bedroomAdjustmentPercent}% per bedroom; bathrooms:{" "}
          {RULES.fullBathAdjustmentPercent}% per full bath. A listing whose adjustments exceed {RULES.netAdjustmentLimitPercent}%
          net or {RULES.grossAdjustmentLimitPercent}% gross (Fannie Mae&apos;s review thresholds) is kept but counts at{" "}
          {RULES.overLimitWeightPercent}% weight. Weights favour the listing&apos;s similarity score and nearness; up to{" "}
          {RULES.maxCompsInGrid} listings are used. Because these are asking prices, the comparables never carry more than{" "}
          {RULES.maxCompReconciliationPercent}% of the reconciled value, and less when there are few of them or the automated
          valuation is confident. The adjustment rates are standard rules of thumb, not measured for this market.
        </Disclosure>
      </div>
    </div>
  );
}

/** Container: the connected property's report, or labelled demo data when none is connected. */
export default function AdjustedComparisons() {
  const sourced = useValuationReportSource();
  return (
    <SourcedContent sourced={sourced} subject="the adjusted comparison">
      {(report, isDemo) => <AdjustedComparisonGrid sales={report.sales_comparison} isDemo={isDemo} />}
    </SourcedContent>
  );
}
