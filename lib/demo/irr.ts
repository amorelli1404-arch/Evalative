/**
 * lib/demo/irr.ts
 *
 * Internal rate of return by bisection, mirroring the backend's
 * core/investment_metrics.py _solve_irr (same bracket and stopping rule) so
 * the demo investment metrics carry an IRR computed the same way a real
 * property's is.
 */

const IRR_LOWER_BOUND = -0.99;
const IRR_UPPER_BOUND = 10;
const IRR_TOLERANCE = 0.0001;
const IRR_MAX_ITERATIONS = 200;
const PERCENT = 100;
const IRR_DECIMALS_FACTOR = 1000;

/** Net present value of yearly cash flows, the first at time zero. */
export function netPresentValue(cashFlows: readonly number[], rate: number): number {
  return cashFlows.reduce((total, cashFlow, year) => total + cashFlow / Math.pow(1 + rate, year), 0);
}

function toPercent(rate: number): number {
  return Math.round(rate * PERCENT * IRR_DECIMALS_FACTOR) / IRR_DECIMALS_FACTOR;
}

/**
 * Annual IRR (%) of a cash-flow series, or null when no rate between −99%
 * and +1,000% brings its net present value to zero (for example when the
 * cash flows never recover the money put in).
 */
export function solveIrrPercent(cashFlows: readonly number[]): number | null {
  if (cashFlows.length < 2) return null;
  let low = IRR_LOWER_BOUND;
  let high = IRR_UPPER_BOUND;
  let npvLow = netPresentValue(cashFlows, low);
  const npvHigh = netPresentValue(cashFlows, high);
  if (!Number.isFinite(npvLow) || !Number.isFinite(npvHigh)) return null;
  if (npvLow === 0) return toPercent(low);
  if (npvHigh === 0) return toPercent(high);
  if (npvLow > 0 === npvHigh > 0) return null;

  for (let i = 0; i < IRR_MAX_ITERATIONS; i += 1) {
    const mid = (low + high) / 2;
    const npvMid = netPresentValue(cashFlows, mid);
    if (Math.abs(npvMid) < IRR_TOLERANCE || high - low < IRR_TOLERANCE) return toPercent(mid);
    if (npvMid > 0 === npvLow > 0) {
      low = mid;
      npvLow = npvMid;
    } else {
      high = mid;
    }
  }
  return toPercent((low + high) / 2);
}
