/** What each local market figure is called and how it is written, wherever its history is drawn. */

import type { HistoryMetric } from "../../lib/marketHistory";
import { formatCompactCurrency, formatCurrency } from "./ui";

const count = (value: number) => Math.round(value).toLocaleString("en-US");

export const METRIC_COPY: Record<HistoryMetric, { name: string; caption: string; format: (v: number) => string; tick: (v: number) => string }> = {
  price: { name: "Median asking price", caption: "Median asking price, $", format: formatCurrency, tick: formatCompactCurrency },
  listings: { name: "Homes for sale", caption: "Homes listed for sale", format: count, tick: count },
  days: { name: "Median days on market", caption: "Median days on the market", format: (v) => `${Math.round(v)} days`, tick: (v) => `${Math.round(v)}` },
};
