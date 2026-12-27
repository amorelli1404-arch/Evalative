/**
 * lib/monthlyReport/sections.ts
 *
 * The ten sections of the client update, each from the properties as
 * recorded. No figure is worked out here: this file only chooses words and
 * columns. What the agent still has to do is kept off the paper, in
 * tasksBeforeSending.
 */

import { formatPercent, formatSignedPercent } from "../chartScale";
import { accountInsights, type AccountInsight } from "../dashboardHome";
import { formatMonthName } from "../marketHistory";
import { PROPERTY_STATUS_LABELS } from "../propertyList";
import type { PropertyRecord } from "../propertyRecords";
import { formatAsOf } from "../sourceMeta";
import { dollars, dollarsPerMonth, type HomeChange, type MonthComparison } from "./compare";
import type { ComparablesSnapshot, HomeSnapshot, MarketSnapshot, RentalSnapshot } from "./types";

export interface PaperTable {
  caption: string;
  columns: { label: string; isNumeric: boolean }[];
  rows: string[][];
}

export interface PaperList {
  /** Null when the list needs no heading of its own. */
  title: string | null;
  items: { text: string; detail: string | null }[];
}

export interface SectionContent {
  lines: string[];
  tables: PaperTable[];
  lists: PaperList[];
  /** Sources and limits, in small type. */
  notes: string[];
}

const NOT_AVAILABLE = "Not available";
const NOT_ENTERED = "Not entered";

const content = (parts: Partial<SectionContent>): SectionContent => ({ lines: [], tables: [], lists: [], notes: [], ...parts });
const words = (label: string) => ({ label, isNumeric: false });
const number = (label: string) => ({ label, isNumeric: true });
const plural = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
const dated = (asOf: string | null): string => (formatAsOf(asOf) === null ? "date not reported" : `as of ${formatAsOf(asOf)}`);
const missing = (home: HomeSnapshot): string => (home.status === "own" ? NOT_ENTERED : NOT_AVAILABLE);
const isPresent = <T>(value: T | null): value is T => value !== null;

/** Text from a source may end its own sentence or not. */
const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

// ---------------------------------------------------------------- 01, 02

/** The stored property as a record, so the workspace's own account rules can read it. */
function asRecord(home: HomeSnapshot): PropertyRecord {
  return {
    id: home.id, title: home.title, locality: home.locality, status: home.status,
    statusLabel: home.status === "own" ? "Entered figures" : PROPERTY_STATUS_LABELS[home.status],
    value: home.value?.amount ?? null, monthlyCashFlow: home.monthlyCashFlow, equity: home.equity, monthlyRent: home.monthlyRent,
    valuedAt: home.value?.asOf ?? null, isActive: false, client: null, propertyType: null, bedrooms: null, bathrooms: null,
    livingAreaSqft: null, grossYieldPercent: null, movement: null, purchasePrice: null,
  };
}

/** Alerts are checked by the server, which this update does not rely on. */
const insightsOf = (homes: readonly HomeSnapshot[]): AccountInsight[] => accountInsights(homes.map(asRecord), []);

/** Said to the client rather than to the person who entered the figures. */
const forClient = (text: string): string => text.replace("on your figures", "on the figures entered");

export function overviewSection(homes: readonly HomeSnapshot[]): SectionContent {
  const estimated = homes.filter((home) => home.value?.basis === "estimate").length;
  const entered = homes.filter((home) => home.value?.basis === "entered").length;
  const without = homes.length - estimated - entered;
  const parts = [
    estimated > 0 ? `${estimated} with a computer estimate` : null,
    entered > 0 ? `${entered} with an entered price` : null,
    without > 0 ? `${without} without a value yet` : null,
  ].filter(isPresent);
  const insights = insightsOf(homes).filter(({ id }) => id === "cash-flow");
  return content({
    lines: [`This update covers ${plural(homes.length, "property", "properties")}: ${parts.join(", ")}.`],
    lists: insights.length > 0 ? [{ title: "Worth knowing", items: insights.map(({ text }) => ({ text: forClient(text), detail: null })) }] : [],
  });
}

