/**
 * lib/advisor/valueAnswers.ts
 *
 * What the home is worth, how that moved, and which homes compare with it.
 * Only a synced home has a valuation. For one kept in this browser the
 * only price is the one the user entered, and the answer says so.
 */

import { formatSignedPercent } from "../chartScale";
import { explainComparable, type RelevanceTier } from "../comparableRelevance";
import { formatAsOf } from "../sourceMeta";
import { compareValuations } from "../valuationHistory";
import { GO, about, assumptionRows, count, hasPrice, liveSource, loadingGaps, money, noPrice, ownSource, signedMoney } from "./figures";
import type { AdvisorContext, AdvisorListing, AnswerBody, AnswerFigure, AnswerItem } from "./types";

const VALUATION_SOURCE = "RentCast automated valuation";
const NOT_AN_APPRAISAL = "This is an estimate, not an appraisal. It does not know the condition of the home.";
const LISTINGS_SHOWN = 3;
const CONNECT = { label: "Connect the address in My Properties", tab: "properties" } as const;

function priceFigure(ctx: AdvisorContext): AnswerFigure[] {
  if (!hasPrice(ctx) || ctx.evidence.isPriceFromValuation) return [];
  return [{ label: ctx.kind === "sample" ? "Sample price" : "Price you entered", value: money(ctx.assumptions.homeValue) }];
}

function ownValue(ctx: AdvisorContext): AnswerBody {
  if (!hasPrice(ctx)) return { ...noPrice(ctx, "Saying anything about value"), actions: [{ ...GO.figures, label: "Enter the price under Investment" }, CONNECT] };
  return {
    status: "partial",
    headline: `There is no valuation of this home; the only price here is the ${money(ctx.assumptions.homeValue)} you entered.`,
    figures: priceFigure(ctx),
    assumptions: assumptionRows(ctx, ["homeValue"]),
    sources: [ownSource(ctx)],
    gaps: ["This home is kept in this browser and has not been matched to an address, so its price has not been checked.", "The comparables shown beside it are samples, so no estimate is made from them."],
    actions: [CONNECT, GO.figures],
  };
}

function valuationAnswer(ctx: AdvisorContext, value: number): AnswerBody {
  const { rangeLow, rangeHigh, confidencePercent, asOf, compEstimate, compCount, isStartingArea } = ctx.evidence;
  const hasRange = rangeLow !== null && rangeHigh !== null;
  const hasCompCheck = compEstimate !== null && !isStartingArea;
  return {
    status: "answered",
    headline: `The automated valuation puts it at about ${about(value)}${hasRange ? `, somewhere between ${about(rangeLow)} and ${about(rangeHigh)}` : ""}.`,
    figures: [
      { label: "Automated valuation", value: money(value), isStrong: true },
      ...(hasRange ? [{ label: "Range", value: `${money(rangeLow)} to ${money(rangeHigh)}` }] : []),
      ...(confidencePercent !== null ? [{ label: "Confidence reported", value: `${confidencePercent}%` }] : []),
      ...(hasCompCheck ? [{ label: `Implied by ${count(compCount, "comparable listing")}`, value: money(compEstimate) }] : []),
      ...priceFigure(ctx),
    ],
    assumptions: hasCompCheck ? assumptionRows(ctx, ["livingAreaSqft"]) : [],
    method: `The valuation is RentCast's, shown as it arrived.${hasCompCheck ? " As a check, the average asking price per square foot of the included comparables is multiplied by the living area." : ""}`,
    sources: [liveSource(ctx, VALUATION_SOURCE, asOf, null)],
    gaps: [NOT_AN_APPRAISAL, ...(hasRange ? [] : ["No range came with it, so there is nothing to show how far it could be off."]), ...(confidencePercent === null ? ["No confidence figure came with it."] : [])],
    actions: [GO.valuation],
  };
}

