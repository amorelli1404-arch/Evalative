import { describe, expect, it } from "vitest";
import { ValuationReportSchema } from "./client";
import fixture from "./__fixtures__/valuation-report.austin-78704.json";

// A real response from the backend's GET /properties/{id}/valuation-report
// (branch feat/free-public-data-sources), captured from a local run against
// live public data for a test property at 1000 S Congress Ave, Austin TX.
describe("valuation-report response contract", () => {
  const parsed = ValuationReportSchema.safeParse(fixture);

  it("matches the frontend schema", () => {
    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
  });

  it("turns the backend's decimal strings into numbers", () => {
    if (!parsed.success) throw new Error("schema mismatch");
    const report = parsed.data;
    expect(typeof report.mortgage_rates?.current_rate_percent).toBe("number");
    expect(report.mortgage_rates?.points.length).toBe(52);
    expect(typeof report.market_conditions?.median_listing_price).toBe("number");
    expect(typeof report.price_trend.metro?.yoy_change_pct).toBe("number");
  });

  it("keeps empty sections null instead of inventing values", () => {
    if (!parsed.success) throw new Error("schema mismatch");
    // No CENSUS_API_KEY was configured for the capture, so the tract section is absent.
    expect(parsed.data.neighborhood).toBeNull();
    expect(parsed.data.flood.zone).toBeNull();
  });
});