function valueBasis(home: HomeSnapshot): string {
  if (home.value?.basis === "entered") return "Entered price";
  if (home.value) return `Computer estimate, ${dated(home.value.asOf)}`;
  if (home.startingFigures.includes("price")) return "No price entered yet";
  return home.status === "own" ? "No price entered" : home.status === "synced" ? "No estimate returned" : PROPERTY_STATUS_LABELS[home.status];
}

export function valueSection(homes: readonly HomeSnapshot[]): SectionContent {
  const hasEntered = homes.some((home) => home.value?.basis === "entered");
  return content({
    tables: [{
      caption: "Value of each property",
      columns: [words("Property"), number("Value"), words("Where it comes from")],
      rows: homes.map((home) => [home.title, home.value ? dollars(home.value.amount) : missing(home), valueBasis(home)]),
    }],
    notes: hasEntered ? ["An entered price was typed in. It is not a valuation, and it changes only when someone edits it."] : [],
  });
}

// -------------------------------------------------------------------- 03

function changeLists(changes: readonly HomeChange[]): PaperList[] {
  const homeIds = changes.map((change) => change.homeId).filter((id, index, all) => all.indexOf(id) === index);
  return homeIds.map((id) => {
    const own = changes.filter((change) => change.homeId === id);
    return { title: own[0].homeTitle, items: own.map(({ text }) => ({ text, detail: null })) };
  });
}

export function changesSection(comparison: MonthComparison | null, previousMonth: string | null): SectionContent {
  if (comparison === null || previousMonth === null) return content({ lines: ["There is no earlier update to compare this one with."] });
  if (comparison.isUnchanged) {
    return content({ lines: [`Nothing changed. Value, rent, equity and cash flow are the same as in the ${previousMonth} update.`] });
  }
  const { changes, addedHomes, removedHomes, notCompared } = comparison;
  return content({
    lines: [
      changes.length > 0 ? `Compared with the ${previousMonth} update.` : `No value, rent, equity or cash flow that can be compared with the ${previousMonth} update changed.`,
      ...(addedHomes.length > 0 ? [`In this update but not the earlier one: ${addedHomes.join(", ")}.`] : []),
      ...(removedHomes.length > 0 ? [`In the earlier update but not this one: ${removedHomes.join(", ")}.`] : []),
    ],
    lists: changeLists(changes),
    notes: notCompared,
  });
}

// ------------------------------------------------------------ 04, 05, 06

interface WithPart<T> {
  home: HomeSnapshot;
  part: T;
}

/** The properties that have this part, with it. */
function having<T>(homes: readonly HomeSnapshot[], pick: (home: HomeSnapshot) => T | null): WithPart<T>[] {
  return homes.flatMap((home) => {
    const part = pick(home);
    return part === null ? [] : [{ home, part }];
  });
}

function comparablesTable({ home, part }: WithPart<ComparablesSnapshot>): PaperTable {
  return {
    caption: `Closest listings to ${home.title}`,
    columns: [words("Address"), number("Asking price"), number("Size"), number("Distance")],
    rows: part.rows.map((row) => [
      row.address,
      row.askingPrice === null ? "Not reported" : dollars(row.askingPrice),
      row.sqft === null ? "Not reported" : `${row.sqft.toLocaleString("en-US")} sq ft`,
      row.distanceMiles === null ? "Not reported" : `${row.distanceMiles.toFixed(1)} mi`,
    ]),
  };
}

export function comparablesSection(homes: readonly HomeSnapshot[]): SectionContent {
  const known = having(homes, (home) => home.comparables);
  if (known.length === 0) return content({ lines: ["No comparable listings are on record for this month."] });
  return content({
    tables: known.map(comparablesTable),
    notes: [
      ...known.map(({ home, part }) => `${home.title}: ${part.rows.length} of ${plural(part.total, "listing", "listings")}, nearest first. Source: ${part.source}, ${dated(part.asOf)}.`),
      "These are asking prices, not confirmed sale prices.",
    ],
  });
}

function marketTable(markets: readonly WithPart<MarketSnapshot>[]): PaperTable {
  const count = (value: number | null) => (value === null ? "Not reported" : Math.round(value).toLocaleString("en-US"));
  return {
    caption: "Asking prices and supply by ZIP code",
    columns: [words("ZIP code"), number("Typical asking price"), number("Against a year before"), number("Days on market"), number("Active listings")],
    rows: markets.map(({ part }) => [
      part.zipCode,
      part.medianAskingPrice === null ? "Not reported" : dollars(part.medianAskingPrice),
      part.medianAskingPriceYearChange === null ? "Not reported" : formatSignedPercent(part.medianAskingPriceYearChange),
      count(part.medianDaysOnMarket),
      count(part.homesForSale),
    ]),
  };
}

