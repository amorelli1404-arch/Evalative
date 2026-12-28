/**
 * lib/kitchenRenovation/valueImpact.ts
 *
 * The NATIONAL average share of a kitchen remodel's cost recovered at
 * resale: Zonda's 2024 Cost vs. Value report, midrange minor and major
 * kitchen remodels, read on 2026-12-18 at
 * https://www.jlconline.com/cost-vs-value/2024/national/ (minor: $27,492
 * cost, $26,406 resale value, 96.1%; major: $79,982, $39,587, 49.5%).
 * NOTE: evalative-backend core/roi_engine.py holds 0.58 for the major
 * remodel, which does not match that table and should be corrected there.
 */

export type RemodelClass = "minor" | "major";

export const NATIONAL_KITCHEN_RECOUP_RATE: Record<RemodelClass, number> = { minor: 0.961, major: 0.495 };
