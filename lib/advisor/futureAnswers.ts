/**
 * lib/advisor/futureAnswers.ts
 *
 * Rent, equity, selling later, and what a change in prices or in the
 * mortgage rate does. Each is the investment scenario run again with one
 * input moved. Figures that rest on the rent are left out while the rent
 * is still the model's starting one.
 */

import { appreciationForSalePrice } from "../salePrice";
import { calculateDayOneEquity } from "../capitalReturn";
import { rentAndCostSentence } from "../growthCopy";
import { calculateFinancing, calculateInvestmentScenario, calculateScenarioCases, toFinancingInputs, toInvestmentScenarioInputs, type InvestmentScenarioInputs } from "../premiumTypes";
import { COST_KEYS, GO, LOAN_KEYS, about, askedRow, assumptionRow, assumptionRows, costGaps, growthGaps, hasPrice, hasRent, isStartingGrowth, isStartingLoan, liveSource, loadingGaps, loanGaps, loanLead, money, noPrice, ownSource, percent, priceName, rentGap, sentence, signedMoney } from "./figures";
import { pointsText, yearsText } from "./params";
import type { AdvisorContext, AnswerBody, AnswerFigure, AnswerStatus, QuestionParams } from "./types";

const inputsOf = (ctx: AdvisorContext): InvestmentScenarioInputs => toInvestmentScenarioInputs(ctx.assumptions);
/** Complete only when neither the rent nor the loan is a starting figure. */
const statusOf = (ctx: AdvisorContext, needsRent = true): AnswerStatus => ((needsRent && !hasRent(ctx)) || isStartingLoan(ctx) ? "partial" : "answered");
const aMonth = (value: number): string => (Math.round(value) < 0 ? `costs ${money(-value)} a month to hold` : `leaves ${money(value)} a month`);

/** The price a projection starts from, said once so nobody takes it for a valuation. */
const startingPoint = (ctx: AdvisorContext): string => `It starts from ${priceName(ctx)}, ${money(ctx.assumptions.homeValue)}.`;

function rentFigures(ctx: AdvisorContext): AnswerFigure[] {
  const { rentEstimate, rentListings, evidence } = ctx;
  const isSample = ctx.kind === "sample";
  return [
    ...(rentEstimate ? [{ label: isSample ? "Sample rent estimate" : "RentCast rent estimate", value: `${money(rentEstimate.value)} a month` }] : []),
    ...(rentEstimate?.confidence != null ? [{ label: "Confidence reported", value: percent(Math.round(rentEstimate.confidence * 100)) }] : []),
    ...(rentListings ? [{ label: `Advertised rents nearby (${rentListings.count})`, value: `${money(rentListings.lowRent)} to ${money(rentListings.highRent)}` }] : []),
    ...(rentListings?.impliedRent != null && !evidence.isStartingArea ? [{ label: "Worked out from rent per square foot", value: `${money(rentListings.impliedRent)} a month` }] : []),
    // A rent that is the estimate itself is already in the list.
    ...(hasRent(ctx) && ctx.assumptions.monthlyRent !== ctx.live.monthlyRent ? [{ label: isSample ? "Rent in the sample figures" : "Rent you entered", value: `${money(ctx.assumptions.monthlyRent)} a month` }] : []),
  ];
}