export function marketSection(homes: readonly HomeSnapshot[]): SectionContent {
  const markets = having(homes, (home) => home.market).filter(({ part }, index, all) => all.findIndex((other) => other.part.zipCode === part.zipCode && other.part.month === part.month) === index);
  if (markets.length === 0) return content({ lines: ["No local market data is on record for this month."] });
  return content({
    tables: [marketTable(markets)],
    notes: markets.map(({ part }) => `${part.zipCode}: figures for ${formatMonthName(part.month)}.${part.isSmallSample ? " Few properties were listed, so read them with care." : ""} ${sentence(part.source)}`),
  });
}

function rentalLines({ home, part }: WithPart<RentalSnapshot>): PaperList {
  return {
    title: home.title,
    items: [
      part.estimate && { text: `Rent estimate: ${dollarsPerMonth(part.estimate.monthlyRent)}, ${dated(part.estimate.asOf)}.`, detail: null },
      part.listings && {
        text: `Typical asking rent nearby: ${dollarsPerMonth(part.listings.medianRent)}, from ${plural(part.listings.count, "listing", "listings")}.`,
        detail: part.listings.count > 1 ? `They run from ${dollars(part.listings.lowRent)} to ${dollars(part.listings.highRent)}.` : null,
      },
    ].filter(isPresent),
  };
}

export function rentalSection(homes: readonly HomeSnapshot[]): SectionContent {
  const known = having(homes, (home) => home.rental);
  if (known.length === 0) return content({ lines: ["No rental market data is on record for this month."] });
  const sources = known.map(({ part }) => part.source).filter((source, index, all) => all.indexOf(source) === index);
  return content({ lists: known.map(rentalLines), notes: [`Source: ${sources.join(", ")}. Listed rents are what owners ask, not signed leases.`] });
}

// -------------------------------------------------------------------- 07

function planTable(homes: readonly HomeSnapshot[]): PaperTable[] {
  const plans = having(homes, (home) => home.plan);
  if (plans.length === 0) return [];
  return [{
    caption: "Renovation plans",
    columns: [words("Property"), number("Projects"), number("Cost"), number("Added to the price"), number("Left at sale")],
    rows: plans.map(({ home, part }) => [home.title, String(part.projectCount), dollars(part.cost), dollars(part.valueAdded), part.netGain === null ? "Needs a price" : dollars(part.netGain)]),
  }];
}

function scenarioTable(homes: readonly HomeSnapshot[]): PaperTable[] {
  const rows = homes.flatMap((home) => home.scenarios.map((scenario) => [
    `${home.title}: ${scenario.name}`, dollarsPerMonth(scenario.monthlyCashFlow), dollars(scenario.cashInvested), dollars(scenario.netProfit), plural(scenario.holdingYears, "year", "years"),
  ]));
  if (rows.length === 0) return [];
  return [{ caption: "Saved scenarios", columns: [words("Scenario"), number("Cash flow"), number("Cash invested"), number("Net profit"), number("Held for")], rows }];
}

export function renovationSection(homes: readonly HomeSnapshot[]): SectionContent {
  const tables = [...planTable(homes), ...scenarioTable(homes)];
  const omitted = homes.reduce((sum, home) => sum + home.omittedScenarios, 0);
  const usesAverages = homes.some((home) => home.plan?.usesNationalAverages);
  return content({
    lines: tables.length === 0 ? ["No renovation plan or scenario is saved for this month."] : [],
    tables,
    notes: [
      ...(tables.length > 0 ? ["Worked out from the saved figures. These are projections, not results."] : []),
      ...(usesAverages ? ["At least one plan rests on national average figures."] : []),
      ...(omitted > 0 ? [`${plural(omitted, "saved scenario is", "saved scenarios are")} left out, because the price or rent is still the model's starting figure.`] : []),
    ],
  });
}

// ------------------------------------------------------------ 08, 09, 10

