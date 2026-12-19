import { describe, expect, test } from "vitest";
import {
  COMPARABLE_RELEVANCE_RULES,
  NO_RELEVANCE_DETAIL,
  RELEVANCE_TIER_LABEL,
  daysSinceListed,
  describeRelevanceRules,
  explainComparable,
  similarityPercent,
  sizeDifferencePercent,
  type RelevanceComparable,
  type RelevanceSubject,
} from "./comparableRelevance";
import type { ComparableSale, RentalComparable } from "./api/client";

const TODAY = new Date(2026, 11, 19);
const SUBJECT: RelevanceSubject = { sqft: 2000, bedrooms: 3, bathrooms: 2 };

const comp = (over: Partial<RelevanceComparable> = {}): RelevanceComparable => ({
  distance_miles: 0.3,
  square_footage: 2060,
  bedrooms: 3,
  bathrooms: 2,
  listed_date: "2026-12-05",
  correlation: 0.94,
  ...over,
});

const NOTHING: RelevanceComparable = {
  distance_miles: null,
  square_footage: null,
  bedrooms: null,
  bathrooms: null,
  listed_date: null,
  correlation: null,
};

describe("explainComparable", () => {
  test("describes a near, same-layout, similar-size, recent listing as a close match", () => {
    const result = explainComparable(comp(), SUBJECT, TODAY);

    expect(result.tier).toBe("close");
    expect(result.tierLabel).toBe(RELEVANCE_TIER_LABEL.close);
    expect(result.reasons.map((line) => line.key)).toEqual(["distance", "size", "bedrooms", "bathrooms", "recency", "similarity"]);
    expect(result.cautions).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.summary).toBe(
      "0.3 mi away · 3% larger · same bedrooms (3) · same bathrooms (2) · listed 14 days ago · RentCast similarity 94%.",
    );
  });

  test("accepts a real ComparableSale and a real RentalComparable unchanged", () => {
    const sale: ComparableSale = { ...comp(), formatted_address: "1 A St", listing_price: 400000, days_on_market: 12, latitude: null, longitude: null };
    const rental: RentalComparable = { ...comp(), formatted_address: "9 R St", listing_rent: 2400, days_on_market: 5, latitude: null, longitude: null };

    expect(explainComparable(sale, SUBJECT, TODAY).tier).toBe("close");
    expect(explainComparable(rental, SUBJECT, TODAY).tier).toBe("close");
  });

  test("flags a listing 30% larger with the size as a caution", () => {
    const result = explainComparable(comp({ square_footage: 2600 }), SUBJECT, TODAY);

    expect(result.cautions).toEqual([{ key: "size", standing: "caution", text: "30% larger" }]);
    expect(result.tier).toBe("partial");
  });

  test("says smaller, not a negative percentage, for a smaller listing", () => {
    const result = explainComparable(comp({ square_footage: 1700 }), SUBJECT, TODAY);

    expect(result.lines.find((line) => line.key === "size")).toEqual({ key: "size", standing: "neutral", text: "15% smaller" });
  });

  test("names both counts when bedrooms or bathrooms differ", () => {
    const result = explainComparable(comp({ bedrooms: 4, bathrooms: 1 }), SUBJECT, TODAY);

    expect(result.cautions.map((line) => line.text)).toEqual(["4 bedrooms against 3", "1 bathroom against 2"]);
    expect(result.tier).toBe("loose");
  });

  test("treats a half-bathroom difference as a plain fact, not a caution", () => {
    const result = explainComparable(comp({ bathrooms: 2.5 }), SUBJECT, TODAY);

    expect(result.lines.find((line) => line.key === "bathrooms")?.standing).toBe("neutral");
  });

  test("states a missing subject size as not reported instead of comparing against zero", () => {
    const result = explainComparable(comp(), { ...SUBJECT, sqft: null }, TODAY);

    expect(result.missing).toEqual(["size"]);
    expect(result.summary).toContain("Not reported: size.");
    expect(result.summary).not.toContain("larger");
  });

  test("never reads a missing distance as zero miles", () => {
    const result = explainComparable(comp({ distance_miles: null }), SUBJECT, TODAY);

    expect(result.missing).toContain("distance");
    expect(result.reasons.some((line) => line.key === "distance")).toBe(false);
    expect(result.summary).not.toContain("0.0 mi");
  });

  test("gives no tier and a plain fallback when nothing was returned", () => {
    const result = explainComparable(NOTHING, SUBJECT, TODAY);

    expect(result.tier).toBe("unknown");
    expect(result.missing).toHaveLength(6);
    expect(result.reasons).toEqual([]);
    expect(result.summary).toBe(NO_RELEVANCE_DETAIL);
  });

  test("gives no tier on a single described field", () => {
    const result = explainComparable({ ...NOTHING, distance_miles: 0.2 }, SUBJECT, TODAY);

    expect(result.tier).toBe("unknown");
    expect(result.summary).toBe("0.2 mi away. Not reported: size, bedrooms, bathrooms, listed date, RentCast similarity.");
  });

  test("marks a far, stale, low-similarity listing as a loose match", () => {
    const result = explainComparable(comp({ distance_miles: 2.1, listed_date: "2026-01-10", correlation: 55 }), SUBJECT, TODAY);

    expect(result.cautions.map((line) => line.key)).toEqual(["distance", "recency", "similarity"]);
    expect(result.tier).toBe("loose");
  });

  test("words recency as listed, never as sold", () => {
    const result = explainComparable(comp(), SUBJECT, TODAY);

    expect(result.summary).toContain("listed 14 days ago");
    expect(result.summary.toLowerCase()).not.toContain("sold");
  });

  test("treats an unreadable or future listed date as not reported", () => {
    expect(explainComparable(comp({ listed_date: "soon" }), SUBJECT, TODAY).missing).toEqual(["recency"]);
    expect(explainComparable(comp({ listed_date: "2027-03-01" }), SUBJECT, TODAY).missing).toEqual(["recency"]);
  });

  test("uses the supplied similarity label so demo listings are not attributed to RentCast", () => {
    const shown = explainComparable(comp(), SUBJECT, TODAY, { similarityLabel: "Demo similarity" });
    const absent = explainComparable(comp({ correlation: null }), SUBJECT, TODAY, { similarityLabel: "Demo similarity" });

    expect(shown.summary).toContain("Demo similarity 94%");
    expect(shown.summary).not.toContain("RentCast");
    expect(absent.summary).toContain("Not reported: Demo similarity.");
  });

  test("does not change the listing or the subject it is given", () => {
    const listing = Object.freeze(comp());
    const subject = Object.freeze({ ...SUBJECT });

    expect(() => explainComparable(listing, subject, TODAY)).not.toThrow();
    expect(listing).toEqual(comp());
  });
});

