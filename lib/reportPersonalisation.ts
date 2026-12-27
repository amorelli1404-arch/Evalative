/**
 * lib/reportPersonalisation.ts
 *
 * What a user adds to a report themselves: who prepared it (an agent's or
 * agency's details) and their own notes on the property. Both are kept in
 * this browser until an account can store them; the shapes match the
 * backend's saved-report fields (ReportBranding, notes), so nothing changes
 * for the screens when they move to the server.
 *
 * Nothing here is invented: an empty field prints nothing.
 */

import type { ReportBranding } from "./api/client";
import type { ReportDocument } from "./reportDocument";

export const BRANDING_STORAGE_KEY = "evalative.report.branding.v1";
const NOTES_STORAGE_PREFIX = "evalative.report.notes.v1";
const SAMPLE_NOTES_ID = "sample";

export const BRANDING_FIELDS = ["agency_name", "contact_name", "phone", "email", "website", "license_number"] as const;
export type BrandingField = (typeof BRANDING_FIELDS)[number];
export type BrandingDraft = Record<BrandingField, string>;

export const BRANDING_LABELS: Record<BrandingField, string> = {
  agency_name: "Agency or company",
  contact_name: "Agent name",
  phone: "Phone",
  email: "Email",
  website: "Website",
  license_number: "License number",
};

export const EMPTY_BRANDING_DRAFT: BrandingDraft = { agency_name: "", contact_name: "", phone: "", email: "", website: "", license_number: "" };

export const BRANDING_MAX_LENGTH = 120;
export const NOTES_MAX_LENGTH = 4000;

/** The part of the Web Storage API these helpers use; window.localStorage satisfies it. */
export interface TextStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * A website as typed, made safe to link. "acme.com" becomes
 * "https://acme.com"; anything that is not an ordinary web address
 * (javascript:, data:, mailto:) is refused.
 */
export function normaliseWebsite(raw: string): string | null {
  const text = raw.trim();
  if (text === "") return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export interface BrandingResult {
  /** Null when every field is empty: the report then prints no "prepared by" block. */
  branding: ReportBranding | null;
  /** One message per field that was filled in but cannot be used. */
  errors: Partial<Record<BrandingField, string>>;
}

/** Trims every field, drops empty ones, and checks the email and website. A field with an error is left out. */
export function normaliseBranding(draft: Partial<BrandingDraft>): BrandingResult {
  const errors: BrandingResult["errors"] = {};
  const cleaned: Partial<Record<BrandingField, string>> = {};
  for (const field of BRANDING_FIELDS) {
    const text = (draft[field] ?? "").replace(/\s+/g, " ").trim();
    if (text === "") continue;
    if (text.length > BRANDING_MAX_LENGTH) {
      errors[field] = `Keep this under ${BRANDING_MAX_LENGTH} characters.`;
    } else if (field === "email" && !EMAIL_SHAPE.test(text)) {
      errors[field] = "This does not look like an email address.";
    } else if (field === "website") {
      const website = normaliseWebsite(text);
      if (website === null) errors[field] = "Enter a web address such as example.com.";
      else cleaned[field] = website;
    } else {
      cleaned[field] = text;
    }
  }
  return { branding: Object.keys(cleaned).length > 0 ? cleaned : null, errors };
}

/** The lines of the "Prepared by" block, in print order. Empty when there is nothing to show. */
export function brandingLines(branding: ReportBranding | null | undefined): string[] {
  if (!branding) return [];
  const who = [branding.contact_name, branding.agency_name].filter(Boolean).join(", ");
  const reach = [branding.phone, branding.email].filter(Boolean).join(" · ");
  const license = branding.license_number ? `License ${branding.license_number}` : "";
  return [who, reach, branding.website ?? "", license].filter((line) => line !== "");
}

/** Notes as typed, capped and split into paragraphs. Blank lines separate paragraphs; nothing else is changed. */
export function noteParagraphs(notes: string | null | undefined): string[] {
  if (!notes) return [];
  return notes
    .slice(0, NOTES_MAX_LENGTH)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
}

export interface ReportPersonalisation {
  /** Lines of the "Prepared by" block; empty when there is no branding. */
  preparedBy: string[];
  /** A safe http(s) address for the "Prepared by" block to link, or null. */
  website: string | null;
  /** The client the home is filed under; left out when there is none or the user chose not to print them. */
  preparedFor?: string;
  /** The user's own notes as paragraphs; empty when there are none or they chose not to print them. */
  notes: string[];
}

export type PersonalisedReport = ReportDocument & { personalisation: ReportPersonalisation };

/** The same report with the user's details and notes attached. The report's own figures are never touched. */
export function personaliseReport(
  report: ReportDocument,
  options: { branding: ReportBranding | null; notes: string; includeNotes: boolean; preparedFor?: string | null },
): PersonalisedReport {
  return {
    ...report,
    personalisation: {
      preparedBy: brandingLines(options.branding),
      website: options.branding?.website ? normaliseWebsite(options.branding.website) : null,
      notes: options.includeNotes ? noteParagraphs(options.notes) : [],
      ...(options.preparedFor && { preparedFor: options.preparedFor }),
    },
  };
}

// ---------------------------------------------------------------------------
// Kept in this browser
// ---------------------------------------------------------------------------

/** Notes are per property; the sample property has its own slot so they never leak onto a real one. */
export function notesStorageKey(propertyId: string | null | undefined): string {
  return `${NOTES_STORAGE_PREFIX}:${propertyId ? propertyId : SAMPLE_NOTES_ID}`;
}

/** The saved details as a form draft. Anything unreadable or of the wrong shape reads as empty. */
export function readBrandingDraft(store: TextStore): BrandingDraft {
  try {
    const parsed: unknown = JSON.parse(store.getItem(BRANDING_STORAGE_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return { ...EMPTY_BRANDING_DRAFT };
    const draft = { ...EMPTY_BRANDING_DRAFT };
    for (const field of BRANDING_FIELDS) {
      const value = (parsed as Record<string, unknown>)[field];
      if (typeof value === "string") draft[field] = value.slice(0, BRANDING_MAX_LENGTH * 2);
    }
    return draft;
  } catch {
    return { ...EMPTY_BRANDING_DRAFT };
  }
}

/** False when the browser refused (private mode, storage full); the form still works for this visit. */
export function writeBrandingDraft(store: TextStore, draft: BrandingDraft): boolean {
  try {
    if (BRANDING_FIELDS.every((field) => draft[field].trim() === "")) store.removeItem(BRANDING_STORAGE_KEY);
    else store.setItem(BRANDING_STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function readNotes(store: TextStore, propertyId: string | null | undefined): string {
  try {
    return (store.getItem(notesStorageKey(propertyId)) ?? "").slice(0, NOTES_MAX_LENGTH);
  } catch {
    return "";
  }
}

export function writeNotes(store: TextStore, propertyId: string | null | undefined, notes: string): boolean {
  try {
    const key = notesStorageKey(propertyId);
    if (notes.trim() === "") store.removeItem(key);
    else store.setItem(key, notes.slice(0, NOTES_MAX_LENGTH));
    return true;
  } catch {
    return false;
  }
}
