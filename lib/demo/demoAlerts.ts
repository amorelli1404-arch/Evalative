/**
 * lib/demo/demoAlerts.ts
 *
 * Demo alerts and decision-journal entries, shown read-only in a signed-out
 * preview or when the service cannot be reached. They illustrate what the
 * lists look like; they are not a record of anything the user did, and the
 * journal lines say "Sample data" in the text itself.
 *
 * Every id starts with "demo-". Nothing here may be passed to a create,
 * delete or PDF call -- the hooks expose canWrite: false alongside them.
 */

import type { Alert, DecisionJournalEntry } from "../api/client";
import {
  calculateRentVsBuy,
  calculateSellVsRent,
  DEFAULT_ASSUMPTIONS,
  toCapitalInputs,
  type CapitalDecisionOutput,
  type PropertyAssumptions,
} from "../premiumTypes";
import { percentChange, roundDecimals } from "./demoMath";
import { buildDemoRentalTrend } from "./demoMarketIntelligence";
import { demoPropertyId } from "./demoPortfolio";
import { demoAnnualPriceGrowthPercent } from "./demoPriceIndex";
import { DEMO_CURRENT_MORTGAGE_RATE_PERCENT } from "./demoRates";
import { demoValueEstimate } from "./demoSubject";
import { DEMO_ATTRIBUTION_PREFIX, DEMO_ID_PREFIX } from "./mode";

const PRICE_ALERT_THRESHOLD_PCT = 5;
const RENT_ALERT_THRESHOLD_PCT = 3;
const CHANGE_DECIMALS = 1;
const PERCENT = 100;
const MINUS_SIGN = "\u2212";

function demoAlertId(index: number): string {
  return `${DEMO_ID_PREFIX}alert-${index + 1}`;
}

function rentChangePercent(assumptions: PropertyAssumptions): number {
  const points = buildDemoRentalTrend(assumptions).points;
  const change = points.length > 1 ? percentChange(points[0].monthly_rent, points[points.length - 1].monthly_rent) : null;
  return roundDecimals(change ?? 0, CHANGE_DECIMALS);
}

/**
 * Three demo alerts: a value-change and a rent-change alert on the sample
 * property, and a mortgage-rate alert at the sample property's default
 * rate. `is_triggered` is worked out from the demo figures, not asserted.
 */
export function buildDemoAlerts(assumptions: PropertyAssumptions): Alert[] {
  const propertyId = demoPropertyId(0);
  const priceChange = roundDecimals(demoAnnualPriceGrowthPercent(), CHANGE_DECIMALS);
  const rentChange = rentChangePercent(assumptions);
  const targetRate = DEFAULT_ASSUMPTIONS.interestRatePercent;
  return [
    {
      id: demoAlertId(0),
      alert_type: "price_change",
      property_id: propertyId,
      direction: "any",
      threshold_pct: PRICE_ALERT_THRESHOLD_PCT,
      target_rate_pct: null,
      is_active: true,
      is_triggered: Math.abs(priceChange) >= PRICE_ALERT_THRESHOLD_PCT,
      current_value: priceChange,
    },
    {
      id: demoAlertId(1),
      alert_type: "rent_change",
      property_id: propertyId,
      direction: "any",
      threshold_pct: RENT_ALERT_THRESHOLD_PCT,
      target_rate_pct: null,
      is_active: true,
      is_triggered: Math.abs(rentChange) >= RENT_ALERT_THRESHOLD_PCT,
      current_value: rentChange,
    },
    {
      id: demoAlertId(2),
      alert_type: "mortgage_rate",
      property_id: null,
      direction: "at_or_below",
      threshold_pct: null,
      target_rate_pct: targetRate,
      is_active: true,
      is_triggered: DEMO_CURRENT_MORTGAGE_RATE_PERCENT <= targetRate,
      current_value: DEMO_CURRENT_MORTGAGE_RATE_PERCENT,
    },
  ];
}

/** Whole dollars with a true minus sign for negatives, as the dashboard's own formatters print them. */
export function formatDemoMoney(value: number): string {
  const rounded = Math.round(value);
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${rounded < 0 ? MINUS_SIGN : ""}$${digits}`;
}

const VERDICT_CODES: Record<string, string> = {
  "Rent it out": "rent_out",
  "Sell now": "sell_now",
  Buy: "buy",
  "Continue renting": "continue_renting",
};

function toJournalEntry(decision: CapitalDecisionOutput, index: number, shownAt: string, homeValue: number | null, years: number): DecisionJournalEntry {
  return {
    id: `${DEMO_ID_PREFIX}journal-${index + 1}`,
    scenario_type: decision.scenario,
    verdict_shown: VERDICT_CODES[decision.recommendedAction] ?? "insufficient_data",
    card_verdict_line: `${DEMO_ATTRIBUTION_PREFIX} · ${decision.recommendedAction}`,
    card_number_line: `${formatDemoMoney(decision.netAdvantage)} over ${years} years`,
    card_reason_text: `${DEMO_ATTRIBUTION_PREFIX}: ${decision.reasoning}`,
    card_next_step: `${DEMO_ATTRIBUTION_PREFIX}: connect a property to run this evaluation on real figures.`,
    roi_percent_at_time: null,
    confidence_score_at_time: roundDecimals(decision.confidenceScore / PERCENT, 2),
    home_value_at_time: homeValue,
    shown_at: shownAt,
    reconciliation_status: "pending",
    actual_outcome_summary: null,
    variance_from_prediction_pct: null,
    reconciled_at: null,
  };
}

const DEMO_JOURNAL_DATES = ["2026-11-18T10:00:00Z", "2026-12-01T10:00:00Z"] as const;

/**
 * Two demo journal entries, computed from the user's current assumptions by
 * the existing sell-versus-rent and rent-versus-buy calculators.
 */
export function buildDemoDecisionJournal(assumptions: PropertyAssumptions): DecisionJournalEntry[] {
  const inputs = toCapitalInputs(assumptions);
  const homeValue = demoValueEstimate(assumptions).value;
  const decisions = [calculateSellVsRent(inputs), calculateRentVsBuy(inputs)];
  return decisions.map((decision, index) => toJournalEntry(decision, index, DEMO_JOURNAL_DATES[index], homeValue, assumptions.holdingYears));
}
