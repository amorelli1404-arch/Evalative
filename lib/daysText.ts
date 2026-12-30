/**
 * lib/daysText.ts
 *
 * Days in words. The formats are made once: making one takes far longer than
 * using it, and a list can need thousands.
 */

import { remember } from "./remember";

const DAYS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const SHORT_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "1 day", "12.5 days" */
export const daysText = (days: number): string => `${DAYS.format(days)} ${days === 1 ? "day" : "days"}`;

/** "Jan 5" for 2027-01-05. */
export const shortDay = remember((day: string): string => {
  const at = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(at.getTime()) ? day : SHORT_DAY.format(at);
});