function rentCell(home: HomeSnapshot): string {
  return home.monthlyRent === null ? missing(home) : dollars(home.monthlyRent);
}

export function financialSection(homes: readonly HomeSnapshot[]): SectionContent {
  const rate = having(homes, (home) => home.mortgageRate)
    .map(({ part }) => part)
    .sort((a, b) => (b.weekEnding ?? "").localeCompare(a.weekEnding ?? ""))[0];
  const hasOwn = homes.some((home) => home.status === "own");
  const hasAccount = homes.some((home) => home.status !== "own");
  return content({
    lines: rate ? [`The average 30-year mortgage rate was ${formatPercent(rate.percent, 2)}, ${dated(rate.weekEnding)}.`] : [],
    tables: [{
      caption: "Monthly rent, equity and cash flow",
      columns: [words("Property"), number("Rent"), number("Equity"), number("Cash flow a month")],
      rows: homes.map((home) => [home.title, rentCell(home), home.equity === null ? NOT_AVAILABLE : dollars(home.equity), home.monthlyCashFlow === null ? NOT_AVAILABLE : dollars(home.monthlyCashFlow)]),
    }],
    notes: [
      ...(hasOwn ? ["For a property with entered figures, equity and cash flow follow the price, rent, loan and costs on file. Loan and cost figures nobody changed are the model's starting ones."] : []),
      ...(hasAccount ? ["For a property with a computer estimate, rent is an estimate too, and equity and cash flow are calculated from it, the estimated value and the mortgage details on file."] : []),
      ...(rate ? [sentence(rate.source)] : []),
    ],
  });
}

/** The analysis behind the last two sections has one point of view, which a seller has to know. */
const AS_A_PURCHASE = "From the property analysis, which treats each property as a purchase at the price on record.";

/** A step that only asks for a missing figure is the agent's to do, not the client's to read. */
const isAgentTask = (home: HomeSnapshot): boolean => home.advice?.isAssessed === false;

export function opportunitiesSection(homes: readonly HomeSnapshot[]): SectionContent {
  const known = homes.filter((home) => home.advice !== null && home.advice.opportunities.length > 0);
  const unchecked = homes.filter((home) => home.advice === null || home.advice.isAssessed === false).map((home) => home.title);
  if (homes.length > 0 && unchecked.length === homes.length) return content({ lines: ["There is not enough on record to look for opportunities."] });
  const notes = unchecked.length > 0 ? [`Not enough on record for: ${unchecked.join(", ")}.`] : [];
  if (known.length === 0) return content({ lines: ["The recorded figures do not point to an opportunity."], notes });
  return content({
    notes: [AS_A_PURCHASE, ...notes],
    lists: known.map((home) => ({ title: home.title, items: (home.advice?.opportunities ?? []).map(({ title, detail, basis }) => ({ text: sentence(title), detail: `${detail} ${basis}` })) })),
  });
}

export function nextStepsSection(homes: readonly HomeSnapshot[]): SectionContent {
  const items = homes.filter((home) => !isAgentTask(home)).flatMap((home) => (home.advice?.nextStep ? [{ text: `${home.title}: ${home.advice.nextStep}`, detail: null }] : []));
  return content({
    lines: items.length === 0 ? ["The recorded figures do not raise a point to discuss."] : [],
    lists: items.length > 0 ? [{ title: null, items }] : [],
    notes: items.length > 0 ? [AS_A_PURCHASE] : [],
  });
}

/** What the agent can still add before the update goes out. Shown on the page, never on the paper. */
export function tasksBeforeSending(homes: readonly HomeSnapshot[], isCurrentMonth: boolean): string[] {
  // A finished month takes no more data, so there is nothing left to add.
  if (!isCurrentMonth) return [];
  const unopened = homes.filter((home) => home.status === "synced" && home.advice === null).map((home) => home.title);
  return [
    ...insightsOf(homes).filter(({ id }) => id === "failed" || id === "pending").map(({ text }) => text),
    ...homes.flatMap((home) => (isAgentTask(home) && home.advice?.nextStep ? [`${home.title}: ${home.advice.nextStep}`] : [])),
    ...(unopened.length > 0 ? [`Open ${unopened.join(", ")} to add comparables, market data and points to discuss.`] : []),
  ];
}
