/**
 * lib/valuationChanges.ts
 *
 * What is different between two versions of a valuation, line by line and in
 * words: for the agent, who may have to tell a client why a price moved. The
 * list leaves nothing out, so two versions without a line say the same.
 */

import { adjustmentText, ratesText, totalFor } from "./adjustmentRates";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "./listings";
import { formatAsOf } from "./sourceMeta";
import { valueRange } from "./valuationRange";
import type { Approval, Valuation, ValuationComparable, ValuationContent } from "./valuations";

export interface ContentChange {
  id: string;
  what: string;
  before: string;
  after: string;
}

const NONE = "None";
const NOT_GIVEN = "Not given";
const dollars = (value: number): string => `${value < 0 ? "\u2212" : ""}$${Math.abs(Math.round(value)).toLocaleString("en-US")}`;
const money = (value: number | null): string => (value === null ? NOT_GIVEN : dollars(value));
const figure = (value: number | null): string => (value === null ? NOT_GIVEN : value.toLocaleString("en-US"));
const text = (value: string): string => value || NOT_GIVEN;
const day = (value: string | null): string => formatAsOf(value) ?? NOT_GIVEN;

const line = (id: string, what: string, before: string, after: string): ContentChange[] => (before === after ? [] : [{ id, what, before, after }]);

const rangeText = (content: ValuationContent): string => {
  const result = valueRange(content);
  return result.status === "ok" ? `${dollars(result.range.low)} to ${dollars(result.range.high)}, midpoint ${dollars(result.range.midpoint)}` : "No range";
};

const adjustmentsText = ({ adjustments }: ValuationComparable): string =>
  adjustments.length === 0 ? NONE : `${dollars(totalFor(adjustments))} in all: ${adjustments.map((entry) => `${adjustmentText(entry)} ${dollars(entry.amount)}`).join(", ")}`;

const useText = ({ isIncluded, leftOutReason }: ValuationComparable): string => (isIncluded ? "Included" : `Left out${leftOutReason === "" ? "" : `: ${leftOutReason}`}`);
const kindText = ({ kind }: ValuationComparable): string => (kind === "sold" ? "Sold" : "For sale");

const FIELDS: readonly (readonly [key: string, what: string, read: (home: ValuationComparable) => string])[] = [
  ["address", "address", ({ address }) => address],
  ["kind", "status", kindText],
  ["price", "price", ({ price }) => dollars(price)],
  ["soldOn", "sale date", ({ soldOn }) => day(soldOn)],
  ["sqft", "square feet", ({ sqft }) => figure(sqft)],
  ["bedrooms", "bedrooms", ({ bedrooms }) => figure(bedrooms)],
  ["bathrooms", "bathrooms", ({ bathrooms }) => figure(bathrooms)],
  ["distance", "miles away", ({ distanceMiles }) => figure(distanceMiles)],
  ["type", "property type", ({ propertyType }) => propertyType ?? NOT_GIVEN],
  ["source", "source", ({ source }) => text(source)],
  ["use", "use", useText],
  ["adjustments", "adjustments", adjustmentsText],
];

function homeChanges(before: readonly ValuationComparable[], after: readonly ValuationComparable[]): ContentChange[] {
  const short = (home: ValuationComparable): string => `${kindText(home)}, ${dollars(home.price)}`;
  const gone = before.filter(({ id }) => !after.some((home) => home.id === id));
  return [
    ...after.flatMap((home) => {
      const old = before.find(({ id }) => id === home.id);
      if (old === undefined) return [{ id: home.id, what: home.address, before: "Not in it", after: `Added. ${short(home)}` }];
      return FIELDS.flatMap(([key, what, read]) => line(`${home.id}-${key}`, `${home.address}: ${what}`, read(old), read(home)));
    }),
    ...gone.map((home) => ({ id: home.id, what: home.address, before: short(home), after: "Removed" })),
  ];
}

