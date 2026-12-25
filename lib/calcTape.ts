import { computeMockEvaluation, LOCAL_MARKET_MULTIPLIER, NATIONAL_BASELINE_COST, NATIONAL_RECOUP_RATE } from "./mockEvaluation";
import { DEFAULT_ASSUMPTIONS, REINVESTMENT_RETURN_PERCENT, rentVsBuyBreakdown, sellVsRentBreakdown, toCapitalInputs } from "./premiumTypes";
import type { SampleDecision } from "./marketingSamples";

/**
 * lib/calcTape.ts
 *
 * The working behind each sample figure, line by line, as an adding machine
 * would print it. Every line is computed here from the same inputs the demo
 * engine uses, and calcTape.test.ts adds the printed lines up again: they
 * must give the printed result, and the printed result must be the card's.
 *
 * The site prints the rent-or-buy tape (method/figures.ts). The other two are
 * kept as a check of the sample figures beside them.
 */

export type TapeOp = "" | "+" | "−" | "×" | "÷" | "=";

export interface TapeLine {
  label: string;
  /** Printed figure without the sign: "$201,600", "0.96". */
  figure: string;
  op: TapeOp;
  /** The number behind the figure, rounded as printed. */
  value: number;
  /** A sub-total or the result. */
  strong?: boolean;
}

const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const money = (label: string, value: number, op: TapeOp, strong = false): TapeLine => ({
  label,
  figure: `$${whole(Math.abs(value))}`,
  op,
  value: Math.round(Math.abs(value)),
  strong,
});
const factor = (label: string, value: number, op: TapeOp): TapeLine => ({ label, figure: value.toFixed(2), op, value });

const A = toCapitalInputs(DEFAULT_ASSUMPTIONS);
const MONTHS = A.holdingYears * 12;

/** The last line takes the rounding of the others (a dollar or two), so the tape adds up as printed. */
function settle(lines: TapeLine[], result: number): TapeLine[] {
  const sum = lines.reduce((s, l) => s + (l.op === "−" ? -l.value : l.value), 0);
  const off = result - sum;
  if (off === 0 || Math.abs(off) > 2) return lines;
  const last = lines[lines.length - 1];
  const value = last.value + (last.op === "−" ? -off : off);
  return [...lines.slice(0, -1), { ...last, value, figure: `$${whole(value)}` }];
}

function rentOrBuy(): TapeLine[] {
  const b = rentVsBuyBreakdown(A);
  const result = Math.round(b.netRentCost - b.totalBuyCost);
  return [
    ...settle(
      [
        money(`Rent you don't pay, ${MONTHS} months`, b.totalRentCost, "+"),
        money(`Gain in home value, ${A.annualAppreciationPercent}% a year`, b.equityGained, "+"),
        money("Part of the loan you repay", b.principalRepaid, "+"),
        money(`Selling costs later, ${A.sellingCostPercent}%`, b.sellingCosts, "−"),
        money(`Earnings if you invest instead, ${REINVESTMENT_RETURN_PERCENT}% a year`, b.investmentEarnings, b.investmentEarnings < 0 ? "+" : "−"),
        money(`Cost of owning, ${MONTHS} months`, b.ownershipPayments, "−"),
      ],
      result,
    ),
    money(result > 0 ? "Buying is ahead by" : "Renting is ahead by", result, "=", true),
  ];
}

function sellOrRent(): TapeLine[] {
  const b = sellVsRentBreakdown(A);
  const net = b.rentalCashFlow;
  const result = Math.round(b.rentPathValue - b.sellPathValue);
  const rentAhead = result > 0;
  // The path that wins comes first and the other is taken from it, so the result is never negative.
  const op = (sign: 1 | -1): TapeOp => (sign > 0 === rentAhead ? "+" : "−");
  const keep = [
    money(`Home value in ${A.holdingYears} years if you rent it out`, b.futureValue, op(1)),
    money("Loan you would still owe then", A.loanBalanceAtExit, op(-1)),
    money("Selling costs you would pay then", b.futureSellingCosts, op(-1)),
    money(net < 0 ? "Costs the rent doesn't cover" : "Rent left after costs", net, op(net < 0 ? -1 : 1)),
  ];
  const now = money(`Money from selling now, after ${A.holdingYears} years at ${REINVESTMENT_RETURN_PERCENT}% a year`, b.sellPathValue, op(-1));
  const lines = rentAhead ? [...keep, now] : [now, ...keep];
  return [...settle(lines, Math.abs(result)), money(rentAhead ? "Renting it out is ahead by" : "Selling is ahead by", result, "=", true)];
}

const KITCHENS = { minor_kitchen_remodel: "Minor kitchen remodel", major_kitchen_remodel: "Major kitchen remodel" } as const;

export function renovationTape(kind: keyof typeof KITCHENS): TapeLine[] {
  const { evaluation } = computeMockEvaluation(kind);
  const cost = NATIONAL_BASELINE_COST[kind];
  return [
    money(KITCHENS[kind], cost, ""),
    factor("Sample share that comes back", NATIONAL_RECOUP_RATE[kind], "×"),
    factor("Made-up local price factor", LOCAL_MARKET_MULTIPLIER, "×"),
    money("Value added", evaluation.value_added ?? 0, "=", true),
    money("Cost", cost, "÷"),
    { label: "Comes back as home value", figure: `${evaluation.roi_percent}%`, op: "=", value: evaluation.roi_percent ?? 0, strong: true },
  ];
}

export const TAPES: Record<SampleDecision, TapeLine[]> = {
  renovation_evaluation: renovationTape("minor_kitchen_remodel"),
  sell_vs_rent: sellOrRent(),
  rent_vs_buy: rentOrBuy(),
};
