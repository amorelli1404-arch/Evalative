import { describe, expect, it } from "vitest";
import type { ReportDocument } from "./reportDocument";
import {
  BRANDING_STORAGE_KEY,
  EMPTY_BRANDING_DRAFT,
  NOTES_MAX_LENGTH,
  brandingLines,
  normaliseBranding,
  normaliseWebsite,
  noteParagraphs,
  notesStorageKey,
  personaliseReport,
  readBrandingDraft,
  readNotes,
  writeBrandingDraft,
  writeNotes,
  type TextStore,
} from "./reportPersonalisation";

function memoryStore(initial: Record<string, string> = {}): TextStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = value; },
    removeItem: (key) => { delete data[key]; },
  };
}

const brokenStore: TextStore = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("blocked"); },
  removeItem: () => { throw new Error("blocked"); },
};

describe("normaliseWebsite", () => {
  it("adds https to a bare domain and keeps a full address", () => {
    expect(normaliseWebsite("acme-realty.com")).toBe("https://acme-realty.com");
    expect(normaliseWebsite("  http://acme.com/team ")).toBe("http://acme.com/team");
  });

  it("refuses anything that is not an ordinary web address", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "mailto:a@b.com", "ftp://acme.com", "localhost", "not a site"]) {
      expect(normaliseWebsite(bad)).toBeNull();
    }
    expect(normaliseWebsite("   ")).toBeNull();
  });
});

describe("normaliseBranding", () => {
  it("is null with no errors when nothing is filled in", () => {
    expect(normaliseBranding(EMPTY_BRANDING_DRAFT)).toEqual({ branding: null, errors: {} });
    expect(normaliseBranding({ agency_name: "   " })).toEqual({ branding: null, errors: {} });
  });

  it("trims, collapses spaces and keeps only filled fields", () => {
    const { branding, errors } = normaliseBranding({ ...EMPTY_BRANDING_DRAFT, agency_name: "  Acme   Realty ", email: "jo@acme.com", website: "acme.com" });
    expect(errors).toEqual({});
    expect(branding).toEqual({ agency_name: "Acme Realty", email: "jo@acme.com", website: "https://acme.com" });
  });

  it("reports a bad email or website and leaves it out", () => {
    const { branding, errors } = normaliseBranding({ ...EMPTY_BRANDING_DRAFT, contact_name: "Jo", email: "jo@", website: "javascript:alert(1)" });
    expect(branding).toEqual({ contact_name: "Jo" });
    expect(Object.keys(errors).sort()).toEqual(["email", "website"]);
  });

  it("refuses an overlong field", () => {
    expect(normaliseBranding({ agency_name: "x".repeat(121) }).errors.agency_name).toContain("120");
  });
});

describe("brandingLines", () => {
  it("prints nothing for no branding", () => {
    expect(brandingLines(null)).toEqual([]);
    expect(brandingLines({})).toEqual([]);
  });

  it("groups name with agency and phone with email", () => {
    expect(brandingLines({ contact_name: "Jo Park", agency_name: "Acme Realty", phone: "555-0100", email: "jo@acme.com", website: "https://acme.com", license_number: "CA 0123" })).toEqual([
      "Jo Park, Acme Realty",
      "555-0100 · jo@acme.com",
      "https://acme.com",
      "License CA 0123",
    ]);
    expect(brandingLines({ agency_name: "Acme Realty" })).toEqual(["Acme Realty"]);
  });
});