function comparablesValue(ctx: AdvisorContext, value: number): AnswerBody {
  const isSample = ctx.kind === "sample";
  const basis = `${count(ctx.evidence.compCount, isSample ? "sample comparable" : "comparable listing")}`;
  return {
    status: isSample ? "answered" : "partial",
    headline: `${basis} ${ctx.evidence.compCount === 1 ? "points" : "point"} to about ${about(value)}.`,
    figures: [{ label: "Implied by comparables", value: money(value), isStrong: true }, ...priceFigure(ctx)],
    assumptions: assumptionRows(ctx, ["livingAreaSqft"]),
    method: "The average asking price per square foot of the included comparables, multiplied by the living area.",
    sources: [liveSource(ctx, "RentCast comparable listings", null, "Asking prices, not confirmed sale prices.")],
    gaps: [...(isSample ? [] : ["There is no automated valuation for this address."]), NOT_AN_APPRAISAL],
    actions: [GO.valuation, ...(isSample ? [CONNECT] : [])],
  };
}

export function answerValue(ctx: AdvisorContext): AnswerBody {
  if (ctx.kind === "own") return ownValue(ctx);
  const { estimatedValue, usingRealAvm, isStartingArea } = ctx.evidence;
  if (estimatedValue !== null && usingRealAvm) return valuationAnswer(ctx, estimatedValue);
  if (estimatedValue !== null && !isStartingArea && (ctx.kind === "sample" || ctx.kind === "synced")) return comparablesValue(ctx, estimatedValue);
  const why = ctx.kind === "failed" ? ["Live data for this address could not be synced."] : loadingGaps(ctx);
  return {
    status: "missing",
    headline: "There is no valuation for this address yet.",
    figures: priceFigure(ctx),
    gaps: [
      ...(why.length > 0 ? why : ["No automated valuation came back for this address."]),
      ...(estimatedValue !== null && isStartingArea ? ["The comparables cannot stand in for one, because the living area of this home is not known."] : []),
    ],
    actions: [GO.properties, GO.valuation],
  };
}

function purchaseComparison(ctx: AdvisorContext): AnswerFigure[] {
  if (!hasPrice(ctx)) return [];
  const change = compareValuations({ value: ctx.assumptions.homeValue, asOf: null }, { value: ctx.purchasePrice, asOf: null });
  if (change === null) return [];
  return [
    { label: "What you paid", value: money(change.previousValue) },
    { label: sentencePrice(ctx), value: money(change.currentValue) },
    { label: "Between the two", value: `${signedMoney(change.changeAmount)} (${formatSignedPercent(change.changePercent)})` },
  ];
}

const sentencePrice = (ctx: AdvisorContext): string => (ctx.evidence.isPriceFromValuation ? "Automated valuation" : "Price you entered");

export function answerValueChange(ctx: AdvisorContext): AnswerBody {
  const { comparison, evidence } = ctx;
  if (ctx.kind === "synced" && comparison !== null) {
    const since = formatAsOf(comparison.previousAsOf);
    const when = since ? `since ${since}` : "since the one before";
    const size = `${about(Math.abs(comparison.changeAmount))} (${formatSignedPercent(comparison.changePercent)})`;
    return {
      status: "answered",
      headline: comparison.direction === "unchanged" ? `No, the valuation is the same as ${since ? `on ${since}` : "the one before"}.` : `Yes, the valuation is ${comparison.direction} ${size} ${when}.`,
      figures: [
        { label: since ? `Valuation on ${since}` : "Previous valuation", value: money(comparison.previousValue) },
        { label: "Valuation now", value: money(comparison.currentValue) },
        { label: "Change", value: signedMoney(comparison.changeAmount), isStrong: true },
      ],
      method: "The latest automated valuation less the one this browser recorded before it.",
      sources: [liveSource(ctx, VALUATION_SOURCE, evidence.asOf, null)],
      gaps: ["Earlier valuations are only known from visits in this browser.", "A move smaller than the valuation's own range can be noise."],
      actions: [GO.valuation],
    };
  }
  const figures = ctx.kind === "sample" ? [] : purchaseComparison(ctx);
  const why =
    ctx.kind === "sample" ? "The sample home has one set of figures and no history."
    : ctx.kind === "own" ? "This home is kept in this browser and has never had a valuation, so there is no change to measure."
    : loadingGaps(ctx)[0] ?? "This browser has recorded only one valuation of this home, or none. The next different one can be compared with it.";
  return {
    status: "missing",
    headline: "I can't tell, because there is no earlier valuation to compare with.",
    figures,
    ...(figures.length > 0 ? { sources: [ownSource(ctx)] } : {}),
    gaps: [why, ...(figures.length > 0 && !evidence.isPriceFromValuation ? ["The difference above is between two prices you typed in. It is not a change in valuation."] : [])],
    actions: ctx.kind === "own" || ctx.kind === "sample" ? [CONNECT] : [GO.valuation],
  };
}

