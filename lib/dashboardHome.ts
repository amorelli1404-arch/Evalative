/**
 * lib/dashboardHome.ts
 *
 * What the dashboard's first screen says about the account as a whole:
 * which saved properties the numbers favor, what was researched last and
 * what needs attention. Every function takes ONE real source; nothing here
 * invents a figure, and a missing figure is left out rather than read as zero.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";
import type { Alert, DecisionJournalEntry } from "./api/client";
import type { DecisionId } from "./decisions";
import { enteredFigures, isFigureEntered, startingFiguresIn } from "./enteredFigures";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { primaryFirst } from "./profile";
import type { PropertyRecord } from "./propertyRecords";
import { RISK_SHOCKS } from "./riskScenarios";
import { computeScenarioOutcome, readScenarios, type ScenarioOutcome } from "./scenarioCompare";
import { formatAsOf } from "./sourceMeta";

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

// ---------------------------------------------------------------------------
// The home shown first
// ---------------------------------------------------------------------------

/** The open property first, then the most recently valued. */
function byRelevance(records: readonly PropertyRecord[]): PropertyRecord[] {
  return [...records].sort((a, b) => Number(b.isActive) - Number(a.isActive) || (b.valuedAt ?? "").localeCompare(a.valuedAt ?? "") || (b.value ?? 0) - (a.value ?? 0));
}

/** The chosen home, else the open one, else the first listed. Null without any. */
export function leadRecord(records: readonly PropertyRecord[], primaryId: string | null): PropertyRecord | null {
  return records.find((record) => record.id === primaryId) ?? records.find((record) => record.isActive) ?? records[0] ?? null;
}

export function orderForHome(records: readonly PropertyRecord[], primaryId: string | null): PropertyRecord[] {
  return primaryFirst(byRelevance(records), leadRecord(records, primaryId)?.id ?? null);
}

/** What the headline figure is: an estimate with its date, or the user's own price. */
export function valueLabel(record: PropertyRecord): string {
  if (record.status === "own") return record.value === null ? "No price entered yet" : "Price you entered, not a valuation";
  if (record.value === null) return record.status === "failed" ? "No value, because the update failed" : record.status === "pending" ? "No value until the update finishes" : "No value yet";
  const date = formatAsOf(record.valuedAt);
  return date ? `Estimated value, ${date}` : "Estimated value, date not recorded";
}

/** "Condo · 2 beds · 1.5 baths · 900 sq ft", from what is known. */
export function describeHome(record: PropertyRecord): string {
  const count = (value: number | null, one: string) => (value === null ? null : `${value} ${one}${value === 1 ? "" : "s"}`);
  return [record.propertyType, count(record.bedrooms, "bed"), count(record.bathrooms, "bath"), record.livingAreaSqft === null ? null : `${record.livingAreaSqft.toLocaleString("en-US")} sq ft`].filter(Boolean).join(" \u00b7 ");
}

// ---------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------

export interface SavedDecision {
  key: string;
  propertyId: string;
  propertyTitle: string;
  name: string;
  savedAt: string | null;
  holdingYears: number;
  outcome: ScenarioOutcome;
  /** Starting figures the outcome rests on, in words; empty when both are the user's. */
  startingFigures: string[];
}

/** The scenarios saved for the listed homes, newest first. The sample's are never read. */
export function savedDecisions(store: Pick<Storage, "getItem">, records: readonly PropertyRecord[]): SavedDecision[] {
  return records
    .flatMap((record) =>
      readScenarios(store, record.id).map((scenario): SavedDecision => {
        return {
          key: `${record.id}:${scenario.id}`,
          propertyId: record.id,
          propertyTitle: record.title,
          name: scenario.name,
          savedAt: scenario.savedAt ?? null,
          holdingYears: scenario.assumptions.holdingYears,
          outcome: computeScenarioOutcome(scenario.assumptions),
          startingFigures: startingFiguresIn(scenario.assumptions, record.confirmed),
        };
      }),
    )
    .sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
}

export interface DecisionQuestion {
  view: TabKey;
  /** Which of the four the decisions view opens on. */
  decision?: DecisionId;
  question: string;
  /** What the view shows, so the user knows where to look. */
  detail: string;
}

export const DECISION_QUESTIONS: readonly DecisionQuestion[] = [
  { view: "capital_decision", decision: "sell_vs_rent", question: "Should I sell or rent it out?", detail: "Compares selling now with keeping it as a rental." },
  { view: "capital_decision", decision: "renovate_vs_sell", question: "Should I renovate before selling?", detail: "Sets the cost of the work against what it may add at sale." },
  { view: "simulator", question: "What if prices fall or rates rise?", detail: `Under \u201cWhat each setback would cost\u201d: a sale value ${RISK_SHOCKS.valueFallPercent}% lower, or a rate ${RISK_SHOCKS.ratePoints} point higher.` },
  { view: "simulator", question: "How could my equity change over time?", detail: "Choose Equity on the year by year chart." },
];

/** What the figures rest on, for a home on the user's own numbers. Null for an account home. */
export function basisNote(record: PropertyRecord): string | null {
  if (record.status !== "own") return null;
  if (record.value === null || record.monthlyRent === null) return "Add a price and a rent to see cash flow.";
  if (record.equity === null) {
    return `What you owe has not been entered. Cash flow assumes a loan for ${100 - DEFAULT_ASSUMPTIONS.downPaymentPercent}% of the price.`;
  }
  return "Worked out from your figures. Taxes, insurance and upkeep use the model\u2019s starting figures until you change them.";
}
