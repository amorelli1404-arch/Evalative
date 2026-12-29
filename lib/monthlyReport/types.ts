/**
 * lib/monthlyReport/types.ts
 *
 * What one monthly report holds, as schemas, because it is read back from
 * this browser's storage: a damaged figure reads as missing, a damaged home
 * or month is dropped, and nothing is guessed in its place.
 *
 * A price the user entered and an estimate are never the same kind of figure,
 * so every value says which one it is.
 */

import { z } from "zod";
import { MAX_KEPT } from "../keptLimit";
import { isLocalId } from "../localPortfolio";

const MAX_TEXT = 600;
export const MAX_COMPARABLES = 5;
const MAX_ADVICE = 4;
const MAX_SAVED_SCENARIOS = 3;

const text = z.string().trim().min(1).max(MAX_TEXT);
const optionalText = text.nullable().catch(null);
const figure = z.number().nullable().catch(null);
const positiveFigure = z.number().positive().nullable().catch(null);
const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)));
const optionalDate = isoDate.nullable().catch(null);

/** A list whose damaged entries are dropped rather than taking the rest with them. */
const listOf = <T extends z.ZodType>(entry: T, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((items) =>
      items
        .flatMap((item): z.output<T>[] => {
          const parsed = entry.safeParse(item);
          return parsed.success ? [parsed.data] : [];
        })
        .slice(0, max),
    );

const valueSchema = z.object({
  amount: z.number().positive(),
  /** "entered": the price the user typed in. "estimate": an automated valuation. */
  basis: z.enum(["entered", "estimate"]),
  asOf: optionalDate,
});

const scenarioSchema = z.object({
  name: text,
  monthlyCashFlow: z.number(),
  cashInvested: z.number(),
  netProfit: z.number(),
  holdingYears: z.number().nonnegative(),
});

const planSchema = z.object({
  projectCount: z.number().int().positive(),
  cost: z.number().positive(),
  valueAdded: z.number().nonnegative(),
  /** Null when it would rest on the model's starting price. */
  netGain: figure,
  usesNationalAverages: z.boolean().catch(true),
});

const comparableSchema = z.object({ address: text, askingPrice: positiveFigure, sqft: positiveFigure, distanceMiles: figure });
const comparablesSchema = z.object({ source: text, asOf: optionalDate, total: z.number().int().positive(), rows: listOf(comparableSchema, MAX_COMPARABLES) });

const marketSchema = z.object({
  zipCode: text,
  month: isoDate,
  medianAskingPrice: positiveFigure,
  medianAskingPriceYearChange: figure,
  medianDaysOnMarket: figure,
  homesForSale: figure,
  isSmallSample: z.boolean().catch(false),
  source: text,
});

const rentalSchema = z.object({
  /** The latest rent estimate on record, with its own date. */
  estimate: z.object({ monthlyRent: z.number().positive(), asOf: isoDate }).nullable().catch(null),
  listings: z.object({ count: z.number().int().positive(), medianRent: z.number().positive(), lowRent: z.number().positive(), highRent: z.number().positive() }).nullable().catch(null),
  source: text,
});

const mortgageRateSchema = z.object({ percent: z.number().positive(), weekEnding: optionalDate, source: text });

const opportunitySchema = z.object({ title: text, detail: text, basis: text });
/** `isAssessed` is false when a figure was missing, so no opportunity could be looked for. */
const adviceSchema = z.object({ isAssessed: z.boolean().optional().catch(undefined), opportunities: listOf(opportunitySchema, MAX_ADVICE), nextStep: optionalText });

export const homeSchema = z
  .object({
    id: text,
    title: text,
    locality: z.string().max(MAX_TEXT).catch(""),
    status: z.enum(["own", "synced", "pending", "failed"]),
    value: valueSchema.nullable().catch(null),
    monthlyRent: positiveFigure,
    equity: figure,
    monthlyCashFlow: figure,
    /** Figures of a browser-kept home still at the model's starting value, and so left out. */
    startingFigures: listOf(z.enum(["price", "rent"]), 2),
    scenarios: listOf(scenarioSchema, MAX_SAVED_SCENARIOS),
    /** Saved scenarios left out because they rest on a starting price or rent. */
    omittedScenarios: z.number().int().nonnegative().catch(0),
    plan: planSchema.nullable().catch(null),
    comparables: comparablesSchema.nullable().catch(null),
    market: marketSchema.nullable().catch(null),
    rental: rentalSchema.nullable().catch(null),
    mortgageRate: mortgageRateSchema.nullable().catch(null),
    /** Null when the home was not open, so nothing was worked out for it. */
    advice: adviceSchema.nullable().catch(null),
  })
  // The sample property has no id, and only a browser-kept home may carry an entered price.
  .refine((home) => (home.status === "own") === isLocalId(home.id))
  .transform((home) => (home.value !== null && (home.value.basis === "entered") !== (home.status === "own") ? { ...home, value: null } : home));

export const reportSchema = z.object({
  /** The signed-in account, so two people on one computer do not see each other's reports. Null signed out. */
  accountId: z.string().min(1).nullable(),
  /** "2026-12", in the user's own time zone. */
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  /** When the figures in it last changed. */
  updatedAt: isoDate,
  homes: listOf(homeSchema, MAX_KEPT),
});

export type HomeSnapshot = z.output<typeof homeSchema>;
export type MonthlyReport = z.output<typeof reportSchema>;
export type HomeValue = z.output<typeof valueSchema>;
export type ScenarioSnapshot = z.output<typeof scenarioSchema>;
export type PlanSnapshot = z.output<typeof planSchema>;
export type AdviceSnapshot = z.output<typeof adviceSchema>;
export type ComparablesSnapshot = z.output<typeof comparablesSchema>;
export type MarketSnapshot = z.output<typeof marketSchema>;
export type RentalSnapshot = z.output<typeof rentalSchema>;
export type MortgageRateSnapshot = z.output<typeof mortgageRateSchema>;
