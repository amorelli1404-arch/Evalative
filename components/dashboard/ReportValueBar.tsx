/**
 * components/dashboard/ReportValueBar.tsx
 *
 * The report's one chart: the asking price against the estimate and its
 * range. The marks are drawn, but the labels are ordinary text, so they stay
 * readable on a phone and on paper alike. Static, in the report's own ink.
 */

import type { ReportValueChart } from "../../lib/reportDocument";
import styles from "./reportPaper.module.css";

const DOMAIN_PADDING = 0.15;
const INK = "#1a1a1a";
const RANGE_FILL = "#c9daec";
const MUTED = "#4d535b";
/** Closer than this to an end, in percent, a label lines up with its edge instead of centering on its mark. */
const EDGE_PERCENT = 22;

/** Places a label over its mark without letting it run off either end. */
function labelStyle(percent: number): React.CSSProperties {
  if (percent < EDGE_PERCENT) return { left: 0 };
  if (percent > 100 - EDGE_PERCENT) return { right: 0 };
  return { left: `${percent}%`, transform: "translateX(-50%)" };
}

export default function ReportValueBar({ chart }: { chart: ReportValueChart }) {
  const { estimate, asking, range } = chart;
  const values = [estimate.value, asking.value, ...(range ? [range.low, range.high] : [])];
  const low = Math.min(...values);
  const span = Math.max(...values) - low || estimate.value || 1;
  const start = low - span * DOMAIN_PADDING;
  const percentOf = (value: number) => ((value - start) / (span * (1 + 2 * DOMAIN_PADDING))) * 100;
  const estimateAt = percentOf(estimate.value);
  const askingAt = percentOf(asking.value);

  return (
    <div className={styles.bar} role="img" aria-label={chart.description}>
      <div className={styles.barLabel}><span style={{ ...labelStyle(estimateAt), fontWeight: 600 }}>{estimate.text}</span></div>
      <div className={styles.barTrack}>
        <svg width="100%" height="22" style={{ inset: 0 }}>
          <line x1="0" x2="100%" y1="11" y2="11" stroke={MUTED} strokeWidth="1" />
          {range && <rect x={`${percentOf(range.low)}%`} width={`${percentOf(range.high) - percentOf(range.low)}%`} y="4.5" height="13" fill={RANGE_FILL} stroke={MUTED} strokeWidth="0.75" />}
          <line x1={`${askingAt}%`} x2={`${askingAt}%`} y1="0" y2="22" stroke={INK} strokeWidth="1.75" strokeDasharray="3 2" />
          <svg x={`${estimateAt}%`} y="11"><path d="M0 -7l7 7-7 7-7-7z" fill={INK} /></svg>
        </svg>
      </div>
      <div className={styles.barLabel}><span style={labelStyle(askingAt)}>{asking.text}</span></div>
      {range && <p className={styles.small}>Shaded: {range.text.toLowerCase()}. Diamond: estimate. Dashed line: asking price.</p>}
    </div>
  );
}
