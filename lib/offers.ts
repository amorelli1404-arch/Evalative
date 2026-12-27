/**
 * lib/offers.ts
 *
 * The price of the one-time property report. It can be changed for a pricing
 * test without touching the code: set NEXT_PUBLIC_REPORT_PRICE_USD and build
 * again. Every place that names the price reads it from here.
 */

export const DEFAULT_REPORT_PRICE_USD = 14.99;
const HIGHEST_REPORT_PRICE_USD = 999;

/** A price as set, or the normal one when nothing sensible is set. A typo must never put a wrong price on the site. */
export function reportPriceFrom(raw: string | undefined): number {
  const text = (raw ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return DEFAULT_REPORT_PRICE_USD;
  const price = Number(text);
  return price > 0 && price <= HIGHEST_REPORT_PRICE_USD ? price : DEFAULT_REPORT_PRICE_USD;
}

/** "$15", or "$14.99" when there are cents. */
export function formatPrice(price: number): string {
  return `$${Number.isInteger(price) ? price : price.toFixed(2)}`;
}

export const REPORT_PRICE = formatPrice(reportPriceFrom(process.env.NEXT_PUBLIC_REPORT_PRICE_USD));
