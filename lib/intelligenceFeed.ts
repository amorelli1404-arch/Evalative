/**
 * lib/intelligenceFeed.ts
 *
 * One dated list of what has really changed: a property's estimated value, its
 * rent estimate, asking prices in its ZIP code, and the scenarios,
 * renovation plans and property reports the agent saved. Each item says where it came
 * from and offers one place to go.
 *
 * Nothing is calculated here that the workspace does not already show: value
 * changes come from the property records, the rest from compareValuations,
 * metricSeries, computeScenarioOutcome and planVerdict. A figure with nothing
 * to compare against gives no item. Work kept under the sample property is
 * never listed, because it belongs to no saved property.
 */

import { startingFiguresIn } from "./enteredFigures";
import type { PropertyAssumptions } from "./premiumTypes";
import type { TabKey } from "../components/dashboard/PremiumDashboard";
import type { MarketConditions, Notification } from "./api/client";
import { formatPercent, formatSignedPercent } from "./chartScale";
import { formatMonthName, metricSeries, monthStartDate, periodChangePercent } from "./marketHistory";
import type { PropertyRecord } from "./propertyRecords";
import { planVerdict, readPlan, summarisePlan, type PlanProject } from "./renovationPlan";
import { listSavedReports } from "./savedReports";
import { computeScenarioOutcome, formatMetricValue, readScenarios, type NamedScenario } from "./scenarioCompare";
import { formatAsOf } from "./sourceMeta";
import { compareValuations, type ValuationComparison } from "./valuationHistory";

export type FeedKind = "value" | "rent" | "market" | "scenario" | "renovation" | "report";

export interface FeedItem {
  id: string;
  kind: FeedKind;
  propertyId: string | null;
  propertyTitle: string;
  title: string;
  detail: string;
  /** What the figure stands for and where its limits are. The same for every item of a kind, never advice. */
  whyItMatters: string;
  source: string;
  /** ISO date of the change; null when none was recorded. */
  asOf: string | null;
  view: TabKey;
  actionLabel: string;
}

const WHY_IT_MATTERS: Record<FeedKind, string> = {
  value: "Your client's equity is the value less what they still owe, so a change in value moves it by the same amount. This is a computer estimate, not an offer or an appraisal.",
  rent: "Rent is the income side of monthly cash flow and rental yield, so both move with it. This is an estimate, not a signed lease.",
  market: "Asking prices nearby are what buyers compare a listing with. They show what sellers want, not what properties sold for.",
  scenario: "It holds one complete set of figures, so you can compare it with the property as it stands. The result depends only on the figures saved with it.",
  renovation: "It sets what the work costs against what it may add at sale, after selling costs. Added value is an estimate until the property sells.",
  report: "A saved version does not change when the figures do, so what your client has in hand stays the same.",
};

const WHY_NOTICE_MATTERS: Readonly<Record<string, string | undefined>> = {
  price_change: WHY_IT_MATTERS.value,
  rent_change: WHY_IT_MATTERS.rent,
  mortgage_rate: "The rate sets the monthly payment on a new loan or a refinance, so it changes what a buyer can afford. The payment on an existing fixed-rate loan does not change with it.",
  member_joined: "They now see your agency's clients, listings, valuations and reports, and can change them.",
  member_left: "They can no longer open your agency's workspace. What they added stays with the agency.",
  opportunity_assigned: "A colleague gave it to you to follow up. Opportunities shows the evidence it is based on.",
  lead_assigned: "Somebody wrote to your agency and it is yours to answer. If you do not record a call, an email or a meeting in time, it goes to a colleague.",
  lead_moved: "The lead is no longer with you. Look at who has it before you contact this person.",
  lead_unanswered: "Nobody has this lead now, and nobody will be asked automatically. Take it yourself or give it to an agent.",
  lead_message: "The lead has changed since you last saw it. Read it before you get in touch.",
};

const WHY_JOINED_APART = "They see their own clients and work, and the work you give them. Owners see everybody's.";

