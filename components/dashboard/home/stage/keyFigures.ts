/**
 * components/dashboard/home/stage/keyFigures.ts
 *
 * What the four key figures of one home say: the amount as recorded, what it
 * means, what kind of figure it is and where it comes from. A figure that is
 * not known says what it needs and leads to where that is added; nothing
 * stands in for it.
 */

import { formatSignedPercent } from "../../../../lib/chartScale";
import { valueLabel } from "../../../../lib/dashboardHome";
import type { FigureKind } from "../../../../lib/figureKinds";
import { homeStatement } from "../../../../lib/homeStatement";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import { DATE_NOT_REPORTED, formatAsOf } from "../../../../lib/sourceMeta";
import { movementColor, type OpenRecord } from "../../PropertyCards";
import { COLORS } from "../../theme";
import { formatCurrency, formatEstimate, formatSignedCurrency } from "../../ui";

/** Every account home is looked up there. */
const ESTIMATE_SOURCE = "RentCast";

export interface KeyFigure {
  key: string;
  label: string;
  value: number | null;
  format: (value: number) => string;
  /** Said after the figure, smaller: "a month". */
  unit?: string;
  color?: string;
  /** In one line: what the figure means or, while it is not known, what it needs. */
  meaning: string;
  kind: FigureKind;
  source?: string;
  /** How the figure has moved. */
  change?: { text: string; color: string };
  /** Where the missing input is added. */
  add?: { label: string; onAdd: () => void };
  /** What the figure opens, for screen readers. */
  opens: string;
  onOpen: () => void;
}

interface KeyFigureActions {
  onOpen: OpenRecord;
  /** Opens the form for the mortgage of an account home. */
  onAddMortgage: () => void;
}

export const A_MONTH = "a month";
export const CASH_LABEL = "Money left each month";
export const cashColor = (cash: number) => (cash < 0 ? COLORS.clay : COLORS.moss);
export const cashMeaning = (cash: number | null) => (cash !== null && cash < 0 ? "The rent does not cover the costs." : "Rent left after the mortgage and costs.");
const dated = (asOf: string | null) => `${ESTIMATE_SOURCE}, ${formatAsOf(asOf) ?? DATE_NOT_REPORTED}`;

function valueFigure(record: PropertyRecord, onOpen: OpenRecord): KeyFigure {
  const isOwn = record.status === "own";
  const { movement, value } = record;
  const since = movement?.since ? formatAsOf(movement.since) : null;
  const known = isOwn ? "The price you entered for this home." : "What the home is likely worth today.";
  return {
    key: "value", label: isOwn ? "Value" : "Estimated value", value, format: isOwn ? formatCurrency : formatEstimate,
    meaning: value === null ? `${valueLabel(record)}.` : known,
    kind: isOwn ? "yours" : "estimate",
    source: isOwn ? "not a valuation" : dated(record.valuedAt),
    change: movement ? { text: `${formatSignedCurrency(movement.changeAmount)} (${formatSignedPercent(movement.changePercent)}) ${since ? `since ${since}` : "since the valuation before it"}`, color: movementColor(movement.changeAmount) } : undefined,
    add: isOwn && value === null ? { label: "Add your figures", onAdd: () => onOpen(record, "financial") } : undefined,
    opens: isOwn ? "Opens your figures" : "Opens the valuation", onOpen: () => onOpen(record, isOwn ? "financial" : "valuation"),
  };
}

/** What equity still needs, and where it is added. Nothing can be added to a home without a value. */
function missingLoan(record: PropertyRecord, { onOpen, onAddMortgage }: KeyFigureActions): Pick<KeyFigure, "meaning" | "add"> {
  if (record.status === "own") return { meaning: "Needs a price and your loan.", add: { label: "Add your figures", onAdd: () => onOpen(record, "financial") } };
  if (record.value === null) return { meaning: "Needs a value for this home first." };
  return { meaning: "Needs what you still owe.", add: { label: "Add your mortgage", onAdd: onAddMortgage } };
}

function equityFigure(record: PropertyRecord, actions: KeyFigureActions): KeyFigure {
  // The same sum as the dial and the statement below, to the dollar.
  const { yours } = homeStatement(record);
  return {
    key: "equity", label: "Equity", value: yours, format: formatCurrency, kind: "estimate",
    meaning: "The value less what you still owe.",
    source: record.status === "own" ? "from your price and loan" : "from the value and your mortgage",
    ...(yours === null && missingLoan(record, actions)),
    opens: "Opens the investment view", onOpen: () => actions.onOpen(record, "financial"),
  };
}

function rentFigure(record: PropertyRecord, rentAsOf: string | null, onOpen: OpenRecord): KeyFigure {
  const isOwn = record.status === "own";
  const isMissing = record.monthlyRent === null;
  const known = isOwn ? "The rent you entered for this home." : "What the home could rent for.";
  return {
    key: "rent", label: "Monthly rent", value: record.monthlyRent, format: formatCurrency, unit: A_MONTH,
    meaning: !isMissing ? known : isOwn ? "No rent entered yet." : "No rent estimate was reported for this home.",
    kind: isOwn ? "yours" : "estimate",
    source: isOwn ? "not a market estimate" : rentAsOf === null ? ESTIMATE_SOURCE : dated(rentAsOf),
    add: isOwn && isMissing ? { label: "Add your figures", onAdd: () => onOpen(record, "financial") } : undefined,
    opens: "Opens the rental view", onOpen: () => onOpen(record, "rental"),
  };
}

/** The first input the cash flow is waiting for. */
function missingCashInput(record: PropertyRecord, actions: KeyFigureActions): Pick<KeyFigure, "meaning" | "add"> {
  if (record.status === "own") return { meaning: "Needs a price and a rent.", add: { label: "Add your figures", onAdd: () => actions.onOpen(record, "financial") } };
  if (record.value === null) return { meaning: "Needs a value for this home first." };
  if (record.monthlyRent === null) return { meaning: "Needs a rent estimate, and none was reported." };
  if (record.equity === null) return { meaning: "Needs what you still owe and your interest rate.", add: { label: "Add your mortgage", onAdd: actions.onAddMortgage } };
  return { meaning: "Needs your mortgage interest rate.", add: { label: "Add your rate", onAdd: () => actions.onOpen(record, "properties") } };
}

/** Rent less vacancy, management, upkeep, property tax, insurance and the mortgage payment, before income tax: a monthly cash flow. */
function cashFigure(record: PropertyRecord, actions: KeyFigureActions): KeyFigure {
  const cash = record.monthlyCashFlow;
  return {
    key: "cash", label: CASH_LABEL, value: cash, format: formatSignedCurrency, unit: A_MONTH, kind: "estimate",
    color: cash === null ? undefined : cashColor(cash),
    meaning: cashMeaning(cash),
    source: "with typical running costs",
    ...(cash === null && missingCashInput(record, actions)),
    opens: "Opens the investment view", onOpen: () => actions.onOpen(record, "financial"),
  };
}

/** `rentAsOf` is known only for the home that is open. */
export function keyFigures(record: PropertyRecord, rentAsOf: string | null, actions: KeyFigureActions): KeyFigure[] {
  return [valueFigure(record, actions.onOpen), equityFigure(record, actions), rentFigure(record, rentAsOf, actions.onOpen), cashFigure(record, actions)];
}
