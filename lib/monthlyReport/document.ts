/**
 * lib/monthlyReport/document.ts
 *
 * A stored month as the finished "Your Monthly Property Intelligence Report":
 * a cover and ten numbered sections, in words and tables ready to lay out.
 * It says only what the month recorded; a section with nothing reliable
 * behind it is one plain sentence.
 */

import { formatMonthName } from "../marketHistory";
import { formatMoment } from "../sourceMeta";
import { compareMonthlyReports, dollars } from "./compare";
import {
  changesSection, comparablesSection, financialSection, marketSection, nextStepsSection,
  opportunitiesSection, overviewSection, renovationSection, rentalSection, valueSection, type SectionContent,
} from "./sections";
import type { HomeSnapshot, MonthlyReport } from "./types";

export const MONTHLY_REPORT_TITLE = "Your Monthly Property Intelligence Report";

export const SECTION_TITLES = [
  "Overview",
  "Latest value",
  "Changes since the previous report",
  "Relevant similar homes",
  "Local market",
  "Rental market",
  "Renovation and saved scenarios",
  "Financial updates",
  "Important opportunities",
  "Recommended next steps",
] as const;

export interface MonthlySection extends SectionContent {
  number: string;
  title: string;
}

export interface MonthlyDocument {
  title: string;
  /** "December 2026". */
  monthName: string;
  /** Null when the person's name is not known. */
  preparedFor: string | null;
  figures: { label: string; value: string }[];
  /** How and when it was made, without promising a schedule. */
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
  name: string | null;
  /** The month still being kept up to date, as opposed to a finished one. */
  isCurrentMonth: boolean;
}

/** Estimates and entered prices are different kinds of figure, so they are never added together. */
function totalOf(homes: readonly HomeSnapshot[], basis: "estimate" | "entered"): { label: string; value: string }[] {
  const amounts = homes.flatMap((home) => (home.value?.basis === basis ? [home.value.amount] : []));
  if (amounts.length === 0) return [];
  const isOne = amounts.length === 1;
  const label = basis === "estimate" ? (isOne ? "Estimated value" : "Estimated values, total") : isOne ? "Price you entered" : "Prices you entered, total";
  return [{ label, value: dollars(amounts.reduce((sum, amount) => sum + amount, 0)) }];
}

function preparationLine(report: MonthlyReport, isCurrentMonth: boolean): string {
  const updated = formatMoment(report.updatedAt);
  const upkeep = isCurrentMonth ? "It is brought up to date whenever you open the workspace this month." : "The month is over, so its figures no longer change.";
  return `Prepared in this browser from what your workspace held. Its figures last changed on ${updated}. ${upkeep} Nothing is checked while the workspace is closed.`;
}

export function buildMonthlyDocument({ report, previous, name, isCurrentMonth }: MonthlyDocumentInput): MonthlyDocument {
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
    nextStepsSection(homes, isCurrentMonth),
  ];
  return {
    title: MONTHLY_REPORT_TITLE,
    monthName,
    preparedFor: name,
    figures: [{ label: homes.length === 1 ? "Property" : "Properties", value: String(homes.length) }, ...totalOf(homes, "estimate"), ...totalOf(homes, "entered")],
    preparation: preparationLine(report, isCurrentMonth),
    disclaimer: "Estimates only, not an appraisal. Not financial or investment advice.",
    sections: contents.map((content, index) => ({ ...content, number: String(index + 1).padStart(2, "0"), title: SECTION_TITLES[index] })),
    fileName: `Evalative monthly report ${monthName}`,
  };
}