export function answerRent(ctx: AdvisorContext): AnswerBody {
  const estimate = ctx.rentEstimate;
  const rent = estimate?.value ?? (hasRent(ctx) ? ctx.assumptions.monthlyRent : null);
  const market = estimate ? [] : ["There is no market rent for this home here, so the rent has not been checked."];
  if (rent === null) {
    const { monthlyRent } = ctx.assumptions;
    return {
      status: "missing",
      headline: "I can't say yet, because this home has no rent estimate and no rent has been entered.",
      figures: rentFigures(ctx),
      gaps: [monthlyRent > 0 ? `The rent in the figures is ${money(monthlyRent)}, the model's starting figure. If that really is your rent, Rental already shows what it leaves.` : "The rent is empty.", ...loadingGaps(ctx)],
      actions: [{ ...GO.figures, label: "Enter the rent under Investment" }, GO.rental],
    };
  }
  const canCost = hasPrice(ctx);
  const cashFlow = calculateInvestmentScenario({ ...inputsOf(ctx), monthlyRent: rent }).monthlyCashFlow;
  const payment = calculateFinancing(toFinancingInputs(ctx.assumptions)).monthlyMortgagePayment;
  const opening = estimate ? `The rent estimate is ${money(rent)} a month` : `At the ${money(rent)} a month ${ctx.kind === "sample" ? "in the sample figures" : "you entered"}`;
  const joined = estimate ? `${opening}, which ${aMonth(cashFlow)}` : `${opening}, the home ${aMonth(cashFlow)}`;
  return {
    status: canCost && estimate ? statusOf(ctx, false) : "partial",
    headline: canCost ? `${joined} after costs and the mortgage${isStartingLoan(ctx) ? ", on the model's starting loan" : ""}.` : `${opening}, but what that leaves cannot be worked out without the price.`,
    figures: [
      ...rentFigures(ctx),
      ...(canCost ? [{ label: "Mortgage payment", value: `${money(payment)} a month` }, { label: "Left each month, first year", value: signedMoney(cashFlow), isStrong: true }] : []),
    ],
    assumptions: canCost ? assumptionRows(ctx, ["homeValue", ...(estimate ? [] : ["monthlyRent" as const]), ...LOAN_KEYS, ...COST_KEYS]) : [],
    ...(canCost ? { method: "Rent, less empty months, management, tax, insurance, HOA, maintenance and the mortgage payment. Income tax is not counted." } : {}),
    sources: [...(estimate ? [liveSource(ctx, "RentCast rent estimate", estimate.asOf, "Based on advertised rents, not signed leases.")] : []), ownSource(ctx)],
    gaps: [
      ...market,
      ...(canCost ? [...costGaps(ctx), ...loanGaps(ctx)] : ["The price is not entered, and tax, maintenance and the mortgage all depend on it."]),
      ...(ctx.assumptions.vacancyPercent === 0 && canCost ? ["No empty months are allowed for."] : []),
    ],
    actions: [GO.rental, GO.figures],
  };
}

export function answerEquity(ctx: AdvisorContext, { years = 0 }: QuestionParams): AnswerBody {
  if (!hasPrice(ctx)) return noPrice(ctx, "Projecting equity");
  const inputs = inputsOf(ctx);
  const now = calculateInvestmentScenario({ ...inputs, holdingYears: 0 });
  const { base, pessimistic, optimistic } = calculateScenarioCases({ ...inputs, holdingYears: years });
  const { annualAppreciationPercent } = ctx.assumptions;
  return {
    status: isStartingGrowth(ctx) ? "partial" : statusOf(ctx, false),
    headline: sentence(`${loanLead(ctx)}equity could be about ${about(base.totalEquityAtExit)} in ${yearsText(years)} if prices change by ${percent(annualAppreciationPercent)} a year.`),
    figures: [
      { label: "Equity on these figures today", value: money(now.totalEquityAtExit) },
      { label: `Projected value in ${yearsText(years)}`, value: money(base.projectedValueAtExit) },
      { label: "Loan still owed then", value: money(base.remainingLoanBalanceAtExit) },
      { label: `Equity in ${yearsText(years)}`, value: money(base.totalEquityAtExit), isStrong: true },
      { label: "With slower or faster growth", value: `${money(pessimistic.totalEquityAtExit)} to ${money(optimistic.totalEquityAtExit)}` },
    ],
    assumptions: [askedRow("Years from now", yearsText(years)), ...assumptionRows(ctx, ["homeValue", "annualAppreciationPercent", ...LOAN_KEYS])],
    method: `${startingPoint(ctx)} Equity is the projected value less the loan still owed. The range is the workspace's standard slower and faster growth cases.`,
    sources: [ownSource(ctx)],
    gaps: [...growthGaps(ctx), ...loanGaps(ctx), "Selling costs are not taken off. Ask about selling to see what would be left in hand."],
    actions: [GO.scenarios, GO.figures],
  };
}

