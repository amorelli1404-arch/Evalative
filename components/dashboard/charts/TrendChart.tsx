"use client";

/**
 * components/dashboard/charts/TrendChart.tsx
 *
 * A single recorded series over time -- LineChart with one line and a soft
 * fill under it.
 */

import LineChart from "./LineChart";

export interface TrendPoint {
  label: string;
  value: number;
}

interface TrendChartProps {
  points: TrendPoint[];
  color: string;
  /** What the value is, for the tooltip and screen readers, e.g. "House price index". */
  metric: string;
  formatValue: (value: number) => string;
  axisCaption?: string;
  isDemo?: boolean;
}

export default function TrendChart({ points, color, metric, formatValue, axisCaption, isDemo }: TrendChartProps) {
  return (
    <LineChart
      labels={points.map((p) => p.label)}
      series={[{ key: "value", label: metric, color, values: points.map((p) => p.value) }]}
      metric={metric}
      formatValue={formatValue}
      hasAreaFill
      axisCaption={axisCaption}
      isDemo={isDemo}
    />
  );
}
