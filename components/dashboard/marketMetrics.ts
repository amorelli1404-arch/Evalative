/** What each local market figure is called and how it is written, wherever its history is drawn. */

import type { HistoryMetric } from "../../lib/marketHistory";
import { formatAxisCurrency } from "../../lib/chartPlot";
import { METRIC_COLOR } from "./theme";
import { formatCurrency } from "./ui";

const count = (value: number) => Math.round(value).toLocaleString("en-US");
/** A gridline can fall between two whole numbers; rounding it would misplace its label. */
const countTick = (value: number) => (Number.isInteger(value) ? count(value) : value.toFixed(1));

export const METRIC_COPY: Record<HistoryMetric, { name: string; caption: string; color: string; format: (v: number) => string; tick: (v: number) => string }> = {
  price: { name: "Typical asking price", caption: "Typical asking price, $", color: METRIC_COLOR.value, format: formatCurrency, tick: formatAxisCurrency },
  listings: { name: "Homes for sale", caption: "Number of homes listed for sale", color: METRIC_COLOR.listings, format: count, tick: countTick },
  days: { name: "Typical days on market", caption: "Typical time on the market, days", color: METRIC_COLOR.listings, format: (v) => `${Math.round(v)} days`, tick: countTick },
};