export function answerSellLater(ctx: AdvisorContext, { years = 0 }: QuestionParams): AnswerBody {
  if (!hasPrice(ctx)) return noPrice(ctx, "Projecting a sale");
  const { base, pessimistic, optimistic } = calculateScenarioCases({ ...inputsOf(ctx), holdingYears: years });
  const proceeds = base.netSaleProceedsAtExit;
  const result = proceeds < 0 ? `selling in ${yearsText(years)} would fall about ${about(-proceeds)} short of paying off the loan` : `selling in ${yearsText(years)} would leave about ${about(proceeds)} after selling costs and the loan`;
  const isRentKnown = hasRent(ctx);
  const hasRenovation = isRentKnown && ctx.assumptions.renovationBudget > 0;
  return {
    status: isStartingGrowth(ctx) ? "partial" : statusOf(ctx),
    headline: sentence(`${loanLead(ctx)}${result}, if prices change by ${percent(ctx.assumptions.annualAppreciationPercent)} a year.`),
    figures: [
      { label: "Projected sale price", value: money(base.projectedValueAtExit) },
      { label: "Selling costs", value: money(base.totalEquityAtExit - proceeds) },
      { label: "Loan paid off", value: money(base.remainingLoanBalanceAtExit) },
      { label: "Left from the sale", value: money(proceeds), isStrong: true },
      { label: "With slower or faster growth", value: `${money(pessimistic.netSaleProceedsAtExit)} to ${money(optimistic.netSaleProceedsAtExit)}` },
      ...(isRentKnown ? [{ label: "Rental cash flow until then", value: signedMoney(base.cumulativeCashFlow) }, { label: "Profit on the cash put in", value: signedMoney(base.netProfit) }] : []),
    ],
    assumptions: [
      askedRow("Years from now", yearsText(years)),
      ...assumptionRows(ctx, ["homeValue", "annualAppreciationPercent", "sellingCostPercent", ...LOAN_KEYS, ...(isRentKnown ? ["monthlyRent" as const, ...COST_KEYS, "closingCostPercent" as const, "renovationBudget" as const] : [])]),
    ],
    method: `${startingPoint(ctx)} The sale price less selling costs and the loan still owed.${isRentKnown ? ` The profit line adds rental cash flow and takes off the cash put in (down payment, closing costs and renovation budget), as if the home were bought today and rented out. ${rentAndCostSentence(ctx.assumptions)}` : ""}`,
    sources: [ownSource(ctx)],
    gaps: [...growthGaps(ctx), ...loanGaps(ctx), ...(isRentKnown ? [] : [rentGap(ctx)]), ...(hasRenovation ? ["The renovation budget is counted as a cost, with nothing added to the sale price for it."] : []), "Tax on the sale is not counted."],
    actions: [GO.scenarios, GO.figures],
  };
}

export function answerPriceChange(ctx: AdvisorContext, { percent: change = 0 }: QuestionParams): AnswerBody {
  if (!hasPrice(ctx)) return noPrice(ctx, "Testing a change in prices");
  const inputs = inputsOf(ctx);
  const { homeValue, holdingYears } = ctx.assumptions;
  const factor = 1 + change / 100;
  const loan = calculateInvestmentScenario({ ...inputs, holdingYears: 0 }).remainingLoanBalanceAtExit;
  const newValue = homeValue * factor;
  // Whole dollars: a fall equal to the down payment leaves exactly nothing, not a hair below it. Adding 0 clears a negative zero.
  const before = Math.round(calculateDayOneEquity(homeValue, loan)?.equity ?? 0) + 0;
  const after = Math.round(calculateDayOneEquity(newValue, loan)?.equity ?? 0) + 0;
  const base = calculateInvestmentScenario(inputs);
  const rate = appreciationForSalePrice(homeValue, base.projectedValueAtExit * factor, holdingYears);
  const changed = rate === null ? null : calculateInvestmentScenario({ ...inputs, annualAppreciationPercent: rate });
  const size = `${change < 0 ? "a fall" : "a rise"} of ${Math.abs(change)}% would ${change < 0 ? "take" : "add"} about ${about(Math.abs(newValue - homeValue))} ${change < 0 ? "off" : "to"} the value`;
  const leaves = after === 0 ? "leave no equity" : after < 0 ? `leave the home worth about ${about(-after)} less than the loan` : `leave about ${about(after)} of equity`;
  return {
    status: statusOf(ctx),
    headline: sentence(`${loanLead(ctx)}${size} and ${leaves}.`),
    figures: [
      { label: `Value after ${change < 0 ? "the fall" : "the rise"}`, value: money(newValue) },
      { label: "Equity before", value: money(before) },
      { label: "Equity after", value: money(after), isStrong: true },
      ...(changed ? [{ label: `Left from a sale in ${yearsText(holdingYears)}, as planned`, value: money(base.netSaleProceedsAtExit) }, { label: "The same sale at the changed price", value: money(changed.netSaleProceedsAtExit) }] : []),
      ...(changed && hasRent(ctx) ? [{ label: "Change in total profit at that sale", value: signedMoney(changed.netProfit - base.netProfit) }] : []),
    ],
    assumptions: [askedRow("Change in prices", percent(change)), ...assumptionRows(ctx, ["homeValue", ...LOAN_KEYS, "holdingYears", "annualAppreciationPercent", "sellingCostPercent"])],
    method: `${startingPoint(ctx)} The first figures move that price today and leave the loan as it is. The sale lines move the projected price when you sell instead.`,
    sources: [ownSource(ctx)],
    gaps: ["This shows what a change would do. It does not say how likely one is.", ...loanGaps(ctx), ...(hasRent(ctx) ? [] : [rentGap(ctx)])],
    actions: [GO.scenarios, { label: "Open the local market", tab: "market_intelligence" }],
  };
}