/** Everything that differs, the result first. `clientName` is what a client is called now. */
export function changesBetween(before: ValuationContent, after: ValuationContent, clientName: (id: string | null) => string): ContentChange[] {
  const [old, now] = [before.property, after.property];
  const recommended = ({ recommended: key, prices }: ValuationContent): string => (key === null ? NONE : `${PRICE_OPTIONS[key]}, ${money(prices[key])}`);
  return [
    ...line("range", "Value range", rangeText(before), rangeText(after)),
    ...line("recommended", "Price you recommend", recommended(before), recommended(after)),
    ...PRICE_OPTION_KEYS.flatMap((key) => line(`price-${key}`, PRICE_OPTIONS[key], money(before.prices[key]), money(after.prices[key]))),
    ...PRICE_OPTION_KEYS.flatMap((key) => line(`why-${key}`, `Your reason for the ${PRICE_OPTIONS[key].toLowerCase()}`, before.priceNotes?.[key] ?? NONE, after.priceNotes?.[key] ?? NONE)),
    ...line("rates", "Your rates", before.rates === undefined ? NONE : ratesText(before.rates), after.rates === undefined ? NONE : ratesText(after.rates)),
    ...homeChanges(before.comparables, after.comparables),
    ...line("payoff", "Mortgage payoff", money(before.costs.mortgagePayoff), money(after.costs.mortgagePayoff)),
    ...line("commission", "Commission (%)", figure(before.costs.commissionPercent), figure(after.costs.commissionPercent)),
    ...line("closing", "Closing costs", money(before.costs.closingCosts), money(after.costs.closingCosts)),
    ...line("other", "Other costs", money(before.costs.otherCosts), money(after.costs.otherCosts)),
    ...line("address", "Property", old.address, now.address),
    ...line("locality", "City, state and ZIP code", text(old.locality), text(now.locality)),
    ...line("sqft", "Square feet of the property", figure(old.sqft), figure(now.sqft)),
    ...line("bedrooms", "Bedrooms of the property", figure(old.bedrooms), figure(now.bedrooms)),
    ...line("bathrooms", "Bathrooms of the property", figure(old.bathrooms), figure(now.bathrooms)),
    ...line("yearBuilt", "Year built", old.yearBuilt === null ? NOT_GIVEN : String(old.yearBuilt), now.yearBuilt === null ? NOT_GIVEN : String(now.yearBuilt)),
    ...line("type", "Property type", old.propertyType ?? NOT_GIVEN, now.propertyType ?? NOT_GIVEN),
    ...line("client", "Client", clientName(before.clientId), clientName(after.clientId)),
    ...line("link", "Saved property", before.propertyId === null ? NONE : "Linked", after.propertyId === null ? NONE : before.propertyId === null || before.propertyId === after.propertyId ? "Linked" : "Linked to another one"),
    ...line("agent", "Agent", text(before.agent), text(after.agent)),
    ...line("rights", "Right to use the data", before.hasDataRights ? "Confirmed" : "Not confirmed", after.hasDataRights ? "Confirmed" : "Not confirmed"),
    ...line("opening", "Opening for your client", before.opening ?? NONE, after.opening ?? NONE),
    ...line("steps", "Next steps", before.nextSteps.join(" ") || NONE, after.nextSteps.join(" ") || NONE),
  ];
}

export interface VersionStep {
  id: string;
  /** The day the later one was approved; null for the valuation as it stands, not approved yet. */
  on: string | null;
  since: string;
  before: ValuationContent;
  after: ValuationContent;
}

/** Each version beside the one before it, the newest first. */
export function versionSteps(valuation: Valuation): VersionStep[] {
  const { approval, approvedOn, earlierApprovals = [] } = valuation;
  const approved: readonly Approval[] = approval === null ? [] : [approval, ...earlierApprovals];
  const steps = approved.slice(0, -1).map(({ on, content }, index): VersionStep => ({ id: `version-${approved.length - index}`, on, since: approved[index + 1].on, before: approved[index + 1].content, after: content }));
  return approval === null || approvedOn !== null ? steps : [{ id: "now", on: null, since: approval.on, before: approval.content, after: valuation }, ...steps];
}
