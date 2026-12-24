/**
 * lib/advisor/params.ts
 *
 * The number in a question, settled on one the calculators support. A
 * missing number takes a stated default and an out-of-range one is pulled
 * in; either way the answer says so.
 */

import type { PropertyAssumptions } from "../premiumTypes";
import { RISK_SHOCKS } from "../riskScenarios";
import type { AdvisorContext, NumberLimits, QuestionId, QuestionParams } from "./types";

/** A fall of 100% or more has no meaning in the projection. */
export const PRICE_CHANGE_LIMITS: NumberLimits = { min: -90, max: 100 };

type ParamContext = Pick<AdvisorContext, "limits"> & { assumptions: Pick<PropertyAssumptions, "holdingYears" | "interestRatePercent"> };

export interface ResolvedParams {
  params: QuestionParams;
  /** What was assumed or changed about the number, as sentences. */
  notes: string[];
}

const isNumber = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value);
const clamp = (value: number, { min, max }: NumberLimits): number => Math.min(max, Math.max(min, value));
/** Three decimals: enough for an eighth of a point, and no floating-point tails. */
const tidy = (value: number): number => Math.round(value * 1000) / 1000;

export const yearsText = (years: number): string => `${tidy(years)} ${tidy(years) === 1 ? "year" : "years"}`;
export const pointsText = (points: number): string => `${tidy(Math.abs(points))} ${Math.abs(tidy(points)) === 1 ? "point" : "points"}`;

function resolveYears({ years }: QuestionParams, { assumptions, limits }: ParamContext): ResolvedParams {
  if (!isNumber(years)) {
    const own = clamp(assumptions.holdingYears, limits.years);
    return { params: { years: own }, notes: [`No number of years was given, so this uses the years you keep it in the figures: ${yearsText(own)}.`] };
  }
  const settled = tidy(clamp(years, limits.years));
  const isMoved = settled !== tidy(years);
  return { params: { years: settled }, notes: isMoved ? [`The model works from ${limits.years.min} to ${limits.years.max} years, so this uses ${yearsText(settled)}.`] : [] };
}

function resolvePercent({ percent }: QuestionParams): ResolvedParams {
  if (!isNumber(percent)) {
    return { params: { percent: -RISK_SHOCKS.valueFallPercent }, notes: [`No percentage was given, so this uses the workspace's standard test, a ${RISK_SHOCKS.valueFallPercent}% fall.`] };
  }
  const settled = tidy(clamp(percent, PRICE_CHANGE_LIMITS));
  const isMoved = settled !== tidy(percent);
  return { params: { percent: settled }, notes: isMoved ? [`The model takes a fall of up to ${-PRICE_CHANGE_LIMITS.min}% or a rise of up to ${PRICE_CHANGE_LIMITS.max}%, so this uses ${Math.abs(settled)}%.`] : [] };
}

function resolvePoints({ points, targetRate }: QuestionParams, { assumptions, limits }: ParamContext): ResolvedParams {
  const rate = assumptions.interestRatePercent;
  const isDefault = !isNumber(points) && !isNumber(targetRate);
  const wanted = isNumber(targetRate) ? targetRate : rate + (isNumber(points) ? points : RISK_SHOCKS.ratePoints);
  const newRate = clamp(wanted, limits.rate);
  const notes = [
    ...(isDefault ? [`No size was given, so this uses the workspace's standard test, ${pointsText(RISK_SHOCKS.ratePoints)}.`] : []),
    ...(newRate !== wanted ? [`The model takes rates from ${limits.rate.min}% to ${limits.rate.max}%, so this uses ${newRate}%.`] : []),
  ];
  return { params: { points: tidy(newRate - rate) }, notes };
}

export function resolveParams(id: QuestionId, params: QuestionParams, context: ParamContext): ResolvedParams {
  if (id === "sell_later" || id === "equity") return resolveYears(params, context);
  if (id === "price_change") return resolvePercent(params);
  if (id === "rate_change") return resolvePoints(params, context);
  return { params: {}, notes: [] };
}

export interface ParamControl extends NumberLimits {
  label: string;
  value: number;
  step: number;
  toParams: (value: number) => QuestionParams;
}

/** The field that changes a question's number in place; null for a question without one. */
export function paramControl(id: QuestionId, params: QuestionParams, context: ParamContext): ParamControl | null {
  const settled = resolveParams(id, params, context).params;
  if (settled.years !== undefined) return { ...context.limits.years, label: "Years from now", value: settled.years, step: 1, toParams: (years) => ({ years }) };
  if (settled.percent !== undefined) return { ...PRICE_CHANGE_LIMITS, label: "Change in prices (%)", value: settled.percent, step: 1, toParams: (percent) => ({ percent }) };
  if (settled.points !== undefined) {
    const { min, max } = context.limits.rate;
    const rate = context.assumptions.interestRatePercent;
    return { min: tidy(min - rate), max: tidy(max - rate), label: "Change in rate (points)", value: settled.points, step: 0.25, toParams: (points) => ({ points }) };
  }
  return null;
}
