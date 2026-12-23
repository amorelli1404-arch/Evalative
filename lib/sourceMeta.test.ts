import { describe, expect, test } from "vitest";
import {
  DATE_NOT_REPORTED,
  DEMO_LIMITATION,
  formatAsOf,
  formatCalendarDate,
  formatMoment,
  formatSourceLine,
  formatSourceNote,
  parseCalendarDate,
  sourceMeta,
  toDemoSourceMeta,
} from "./sourceMeta";

describe("parseCalendarDate", () => {
  test("reads a date-only string as written, with no time-zone shift", () => {
    expect(parseCalendarDate("2026-06-01")).toEqual({ year: 2026, month: 6, day: 1 });
  });

  test("reads a full timestamp in UTC", () => {
    expect(parseCalendarDate("2026-06-12T23:30:00Z")).toEqual({ year: 2026, month: 6, day: 12 });
  });

  test("returns null for null, empty, unparseable or impossible dates", () => {
    expect(parseCalendarDate(null)).toBeNull();
    expect(parseCalendarDate(undefined)).toBeNull();
    expect(parseCalendarDate("")).toBeNull();
    expect(parseCalendarDate("last week")).toBeNull();
    expect(parseCalendarDate("2026-13-40")).toBeNull();
  });
});

describe("formatAsOf", () => {
  test("formats a real date in the workspace's short form", () => {
    expect(formatAsOf("2026-06-12")).toBe("Jun 12, 2026");
    expect(formatCalendarDate({ year: 2026, month: 12, day: 1 })).toBe("Dec 1, 2026");
  });

  test("returns null rather than a guess when the date is missing or invalid", () => {
    expect(formatAsOf(null)).toBeNull();
    expect(formatAsOf("not a date")).toBeNull();
  });
});

describe("sourceMeta", () => {
  test("makes the unset parts explicit", () => {
    expect(sourceMeta(" RentCast ")).toEqual({ source: "RentCast", asOf: null, limitation: null, isDemo: false });
  });

  test("keeps the parts it is given", () => {
    const meta = sourceMeta("FHFA", { asOf: "2026-03-31", limitation: "State level only.", isDemo: false });

    expect(meta).toEqual({ source: "FHFA", asOf: "2026-03-31", limitation: "State level only.", isDemo: false });
  });
});

describe("formatSourceLine", () => {
  test("names the source and its date", () => {
    expect(formatSourceLine(sourceMeta("RentCast", { asOf: "2026-06-12" }))).toBe("Source: RentCast · as of Jun 12, 2026");
  });

  test("says the date is not reported when there is none or it cannot be read", () => {
    expect(formatSourceLine(sourceMeta("RentCast"))).toBe(`Source: RentCast · ${DATE_NOT_REPORTED}`);
    expect(formatSourceLine(sourceMeta("RentCast", { asOf: "soon" }))).toBe(`Source: RentCast · ${DATE_NOT_REPORTED}`);
  });

  test("never attributes sample data to the provider, even when a date is supplied", () => {
    const line = formatSourceLine(sourceMeta("RentCast", { asOf: "2026-06-12", isDemo: true }));

    expect(line).toBe("Sample data · not from RentCast");
    expect(line).not.toContain("Source:");
    expect(line).not.toContain("2026");
  });

  test("handles an empty source name without inventing one", () => {
    expect(formatSourceLine(sourceMeta(""))).toBe(`Source not reported · ${DATE_NOT_REPORTED}`);
    expect(formatSourceLine(sourceMeta("", { isDemo: true }))).toBe("Sample data");
  });
});

describe("a source named with a full sentence", () => {
  test("keeps its period out of the middle of the line", () => {
    expect(formatSourceLine(sourceMeta("Sample data: not a real ZIP code.", { asOf: "2026-11-01" }))).toBe("Source: Sample data: not a real ZIP code · as of Nov 1, 2026");
    expect(formatSourceLine(sourceMeta("RentCast.", { isDemo: true }))).toBe("Sample data · not from RentCast");
  });
});

describe("formatSourceNote", () => {
  test("appends the limitation after the source line", () => {
    const note = formatSourceNote(sourceMeta("RentCast", { asOf: "2026-06-12", limitation: "Listing prices, not confirmed sale prices." }));

    expect(note).toBe("Source: RentCast · as of Jun 12, 2026. Listing prices, not confirmed sale prices.");
  });

  test("ends the line cleanly when there is no limitation", () => {
    expect(formatSourceNote(sourceMeta("FEMA"))).toBe(`Source: FEMA · ${DATE_NOT_REPORTED}.`);
  });
});

describe("toDemoSourceMeta", () => {
  test("marks the note as demo, drops the real date and does not change the original", () => {
    const real = sourceMeta("RentCast", { asOf: "2026-06-12", limitation: "Listing prices." });

    const demo = toDemoSourceMeta(real);

    expect(demo).toEqual({ source: "RentCast", asOf: null, limitation: DEMO_LIMITATION, isDemo: true });
    expect(real.isDemo).toBe(false);
    expect(real.asOf).toBe("2026-06-12");
  });
});

describe("formatMoment", () => {
  test("gives the reader's own day, not the day in UTC", () => {
    const lateEvening = new Date(2026, 11, 21, 23, 30).toISOString();
    const justAfterMidnight = new Date(2026, 11, 21, 0, 15).toISOString();

    expect(formatMoment(lateEvening)).toBe("Dec 21, 2026");
    expect(formatMoment(justAfterMidnight)).toBe("Dec 21, 2026");
  });

  test("keeps a plain date on the day it names", () => {
    expect(formatMoment("2026-12-01")).toBe("Dec 1, 2026");
  });

  test("is null for a missing or unreadable moment, never a guess", () => {
    [null, undefined, "", "last week", "2026-13-40"].forEach((value) => expect(formatMoment(value)).toBeNull());
  });
});
