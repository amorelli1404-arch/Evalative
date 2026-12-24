/**
 * lib/ownFigures.ts
 *
 * Where the figures of the renovation and the refinance decision come from
 * before the reader types one of their own: a straight copy of a shared
 * figure, something worked out from several, or a published average. It
 * decides the mark beside each field, so a rate typed on one page is still
 * called the reader's own on the next. A test moves every shared figure and
 * checks that these lists name exactly the ones each field follows.
 */

import type { AssumptionKey } from "./assumptionStorage";
import { DECISION_FIGURES } from "./decisionFigures";
import type { DecisionId, RefinanceInputs, RenovateVsSellInputs } from "./decisions";
import { figureKindOf, workedOutKindOf, type FigureKind } from "./figureKinds";
import type { InputProvenance } from "./scenarioCompare";

export type FigureOrigin = { copyOf: AssumptionKey } | { workedOutFrom: readonly AssumptionKey[] } | "published";

export type RefinanceField = keyof Omit<RefinanceInputs, "rollCostsIntoLoan">;
export type RenovationField = "renovationCost" | "valueAdded" | "monthsOfWork" | "monthlyCarryingCost" | "loanBalance";

const LOAN: readonly AssumptionKey[] = ["homeValue", "downPaymentPercent"];

export const REFINANCE_ORIGIN: Record<RefinanceField, FigureOrigin> = {
  balance: { workedOutFrom: LOAN },
  currentRatePercent: { copyOf: "interestRatePercent" },
  remainingYears: { copyOf: "loanTermYears" },
  // Follows the rate of today, but nobody has offered it: never the reader's own, never a source's.
  newRatePercent: { workedOutFrom: ["interestRatePercent"] },
  newTermYears: { workedOutFrom: [] },
  closingCosts: { workedOutFrom: LOAN },
  yearsPlanned: { copyOf: "holdingYears" },
};

export const RENOVATION_ORIGIN: Record<RenovationField, FigureOrigin> = {
  renovationCost: "published",
  valueAdded: "published",
  monthsOfWork: "published",
  monthlyCarryingCost: { workedOutFrom: [...LOAN, "interestRatePercent", "loanTermYears", "annualHoa", "annualInsurance", "annualMaintenancePercent", "annualPropertyTaxPercent"] },
  loanBalance: { workedOutFrom: LOAN },
};

/** The fields that follow another field of the same form until they are typed (refinanceInputsWith in lib/decisions.ts). */
const REFINANCE_FOLLOWS: Partial<Record<RefinanceField, RefinanceField>> = { newRatePercent: "currentRatePercent", closingCosts: "balance" };

type Provenance = Record<AssumptionKey, InputProvenance>;

/** What to call a figure nobody has typed on the form itself. */
export function startingKind(origin: FigureOrigin, provenance: Provenance, isSampleHome: boolean): FigureKind {
  if (origin === "published") return "estimate";
  if ("copyOf" in origin) return figureKindOf(provenance[origin.copyOf], isSampleHome);
  return workedOutKindOf(origin.workedOutFrom.map((key) => provenance[key]), isSampleHome);
}

export function refinanceFigureKind(field: RefinanceField, edits: Partial<RefinanceInputs>, provenance: Provenance, isSampleHome: boolean): FigureKind {
  if (field in edits) return "yours";
  const followed = REFINANCE_FOLLOWS[field];
  if (followed !== undefined && followed in edits) return "estimate";
  return startingKind(REFINANCE_ORIGIN[field], provenance, isSampleHome);
}

export function renovationFigureKind(field: RenovationField, edits: Partial<RenovateVsSellInputs>, provenance: Provenance, isSampleHome: boolean): FigureKind {
  return field in edits ? "yours" : startingKind(RENOVATION_ORIGIN[field], provenance, isSampleHome);
}

const sharedOf = (origins: Record<string, FigureOrigin>): readonly AssumptionKey[] =>
  Object.values(origins).flatMap((origin) => (origin === "published" ? [] : "copyOf" in origin ? [origin.copyOf] : origin.workedOutFrom));

/** The shared figures behind a decision's answer, whether its form asks for them or works them into one of its own. */
export function sharedFiguresBehind(id: DecisionId): ReadonlySet<AssumptionKey> {
  const { essential, advanced } = DECISION_FIGURES[id];
  const own = id === "refinance" ? sharedOf(REFINANCE_ORIGIN) : id === "renovate_vs_sell" ? sharedOf(RENOVATION_ORIGIN) : [];
  return new Set([...essential, ...advanced, ...own]);
}

/** Whether anything the reader typed is in this answer. A figure changed for another question does not count. */
export function restsOnOwnFigures(id: DecisionId, provenance: Provenance, edits: { renovation: Partial<RenovateVsSellInputs>; refinance: Partial<RefinanceInputs> }): boolean {
  const typed = id === "refinance" ? edits.refinance : id === "renovate_vs_sell" ? edits.renovation : {};
  return Object.keys(typed).length > 0 || Array.from(sharedFiguresBehind(id)).some((key) => provenance[key] === "your assumption");
}
