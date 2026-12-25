/**
 * lib/decisionFigures.ts
 *
 * Which of the shared figures each decision reads, and which of them are
 * needed to get a first answer. The rest have sensible starting values and
 * wait under "Advanced settings". A test moves every figure and checks
 * that a decision lists exactly the ones that change its answer, so nothing
 * can be asked for in vain or left out unseen.
 */

import type { AssumptionKey } from "./assumptionStorage";
import type { DecisionId } from "./decisions";

export interface DecisionFigures {
  essential: readonly AssumptionKey[];
  advanced: readonly AssumptionKey[];
  /** Names that fit the question better than the model's own: somebody selling has no asking price to pay. */
  labels?: Partial<Record<AssumptionKey, string>>;
}

export const ADVANCED_TITLE = "Advanced settings";

const OWNING: readonly AssumptionKey[] = ["loanTermYears", "annualPropertyTaxPercent", "annualInsurance", "annualHoa", "annualMaintenancePercent"];
const YEARLY_RISES: readonly AssumptionKey[] = ["annualRentGrowthPercent", "annualCostInflationPercent"];
const FIRST_FIGURES: readonly AssumptionKey[] = ["homeValue", "monthlyRent", "holdingYears", "downPaymentPercent", "interestRatePercent", "annualAppreciationPercent"];

const PLAIN_LABELS = { holdingYears: "Years you would keep it", annualAppreciationPercent: "Home price growth (%/yr)" } as const;

export const DECISION_FIGURES: Record<DecisionId, DecisionFigures> = {
  rent_vs_buy: { essential: FIRST_FIGURES, advanced: ["closingCostPercent", "sellingCostPercent", ...OWNING, ...YEARLY_RISES], labels: { ...PLAIN_LABELS, holdingYears: "Expected time in the home (years)", homeValue: "Price of the home ($)", monthlyRent: "Rent you pay ($/mo)" } },
  sell_vs_rent: { essential: FIRST_FIGURES, advanced: ["vacancyPercent", "managementPercent", "sellingCostPercent", ...OWNING, ...YEARLY_RISES], labels: { ...PLAIN_LABELS, homeValue: "Home value today ($)", monthlyRent: "Rent it would bring ($/mo)", downPaymentPercent: "Share you own outright (%)", loanTermYears: "Years left on your mortgage" } },
  // These two have figures of their own, which start from the shared ones.
  renovate_vs_sell: { essential: ["homeValue"], advanced: ["sellingCostPercent"], labels: { homeValue: "Home value today ($)" } },
  refinance: { essential: [], advanced: [] },
};

/** The page with all four side by side asks for every shared figure any of them reads. */
export const ALL_DECISION_FIGURES: DecisionFigures = {
  essential: FIRST_FIGURES,
  advanced: ["closingCostPercent", "sellingCostPercent", "vacancyPercent", "managementPercent", ...OWNING, ...YEARLY_RISES],
};
