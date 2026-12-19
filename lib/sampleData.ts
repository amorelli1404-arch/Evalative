/**
 * lib/sampleData.ts
 *
 * Every placeholder figure the dashboard shows lives here, so it's obvious
 * what is example data. Neighbourhood scores, market velocity and rate
 * history used to live here too; they now come from the backend's
 * /valuation-report endpoint (free public data), so only the sample comps
 * used before a property is connected remain. Figures are
 * sized to match the default $425,000 sample property so the tabs tell
 * one consistent story.
 */

import type { CompProperty } from "./premiumTypes";

/** A sample comparable always states its distance and days on market; a real listing may not. */
export type SampleComp = CompProperty & { daysOnMarket: number; distanceMiles: number };

export const isSampleComp = (comp: CompProperty): comp is SampleComp => comp.daysOnMarket !== null && comp.distanceMiles !== null;

export const SAMPLE_COMPS: SampleComp[] = [
  { id: "1", addressLabel: "0.2 mi away", salePrice: 418000, sqft: 1850, daysOnMarket: 14, distanceMiles: 0.2, saleDate: "2026-06-12", included: true },
  { id: "2", addressLabel: "0.4 mi away", salePrice: 405000, sqft: 1780, daysOnMarket: 22, distanceMiles: 0.4, saleDate: "2026-05-28", included: true },
  { id: "3", addressLabel: "0.3 mi away", salePrice: 437000, sqft: 1920, daysOnMarket: 9, distanceMiles: 0.3, saleDate: "2026-05-15", included: true },
  { id: "4", addressLabel: "0.6 mi away", salePrice: 392000, sqft: 1690, daysOnMarket: 31, distanceMiles: 0.6, saleDate: "2026-04-30", included: true },
  { id: "5", addressLabel: "0.5 mi away", salePrice: 451000, sqft: 2010, daysOnMarket: 18, distanceMiles: 0.5, saleDate: "2026-04-08", included: true },
];
