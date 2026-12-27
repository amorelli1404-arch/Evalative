/**
 * components/dashboard/monthly/removeMonthlyHome.ts
 *
 * Takes a deleted property out of every monthly report, in the browser's storage
 * and in the copy held in memory. False when the browser refused.
 */

import { removeHomeFromMonthlyReports } from "../../../lib/monthlyReport/store";
import { factStore } from "../usePropertyFacts";
import { announceMonthlyChange, monthlyStore } from "./monthlyStore";

export function removeMonthlyHome(propertyId: string): boolean {
  const isRemoved = removeHomeFromMonthlyReports(factStore, propertyId);
  removeHomeFromMonthlyReports(monthlyStore, propertyId);
  announceMonthlyChange();
  return isRemoved;
}