describe("notes", () => {
  it("splits paragraphs on blank lines and keeps single line breaks", () => {
    expect(noteParagraphs("Roof looks new.\nAsk about the permit.\n\n\n  Seller wants a quick close.  ")).toEqual(["Roof looks new.\nAsk about the permit.", "Seller wants a quick close."]);
    expect(noteParagraphs("  \n ")).toEqual([]);
    expect(noteParagraphs(null)).toEqual([]);
  });

  it("caps very long notes", () => {
    expect(noteParagraphs("a".repeat(NOTES_MAX_LENGTH + 500))[0]).toHaveLength(NOTES_MAX_LENGTH);
  });

  it("keeps each property's notes apart, the sample property included", () => {
    const store = memoryStore();
    writeNotes(store, null, "sample note");
    writeNotes(store, "p1", "first");
    writeNotes(store, "p2", "second");
    expect(readNotes(store, null)).toBe("sample note");
    expect(readNotes(store, "p1")).toBe("first");
    expect(readNotes(store, "p2")).toBe("second");
    expect(notesStorageKey(undefined)).toBe(notesStorageKey(null));
  });

  it("clearing the notes removes them", () => {
    const store = memoryStore();
    writeNotes(store, "p1", "first");
    writeNotes(store, "p1", "  ");
    expect(Object.keys(store.data)).toEqual([]);
  });
});

describe("branding storage", () => {
  it("round-trips a draft and removes an empty one", () => {
    const store = memoryStore();
    const draft = { ...EMPTY_BRANDING_DRAFT, agency_name: "Acme Realty", website: "acme.com" };
    expect(writeBrandingDraft(store, draft)).toBe(true);
    expect(readBrandingDraft(store)).toEqual(draft);
    writeBrandingDraft(store, EMPTY_BRANDING_DRAFT);
    expect(BRANDING_STORAGE_KEY in store.data).toBe(false);
  });

  it("reads damaged or foreign data as empty", () => {
    for (const raw of ["{not json", "[]", "42", '"text"', '{"agency_name": 7, "extra": "x"}']) {
      expect(readBrandingDraft(memoryStore({ [BRANDING_STORAGE_KEY]: raw }))).toEqual(EMPTY_BRANDING_DRAFT);
    }
  });

  it("survives a browser that blocks storage", () => {
    expect(readBrandingDraft(brokenStore)).toEqual(EMPTY_BRANDING_DRAFT);
    expect(writeBrandingDraft(brokenStore, { ...EMPTY_BRANDING_DRAFT, phone: "1" })).toBe(false);
    expect(readNotes(brokenStore, "p1")).toBe("");
    expect(writeNotes(brokenStore, "p1", "x")).toBe(false);
  });
});

describe("personaliseReport", () => {
  const REPORT = { title: "Report", fileName: "r", generatedOn: "Dec 21, 2026", isDemo: false, banner: null, disclaimer: "d", sections: [] } as ReportDocument;

  it("attaches the details and notes without changing the report", () => {
    const result = personaliseReport(REPORT, { branding: { agency_name: "Acme Realty", website: "https://acme.com" }, notes: "One.\n\nTwo.", includeNotes: true });
    expect(result.personalisation).toEqual({ preparedBy: ["Acme Realty", "https://acme.com"], website: "https://acme.com", notes: ["One.", "Two."] });
    expect({ ...result, personalisation: undefined }).toEqual({ ...REPORT, personalisation: undefined });
    expect(REPORT).not.toHaveProperty("personalisation");
  });

  it("leaves notes out when the user chose not to print them", () => {
    expect(personaliseReport(REPORT, { branding: null, notes: "Private.", includeNotes: false }).personalisation).toEqual({ preparedBy: [], website: null, notes: [] });
  });

  it("names the client only when there is one to name", () => {
    const options = { branding: null, notes: "", includeNotes: false };
    expect(personaliseReport(REPORT, { ...options, preparedFor: "Dana Ruiz" }).personalisation.preparedFor).toBe("Dana Ruiz");
    expect(personaliseReport(REPORT, { ...options, preparedFor: null }).personalisation).not.toHaveProperty("preparedFor");
  });

  it("never links a website that is not http(s), even if one was stored", () => {
    expect(personaliseReport(REPORT, { branding: { website: "javascript:alert(1)" }, notes: "", includeNotes: true }).personalisation.website).toBeNull();
  });
});