/** Empty for a kind this page does not know. `isApart`: agents see only their own clients and work. */
export const whyNotificationMatters = (kind: string, isApart = false): string => (isApart && kind === "member_joined" ? WHY_JOINED_APART : WHY_NOTICE_MATTERS[kind] ?? "");

/** What is known about the open property from its last sync. Never sample data. */
export interface OpenHome {
  propertyId: string;
  title: string;
  rentPoints: readonly { recorded_at: string; monthly_rent: number }[];
  market: MarketConditions | null;
}

export interface FeedReport {
  propertyId: string;
  title: string;
  version: number;
  savedAt: string;
}

/** Work saved in this browser, per property. `title` is the property's. */
export interface FeedWork {
  scenarios: readonly { propertyId: string; title: string; saved: readonly NamedScenario[] }[];
  renovationPlans: readonly { propertyId: string; title: string; projects: readonly PlanProject[]; sellingCostPercent: number }[];
  reports: readonly FeedReport[];
}

export interface FeedInput extends FeedWork {
  records: readonly PropertyRecord[];
  notifications: readonly Notification[];
  open: OpenHome | null;
}

const money = (value: number): string => formatMetricValue("currency", value);
const upOrDown = (change: number): string => (change > 0 ? "up" : "down");
/** Figures are shown in whole dollars, so a smaller change would read as none. */
const isVisibleChange = (amount: number): boolean => Math.round(Math.abs(amount)) > 0;

