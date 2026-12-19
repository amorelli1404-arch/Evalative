/**
 * components/dashboard/ReportValueChart.tsx
 *
 * The report's one chart: the asking price against the estimate and its
 * range. A static drawing in the report's own ink-on-paper colours, so it
 * prints the same as it previews; the workspace charts are dark and interactive.
 */

import type { ReportValueChart as ReportValueChartData } from "../../lib/reportDocument";

const WIDTH = 480;
const HEIGHT = 92;
const INSET = 12;
const AXIS_Y = 38;
const DOMAIN_PADDING = 0.15;
const INK = "#1a1a1a";
const RANGE_FILL = "#d9cfae";
const MUTED = "#555555";
/** Room a label needs on each side of its marker before it has to be anchored to one edge instead. */
const LABEL_HALF_WIDTH = 62;

function anchorFor(x: number): "start" | "middle" | "end" {
  if (x < LABEL_HALF_WIDTH) return "start";
  return x > WIDTH - LABEL_HALF_WIDTH ? "end" : "middle";
}

export default function ReportValueChart({ chart }: { chart: ReportValueChartData }) {
  const { estimate, asking, range } = chart;
  const values = [estimate.value, asking.value, ...(range ? [range.low, range.high] : [])];
  const low = Math.min(...values);
  const span = Math.max(...values) - low || estimate.value || 1;
  const start = low - span * DOMAIN_PADDING;
  const xFor = (value: number) => INSET + ((value - start) / (span * (1 + 2 * DOMAIN_PADDING))) * (WIDTH - 2 * INSET);
  const estimateX = xFor(estimate.value);
  const askingX = xFor(asking.value);

  return (
    <svg className="rp-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={chart.description}>
      <line x1={INSET} x2={WIDTH - INSET} y1={AXIS_Y} y2={AXIS_Y} stroke={MUTED} strokeWidth="0.75" />
      {range && <rect x={xFor(range.low)} y={AXIS_Y - 6} width={Math.max(1, xFor(range.high) - xFor(range.low))} height="12" fill={RANGE_FILL} stroke={MUTED} strokeWidth="0.5" />}
      <path d={`M${estimateX} ${AXIS_Y - 7}l7 7-7 7-7-7z`} fill={INK} />
      <text x={estimateX} y={AXIS_Y - 16} textAnchor={anchorFor(estimateX)} fontSize="11" fontWeight="600" fill={INK}>{estimate.text}</text>
      <line x1={askingX} x2={askingX} y1={AXIS_Y - 10} y2={AXIS_Y + 14} stroke={INK} strokeWidth="1.5" strokeDasharray="3 2" />
      <text x={askingX} y={AXIS_Y + 26} textAnchor={anchorFor(askingX)} fontSize="11" fill={INK}>{asking.text}</text>
      {range && <text x={INSET} y={HEIGHT - 6} fontSize="10" fill={MUTED}>Shaded: {range.text.toLowerCase()}</text>}
    </svg>
  );
}
