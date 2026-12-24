/** What each local market figure is called and how it is written, wherever its history is drawn. */

import type { HistoryMetric } from "../../lib/marketHistory";
import { formatAxisCurrency } from "../../lib/chartPlot";
import { formatCurrency } from "./ui";

const count = (value: number) => Math.round(value).toLocaleString("en-US");
/** A gridline can fall between two whole numbers; rounding it would misplace its label. */
const countTick = (value: number) => (Number.isInteger(value) ? count(value) : value.toFixed(1));

export const METRIC_COPY: Record<HistoryMetric, { name: string; caption: string; format: (v: number) => string; tick: (v: number) => string }> = {
  price: { name: "Typical asking price", caption: "Typical asking price, $", format: formatCurrency, tick: formatAxisCurrency },
  listings: { name: "Homes for sale", caption: "Homes listed for sale", format: count, tick: countTick },
  days: { name: "Typical days on market", caption: "Typical days on the market", format: (v) => `${Math.round(v)} days`, tick: countTick },
};
