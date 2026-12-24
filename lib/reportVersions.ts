/**
 * lib/reportVersions.ts
 *
 * Earlier copies of a home's report, kept in this browser. A copy is the
 * printed text itself, so opening it later never picks up today's figures.
 * It can hold the preparer's contact details and notes, and stays on this
 * device. Photos are not part of a copy.
 */

import { z } from "zod";
import { propertyReportVersionsKey } from "./propertySlots";
import { REPORT_SECTION_ORDER, type ReportSectionId } from "./reportDocument";
import type { ReportKitchen } from "./reportKitchen";
import { toReportLayout, type LayoutStore, type ReportLayout } from "./reportLayout";
import { normaliseWebsite, type PersonalisedReport } from "./reportPersonalisation";

export const MAX_PROPERTY_REPORTS = 5;

export interface PropertyReportEntry {
  report: PersonalisedReport;
  layout: ReportLayout;
  kitchen: ReportKitchen | null;
}

export interface SavedPropertyReport extends PropertyReportEntry {
  version: number;
  savedAt: string;
}

const text = z.string();
const texts = z.array(text);
const chartPoint = z.object({ value: z.number(), text });

const sectionSchema = z.object({
  id: z.custom<ReportSectionId>((id) => (REPORT_SECTION_ORDER as unknown[]).includes(id)),
  number: z.number(),
  title: text,
  demoTag: text.nullable(),
  startsNewPage: z.boolean(),
  rows: z.array(z.object({ label: text, value: text, note: text.optional() })),
  chart: z.object({ estimate: chartPoint, asking: chartPoint, range: z.object({ low: z.number(), high: z.number(), text }).nullable(), description: text }).nullable(),
  tables: z.array(z.object({ caption: text, columns: texts, rows: z.array(texts) })),
  lists: z.array(z.object({ title: text, items: texts })),
  notes: texts,
});

const versionSchema = z.object({
  version: z.number().int().positive(),
  savedAt: text.refine((date) => !Number.isNaN(Date.parse(date))),
  report: z.object({
    title: text,
    fileName: text,
    generatedOn: text,
    isDemo: z.boolean(),
    banner: text.nullable(),
    disclaimer: text,
    // The cover reads the property's name from the first part.
    sections: z.array(sectionSchema).refine((sections) => sections[0]?.id === "overview"),
    personalisation: z.object({
      preparedBy: texts,
      // Printed as a link, so a stored address is checked again.
      website: text.nullable().transform((website) => (website === null ? null : normaliseWebsite(website))),
      notes: texts,
      // Copies saved before there were clients have none.
      preparedFor: text.optional(),
    }),
  }),
  layout: z.unknown().transform(toReportLayout),
  kitchen: z.object({ scope: text, items: texts, low: text, expected: text, high: text, weeks: text, notes: texts, priceTag: text }).nullable(),
});

function readEntry(raw: unknown): SavedPropertyReport[] {
  const parsed = versionSchema.safeParse(raw);
  if (!parsed.success) return [];
  const { version, savedAt, report, layout, kitchen } = parsed.data;
  return [{ version, savedAt, report, layout, kitchen }];
}

/** Saved copies, newest first. Damaged ones are left out. */
export function listPropertyReports(store: Pick<LayoutStore, "getItem">, propertyId: string): SavedPropertyReport[] {
  if (propertyId === "") return [];
  try {
    const stored: unknown = JSON.parse(store.getItem(propertyReportVersionsKey(propertyId)) ?? "null");
    return Array.isArray(stored) ? stored.flatMap(readEntry).sort((a, b) => b.version - a.version) : [];
  } catch {
    return [];
  }
}

/** Saves the report as the next version, or returns null when the browser refused. The newest five are kept and numbering goes on. */
export function savePropertyReport(store: LayoutStore, propertyId: string, entry: PropertyReportEntry, now: Date = new Date()): SavedPropertyReport | null {
  if (propertyId === "") return null;
  const earlier = listPropertyReports(store, propertyId);
  const saved: SavedPropertyReport = { version: (earlier[0]?.version ?? 0) + 1, savedAt: now.toISOString(), report: entry.report, layout: entry.layout, kitchen: entry.kitchen };
  try {
    store.setItem(propertyReportVersionsKey(propertyId), JSON.stringify([saved, ...earlier].slice(0, MAX_PROPERTY_REPORTS)));
    return saved;
  } catch {
    return null;
  }
}

/** The name browsers offer for the saved PDF, so two versions made on one day do not collide. */
export function versionFileName(saved: SavedPropertyReport): string {
  return `${saved.report.fileName}-version-${saved.version}`;
}
