/**
 * lib/homeTotals.ts
 *
 * Totals across the homes on the dashboard. A total only adds up the homes
 * that have the figure, and always says how many that was; with none it is
 * null rather than zero.
 */

import type { PropertyRecord } from "./propertyRecords";

export type TotalledFigure = "value" | "equity" | "monthlyCashFlow";

export interface HomeTotal {
  total: number | null;
  /** Homes the total is made of. */
  known: number;
  homes: number;
}

export function totalOf(records: readonly PropertyRecord[], figure: TotalledFigure): HomeTotal {
  const values = records.map((record) => record[figure]).filter((value): value is number => value !== null);
  return { total: values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0), known: values.length, homes: records.length };
}

/** "From all 3 properties", "From 2 of 3 properties". */
export function totalBasis({ known, homes }: HomeTotal): string {
  if (known === 0) return "No property has this figure yet";
  if (known === homes) return homes === 2 ? "From both properties" : `From all ${homes} properties`;
  return `From ${known} of ${homes} properties`;
}
