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
import { DataTable, Disclosure, Eyebrow, Figure, SourceNote, formatCurrency, formatEstimate, type DataTableColumn } from "./ui";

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
            {r.note && <p className="text-[13px] mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

type AdjustedComparable = SalesComparison["comparables"][number];
/** One listing of the grid with its share of the indicated value, so the share travels with the row when sorted. */
interface GridRow {
  key: string;
  comparable: AdjustedComparable;
  weightPercent: number;
}

/** A signed adjustment: the sign is in the text, color only supports it. */
function adjustment(value: number) {
  return <span style={{ color: adjColor(value) }}>{signedMoney(value)}</span>;
}

function adjustmentColumn(key: string, label: string, pick: (c: AdjustedComparable) => number): DataTableColumn<GridRow> {
  return { key, label, isNumeric: true, sortValue: (row) => pick(row.comparable), cell: (row) => adjustment(pick(row.comparable)) };
}

const GRID_COLUMNS: DataTableColumn<GridRow>[] = [
  {
    key: "listing",
    label: "Comparable listing",
    isRowHeader: true,
    minWidth: 200,
    sortValue: (row) => row.comparable.address,
    cell: ({ comparable: c }) => (
      <>
        {c.address}
        <span className="block text-[13px]" style={{ color: COLORS.inkMuted }}>
          {[c.distance_miles !== null ? `${c.distance_miles.toFixed(1)} mi` : null, c.listed_date ? `listed ${c.listed_date}` : null].filter(Boolean).join(" · ")}
        </span>
      </>
    ),
  },
  { key: "asking", label: "Asking", isNumeric: true, color: COLORS.ink, sortValue: (row) => row.comparable.asking_price, cell: (row) => formatCurrency(row.comparable.asking_price) },
  adjustmentColumn("market", "Market", (c) => c.time_adjustment),
  adjustmentColumn("size", "Size", (c) => c.living_area_adjustment),
  adjustmentColumn("beds", "Beds", (c) => c.bedroom_adjustment),
  adjustmentColumn("baths", "Baths", (c) => c.bathroom_adjustment),
  {
    key: "adjusted",
    label: "Adjusted",
    isNumeric: true,
    color: COLORS.ink,
    sortValue: (row) => row.comparable.adjusted_price,
    cell: (row) => <span style={{ fontWeight: 600 }}>{formatCurrency(row.comparable.adjusted_price)}</span>,
  },
  {
    key: "netGross",
    label: "Net / gross",
    isNumeric: true,
    // Sorted by gross adjustment: how much the listing had to be changed in total.
    sortValue: (row) => row.comparable.gross_adjustment_pct,
    sortFirstDirection: "descending",
    cell: ({ comparable: c }) => (
      <span style={{ color: c.within_adjustment_guidelines ? COLORS.inkMuted : COLORS.ochre }}>
        {formatPercent(c.net_adjustment_pct)} / {c.gross_adjustment_pct.toFixed(1)}%
        {!c.within_adjustment_guidelines && <span className="block text-[13px]" style={{ fontFamily: FONT_FAMILY.body }}>beyond guidelines</span>}
      </span>
    ),
  },
  { key: "weight", label: "Weight", isNumeric: true, sortValue: (row) => row.weightPercent, sortFirstDirection: "descending", cell: (row) => `${row.weightPercent}%` },
];

function Grid({ sales }: { sales: SalesComparison }) {
  const shares = weightShares(sales.comparables);
  const rows: GridRow[] = sales.comparables.map((comparable, index) => ({ key: `${comparable.address}-${index}`, comparable, weightPercent: shares[index] }));
  return <DataTable caption="Comparable listings adjusted toward this home" columns={GRID_COLUMNS} rows={rows} rowKey={(row) => row.key} minWidth={880} />;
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
          {RULES.overLimitWeightPercent}% weight. Weights favor the listing&apos;s similarity score and nearness; up to{" "}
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
