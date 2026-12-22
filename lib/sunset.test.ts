import { describe, expect, it } from "vitest";
import { sunset, sunsetLabel } from "./sunset";

const utc = (iso: string) => new Date(iso).getTime();
const minutesOff = (now: string, expected: string) => Math.abs(sunset(new Date(now)).getTime() - utc(expected)) / 60_000;

describe("sunset in Los Angeles", () => {
  it("matches the almanac at the solstices and the equinox", () => {
    expect(minutesOff("2026-12-21T20:00:00Z", "2026-12-22T00:48:00Z")).toBeLessThan(3); // 4:48 PM PST
    expect(minutesOff("2026-06-21T20:00:00Z", "2026-06-22T03:08:00Z")).toBeLessThan(3); // 8:08 PM PDT
    expect(minutesOff("2026-03-20T20:00:00Z", "2026-03-21T02:03:00Z")).toBeLessThan(3); // 7:03 PM PDT
  });

  it("uses the calendar day in Los Angeles, not the visitor's", () => {
    // 03:00 UTC on the 22nd is still the evening of the 21st in Los Angeles.
    expect(sunset(new Date("2026-12-22T03:00:00Z")).getTime()).toBe(sunset(new Date("2026-12-21T20:00:00Z")).getTime());
  });

  it("does not depend on how a browser writes a date", () => {
    // ICU 72 (early 2023) writes en-CA dates as 12/21/2026, later versions as 2026-12-21.
    const real = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format")!;
    Object.defineProperty(Intl.DateTimeFormat.prototype, "format", { ...real, get: () => () => "12/21/2026" });
    try {
      expect(minutesOff("2026-12-21T20:00:00Z", "2026-12-22T00:48:00Z")).toBeLessThan(3);
    } finally {
      Object.defineProperty(Intl.DateTimeFormat.prototype, "format", real);
    }
  });

  it("is written the way people say it", () => {
    expect(sunsetLabel(new Date("2026-12-21T20:00:00Z"))).toMatch(/^4:4\d PM$/);
  });
});
