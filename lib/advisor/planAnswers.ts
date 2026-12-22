/**
 * lib/advisor/planAnswers.ts
 *
 * Renovation and decision questions: whether a planned kitchen or a
 * renovation plan pays for itself, sell or rent out, what would move the
 * verdict, and what is still unchecked.
 */

import { formatSignedPercent } from "../chartScale";
import { decideSellVsRent } from "../decisions";
import { calculateKitchenEstimate } from "../kitchenRenovation/estimate";
import type { KitchenPlan } from "../kitchenRenovation/planStorage";
import { RECOUP_RATE_SOURCE, calculateValueImpact, classifyRemodel } from "../kitchenRenovation/valueImpact";
import { NATIONAL_ROI_BY_PROJECT, calculateFinancing, calculateProjectROI, toFinancingInputs } from "../premiumTypes";
import { planVerdict, projectResult, summarisePlan, usesNationalFigures, type PlanProject } from "../renovationPlan";
import { endSentence } from "../sentence";
import { VERDICT_WORD, verdictCapSentence } from "../verdictCopy";
import type { VerdictChange } from "../verdictSensitivity";
import { COST_KEYS, GO, LOAN_KEYS, about, assumptionRow, assumptionRows, costGaps, count, hasPrice, hasRent, isStartingGrowth, loadingGaps, loanGaps, money, noPrice, ownSource, percent, signedMoney } from "./figures";
import type { AdvisorContext, AnswerAssumption, AnswerBody, AnswerItem, AnswerSource } from "./types";

const LOCAL_VARIES = "Published rates are national averages. They are not specific to this home, street or city.";
const PRICES_ARE_NATIONAL = "The cost comes from published national prices, not from a contractor's quote.";

const planSource = (name: string): AnswerSource => ({ name, asOf: null, note: "Kept in this browser.", kind: "user" });
const publishedSource = (name: string): AnswerSource => ({ name, asOf: null, note: null, kind: "published" });

function averagesOnly(ctx: AdvisorContext, reason: string): AnswerBody {
  const minor = calculateProjectROI("kitchen_minor");
  const major = calculateProjectROI("kitchen_major");
  return {
    status: "partial",
    headline: `On national averages a minor kitchen remodel gets back ${percent(minor.roiPercent)} of its cost at sale, and a major one ${percent(major.roiPercent)}.`,
    figures: [minor, major].map((project) => ({ label: `${project.label}, average cost`, value: `${money(project.costEstimate)}, adds ${money(project.valueAdded)}` })),
    method: "These are the published averages as they stand. Nothing here is about this kitchen.",
    sources: [publishedSource(RECOUP_RATE_SOURCE)],
    gaps: [reason, LOCAL_VARIES],
    actions: [{ ...GO.kitchen, label: ctx.kitchenPlan === null ? "Plan this kitchen" : "Finish the kitchen plan" }, GO.renovation],
  };
}

