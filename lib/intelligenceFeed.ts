/**
 * lib/intelligenceFeed.ts
 *
 * One dated list of what has really changed: a home's estimated value, its
 * rent estimate, asking prices in its ZIP code, and the scenarios,
 * renovation plans and reports the user saved. Each item says where it came
 * from and offers one place to go.
 *
 * Nothing is calculated here that the workspace does not already show: value
 * changes come from the property records, the rest from compareValuations,
 * metricSeries, computeScenarioOutcome and planVerdict. A figure with nothing
 * to compare against gives no item. Work kept under the sample property is
 * never listed, because it belongs to no home.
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
  value: "Your equity is the value less what you still owe, so a change in value moves it by the same amount. This is a computer estimate, not an offer or an appraisal.",
  rent: "Rent is the income side of monthly cash flow and rental yield, so both move with it. This is an estimate, not a signed lease.",
  market: "Asking prices nearby are what buyers see when they compare homes. They show what sellers want, not what homes sold for.",
  scenario: "It holds one complete set of figures, so you can compare it with the home as it stands. The result depends only on the figures saved with it.",
  renovation: "It sets what the work costs against what it may add at sale, after selling costs. Added value is an estimate until the home sells.",
  report: "A saved version does not change when your figures do, so what you share stays the same.",
};

const WHY_NOTICE_MATTERS: Record<Notification["kind"], string> = {
  price_change: WHY_IT_MATTERS.value,
  rent_change: WHY_IT_MATTERS.rent,
  mortgage_rate: "The rate sets the monthly payment on a new loan or a refinance. The payment on a fixed-rate loan you already have does not change with it.",
};

export const whyNotificationMatters = (kind: Notification["kind"]): string => WHY_NOTICE_MATTERS[kind];

/** What is known about the open home from its last sync. Never sample data. */
export interface OpenHome {
  propertyId: string;
  title: string;
  rentPoints: readonly { recorded_at: string; monthly_rent: number }[];
  market: MarketConditions | null;
}

export interface FeedReport {
  /** Null for a report made on the sample property; it is not listed. */
  propertyId: string | null;
  title: string;
  version: number;
  savedAt: string;
  /** A contractor report when left out. */
  kind?: "contractor" | "property";
}

/** Work the user saved in this browser, per home. `title` is the home's. */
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

function isAlreadyNotified(notifications: readonly Notification[], kind: Notification["kind"], propertyId: string, value: number): boolean {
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
    title: `Rent estimate for this home ${upOrDown(changeAmount)} ${money(Math.abs(changeAmount))} per month`,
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
    // A plan on the survey's figures alone says nothing about this home.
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
      title: "Renovation plan on your figures",
      detail: [planVerdict(summary), ...notes].join(" "),
      source: "Your renovation plan in this browser",
      asOf: null,
      view: "renovation",
      actionLabel: "Open the plan",
    }];
  });
}

const REPORT_COPY = {
  contractor: { name: "Contractor report", view: "kitchen" },
  property: { name: "Property report", view: "export" },
} as const satisfies Record<NonNullable<FeedReport["kind"]>, { name: string; view: TabKey }>;

function reportItems(reports: readonly FeedReport[]): FeedItem[] {
  return reports.map(({ propertyId, title, version, savedAt, kind = "contractor" }) => ({
    id: `report:${kind}:${propertyId}:${version}`,
    kind: "report",
    whyItMatters: WHY_IT_MATTERS.report,
    propertyId,
    propertyTitle: title,
    title: `${REPORT_COPY[kind].name}, version ${version} saved`,
    detail: "It keeps the figures as they stood when you saved it.",
    source: "Saved in this browser",
    asOf: savedAt,
    view: REPORT_COPY[kind].view,
    actionLabel: "Go to the report",
  }));
}

/** Everything that changed, newest first, with undated items last in the order they were given. */
export function buildIntelligenceFeed(input: FeedInput): FeedItem[] {
  const { records, notifications, open } = input;
  const homes = new Set(records.map((record) => record.id));
  const isForListedHome = (entry: { propertyId: string | null }): boolean => entry.propertyId !== null && homes.has(entry.propertyId);
  return [
    ...valueItems(records, notifications),
    ...(open ? [...rentItems(open, notifications), ...marketItems(open)] : []),
    ...scenarioItems(input.scenarios.filter(isForListedHome), records),
    ...renovationItems(input.renovationPlans.filter(isForListedHome)),
    ...reportItems(input.reports.filter(isForListedHome)),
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

/** The work saved in this browser for each listed home. Storage that cannot be read gives no work. */
export function readFeedWork(
  store: Pick<Storage, "getItem" | "setItem">,
  records: readonly PropertyRecord[],
  sellingCostPercentOf: (propertyId: string) => number,
): FeedWork {
  const homes = records.map((record) => ({ propertyId: record.id, title: record.title }));
  return {
    scenarios: homes.map((home) => ({ ...home, saved: readScenarios(store, home.propertyId) })),
    renovationPlans: homes.map((home) => ({ ...home, projects: readPlan(store, home.propertyId), sellingCostPercent: sellingCostPercentOf(home.propertyId) })),
    reports: listSavedReports(store, records).map(({ propertyId, propertyTitle, version, savedAt, kind }) => ({ propertyId, title: propertyTitle ?? "", version, savedAt, kind })),
  };
}
