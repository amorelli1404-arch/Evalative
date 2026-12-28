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

import type { ReactNode } from "react";
import type { ValuationReport } from "../../lib/api/client";
import { formatPercent } from "../../lib/chartScale";
import { SALES_COMPARISON_RULES as RULES, reconciliationShares, timeAdjustmentLabel, weightShares } from "../../lib/salesComparison";
import { formatAsOf } from "../../lib/sourceMeta";
import { Card, StatGrid, StatTile } from "./cards";
import LookupLine from "./LookupLine";
import { MissingFigure } from "./marketParts";
import printTable from "./printTable.module.css";
import SourcedContent from "./SourcedContent";
import { Skeleton } from "./states";
import { COLORS, FONT_FAMILY, SPACE, TYPE } from "./theme";
import { DataTable, Disclosure, SourceNote, formatCurrency, formatEstimate, type DataTableColumn } from "./ui";
import { useMarketDataSource, useValuationReportSource } from "./usePropertyData";

type SalesComparison = ValuationReport["sales_comparison"];

function signedMoney(value: number): string {
  if (value === 0) return "—";
  return `${value > 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

function adjColor(value: number): string {
  return value === 0 ? COLORS.inkFaint : value > 0 ? COLORS.moss : COLORS.clay;
}

const estimateOrMissing = (value: number | null) => (value !== null ? formatEstimate(value) : <MissingFigure />);

function Reconciliation({ sales, isDemo }: { sales: SalesComparison; isDemo: boolean }) {
  const shares = reconciliationShares(sales);
  const range = sales.indicated_value_low !== null && sales.indicated_value_high !== null
    ? `Adjusted range ${formatEstimate(sales.indicated_value_low)} to ${formatEstimate(sales.indicated_value_high)}. `
    : "";
  return (
    <StatGrid label="How the estimates are combined" minWidth={240}>
      <StatTile label="Combined estimate" isMain detail="The other two figures combined">{estimateOrMissing(sales.reconciled_value)}</StatTile>
      <StatTile label={isDemo ? "Computer estimate (demo)" : "Computer estimate (RentCast)"} detail={`${shares.avmPercent}% of the combined estimate`}>
        {estimateOrMissing(sales.avm_value)}
      </StatTile>
      <StatTile label="Estimate from asking prices" detail={`${range}${shares.compsPercent}% of the combined estimate`}>{estimateOrMissing(sales.indicated_value)}</StatTile>
    </StatGrid>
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

/** The date in one piece, so a narrow column does not leave the year on a line of its own. */
const unbrokenDate = (value: string): string => (formatAsOf(value) ?? value).replace(/ /g, "\u00a0");

const GRID_COLUMNS: DataTableColumn<GridRow>[] = [
  {
    key: "listing",
    label: "Comparable",
    isRowHeader: true,
    minWidth: 165,
    sortValue: (row) => row.comparable.address,
    cell: ({ comparable: c }) => (
      <>
        {c.address}
        <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          {[c.distance_miles !== null ? `${c.distance_miles.toFixed(1)} mi` : null, c.listed_date ? `listed ${unbrokenDate(c.listed_date)}` : null].filter(Boolean).join(" · ")}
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
        {!c.within_adjustment_guidelines && <span className="block text-[14px]" style={{ fontFamily: FONT_FAMILY.body }}>beyond guidelines</span>}
      </span>
    ),
  },
  { key: "weight", label: "Weight", isNumeric: true, sortValue: (row) => row.weightPercent, sortFirstDirection: "descending", cell: (row) => `${row.weightPercent}%` },
];

function Grid({ sales }: { sales: SalesComparison }) {
  const shares = weightShares(sales.comparables);
  const rows: GridRow[] = sales.comparables.map((comparable, index) => ({ key: `${comparable.address}-${index}`, comparable, weightPercent: shares[index] }));
  return (
    <div className={printTable.fitsPaper}>
      <DataTable caption="Comparable listings adjusted toward this property" columns={GRID_COLUMNS} rows={rows} rowKey={(row) => row.key} minWidth={780} />
    </div>
  );
}

/** Presentational: one sales comparison section. Exported so it can be shown with a captured response. */
export function AdjustedComparisonGrid({ sales, isDemo = false }: { sales: SalesComparison; isDemo?: boolean }) {
  if (sales.comparables.length === 0) {
    return (
      <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        No comparable listings with an asking price could be adjusted for this property yet, so the value rests on the automated
        valuation alone{sales.avm_value !== null ? ` (${formatEstimate(sales.avm_value)})` : ""}.
      </p>
    );
  }
  return (
    <div className={SPACE.stack}>
      <Reconciliation sales={sales} isDemo={isDemo} />
      <Grid sales={sales} />
      <div>
        <SourceNote>{timeAdjustmentLabel(sales.time_adjustment_source)} Prices are asking prices, not completed sales.</SourceNote>
        <Disclosure summary="How each listing is adjusted and counted">
          Each listing is adjusted toward this property, the way an appraiser&apos;s sales grid works. Market: its price is moved by
          how much the local price index has changed since it was listed. Size: differences of {RULES.glaToleranceSqft} sq ft or
          more are valued at {RULES.glaSharePercentOfPricePerSqft}% of the listings&apos; typical price per sq ft (land and fixed
          costs don&apos;t scale with size). Bedrooms: {RULES.bedroomAdjustmentPercent}% per bedroom; bathrooms:{" "}
          {RULES.fullBathAdjustmentPercent}% per full bath. A listing whose adjustments exceed {RULES.netAdjustmentLimitPercent}%
          net or {RULES.grossAdjustmentLimitPercent}% gross (Fannie Mae&apos;s review thresholds) is kept but counts at{" "}
          {RULES.overLimitWeightPercent}% weight. Weights favor the listing&apos;s similarity score and nearness; up to{" "}
          {RULES.maxCompsInGrid} listings are used. Because these are asking prices, the comparables never carry more than{" "}
          {RULES.maxCompReconciliationPercent}% of the combined estimate, and less when there are few of them or the automated
          valuation is confident. The adjustment rates are standard rules of thumb, not measured for this market.
        </Disclosure>
      </div>
    </div>
  );
}

function GridCard({ isDemo = false, children }: { isDemo?: boolean; children: ReactNode }) {
  return (
    <Card
      titleId="adjusted-comparison-title"
      title="Adjusted comparables"
      tag={isDemo ? "Sample data" : undefined}
      description="Each asking price is adjusted for size, bedrooms and baths to match this property, much as in a sales grid. This is not an appraisal."
    >
      {children}
    </Card>
  );
}

/** Container: the connected property's report, or labelled sample data when none is connected. */
export default function AdjustedComparisons() {
  const sourced = useValuationReportSource();
  // The report is worked out from these figures and carries no date of its own.
  const lookedUpOn = useMarketDataSource().data?.current_avm_as_of ?? null;
  if (sourced.isLoading) return <GridCard><Skeleton label="Loading the adjusted comparison" variant="table" rows={4} columns={6} /></GridCard>;
  return (
    <SourcedContent sourced={sourced} subject="the adjusted comparison">
      {(report, isDemo) => (
        <GridCard isDemo={isDemo}>
          <AdjustedComparisonGrid sales={report.sales_comparison} isDemo={isDemo} />
          <LookupLine className="mt-3" source="RentCast value estimate and comparable listings" asOf={lookedUpOn} isDemo={isDemo} />
        </GridCard>
      )}
    </SourcedContent>
  );
}
