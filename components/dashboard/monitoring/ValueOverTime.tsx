"use client";

/**
 * components/dashboard/monitoring/ValueOverTime.tsx
 *
 * One home's value now, the one before it and a chart of every dated value
 * this browser holds. Says each time whether it is an automated valuation or
 * a price the user entered.
 */

import { formatSignedPercent } from "../../../lib/chartScale";
import { hasEnoughPoints } from "../../../lib/marketHistory";
import { BASIS_LABEL, type ValueBasis } from "../../../lib/monitoring";
import { formatAsOf } from "../../../lib/sourceMeta";
import AnimatedNumber from "../AnimatedNumber";
import LineChart from "../charts/LineChart";
import { movementColor } from "../PropertyCards";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, Figure, SourceNote, StatRow, TextAction, formatCompactCurrency, formatCurrency, formatSignedCurrency } from "../ui";
import type { HomeMonitor } from "./useMonitoringData";

const MIN_CHART_POINTS = 2;

const CHART_NOTE: Record<ValueBasis, string> = {
  valuation: "Automated valuations seen in this browser, not a full history. Points are evenly spaced, so read the dates for the time between them.",
  entered: "Prices you saved, not valuations. Points are evenly spaced, so read the dates for the time between them.",
};

function missingValueCopy({ record, value }: HomeMonitor): { title: string; text: string } {
  if (value.basis === "entered") return { title: "No price entered yet", text: "This home still holds the starting figures, which say nothing about it. Enter its price and rent, then save the changes under My Properties." };
  if (record.status === "pending") return { title: "No valuation yet", text: "This home has not finished its first sync." };
  if (record.status === "failed") return { title: "No valuation", text: "The sync for this home failed, so no valuation arrived." };
  return { title: "No valuation", text: "No automated valuation came with the last sync." };
}

function CurrentValue({ home, onEnterPrice }: { home: HomeMonitor; onEnterPrice: () => void }) {
  const { basis, value, asOf, comparison } = home.value;
  if (value === null) {
    const { title, text } = missingValueCopy(home);
    return <EmptyState title={title} action={basis === "entered" ? <TextAction onClick={onEnterPrice}>Enter the price</TextAction> : undefined}>{text}</EmptyState>;
  }
  const date = formatAsOf(asOf);
  // Changing a price you typed is neither a gain nor a loss.
  const color = comparison && basis === "valuation" ? movementColor(comparison.changeAmount) : COLORS.ink;
  const since = comparison ? formatAsOf(comparison.previousAsOf) : null;
  return (
    <div>
      <Eyebrow>{BASIS_LABEL[basis]}</Eyebrow>
      <Figure><AnimatedNumber value={value} format={formatCurrency} /></Figure>
      <p className="mt-2 mb-5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {date ? `${basis === "entered" ? "Saved" : "Refreshed"} ${date}. ` : "Date not recorded. "}
        {basis === "entered" ? "This is your own figure, not a valuation." : "An estimate, not an appraisal."}
      </p>
      {comparison ? (
        <>
          <StatRow label={since ? `Before, ${since}` : "Before"} value={formatCurrency(comparison.previousValue)} />
          <StatRow label="Movement" value={`${formatSignedCurrency(comparison.changeAmount)} (${formatSignedPercent(comparison.changePercent)})`} color={color} />
        </>
      ) : (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>There is no earlier {basis === "entered" ? "price" : "valuation"} to compare with yet.</p>
      )}
    </div>
  );
}

function HistoryChart({ home }: { home: HomeMonitor }) {
  const { history, value: { basis } } = home;
  const noun = basis === "entered" ? "price" : "valuation";
  if (!hasEnoughPoints(history, MIN_CHART_POINTS)) {
    return (
      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        {history.length === 0 ? `No ${noun} of this home has been recorded in this browser yet.` : `One ${noun} has been recorded so far.`} A chart appears once there are two different ones.
      </p>
    );
  }
  return (
    <>
      <LineChart
        key={home.id}
        labels={history.map((point) => formatAsOf(point.at) ?? point.at)}
        series={[{ key: "value", label: BASIS_LABEL[basis], color: COLORS.accent, values: history.map((point) => point.value) }]}
        metric={BASIS_LABEL[basis]}
        formatValue={formatCurrency}
        formatTick={formatCompactCurrency}
        hasAreaFill
      />
      <div className="mt-3"><SourceNote>{CHART_NOTE[basis]}</SourceNote></div>
    </>
  );
}

export default function ValueOverTime({ home, onEnterPrice }: { home: HomeMonitor; onEnterPrice: () => void }) {
  return (
    <div className="grid lg:grid-cols-12 gap-8 lg:gap-14">
      <div className="lg:col-span-5 min-w-0"><CurrentValue home={home} onEnterPrice={onEnterPrice} /></div>
      <div className="lg:col-span-7 min-w-0"><HistoryChart home={home} /></div>
    </div>
  );
}
