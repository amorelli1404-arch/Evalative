/**
 * lib/dashboardHome.ts
 *
 * What the saved properties say as a whole: what about them needs a look,
 * and which of their figures were really entered. Nothing here invents a
 * figure, and a missing one is left out rather than read as zero.
 */

import type { Alert, DecisionJournalEntry } from "./api/client";
import { enteredFigures, isFigureEntered } from "./enteredFigures";
import type { PropertyAssumptions } from "./premiumTypes";
import type { PropertyRecord } from "./propertyRecords";

export const RESEARCH_LABELS: Record<DecisionJournalEntry["scenario_type"], string> = {
  renovation_roi: "Renovation ROI",
  sell_vs_rent: "Sell vs. Rent",
  rent_vs_buy: "Rent vs. Buy",
  refinance: "Refinance",
};

export type InsightTone = "risk" | "caution" | "neutral";
export type InsightTarget = "alerts" | "properties" | "compare";

export interface AccountInsight {
  id: string;
  tone: InsightTone;
  text: string;
  /** The view that shows the detail. */
  target: InsightTarget;
  actionLabel: string;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

/**
 * Plain statements about the user's properties, each one counted from real
 * rows: alerts that have triggered, properties whose sync failed or is still
 * running, and properties that cost more each month than they bring in.
 * Homes kept in this browser count too, on the figures the user entered.
 */
export function accountInsights(records: readonly PropertyRecord[], alerts: readonly Alert[]): AccountInsight[] {
  const insights: AccountInsight[] = [];
  const triggered = alerts.filter((alert) => alert.is_active && alert.is_triggered).length;
  if (triggered > 0) {
    insights.push({ id: "alerts", tone: "caution", text: `${triggered} ${plural(triggered, "alert has", "alerts have")} been triggered.`, target: "alerts", actionLabel: "Review alerts" });
  }
  const failed = records.filter((record) => record.status === "failed").length;
  if (failed > 0) {
    insights.push({ id: "failed", tone: "risk", text: `${failed} ${plural(failed, "property", "properties")} could not be loaded, so ${plural(failed, "its", "their")} figures are missing.`, target: "properties", actionLabel: "See which" });
  }
  const pending = records.filter((record) => record.status === "pending").length;
  if (pending > 0) {
    insights.push({ id: "pending", tone: "neutral", text: `${pending} ${plural(pending, "property is", "properties are")} still loading.`, target: "properties", actionLabel: "See which" });
  }
  const withCashFlow = records.filter((record) => record.monthlyCashFlow !== null);
  const losses = withCashFlow.filter((record) => (record.monthlyCashFlow as number) < 0);
  const negative = losses.length;
  if (negative > 0) {
    const ownLosses = losses.filter((record) => record.status === "own").length;
    insights.push({
      id: "cash-flow",
      tone: "risk",
      text: `${negative} of ${withCashFlow.length} ${plural(withCashFlow.length, "property", "properties")} with a cash-flow figure ${plural(negative, "costs", "cost")} more each month than ${plural(negative, "it brings", "they bring")} in${ownLosses === negative ? ", on your figures" : ""}.`,
      // The comparison leaves out homes kept in this browser; the property list has them all.
      target: ownLosses > 0 ? "properties" : "compare",
      actionLabel: ownLosses > 0 ? "See which" : "Compare them",
    });
  }
  return insights;
}

// ---------------------------------------------------------------------------
// Which figures of a browser-kept home are really the user's
// ---------------------------------------------------------------------------

/**
 * A browser-kept home's record without the figures that rest on a starting
 * price, rent or loan. Account properties are returned as they are. Without
 * its assumptions the loan cannot be checked, so it counts as not entered.
 */
export function withEnteredFiguresOnly(record: PropertyRecord, assumptions: PropertyAssumptions | undefined): PropertyRecord {
  if (record.status !== "own") return record;
  const known = assumptions
    ? enteredFigures(assumptions, record.confirmed)
    : { price: isFigureEntered("homeValue", record.value, record.confirmed), rent: isFigureEntered("monthlyRent", record.monthlyRent, record.confirmed), loan: false };
  const hasReturn = known.price && known.rent;
  return {
    ...record,
    value: known.price ? record.value : null,
    monthlyRent: known.rent ? record.monthlyRent : null,
    equity: known.price && known.loan ? record.equity : null,
    monthlyCashFlow: hasReturn ? record.monthlyCashFlow : null,
    grossYieldPercent: hasReturn ? record.grossYieldPercent : null,
  };
}