function plannedKitchen(ctx: AdvisorContext, plan: KitchenPlan): AnswerBody {
  const estimate = calculateKitchenEstimate(plan.config, plan.measurements, plan.adjustments, plan.overrides);
  const cost = estimate.expected.total;
  if (cost <= 0) return averagesOnly(ctx, "The kitchen plan has no priced work yet. It needs the kitchen's measurements.");
  const remodelClass = classifyRemodel(plan.config);
  const valueToday = plan.ownValue.isEdited ? plan.ownValue.value ?? null : hasPrice(ctx) ? ctx.assumptions.homeValue : null;
  const impact = calculateValueImpact({ currentValue: valueToday, renovationCost: cost, remodelClass, userAfterValue: plan.afterValue });
  const benchmark = remodelClass === "minor" ? "kitchen_minor" : "kitchen_major";
  const usesOwnValue = impact?.basis === "user_after_value";
  const valueAdded = usesOwnValue ? impact.valueAdded : calculateProjectROI(benchmark, cost).valueAdded;
  const net = valueAdded - cost;
  const kept = projectResult({ id: "kitchen", label: "Kitchen", cost, valueAdded, isSelected: true, basis: "own" }, ctx.assumptions.sellingCostPercent);
  const basis: AnswerAssumption = usesOwnValue
    ? { label: "Value after the work", value: money(impact.afterValue), source: "plan" }
    : { label: `Share of cost recovered, ${remodelClass} kitchen`, value: percent(NATIONAL_ROI_BY_PROJECT[benchmark].recoupRate * 100), source: "published" };
  return {
    status: "partial",
    headline: valueAdded < 0
      ? "Not as a sale investment: the value after the work in your kitchen plan is below the home's value today."
      : net >= 0
      ? `As a sale investment it could pay: the plan costs ${money(cost)} and may add ${money(valueAdded)} to the price, ${money(net)} more.`
      : `Not as a sale investment: the plan costs ${money(cost)} and may add ${money(valueAdded)} to the price, ${money(-net)} less.`,
    figures: [
      { label: "Expected cost", value: money(cost) },
      { label: "Cost range", value: `${money(estimate.low.total)} to ${money(estimate.high.total)}` },
      { label: "Value it may add", value: signedMoney(valueAdded) },
      { label: "Value added less cost", value: signedMoney(net), isStrong: true },
      ...(kept.isComplete ? [{ label: "The same after selling costs", value: signedMoney(kept.netGain) }] : []),
      ...(impact ? [{ label: "Return on the cost", value: formatSignedPercent(impact.roiPercent) }] : []),
    ],
    assumptions: [
      { label: "Kitchen choices and measurements", value: `${remodelClass === "minor" ? "Minor" : "Major"} remodel`, source: "plan" },
      basis,
      assumptionRow(ctx, "sellingCostPercent"),
    ],
    method: usesOwnValue
      ? "Value added is the after-work value in your kitchen plan less the home's value today."
      : "Value added is the plan's expected cost times the published share recovered at resale. New cabinets or a changed layout count as a major remodel.",
    sources: [planSource("The kitchen plan saved for this home"), ...(usesOwnValue ? [] : [publishedSource(RECOUP_RATE_SOURCE)])],
    gaps: [
      ...(usesOwnValue ? [] : [LOCAL_VARIES]),
      PRICES_ARE_NATIONAL,
      ...(estimate.missing.length > 0 ? [`Some chosen work has no price yet. ${estimate.missing.map(endSentence).join(" ")}`] : []),
      "What the kitchen is worth to you while you live there is not counted.",
    ],
    actions: [GO.kitchen, GO.renovation],
  };
}

export function answerKitchen(ctx: AdvisorContext): AnswerBody {
  if (ctx.kitchenPlan !== null) return plannedKitchen(ctx, ctx.kitchenPlan);
  return averagesOnly(ctx, "No kitchen plan has been saved for this home, so there is no cost to judge.");
}

function planSources(selected: readonly PlanProject[]): AnswerSource[] {
  const names = selected.flatMap((project) => (project.type && usesNationalFigures(project) ? [NATIONAL_ROI_BY_PROJECT[project.type].source.name] : []));
  return [planSource("The renovation plan saved for this home"), ...Array.from(new Set(names)).map(publishedSource)];
}

export function answerRenovationPlan(ctx: AdvisorContext): AnswerBody {
  const selected = ctx.renovationProjects.filter((project) => project.isSelected);
  if (selected.length === 0) {
    return { status: "missing", headline: "There is no plan to judge yet, because no project has been picked for this home.", gaps: ["Pick the projects you are considering and check their costs."], actions: [GO.renovation, GO.kitchen] };
  }
  const canCarry = hasPrice(ctx);
  const { sellingCostPercent } = ctx.assumptions;
  const monthlyCarryingCost = canCarry ? Math.round(calculateFinancing(toFinancingInputs(ctx.assumptions)).totalMonthlyCost) : 0;
  const summary = summarisePlan([...ctx.renovationProjects], { sellingCostPercent, monthsOfWork: ctx.renovationMonths, monthlyCarryingCost });
  if (summary.selectedCount === 0) return { status: "missing", headline: planVerdict(summary), gaps: ["The projects you picked have no cost yet."], actions: [GO.renovation] };
  const chosen = summary.projects.filter((project) => selected.some(({ id }) => id === project.id) && project.isComplete);
  return {
    status: "partial",
    headline: summary.netGain >= 0
      ? `Yes, on these figures: it costs ${money(summary.totalCost)} and leaves about ${about(summary.netGain)} at sale.`
      : `No, on these figures: it costs ${money(summary.totalCost)} and ends about ${about(-summary.netGain)} behind at sale.`,
    figures: [
      { label: "Cost of the work", value: money(summary.totalCost) },
      { label: "Added to the sale price", value: money(summary.totalValueAdded) },
      ...(canCarry ? [{ label: "Holding the home during the work", value: money(summary.carryingCost) }] : []),
      { label: "Left after selling costs", value: signedMoney(summary.netGain), isStrong: true },
    ],
    items: { title: "Project by project", entries: chosen.map((project) => ({ title: project.label, detail: `Costs ${money(project.cost)}, adds ${money(project.valueAdded)}.`, value: signedMoney(project.netGain) })) },
    assumptions: [
      { label: "Projects picked", value: String(summary.selectedCount), source: "plan" },
      ...(canCarry ? [{ label: "Months of work", value: String(ctx.renovationMonths), source: "plan" as const }] : []),
      assumptionRow(ctx, "sellingCostPercent"),
    ],
    method: "Each project's added value after selling costs, less its cost. The cost of holding the home during the work is then taken off.",
    sources: planSources(selected),
    gaps: [
      ...(selected.some(usesNationalFigures) ? [LOCAL_VARIES] : []),
      ...(canCarry ? loanGaps(ctx).slice(0, 1) : ["The price is not entered, so the cost of holding the home during the work is left out."]),
      ...(summary.incompleteIds.length > 0 ? [`${count(summary.incompleteIds.length, "picked project")} without a cost ${summary.incompleteIds.length === 1 ? "is" : "are"} left out.`] : []),
    ],
    actions: [GO.renovation],
  };
}

