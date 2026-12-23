import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AlertSchema, DecisionJournalEntrySchema, PortfolioSummarySchema, PropertySchema, type Property } from "../api/client";
import { calculateFinancing, DEFAULT_ASSUMPTIONS, toFinancingInputs } from "../premiumTypes";
import { buildComparisonRows } from "../propertyComparison";
import { SAMPLE_COMPS } from "../sampleData";
import { buildDemoAlerts, buildDemoDecisionJournal, formatDemoMoney } from "./demoAlerts";
import { buildDemoInvestmentMetrics } from "./demoInvestmentMetrics";
import { buildDemoPortfolio, buildDemoPortfolioSummary, buildDemoPropertyDetails, demoPropertyId, type DemoPropertyDetails } from "./demoPortfolio";
import { DEMO_CURRENT_MORTGAGE_RATE_PERCENT } from "./demoRates";
import { DEMO_SUBJECT, demoMonthlyRent, demoValueEstimate } from "./demoSubject";
import { isDemoId } from "./mode";
import { unlabelledProviderMentions } from "./testSupport";

describe("buildDemoPortfolio", () => {
  const { portfolio, properties } = buildDemoPortfolio(DEFAULT_ASSUMPTIONS);

  it("parses with the real portfolio schema and survives the parse unchanged", () => {
    const parsed = PortfolioSummarySchema.safeParse(portfolio);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(portfolio);
  });

  it("holds three clearly named demo homes, the first being the sample property", () => {
    expect(portfolio.properties.map((p) => p.address_line1)).toEqual([DEMO_SUBJECT.label, "Demo home B", "Demo home C"]);
    portfolio.properties.forEach((p) => {
      expect(p.zip_code).toBe(DEMO_SUBJECT.zipCode);
      expect(p.city).toMatch(/^Demo/);
    });
  });

  it("gives every row an id that is recognizably demo and matches its details row", () => {
    portfolio.properties.forEach((p, i) => {
      expect(isDemoId(p.property_id)).toBe(true);
      expect(p.property_id).toBe(demoPropertyId(i));
      expect(properties[i].id).toBe(p.property_id);
    });
  });

  it("makes the sample property's row match the workspace's demo figures", () => {
    const first = portfolio.properties[0];
    const metrics = buildDemoInvestmentMetrics(DEFAULT_ASSUMPTIONS, DEFAULT_ASSUMPTIONS.downPaymentPercent);

    expect(first.current_value).toBe(demoValueEstimate(DEFAULT_ASSUMPTIONS).value);
    expect(first.monthly_rent).toBe(demoMonthlyRent(DEFAULT_ASSUMPTIONS));
    expect(first.gross_rental_yield_pct).toBe(metrics?.gross_rental_yield_pct);
    expect(first.monthly_net_cash_flow as number).toBeCloseTo((metrics?.annual_cash_flow ?? 0) / 12, 1);
    expect((first.monthly_mortgage_payment as number) * 12).toBeCloseTo(metrics?.annual_debt_service ?? 0, 0);
    expect(properties[0].living_area_sqft).toBe(DEFAULT_ASSUMPTIONS.livingAreaSqft);
  });

  it("keeps each row's equity equal to value less mortgage balance", () => {
    portfolio.properties.forEach((p) => {
      expect(p.estimated_equity as number).toBeCloseTo((p.current_value as number) - (p.mortgage_balance as number), 1);
    });
  });

  it("makes every total the sum of its rows, with a count of the rows behind it", () => {
    const sum = (pick: (p: (typeof portfolio.properties)[number]) => number | null) =>
      portfolio.properties.reduce((s, p) => s + (pick(p) ?? 0), 0);

    expect(portfolio.total_portfolio_value as number).toBeCloseTo(sum((p) => p.current_value), 1);
    expect(portfolio.total_mortgage_balance as number).toBeCloseTo(sum((p) => p.mortgage_balance), 1);
    expect(portfolio.total_estimated_equity as number).toBeCloseTo(sum((p) => p.estimated_equity), 1);
    expect(portfolio.total_monthly_rental_income as number).toBeCloseTo(sum((p) => p.monthly_rent), 1);
    expect(portfolio.total_monthly_net_cash_flow as number).toBeCloseTo(sum((p) => p.monthly_net_cash_flow), 1);
    expect(portfolio.total_portfolio_value_property_count).toBe(3);
    expect(portfolio.total_monthly_net_cash_flow_property_count).toBe(3);
  });

  it("joins into comparison rows with a size and a value per square foot for every home", () => {
    const rows = buildComparisonRows(portfolio.properties, properties);

    expect(rows).toHaveLength(3);
    rows.forEach((row) => {
      expect(row.sqft as number).toBeGreaterThan(0);
      expect(row.valuePerSqft as number).toBeGreaterThan(0);
      expect(typeof row.bedrooms).toBe("number");
    });
  });

  it("does not produce Property objects: the details rows fail the Property schema", () => {
    properties.forEach((details) => {
      expect(details.isDemo).toBe(true);
      expect(PropertySchema.safeParse(details).success).toBe(false);
    });
    const details: DemoPropertyDetails = properties[0];
    // @ts-expect-error a demo details row must not be assignable to a real Property
    const asProperty: Property = details;
    expect(asProperty).toBe(details);
  });

  it("follows the workspace's down payment for the sample property only", () => {
    const moreDown = buildDemoPortfolio({ ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 50 }).portfolio;

    expect(moreDown.properties[0].mortgage_balance as number).toBeLessThan(portfolio.properties[0].mortgage_balance as number);
    expect(moreDown.properties[1].mortgage_balance).toBe(portfolio.properties[1].mortgage_balance);
  });

  it("returns an empty portfolio with null totals when there is no demo valuation", () => {
    const empty = buildDemoPortfolio({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 0 });

    expect(PortfolioSummarySchema.safeParse(empty.portfolio).success).toBe(true);
    expect(empty.portfolio.properties).toEqual([]);
    expect(empty.portfolio.total_portfolio_value).toBeNull();
    expect(empty.portfolio.total_portfolio_value_property_count).toBe(0);
    expect(empty.properties).toEqual([]);
  });

  it("exposes the two halves through their own builders", () => {
    expect(buildDemoPortfolioSummary(DEFAULT_ASSUMPTIONS)).toEqual(portfolio);
    expect(buildDemoPropertyDetails(DEFAULT_ASSUMPTIONS)).toEqual(properties);
  });
});

