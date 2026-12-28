/**
 * lib/monthlyReport/document.ts
 *
 * A stored month as the finished client update: a cover and ten numbered
 * sections, in words and tables ready to lay out. The client reads it, so its
 * wording is neutral. It says only what the month recorded; a section with
 * nothing reliable behind it is one plain sentence.
 */

import { formatMonthName } from "../marketHistory";
import { formatMoment } from "../sourceMeta";
import { compareMonthlyReports, dollars } from "./compare";
import {
  changesSection, comparablesSection, financialSection, marketSection, nextStepsSection,
  opportunitiesSection, overviewSection, renovationSection, rentalSection, valueSection, type SectionContent,
} from "./sections";
import type { HomeSnapshot, MonthlyReport } from "./types";

export const MONTHLY_REPORT_TITLE = "Client update";

export const SECTION_TITLES = [
  "Overview",
  "Latest value",
  "Changes since the previous update",
  "Comparable listings",
  "Local market",
  "Rental market",
  "Renovation and saved scenarios",
  "Financial updates",
  "Opportunities",
  "Points to discuss",
] as const;

export interface MonthlySection extends SectionContent {
  number: string;
  title: string;
}

export interface MonthlyDocument {
  title: string;
  /** "December 2026". */
  monthName: string;
  /** The client; null when none is chosen, or when the client's name stays off reports. */
  preparedFor: string | null;
  /** The agent's and the agency's own details, a line each. */
  preparedBy: string[];
  figures: { label: string; value: string }[];
  /** When it was recorded, without promising a schedule. */
  preparation: string;
  disclaimer: string;
  sections: MonthlySection[];
  /** Offered by the browser as the name of the saved PDF. */
  fileName: string;
}

export interface MonthlyDocumentInput {
  report: MonthlyReport;
  /** The earlier month to compare with; null when there is none. */
  previous: MonthlyReport | null;
  clientName: string | null;
  preparedBy: string[];
  /** The month still being kept up to date, as opposed to a finished one. */
  isCurrentMonth: boolean;
}

/** The month with these properties only, so one client's update never names another's. The stored month is untouched. */
export function reportForProperties(report: MonthlyReport, propertyIds: readonly string[]): MonthlyReport {
  return { ...report, homes: report.homes.filter((home) => propertyIds.includes(home.id)) };
}

/** Estimates and entered prices are different kinds of figure, so they are never added together. */
function totalOf(homes: readonly HomeSnapshot[], basis: "estimate" | "entered"): { label: string; value: string }[] {
  const amounts = homes.flatMap((home) => (home.value?.basis === basis ? [home.value.amount] : []));
  if (amounts.length === 0) return [];
  const isOne = amounts.length === 1;
  const label = basis === "estimate" ? (isOne ? "Estimated value" : "Estimated values, total") : isOne ? "Entered price" : "Entered prices, total";
  return [{ label, value: dollars(amounts.reduce((sum, amount) => sum + amount, 0)) }];
}

function preparationLine(report: MonthlyReport, isCurrentMonth: boolean): string {
  const recorded = `Figures as recorded on ${formatMoment(report.updatedAt)}.`;
  return isCurrentMonth ? `${recorded} The month is not over, so they can still change.` : recorded;
}

export function buildMonthlyDocument({ report, previous, clientName, preparedBy, isCurrentMonth }: MonthlyDocumentInput): MonthlyDocument {
  const { homes } = report;
  const monthName = formatMonthName(report.month);
  const contents: SectionContent[] = [
    overviewSection(homes),
    valueSection(homes),
    changesSection(previous === null ? null : compareMonthlyReports(previous, report), previous === null ? null : formatMonthName(previous.month)),
    comparablesSection(homes),
    marketSection(homes),
    rentalSection(homes),
    renovationSection(homes),
    financialSection(homes),
    opportunitiesSection(homes),
    nextStepsSection(homes),
  ];
  return {
    title: MONTHLY_REPORT_TITLE,
    monthName,
    preparedFor: clientName,
    preparedBy,
    figures: [{ label: homes.length === 1 ? "Property" : "Properties", value: String(homes.length) }, ...totalOf(homes, "estimate"), ...totalOf(homes, "entered")],
    preparation: preparationLine(report, isCurrentMonth),
    disclaimer: "Estimates only, not an appraisal. Not financial or investment advice.",
    sections: contents.map((content, index) => ({ ...content, number: String(index + 1).padStart(2, "0"), title: SECTION_TITLES[index] })),
    fileName: [MONTHLY_REPORT_TITLE, clientName, monthName].filter(Boolean).join(" "),
  };
}