const TIER_ORDER: Record<RelevanceTier, number> = { close: 0, partial: 1, loose: 2, unknown: 3 };

function rankListings(ctx: AdvisorContext): { item: AnswerItem; tier: RelevanceTier }[] {
  const { subject, today, similarityLabel } = ctx.relevance;
  const known = { ...subject, sqft: ctx.evidence.isStartingArea ? null : subject.sqft };
  const distance = (listing: AdvisorListing) => listing.distance_miles ?? Number.MAX_VALUE;
  return ctx.listings
    .map((listing) => ({ listing, relevance: explainComparable(listing, known, today, { similarityLabel }) }))
    .sort((a, b) => TIER_ORDER[a.relevance.tier] - TIER_ORDER[b.relevance.tier] || distance(a.listing) - distance(b.listing))
    .map(({ listing, relevance }) => ({
      tier: relevance.tier,
      item: {
        title: listing.formatted_address,
        detail: `${relevance.tierLabel}. ${relevance.summary}`,
        value: listing.listing_price === null ? "Price not reported" : money(listing.listing_price),
      },
    }));
}

export function answerComparables(ctx: AdvisorContext): AnswerBody {
  if (ctx.kind === "own") {
    return {
      status: "missing",
      headline: "I can't name any, because this home has not been matched to an address.",
      gaps: ["The comparables shown for it elsewhere are samples. They are not near this home."],
      actions: [CONNECT],
    };
  }
  const ranked = rankListings(ctx);
  if (ranked.length === 0) {
    const why = ctx.kind === "failed" ? ["Live data for this address could not be synced."] : loadingGaps(ctx);
    return { status: "missing", headline: "There are no comparable listings for this address.", gaps: why.length > 0 ? why : ["None were returned for it."], actions: [GO.properties] };
  }
  const shown = ranked.slice(0, LISTINGS_SHOWN);
  const closeCount = ranked.filter(({ tier }) => tier === "close").length;
  return {
    status: "answered",
    headline: `${shown[0].item.title} is the nearest match of ${count(ranked.length, "listing")}, and ${closeCount === 0 ? "none counts" : closeCount === 1 ? "one counts" : `${closeCount} count`} as a close match.`,
    items: { title: shown.length === 1 ? "The best match" : `The ${shown.length} best matches`, entries: shown.map(({ item }) => item) },
    assumptions: ctx.evidence.isStartingArea ? [] : assumptionRows(ctx, ["livingAreaSqft"]),
    method: "Each listing is described by distance, size, bedrooms, bathrooms, listing date and reported similarity. Close matches come first, then the nearest. The order does not change any valuation.",
    sources: [liveSource(ctx, "RentCast comparable listings", ctx.evidence.asOf, "Asking prices, not confirmed sale prices.")],
    gaps: [
      ...(ctx.evidence.isStartingArea ? ["The living area of this home is not known, so size is left out."] : []),
      "Condition and finish are not reported for any listing.",
    ],
    actions: [GO.valuation, { label: "Choose which ones count", tab: "cma" }],
  };
}