describe("buildDemoAlerts", () => {
  const alerts = buildDemoAlerts(DEFAULT_ASSUMPTIONS);

  it("parses with the real alert schema and survives the parse unchanged", () => {
    const parsed = z.array(AlertSchema).safeParse(alerts);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(alerts);
  });

  it("covers each alert type once, with demo ids only", () => {
    expect(alerts.map((a) => a.alert_type)).toEqual(["price_change", "rent_change", "mortgage_rate"]);
    alerts.forEach((a) => {
      expect(isDemoId(a.id)).toBe(true);
      expect(a.property_id === null || isDemoId(a.property_id)).toBe(true);
    });
  });

  it("works out is_triggered from the demo figures", () => {
    alerts.forEach((a) => {
      const current = a.current_value as number;
      const expected =
        a.alert_type === "mortgage_rate" ? current <= (a.target_rate_pct as number) : Math.abs(current) >= (a.threshold_pct as number);
      expect(a.is_triggered).toBe(expected);
    });
  });

  it("tracks the demo current mortgage rate against the sample property's default rate", () => {
    const rateAlert = alerts[2];

    expect(rateAlert.current_value).toBe(DEMO_CURRENT_MORTGAGE_RATE_PERCENT);
    expect(rateAlert.target_rate_pct).toBe(DEFAULT_ASSUMPTIONS.interestRatePercent);
    expect(rateAlert.property_id).toBeNull();
  });
});

describe("buildDemoDecisionJournal", () => {
  const entries = buildDemoDecisionJournal(DEFAULT_ASSUMPTIONS);

  it("parses with the real decision-journal schema and survives the parse unchanged", () => {
    const parsed = z.array(DecisionJournalEntrySchema).safeParse(entries);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(entries);
  });

  it("says 'Sample data' at the start of every line of text the UI prints", () => {
    expect(entries.length).toBe(2);
    entries.forEach((entry) => {
      expect(isDemoId(entry.id)).toBe(true);
      expect(entry.card_verdict_line.indexOf("Sample data")).toBe(0);
      expect(entry.card_reason_text.indexOf("Sample data")).toBe(0);
      expect(entry.card_next_step.indexOf("Sample data")).toBe(0);
    });
  });

  it("never claims an outcome: every entry is pending with nothing reconciled", () => {
    entries.forEach((entry) => {
      expect(entry.reconciliation_status).toBe("pending");
      expect(entry.actual_outcome_summary).toBeNull();
      expect(entry.reconciled_at).toBeNull();
    });
  });

  it("states confidence on the backend's 0-1 scale", () => {
    entries.forEach((entry) => {
      expect(entry.confidence_score_at_time as number).toBeGreaterThan(0);
      expect(entry.confidence_score_at_time as number).toBeLessThanOrEqual(1);
    });
  });

  it("follows the user's assumptions", () => {
    const longer = buildDemoDecisionJournal({ ...DEFAULT_ASSUMPTIONS, holdingYears: 15 });

    expect(longer[0].card_number_line).toMatch(/over 15 years/);
    expect(longer[0].card_number_line).not.toBe(entries[0].card_number_line);
  });

  it("does not name a data provider without saying it is sample data", () => {
    expect(unlabelledProviderMentions(entries)).toEqual([]);
  });
});

describe("formatDemoMoney", () => {
  it("groups thousands and rounds to whole dollars", () => {
    expect(formatDemoMoney(1234567.6)).toBe("$1,234,568");
    expect(formatDemoMoney(0)).toBe("$0");
  });

  it("uses a true minus sign for negatives", () => {
    expect(formatDemoMoney(-4200)).toBe("\u2212$4,200");
  });
});

describe("agreement with the workspace", () => {
  it("finances the sample row at the workspace's own rate and term", () => {
    const row = buildDemoPortfolio(DEFAULT_ASSUMPTIONS).portfolio.properties[0];
    const expected = calculateFinancing({ ...toFinancingInputs(DEFAULT_ASSUMPTIONS), purchasePrice: row.current_value as number });

    expect(row.monthly_mortgage_payment).toBeCloseTo(expected.monthlyMortgagePayment, 1);
  });

  it("follows the comparables the user has included", () => {
    const excluded = SAMPLE_COMPS.map((c, i) => (i === 3 ? { ...c, included: false } : c));

    expect(buildDemoPortfolio(DEFAULT_ASSUMPTIONS, excluded).portfolio.properties[0].current_value).toBe(demoValueEstimate(DEFAULT_ASSUMPTIONS, excluded).value);
  });
});
