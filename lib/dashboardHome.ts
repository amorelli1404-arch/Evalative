/**
 * lib/dashboardHome.ts
 *
 * What the dashboard's first screen says about the account as a whole:
 * which saved properties the numbers favor, what was researched last and
 * what needs attention. Every function takes ONE real source; nothing here
 * invents a figure, and a missing figure is left out rather than read as zero.
 */

import type { Alert, DecisionJournalEntry } from "./api/client";
import type { PropertyRecord } from "./propertyRecords";

/** A ranking needs something to rank against. */
export const MIN_PROPERTIES_TO_RANK = 2;
export const OPPORTUNITIES_SHOWN = 3;
export const RESEARCH_SHOWN = 5;

export const RESEARCH_LABELS: Record<DecisionJournalEntry["scenario_type"], string> = {
  renovation_roi: "Renovation ROI",
  sell_vs_rent: "Sell vs. Rent",
  rent_vs_buy: "Rent vs. Buy",
  refinance: "Refinance",
};

/**
 * The user's own properties with a rental yield, best yield first.
 * Empty when fewer than two qualify: one property is not a ranking.
 */
export function rankOpportunities(records: readonly PropertyRecord[]): PropertyRecord[] {
  const eligible = records.filter((record) => (record.status === "synced" || record.status === "own") && record.grossYieldPercent !== null);
  if (eligible.length < MIN_PROPERTIES_TO_RANK) return [];
  return [...eligible].sort((a, b) => (b.grossYieldPercent as number) - (a.grossYieldPercent as number)).slice(0, OPPORTUNITIES_SHOWN);
}

function timeOf(entry: DecisionJournalEntry): number {
  const time = Date.parse(entry.shown_at);
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
}

/** The latest evaluations, newest first. An entry without a readable date goes last. */
export function recentResearch(entries: readonly DecisionJournalEntry[], limit: number = RESEARCH_SHOWN): DecisionJournalEntry[] {
  return [...entries].sort((a, b) => timeOf(b) - timeOf(a)).slice(0, Math.max(0, limit));
}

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
    insights.push({ id: "failed", tone: "risk", text: `${failed} ${plural(failed, "property", "properties")} could not be synced, so ${plural(failed, "its", "their")} figures are missing.`, target: "properties", actionLabel: "See which" });
  }
  const pending = records.filter((record) => record.status === "pending").length;
  if (pending > 0) {
    insights.push({ id: "pending", tone: "neutral", text: `${pending} ${plural(pending, "property is", "properties are")} still syncing.`, target: "properties", actionLabel: "See which" });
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
