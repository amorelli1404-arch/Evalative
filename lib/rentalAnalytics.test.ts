/**
 * lib/rentalAnalytics.test.ts
 *
 * Hand-checkable cases for the Rental Analysis section: rental comparable
 * summary, the short-term rental model, and the side-by-side strategy
 * comparison.
 */

import { describe, expect, it } from "vitest";
import {
  calculateShortTermRental,
  compareRentalStrategies,
  summarizeRentalComps,
  type ShortTermRentalInput,
} from "./rentalAnalytics";

describe("summarizeRentalComps", () => {
  const comps = [
    { listing_rent: 2000, square_footage: 1000 },
    { listing_rent: 3000, square_footage: 1500 },
    { listing_rent: 2400, square_footage: 1000 },
    { listing_rent: null, square_footage: 900 },
    { listing_rent: 2200, square_footage: null },
  ];

  it("summarizes rents and scales the typical rent per sq ft to the subject", () => {
    const s = summarizeRentalComps(comps, 1200);
    expect(s?.count).toBe(4);
    expect(s?.medianRent).toBe(2300);
    expect(s?.lowRent).toBe(2000);
    expect(s?.highRent).toBe(3000);
    // $/sqft: 2.0, 2.0, 2.4 -> median 2.0
    expect(s?.medianRentPerSqft).toBeCloseTo(2, 6);
    expect(s?.impliedRent).toBeCloseTo(2400, 6);
  });

  it("returns null when no comp has a rent", () => {
    expect(summarizeRentalComps([{ listing_rent: null, square_footage: 1000 }], 1200)).toBeNull();
  });

  it("has no implied rent without the subject's size", () => {
    expect(summarizeRentalComps(comps, 0)?.impliedRent).toBeNull();
  });
});

describe("calculateShortTermRental", () => {
  const INPUT: ShortTermRentalInput = {
    nightlyRate: 200,
    occupancyPercent: 50,
    averageStayNights: 4,
    cleaningCostPerStay: 100,
    platformFeePercent: 3,
    managementPercent: 20,
    monthlyUtilities: 250,
  };

  it("models revenue and short-let operating costs from the inputs", () => {
    const r = calculateShortTermRental(INPUT);
    // 365 * 0.5 = 182.5 nights; revenue 36,500; stays 45.625
    expect(r.nightsBooked).toBeCloseTo(182.5, 6);
    expect(r.grossRevenue).toBeCloseTo(36500, 6);
    expect(r.cleaning).toBeCloseTo(4562.5, 6);
    expect(r.platformFees).toBeCloseTo(1095, 6);
    expect(r.management).toBeCloseTo(7300, 6);
    expect(r.utilities).toBe(3000);
    expect(r.netOperatingIncome).toBeCloseTo(36500 - 4562.5 - 1095 - 7300 - 3000, 6);
  });

  it("is zero, not NaN, with no bookings", () => {
    const r = calculateShortTermRental({ ...INPUT, occupancyPercent: 0 });
    expect(r.grossRevenue).toBe(0);
    expect(r.cleaning).toBe(0);
    expect(Number.isNaN(r.netOperatingIncome)).toBe(false);
  });
});

describe("compareRentalStrategies", () => {
  it("puts both strategies on the same footing: their own costs, then the shared costs of owning", () => {
    const c = compareRentalStrategies({
      longTerm: { annualRent: 30000, vacancyPercent: 5, managementPercent: 10 },
      shortTerm: calculateShortTermRental({
        nightlyRate: 200, occupancyPercent: 50, averageStayNights: 4, cleaningCostPerStay: 100,
        platformFeePercent: 3, managementPercent: 20, monthlyUtilities: 250,
      }),
      annualOwnershipCosts: 8000,
      annualDebtService: 12000,
    });
    // long-term: 28,500 collected, 2,850 management
    expect(c.longTerm.revenue).toBeCloseTo(28500, 6);
    expect(c.longTerm.strategyCosts).toBeCloseTo(2850, 6);
    expect(c.longTerm.annualCashFlow).toBeCloseTo(28500 - 2850 - 8000 - 12000, 6);
    expect(c.shortTerm.annualCashFlow).toBeCloseTo(20542.5 - 8000 - 12000, 6);
    expect(c.difference).toBeCloseTo(c.shortTerm.annualCashFlow - c.longTerm.annualCashFlow, 6);
  });
});
