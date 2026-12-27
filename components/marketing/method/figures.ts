import { SAMPLE_PRICES, SAMPLE_RANGE, SAMPLE_SALES, SAMPLE_VALUATION } from "../../../lib/marketingValuation";

/**
 * components/marketing/method/figures.ts
 *
 * What the sheet of "Price a listing" shows for each step: the sales, the
 * same sales adjusted, and the range with the three prices. Nothing is typed
 * in here: every figure is the sample valuation's own (lib/marketingValuation.ts).
 */

export interface Row {
  label: string;
  value: string;
  /** A second line under the label. */
  note?: string;
}

/** Step 1: what each home sold for. */
export const SALE_ROWS: readonly Row[] = SAMPLE_SALES.map(({ address, soldFor }) => ({ label: address, value: soldFor }));

/** Step 2: the same homes, with the adjustment, its reasons and the adjusted price. */
export const ADJUSTED_ROWS: readonly Row[] = SAMPLE_SALES.map(({ address, adjustment, reasons, adjusted }) => ({
  label: address,
  note: reasons.length === 0 ? "No adjustment" : `${adjustment}: ${reasons.join(", ")}`,
  value: adjusted,
}));

/** Step 3: what stands under the range. */
export const RESULT_ROWS: readonly Row[] = [
  { label: "Midpoint", value: SAMPLE_VALUATION.midpoint },
  ...(SAMPLE_VALUATION.evidence === null ? [] : [{ label: "Evidence", value: SAMPLE_VALUATION.evidence }]),
  ...SAMPLE_PRICES.map(({ label, price }) => ({ label, value: price })),
];

/** Room at both ends of the drawing, as a share of what it shows. */
const ROOM = 0.06;
const amounts = [SAMPLE_RANGE.low, SAMPLE_RANGE.high, ...SAMPLE_PRICES.map(({ amount }) => amount)];
const lowest = Math.min(...amounts);
const span = Math.max(...amounts) - lowest;
/** Where an amount stands along the drawing, in percent from the left. */
const along = (amount: number): number => ((amount - lowest) / span + ROOM) * (100 / (1 + 2 * ROOM));
const percent = (value: number): string => `${value.toFixed(2)}%`;

/** The drawing of step 3: the range as a bar, the three prices as dots. */
export const GAUGE = {
  range: { left: percent(along(SAMPLE_RANGE.low)), width: percent(along(SAMPLE_RANGE.high) - along(SAMPLE_RANGE.low)) },
  prices: SAMPLE_PRICES.map(({ key, amount }) => ({ key, left: percent(along(amount)) })),
};