export function answerRateChange(ctx: AdvisorContext, { points = 0 }: QuestionParams): AnswerBody {
  if (!hasPrice(ctx)) return noPrice(ctx, "Working out a mortgage payment");
  const { interestRatePercent, downPaymentPercent } = ctx.assumptions;
  if (downPaymentPercent >= 100) {
    return { status: "answered", headline: "Nothing would change, because these figures have no loan.", assumptions: assumptionRows(ctx, ["downPaymentPercent"]), sources: [ownSource(ctx)], gaps: ["The down payment is set to the whole price."], actions: [GO.figures] };
  }
  const newRate = Number((interestRatePercent + points).toFixed(3));
  const before = calculateFinancing(toFinancingInputs(ctx.assumptions));
  const after = calculateFinancing(toFinancingInputs({ ...ctx.assumptions, interestRatePercent: newRate }));
  const difference = after.monthlyMortgagePayment - before.monthlyMortgagePayment;
  const move = Math.round(difference) === 0 ? "the payment would stay the same" : `the payment would ${difference > 0 ? "rise" : "fall"} by ${money(Math.abs(difference))} a month`;
  return {
    status: statusOf(ctx),
    headline: sentence(`${loanLead(ctx)}${move}, at ${percent(newRate)} instead of ${percent(interestRatePercent)}.`),
    figures: [
      { label: `Payment at ${percent(interestRatePercent)}`, value: `${money(before.monthlyMortgagePayment)} a month` },
      { label: `Payment at ${percent(newRate)}`, value: `${money(after.monthlyMortgagePayment)} a month` },
      { label: "Difference", value: `${signedMoney(difference)} a month`, isStrong: true },
      ...(hasRent(ctx) ? [{ label: "Left each month now", value: signedMoney(before.monthlyRentalYield) }, { label: "Left each month at the new rate", value: signedMoney(after.monthlyRentalYield) }] : []),
    ],
    assumptions: [askedRow("Change in rate", `${points < 0 ? "Down" : "Up"} ${pointsText(points)}`), ...assumptionRows(ctx, ["homeValue", ...LOAN_KEYS]), ...(hasRent(ctx) ? [assumptionRow(ctx, "monthlyRent")] : [])],
    method: "The standard fixed-payment mortgage formula, worked out at both rates for the whole loan.",
    sources: [ownSource(ctx)],
    gaps: ["A fixed-rate mortgage you already have does not change. This applies to a new loan, a refinance or an adjustable rate.", ...loanGaps(ctx), ...(hasRent(ctx) ? [] : [rentGap(ctx)])],
    actions: [GO.figures, { label: ctx.tier === "max" ? "Open Mortgage rate changes" : "See what Max includes", tab: "micro_market" }],
  };
}
