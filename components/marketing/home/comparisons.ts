// components/marketing/home/comparisons.ts
//
// The sample comparisons on the homepage: the dashboard's own four decisions
// (lib/decisions.ts) for its own sample home. Worked out when the page is
// built, so nothing here is typed in and the browser never loads the formulas.

import { rentVsBuyInsight, refinanceInsight, renovateVsSellInsight, sellVsRentInsight, type DecisionInsight } from "../../../lib/decisionInsight";
import { decideAll, refinanceInputsFrom, renovateVsSellInputsFrom, type DecisionId } from "../../../lib/decisions";
import { DEFAULT_ASSUMPTIONS as HOME, rentVsBuyBreakdown, toCapitalInputs } from "../../../lib/premiumTypes";
import { decisionHref } from "../dashboard/links";

export const usd = (amount: number) => `$${Math.round(amount).toLocaleString("en-US")}`;

export interface ComparisonBar {
  label: string;
  amount: string;
  /** Length of the bar, 0 to 100, from zero. */
  percent: number;
  isAhead: boolean;
}

export interface Comparison {
  id: DecisionId;
  tab: string;
  question: string;
  answer: string;
  /** "$80,755 ahead over 7 years". */
  difference: string;
  /** What the bars measure, and which way is better. */
  measure: string;
  bars: ComparisonBar[];
  reason: string;
  /** The figure the answer depends on most, and where it turns. */
  depends: string;
  assumptions: string[];
  href: string;
}

const COPY: Record<DecisionId, { tab: string; question: string; measure: string }> = {
  rent_vs_buy: { tab: "Buy or rent", question: "Buy this home to live in, or keep renting?", measure: `Net cost over ${HOME.holdingYears} years. Lower is better.` },
  sell_vs_rent: { tab: "Sell or rent out", question: "Sell this home now, or keep it and rent it out?", measure: `What you would have after ${HOME.holdingYears} years. Higher is better.` },
  renovate_vs_sell: { tab: "Renovate or sell", question: "Update the kitchen before selling, or sell as is?", measure: "What the sale would leave you. Higher is better." },
  refinance: { tab: "Refinance or keep", question: "Refinance at the same rate, or keep the mortgage?", measure: `Paid over ${HOME.holdingYears} years, plus what you would still owe. Lower is better.` },
};

const RENOVATION = renovateVsSellInputsFrom(HOME, "kitchen_minor");
const REFINANCE = refinanceInputsFrom(HOME);

const INSIGHT: Record<DecisionId, DecisionInsight> = {
  rent_vs_buy: rentVsBuyInsight(HOME),
  sell_vs_rent: sellVsRentInsight(HOME),
  renovate_vs_sell: renovateVsSellInsight(RENOVATION),
  refinance: refinanceInsight(REFINANCE),
};

export const COMPARISONS: readonly Comparison[] = decideAll(HOME, RENOVATION, REFINANCE).flatMap((report) => {
  if (report.status !== "ok") return [];
  const longest = Math.max(...report.options.map(({ endPosition }) => Math.abs(endPosition)));
  const { reason, assumption, entered, dependence } = INSIGHT[report.id];
  return [
    {
      id: report.id,
      ...COPY[report.id],
      answer: report.recommendation,
      difference: `${usd(report.advantage)} ahead ${report.horizon}`,
      bars: report.options.map(({ key, label, endPosition }) => ({
        label,
        amount: usd(Math.abs(endPosition)),
        percent: longest === 0 ? 0 : (Math.abs(endPosition) / longest) * 100,
        isAhead: key === report.recommendedKey,
      })),
      reason,
      depends: `${assumption}, set at ${entered}. ${dependence}`,
      assumptions: report.assumptions,
      href: decisionHref(report.id),
    },
  ];
});

export interface CalculationLine {
  label: string;
  amount: string;
}

const COST = rentVsBuyBreakdown(toCapitalInputs(HOME));

/** Buying or renting the sample home, line by line, as the dashboard adds it up. */
export const WORKED_EXAMPLE: { rent: CalculationLine[]; buy: CalculationLine[]; rentTotal: string; buyTotal: string; difference: string } = {
  rent: [{ label: `${usd(HOME.monthlyRent)} rent × ${HOME.holdingYears * 12} months`, amount: usd(COST.totalRentCost) }],
  buy: [
    { label: "Loan payments, property tax, insurance and upkeep", amount: usd(COST.ownershipPayments) },
    { label: `Cost of selling at the end (${HOME.sellingCostPercent}%)`, amount: `+ ${usd(COST.sellingCosts)}` },
    { label: "Loan repaid, which stays yours", amount: `− ${usd(COST.principalRepaid)}` },
    { label: `Rise in the home's value (${HOME.annualAppreciationPercent}% a year)`, amount: `− ${usd(COST.equityGained)}` },
  ],
  rentTotal: usd(COST.totalRentCost),
  buyTotal: usd(COST.totalBuyCost),
  difference: usd(Math.abs(COST.totalRentCost - COST.totalBuyCost)),
};

/** The sample home in a line, for the labels. */
export const SAMPLE_LINE = `${usd(HOME.homeValue)} sample home, ${HOME.interestRatePercent}% mortgage rate, kept for ${HOME.holdingYears} years`;
