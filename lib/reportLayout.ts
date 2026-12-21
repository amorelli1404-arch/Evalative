/**
 * lib/reportLayout.ts
 *
 * What the person preparing a report chose to print: which parts, a note on
 * each, and whether the kitchen plan goes at the end. The report document
 * itself is never changed. Hidden parts are only left out when it is drawn,
 * keep their numbers, and are named on the paper.
 */

import { reportLayoutKey } from "./propertySlots";
import { REPORT_DEMO_TAG, REPORT_SECTION_ORDER, REPORT_SECTION_TITLES, type ReportDocument, type ReportSection, type ReportSectionId } from "./reportDocument";

/** Parts that say what the figures are and how far to trust them. They always print. */
export const LOCKED_SECTIONS: readonly ReportSectionId[] = ["overview", "confidence", "sources"];
export const SECTION_NOTE_MAX_LENGTH = 600;

export interface ReportLayout {
  hidden: ReportSectionId[];
  /** As typed. Use sectionNote for the text to print. */
  sectionNotes: Partial<Record<ReportSectionId, string>>;
  includeKitchen: boolean;
}

export const EMPTY_REPORT_LAYOUT: ReportLayout = { hidden: [], sectionNotes: {}, includeKitchen: false };

export interface LayoutStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const isLockedSection = (id: ReportSectionId): boolean => LOCKED_SECTIONS.includes(id);

/** The parts really left out, in print order. A locked part is never one of them. */
function omittedSections(hidden: readonly unknown[]): ReportSectionId[] {
  return REPORT_SECTION_ORDER.filter((id) => hidden.includes(id) && !isLockedSection(id));
}

/** A layout from data of any shape. Whatever cannot be used reads as untouched. */
export function toReportLayout(value: unknown): ReportLayout {
  if (typeof value !== "object" || value === null) return EMPTY_REPORT_LAYOUT;
  const { hidden, sectionNotes, includeKitchen } = value as Record<string, unknown>;
  const notes = (typeof sectionNotes === "object" && sectionNotes !== null ? sectionNotes : {}) as Record<string, unknown>;
  return {
    hidden: omittedSections(Array.isArray(hidden) ? hidden : []),
    sectionNotes: REPORT_SECTION_ORDER.reduce<ReportLayout["sectionNotes"]>((kept, id) => {
      const note = notes[id];
      return typeof note === "string" && note.trim() !== "" ? { ...kept, [id]: note.slice(0, SECTION_NOTE_MAX_LENGTH) } : kept;
    }, {}),
    includeKitchen: includeKitchen === true,
  };
}

export function parseReportLayout(raw: string | null): ReportLayout {
  if (raw === null) return EMPTY_REPORT_LAYOUT;
  try {
    return toReportLayout(JSON.parse(raw));
  } catch {
    return EMPTY_REPORT_LAYOUT;
  }
}

export function withSectionHidden(layout: ReportLayout, id: ReportSectionId, isHidden: boolean): ReportLayout {
  const others = layout.hidden.filter((other) => other !== id);
  return { ...layout, hidden: omittedSections(isHidden ? [...others, id] : others) };
}

export function withSectionNote(layout: ReportLayout, id: ReportSectionId, note: string): ReportLayout {
  const { [id]: _replaced, ...others } = layout.sectionNotes;
  return { ...layout, sectionNotes: note === "" ? others : { ...others, [id]: note.slice(0, SECTION_NOTE_MAX_LENGTH) } };
}

/** The note to print on a part, or null when there is none. */
export function sectionNote(layout: ReportLayout, id: ReportSectionId): string | null {
  return layout.sectionNotes[id]?.trim() || null;
}

/** The parts to draw. report.sections keeps all of them, because the cover reads its figures there. */
export function visibleSections(report: ReportDocument, layout: ReportLayout): ReportSection[] {
  const omitted = omittedSections(layout.hidden);
  return report.sections.filter((section) => !omitted.includes(section.id));
}

/** Names every part left out, so a shorter report cannot pass for the whole one. */
export function omittedLine(layout: ReportLayout): string | null {
  const omitted = omittedSections(layout.hidden);
  if (omitted.length === 0) return null;
  const named = omitted.map((id) => `part ${REPORT_SECTION_ORDER.indexOf(id) + 1} (${REPORT_SECTION_TITLES[id]})`);
  return `Left out by the person who prepared this report: ${named.join(", ")}.`;
}

/** Where the cover's summary takes its figures from. */
const COVER_ROWS: { section: ReportSectionId; label: string }[] = [
  { section: "valuation", label: "Estimated value" },
  { section: "valuation", label: "Asking price" },
  { section: "verdict", label: "Verdict" },
  { section: "confidence", label: "Reliability" },
];
const OWN_ESTIMATE_LABEL = "Estimated value (sample comparables)";

export function coverFigures(report: ReportDocument): { label: string; value: string }[] {
  // The user's own home among sample comparables: a demo document that does not carry the sample's tag.
  const isOwnHome = report.isDemo && report.sections[0]?.demoTag !== REPORT_DEMO_TAG;
  return COVER_ROWS.flatMap(({ section, label }) => {
    const row = report.sections.find((entry) => entry.id === section)?.rows.find((entry) => entry.label === label);
    return row ? [{ label: isOwnHome && label === "Estimated value" ? OWN_ESTIMATE_LABEL : label, value: row.value }] : [];
  });
}

export function readReportLayout(store: LayoutStore, propertyId: string | null): ReportLayout {
  try {
    return parseReportLayout(store.getItem(reportLayoutKey(propertyId)));
  } catch {
    return EMPTY_REPORT_LAYOUT;
  }
}

/** False when the browser refused; the layout still applies to this visit. */
export function writeReportLayout(store: LayoutStore, propertyId: string | null, layout: ReportLayout): boolean {
  try {
    store.setItem(reportLayoutKey(propertyId), JSON.stringify(layout));
    return true;
  } catch {
    return false;
  }
}
