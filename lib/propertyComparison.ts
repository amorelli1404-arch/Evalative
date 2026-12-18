/**
 * lib/propertyComparison.ts
 *
 * Joins the user's saved properties (GET /properties) with their portfolio
 * figures (GET /portfolio) into comparison rows, and ranks them by a chosen
 * metric. A missing figure stays null and ranks last -- it is never read as
 * zero, so a property with no data can't look like the worst (or best) deal.
 */

export interface ComparablePropertySource {
  property_id: string;
  address_line1: string;
  city: string;
  state: string;
  data_sync_status: string;
  current_value: number | null;
  estimated_equity: number | null;
  monthly_rent: number | null;
  monthly_net_cash_flow: number | null;
  gross_rental_yield_pct: number | null;
}

export interface PropertyDetailsSource {
  id: string;
  living_area_sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
}

export interface ComparisonRow {
  id: string;
  address: string;
  status: string;
  value: number | null;
  sqft: number | null;
  valuePerSqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  monthlyRent: number | null;
  grossYieldPercent: number | null;
  monthlyCashFlow: number | null;
  equity: number | null;
}

export type RankMetric = "value" | "valuePerSqft" | "grossYieldPercent" | "monthlyCashFlow" | "monthlyRent" | "equity";

/** Whether a higher figure is the better one for ranking purposes. */
export const HIGHER_IS_BETTER: Record<RankMetric, boolean> = {
  value: true,
  valuePerSqft: false,
  grossYieldPercent: true,
  monthlyCashFlow: true,
  monthlyRent: true,
  equity: true,
};

export function buildComparisonRows(portfolio: ComparablePropertySource[], details: PropertyDetailsSource[]): ComparisonRow[] {
  const byId = new Map(details.map((d) => [d.id, d]));
  return portfolio.map((p) => {
    const d = byId.get(p.property_id);
    const sqft = d?.living_area_sqft ?? null;
    return {
      id: p.property_id,
      address: `${p.address_line1}, ${p.city}, ${p.state}`,
      status: p.data_sync_status,
      value: p.current_value,
      sqft,
      valuePerSqft: p.current_value !== null && sqft ? p.current_value / sqft : null,
      bedrooms: d?.bedrooms ?? null,
      bathrooms: d?.bathrooms ?? null,
      monthlyRent: p.monthly_rent,
      grossYieldPercent: p.gross_rental_yield_pct,
      monthlyCashFlow: p.monthly_net_cash_flow,
      equity: p.estimated_equity,
    };
  });
}

export function rankProperties(rows: ComparisonRow[], metric: RankMetric): ComparisonRow[] {
  const sign = HIGHER_IS_BETTER[metric] ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = a[metric];
    const bv = b[metric];
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return sign * (av - bv);
  });
}

export const RANK_METRICS: RankMetric[] = ["value", "valuePerSqft", "grossYieldPercent", "monthlyCashFlow", "monthlyRent", "equity"];

/**
 * The property with the single best figure on each measure. Null when fewer
 * than two properties have that figure (nothing to compare against) or when
 * the best figure is shared -- a tie is not a lead.
 */
export function metricLeaders(rows: ComparisonRow[]): Record<RankMetric, string | null> {
  const leaderFor = (metric: RankMetric): string | null => {
    const withData = rankProperties(rows, metric).filter((row) => row[metric] !== null);
    if (withData.length < 2 || withData[0][metric] === withData[1][metric]) return null;
    return withData[0].id;
  };
  return Object.fromEntries(RANK_METRICS.map((metric) => [metric, leaderFor(metric)])) as Record<RankMetric, string | null>;
}

export interface LeadCount {
  id: string;
  address: string;
  /** The measures this property leads, in RANK_METRICS order. */
  metrics: RankMetric[];
}

/** Every property with the measures it leads, most leads first (original order kept between equals). */
export function leadCounts(rows: ComparisonRow[]): LeadCount[] {
  const leaders = metricLeaders(rows);
  return rows
    .map((row) => ({ id: row.id, address: row.address, metrics: RANK_METRICS.filter((metric) => leaders[metric] === row.id) }))
    .sort((a, b) => b.metrics.length - a.metrics.length);
}