export function answerSellOrRent(ctx: AdvisorContext): AnswerBody {
  if (ctx.tier !== "max") {
    return { status: "locked", headline: "Comparing selling with renting out is part of the Max plan.", gaps: ["You can still ask what a sale would leave, and what rent leaves each month."], actions: [{ label: "See what Max includes", tab: "capital_decision" }] };
  }
  if (!hasPrice(ctx)) return noPrice(ctx, "Comparing the two");
  if (!hasRent(ctx)) {
    return { status: "missing", headline: "I can't compare them yet, because no rent has been entered for this home.", gaps: [`The rent in the figures is ${ctx.assumptions.monthlyRent > 0 ? `${money(ctx.assumptions.monthlyRent)}, the model's starting figure` : "empty"}.`], actions: [{ ...GO.figures, label: "Enter the rent under Investment" }, GO.rental] };
  }
  const report = decideSellVsRent(ctx.assumptions);
  if (report.status !== "ok") return { status: "missing", headline: "I can't compare them yet, because some figures are missing.", gaps: report.missing.map((item) => `Missing: ${item.toLowerCase()}.`), actions: [GO.figures] };
  const loan = loanGaps(ctx);
  return {
    status: loan.length > 1 || isStartingGrowth(ctx) ? "partial" : "answered",
    headline: report.isCloseCall ? `It is a close call: ${report.recommendation.toLowerCase()} is only ${money(report.advantage)} ahead ${report.horizon}.` : report.explanation,
    figures: [
      ...report.options.map((option) => ({ label: `${option.label}, where you stand ${report.horizon}`, value: money(option.endPosition), isStrong: option.key === report.recommendedKey })),
      { label: "Left each month if rented out", value: signedMoney(report.options[1].monthlyCashFlow) },
    ],
    items: { title: "If things turn out differently", entries: report.scenarios.map((scenario) => ({ title: `${scenario.label}: ${report.options.find((option) => option.key === scenario.recommendedKey)?.label ?? ""}`, detail: scenario.description, value: `${money(scenario.advantage)} ahead` })) },
    assumptions: assumptionRows(ctx, ["homeValue", "monthlyRent", "holdingYears", "annualAppreciationPercent", "sellingCostPercent", ...LOAN_KEYS, ...COST_KEYS]),
    method: `${report.assumptions.slice(-2).join(" ")} ${report.breakEven.sentence}`,
    sources: [ownSource(ctx)],
    gaps: [...report.risks, ...costGaps(ctx), ...loan],
    actions: [GO.decisions, GO.rental],
  };
}

const LEVER: Record<VerdictChange["lever"], { noun: string; format: (value: number) => string }> = {
  price: { noun: "price", format: money },
  rent: { noun: "rent", format: (value) => `${money(value)} a month` },
  rate: { noun: "mortgage rate", format: percent },
};

function changeItem({ lever, direction, currentValue, thresholdValue, resultingRating }: VerdictChange): AnswerItem {
  const { noun, format } = LEVER[lever];
  const edge = thresholdValue < currentValue ? "or less" : "or more";
  return { title: `A ${noun} of ${format(thresholdValue)} ${edge}`, detail: `${direction === "improves" ? "Lifts" : "Drops"} it to ${VERDICT_WORD[resultingRating]}. It is ${format(currentValue)} now.` };
}

export function answerVerdict(ctx: AdvisorContext): AnswerBody {
  if (ctx.kind === "own") {
    return { status: "missing", headline: "There is no verdict to rely on, because this home has only been compared with sample listings.", gaps: ["The verdict weighs the price against nearby homes. None are known for this one."], actions: [{ label: "Connect the address in My Properties", tab: "properties" }, GO.figures] };
  }
  if (ctx.kind === "syncing" || ctx.kind === "failed") return { status: "missing", headline: "The verdict has to wait for this address's valuation and comparables.", gaps: ctx.kind === "failed" ? ["Live data for this address could not be synced."] : loadingGaps(ctx), actions: [GO.properties] };
  if (!hasPrice(ctx)) return noPrice(ctx, "A verdict");
  if (!hasRent(ctx)) return { status: "missing", headline: "The verdict can't be relied on yet, because no rent has been entered for this home.", gaps: ["Yield and cash flow are most of the score, and both need the rent."], actions: [GO.rental, GO.figures] };
  const word = VERDICT_WORD[ctx.assessment.rating];
  const cap = verdictCapSentence(ctx.assessment);
  const [first] = ctx.verdictChanges;
  const lead = first ? `${LEVER[first.lever].noun} of ${LEVER[first.lever].format(first.thresholdValue)} ${first.thresholdValue < first.currentValue ? "or less" : "or more"} would ${first.direction === "improves" ? "lift" : "drop"} it to ${VERDICT_WORD[first.resultingRating]}` : "";
  return {
    status: "answered",
    headline: first ? `It reads as ${word} now, and a ${lead}.` : `It reads as ${word}, and no price, rent or rate within reach changes that.`,
    ...(first ? { items: { title: "What would move it", entries: ctx.verdictChanges.map(changeItem) } } : {}),
    assumptions: assumptionRows(ctx, ["homeValue", "monthlyRent", ...LOAN_KEYS, ...COST_KEYS, "closingCostPercent", "renovationBudget"]),
    method: "The same assessment is run again with one figure moved at a time: price up to 30%, rent up to 50% and the mortgage rate up to 3 points either way.",
    sources: [ownSource(ctx)],
    gaps: ["The verdict scores price, yield and cash flow. It does not know your plans.", ...(cap ? [cap] : []), ...ctx.missing.filter(({ key }) => key !== "no_property").map(({ label, whyItMatters }) => `${label}. ${whyItMatters}`)],
    actions: [{ label: "Open the property analysis", tab: "overview" }, GO.figures],
  };
}

const OUTSIDE_THE_MODEL: readonly AnswerItem[] = [
  { title: "Condition", detail: "An inspection finds what no figure here can show." },
  { title: "Title and HOA papers", detail: "Look for liens, rental limits and planned special assessments." },
  { title: "Property tax after the sale", detail: "Many places reassess on sale, so the current owner's bill may not be yours." },
  { title: "An insurance quote", detail: "Flood, wind and fire risk can change the premium a lot." },
];

export function answerBeforeBuying(ctx: AdvisorContext): AnswerBody {
  const isSample = ctx.kind === "sample";
  const open = ctx.missing.map(({ label, whyItMatters }): AnswerItem => ({ title: label, detail: whyItMatters }));
  const canCost = hasPrice(ctx) && hasRent(ctx);
  const monthly = canCost ? calculateFinancing(toFinancingInputs(ctx.assumptions)).monthlyRentalYield : null;
  const home = isSample ? "the sample home" : "the home open now";
  return {
    status: "answered",
    headline: `Check its price against real nearby homes, its rent and its full costs${open.length > 0 ? `; for ${home}, ${count(open.length, "point")} ${open.length === 1 ? "is" : "are"} still open` : ""}.`,
    ...(monthly !== null && !isSample ? { figures: [{ label: "What this home would leave each month if rented", value: signedMoney(monthly) }] } : {}),
    items: { title: open.length > 0 ? `Open for ${home}, then outside any model` : "Outside any model", entries: [...open, ...OUTSIDE_THE_MODEL] },
    ...(monthly !== null && !isSample ? { assumptions: assumptionRows(ctx, ["homeValue", "monthlyRent", ...LOAN_KEYS, ...COST_KEYS]) } : {}),
    method: "The open points come from the workspace's own check of what is missing. The rest is a general list.",
    sources: [ownSource(ctx)],
    gaps: ["Nothing is known about the property you may buy until you add it.", "Your income, savings and other debts are not part of these figures."],
    actions: [{ label: "Check what you can afford", tab: "financial" }, { label: "Add or compare homes", tab: "properties" }],
  };
}