describe("sizeDifferencePercent", () => {
  test("is signed against the subject", () => {
    expect(sizeDifferencePercent(2200, 2000)).toBeCloseTo(10);
    expect(sizeDifferencePercent(1800, 2000)).toBeCloseTo(-10);
  });

  test("is null when either size is missing, zero or negative", () => {
    expect(sizeDifferencePercent(null, 2000)).toBeNull();
    expect(sizeDifferencePercent(2000, null)).toBeNull();
    expect(sizeDifferencePercent(2000, 0)).toBeNull();
    expect(sizeDifferencePercent(0, 2000)).toBeNull();
    expect(sizeDifferencePercent(-5, 2000)).toBeNull();
  });
});

describe("daysSinceListed", () => {
  test("counts whole days from a date-only string", () => {
    expect(daysSinceListed("2026-12-19", TODAY)).toBe(0);
    expect(daysSinceListed("2026-12-18", TODAY)).toBe(1);
    expect(daysSinceListed("2025-12-19", TODAY)).toBe(365);
  });

  test("is null for missing, unreadable or future dates and for an invalid today", () => {
    expect(daysSinceListed(null, TODAY)).toBeNull();
    expect(daysSinceListed("n/a", TODAY)).toBeNull();
    expect(daysSinceListed("2026-12-20", TODAY)).toBeNull();
    expect(daysSinceListed("2026-12-01", new Date(Number.NaN))).toBeNull();
  });

  test("words today and a single day correctly", () => {
    expect(explainComparable(comp({ listed_date: "2026-12-19" }), SUBJECT, TODAY).summary).toContain("listed today");
    expect(explainComparable(comp({ listed_date: "2026-12-18" }), SUBJECT, TODAY).summary).toContain("listed 1 day ago");
  });
});

describe("similarityPercent", () => {
  test("reads a 0-1 fraction and a 0-100 figure as the same percentage", () => {
    expect(similarityPercent(0.94)).toBeCloseTo(94);
    expect(similarityPercent(94)).toBe(94);
  });

  test("is null when absent, negative or over 100", () => {
    expect(similarityPercent(null)).toBeNull();
    expect(similarityPercent(-0.2)).toBeNull();
    expect(similarityPercent(140)).toBeNull();
    expect(similarityPercent(Number.NaN)).toBeNull();
  });
});

describe("describeRelevanceRules", () => {
  test("restates every threshold from the exported rules", () => {
    const text = describeRelevanceRules().join(" ");

    expect(text).toContain(`${COMPARABLE_RELEVANCE_RULES.nearMiles} mi`);
    expect(text).toContain(`${COMPARABLE_RELEVANCE_RULES.staleDays} days`);
    expect(text).toContain(`${COMPARABLE_RELEVANCE_RULES.strongSimilarityPercent}%`);
    expect(text).toContain("not a score");
  });
});
