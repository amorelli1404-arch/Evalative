"use client";

/**
 * components/dashboard/monitoring/ValueOverTime.tsx
 *
 * One property's value now, the one before it and a chart of every dated
 * value this browser holds. Says each time whether it is an automated
 * valuation or a price somebody entered.
 */

import { formatAxisCurrency } from "../../../lib/chartPlot";
import { formatSignedPercent } from "../../../lib/chartScale";
import { hasEnoughPoints } from "../../../lib/marketHistory";
import { BASIS_LABEL, type ValueBasis } from "../../../lib/monitoring";
import { formatAsOf } from "../../../lib/sourceMeta";
import AnimatedNumber from "../AnimatedNumber";
import { Card } from "../cards";
import LineChart from "../charts/LineChart";
import { movementColor } from "../PropertyCards";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, Figure, SourceNote, StatRow, TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import type { HomeMonitor } from "./useMonitoringData";

const MIN_CHART_POINTS = 2;

const CHART_NOTE: Record<ValueBasis, string> = {
  valuation: "Computer estimates seen in this browser, not a full history. Points are evenly spaced, so read the dates for the time between them.",
  entered: "Prices you saved, not valuations. Points are evenly spaced, so read the dates for the time between them.",
};

function missingValueCopy({ record, value }: HomeMonitor): { title: string; text: string } {
  if (value.basis === "entered") return { title: "No price entered yet", text: "This property still holds the starting figures, which say nothing about it. Enter its price and rent, then save the changes under All properties." };
  if (record.status === "pending") return { title: "No valuation yet", text: "This property has not finished its first update." };
  if (record.status === "failed") return { title: "No valuation", text: "The update for this property failed, so no valuation arrived." };
  return { title: "No valuation", text: "No computer estimate came with the last update." };
}

function historySentence({ history, value: { basis } }: HomeMonitor): string {
  const noun = basis === "entered" ? "price" : "valuation";
  return `${history.length === 0 ? `No ${noun} of this property has been recorded in this browser yet.` : `One ${noun} has been recorded so far.`} A chart appears once there are two different ones.`;
}

function MissingValue({ home, onEnterPrice }: { home: HomeMonitor; onEnterPrice: () => void }) {
  const { title, text } = missingValueCopy(home);
  return (
    <EmptyState title={title} action={home.value.basis === "entered" ? <TextAction onClick={onEnterPrice}>Enter the price</TextAction> : undefined}>
      {text}{hasEnoughPoints(home.history, MIN_CHART_POINTS) ? "" : ` ${historySentence(home)}`}
    </EmptyState>
  );
}

function CurrentValue({ home, value }: { home: HomeMonitor; value: number }) {
  const { basis, asOf, comparison } = home.value;
  const date = formatAsOf(asOf);
  // Changing a price you typed is neither a gain nor a loss.
  const color = comparison && basis === "valuation" ? movementColor(comparison.changeAmount) : COLORS.ink;
  const since = comparison ? formatAsOf(comparison.previousAsOf) : null;
  return (
    <div>
      <Eyebrow>{BASIS_LABEL[basis]}</Eyebrow>
      <Figure><AnimatedNumber value={value} format={formatCurrency} /></Figure>
      <p className="mt-2 mb-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {date ? `${basis === "entered" ? "Saved" : "Refreshed"} ${date}. ` : "Date not recorded. "}
        {basis === "entered" ? "A figure you entered, not a valuation." : "An estimate, not an appraisal."}
      </p>
      {comparison ? (
        <div style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <StatRow label={since ? `Before, ${since}` : "Before"} value={formatCurrency(comparison.previousValue)} />
          <StatRow label="Movement" value={`${formatSignedCurrency(comparison.changeAmount)} (${formatSignedPercent(comparison.changePercent)})`} color={color} />
        </div>
      ) : (
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>There is no earlier {basis === "entered" ? "price" : "valuation"} to compare with yet.</p>
      )}
    </div>
  );
}

function HistoryChart({ home }: { home: HomeMonitor }) {
  const { history, value: { basis } } = home;
  if (!hasEnoughPoints(history, MIN_CHART_POINTS)) {
    return <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{historySentence(home)}</p>;
  }
  return (
    <>
      <LineChart
        labels={history.map((point) => formatAsOf(point.at) ?? point.at)}
        series={[{ key: "value", label: BASIS_LABEL[basis], color: COLORS.accent, values: history.map((point) => point.value) }]}
        metric={BASIS_LABEL[basis]}
        formatValue={formatCurrency}
        formatTick={formatAxisCurrency}
        hasAreaFill
        hasTable
      />
      <div className="mt-2"><SourceNote>{CHART_NOTE[basis]}</SourceNote></div>
    </>
  );
}

export default function ValueOverTime({ home, onEnterPrice }: { home: HomeMonitor; onEnterPrice: () => void }) {
  const { value } = home.value;
  if (value === null && !hasEnoughPoints(home.history, MIN_CHART_POINTS)) return <MissingValue home={home} onEnterPrice={onEnterPrice} />;
  return (
    <Card>
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
        <div className="lg:col-span-4 min-w-0">{value === null ? <MissingValue home={home} onEnterPrice={onEnterPrice} /> : <CurrentValue home={home} value={value} />}</div>
        <div className="lg:col-span-8 min-w-0"><HistoryChart home={home} /></div>
      </div>
    </Card>
  );
}