const timeOf = (iso: string | null): number => {
  const time = iso === null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

function newestFirst(a: string | null, b: string | null): number {
  const [timeA, timeB] = [timeOf(a), timeOf(b)];
  // Two undated items would subtract to NaN.
  return timeA === timeB ? 0 : timeB - timeA;
}

function isAlreadyNotified(notifications: readonly Notification[], kind: string, propertyId: string, value: number): boolean {
  return notifications.some((item) => item.kind === kind && item.property_id === propertyId && item.current_value === value);
}

function valueItems(records: readonly PropertyRecord[], notifications: readonly Notification[]): FeedItem[] {
  return records.flatMap((record): FeedItem[] => {
    const { movement, value } = record;
    if (movement === null || value === null || !isVisibleChange(movement.changeAmount)) return [];
    if (isAlreadyNotified(notifications, "price_change", record.id, value)) return [];
    const since = formatAsOf(movement.since);
    return [{
      id: `value:${record.id}`,
      kind: "value",
      whyItMatters: WHY_IT_MATTERS.value,
      propertyId: record.id,
      propertyTitle: record.title,
      title: `Estimated value ${upOrDown(movement.changeAmount)} ${money(Math.abs(movement.changeAmount))}`,
      detail: `Now ${money(value)}, against ${money(value - movement.changeAmount)} ${since ? `on ${since}` : "at the valuation before it"} (${formatSignedPercent(movement.changePercent)}).`,
      source: "Computer estimate from your last update",
      asOf: movement.changedAt ?? record.valuedAt,
      view: "valuation",
      actionLabel: "See the valuation",
    }];
  });
}

/** The last two rent estimates compared; null when there are not two readable ones. */
function lastRentChange(points: OpenHome["rentPoints"]): { comparison: ValuationComparison; asOf: string } | null {
  const dated = points.filter((point) => !Number.isNaN(Date.parse(point.recorded_at))).sort((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at));
  const [previous, latest] = dated.slice(-2);
  if (!previous || !latest) return null;
  const comparison = compareValuations({ value: latest.monthly_rent, asOf: latest.recorded_at }, { value: previous.monthly_rent, asOf: previous.recorded_at });
  return comparison ? { comparison, asOf: latest.recorded_at } : null;
}

function rentItems(open: OpenHome, notifications: readonly Notification[]): FeedItem[] {
  const change = lastRentChange(open.rentPoints);
  if (change === null || !isVisibleChange(change.comparison.changeAmount)) return [];
  const { currentValue, previousValue, previousAsOf, changeAmount, changePercent } = change.comparison;
  if (isAlreadyNotified(notifications, "rent_change", open.propertyId, currentValue)) return [];
  return [{
    id: `rent:${open.propertyId}`,
    kind: "rent",
    whyItMatters: WHY_IT_MATTERS.rent,
    propertyId: open.propertyId,
    propertyTitle: open.title,
    title: `Rent estimate ${upOrDown(changeAmount)} ${money(Math.abs(changeAmount))} per month`,
    detail: `Now ${money(currentValue)} per month, against ${money(previousValue)} on ${formatAsOf(previousAsOf)} (${formatSignedPercent(changePercent)}).`,
    source: "RentCast rent estimate, recorded at each update",
    asOf: change.asOf,
    view: "rent_trend",
    actionLabel: "See rent over time",
  }];
}

function marketItems(open: OpenHome): FeedItem[] {
  if (open.market === null) return [];
  // Months without a figure are already left out, so these are the last two that have one.
  const lastTwo = metricSeries(open.market.history, "price").points.slice(-2);
  const change = periodChangePercent(lastTwo);
  if (change === null || !isVisibleChange(lastTwo[1].value - lastTwo[0].value)) return [];
  const [previous, latest] = lastTwo;
  const caution = open.market.low_sample_warning ? " Based on few listings." : "";
  return [{
    id: `market:${open.propertyId}`,
    kind: "market",
    whyItMatters: WHY_IT_MATTERS.market,
    propertyId: open.propertyId,
    propertyTitle: open.title,
    title: `Typical asking price in ZIP ${open.market.zip_code} ${upOrDown(change)} ${formatPercent(Math.abs(change))}`,
    detail: `${money(latest.value)} in ${formatMonthName(latest.date)}, against ${money(previous.value)} in ${formatMonthName(previous.date)}. These are asking prices, not completed sales.${caution}`,
    source: open.market.attribution,
    asOf: monthStartDate(latest.date),
    view: "market_intelligence",
    actionLabel: "See the local market",
  }];
}

/** Said in the same words as under Financial decisions. Account homes get their price from the valuation. */
function startingNote(assumptions: PropertyAssumptions, record: PropertyRecord | undefined): string {
  const starting = record?.status === "own" ? startingFiguresIn(assumptions, record.confirmed) : [];
  return starting.length === 0 ? "" : ` Uses the model's starting ${starting.join(" and ")}, which you had not changed.`;
}

function scenarioItems(scenarios: FeedWork["scenarios"], records: readonly PropertyRecord[]): FeedItem[] {
  return scenarios.flatMap(({ propertyId, title, saved }) =>
    saved.map((scenario): FeedItem => {
      const outcome = computeScenarioOutcome(scenario.assumptions);
      return {
        id: `scenario:${propertyId}:${scenario.id}`,
        kind: "scenario",
        whyItMatters: WHY_IT_MATTERS.scenario,
        propertyId,
        propertyTitle: title,
        title: `Scenario saved: ${scenario.name}`,
        detail: `Monthly cash flow ${formatMetricValue("currencyPerMonth", outcome.monthlyCashFlow)}. Projected outcome ${money(outcome.projectedOutcome)} after ${formatMetricValue("years", scenario.assumptions.holdingYears)}, before tax.${startingNote(scenario.assumptions, records.find((record) => record.id === propertyId))}`,
        source: "Calculated from the figures saved with it",
        asOf: scenario.savedAt ?? null,
        view: "saved_scenarios",
        actionLabel: "Compare scenarios",
      };
    }),
  );
}

function renovationItems(plans: FeedWork["renovationPlans"]): FeedItem[] {
  return plans.flatMap(({ propertyId, title, projects, sellingCostPercent }): FeedItem[] => {
    // How long the work takes is not known here, so carrying costs are left out, and the item says so.
    const summary = summarisePlan([...projects], { sellingCostPercent, monthsOfWork: 0, monthlyCarryingCost: 0 });
    const counted = projects.filter((project) => project.isSelected && !summary.incompleteIds.includes(project.id));
    // A plan on the survey's figures alone says nothing about this property.
    if (!counted.some((project) => project.basis === "own")) return [];
    const missing = summary.incompleteIds.length;
    const notes = [
      "Carrying costs during the work are not included.",
      counted.some((project) => project.basis === "national") && "Some projects use national survey figures.",
      missing > 0 && `${missing} selected ${missing === 1 ? "project is" : "projects are"} not counted because a figure is missing.`,
    ].filter(Boolean);
    return [{
      id: `renovation:${propertyId}`,
      kind: "renovation",
      whyItMatters: WHY_IT_MATTERS.renovation,
      propertyId,
      propertyTitle: title,
      title: "Renovation plan with figures you entered",
      detail: [planVerdict(summary), ...notes].join(" "),
      source: "Saved renovation plan",
      asOf: null,
      view: "renovation",
      actionLabel: "Open the plan",
    }];
  });
}

function reportItems(reports: readonly FeedReport[]): FeedItem[] {
  return reports.map(({ propertyId, title, version, savedAt }) => ({
    id: `report:property:${propertyId}:${version}`,
    kind: "report",
    whyItMatters: WHY_IT_MATTERS.report,
    propertyId,
    propertyTitle: title,
    title: `Property report, version ${version} saved`,
    detail: "It keeps the figures as they stood when you saved it.",
    source: "Saved property report",
    asOf: savedAt,
    view: "export",
    actionLabel: "Go to the report",
  }));
}

/** Everything that changed, newest first, with undated items last in the order they were given. */
export function buildIntelligenceFeed(input: FeedInput): FeedItem[] {
  const { records, notifications, open } = input;
  const listed = new Set(records.map((record) => record.id));
  const isListed = (entry: { propertyId: string }): boolean => listed.has(entry.propertyId);
  return [
    ...valueItems(records, notifications),
    ...(open ? [...rentItems(open, notifications), ...marketItems(open)] : []),
    ...scenarioItems(input.scenarios.filter(isListed), records),
    ...renovationItems(input.renovationPlans.filter(isListed)),
    ...reportItems(input.reports.filter(isListed)),
  ].sort((a, b) => newestFirst(a.asOf, b.asOf));
}

export type UpdateEntry =
  | { type: "notification"; key: string; asOf: string | null; notification: Notification }
  | { type: "feed"; key: string; asOf: string | null; item: FeedItem };

/** The server's notifications and the feed as one list, newest first; a notification leads on a tie. */
export function orderUpdates(notifications: readonly Notification[], feed: readonly FeedItem[]): UpdateEntry[] {
  const entries: UpdateEntry[] = [
    ...notifications.map((notification) => ({ type: "notification" as const, key: `notification:${notification.id}`, asOf: notification.created_at, notification })),
    ...feed.map((item) => ({ type: "feed" as const, key: item.id, asOf: item.asOf, item })),
  ];
  return entries.sort((a, b) => newestFirst(a.asOf, b.asOf));
}

/** The work saved in this browser for each listed property. Storage that cannot be read gives no work. */
export function readFeedWork(
  store: Pick<Storage, "getItem" | "setItem">,
  records: readonly PropertyRecord[],
  sellingCostPercentOf: (propertyId: string) => number,
): FeedWork {
  const properties = records.map((record) => ({ propertyId: record.id, title: record.title }));
  return {
    scenarios: properties.map((property) => ({ ...property, saved: readScenarios(store, property.propertyId) })),
    renovationPlans: properties.map((property) => ({ ...property, projects: readPlan(store, property.propertyId), sellingCostPercent: sellingCostPercentOf(property.propertyId) })),
    reports: listSavedReports(store, records).map(({ propertyId, propertyTitle, version, savedAt }) => ({ propertyId, title: propertyTitle ?? "", version, savedAt })),
  };
}
