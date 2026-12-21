"use client";

/**
 * components/dashboard/ValuationHistoryChart.tsx
 *
 * How the automated valuation of the open, connected property has moved, as
 * far as this browser has seen it (lib/valuationHistory.ts). Three different
 * values make a line; fewer are counted in a sentence instead. It draws no
 * value the user was not shown and none from before their first visit.
 */

import { useEffect, useState } from "react";
import { MIN_HISTORY_POINTS, hasEnoughPoints } from "../../lib/marketHistory";
import { formatAsOf } from "../../lib/sourceMeta";
import { readValuationHistory, valuationSeries, type ValuationHistory } from "../../lib/valuationHistory";
import LineChart from "./charts/LineChart";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, SourceNote, formatCompactCurrency, formatCurrency } from "./ui";
import type { ValuationEvidence } from "./useValuationEvidence";
import { factStore } from "./usePropertyFacts";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const NO_HISTORY: ValuationHistory = [];

/** Read again when a new valuation arrives and after the workspace has recorded the account's values. */
function useSeenValuations(evidence: ValuationEvidence): ValuationHistory {
  const { records } = useWorkspace();
  const [history, setHistory] = useState<ValuationHistory>(NO_HISTORY);
  useEffect(() => {
    setHistory(readValuationHistory(factStore));
  }, [records, evidence.estimatedValue, evidence.asOf]);
  return history;
}

function countSentence(count: number): string {
  if (count === 0) return "No automated valuation of this home has been recorded in this browser yet.";
  const seen = count === 1 ? "One automated valuation has" : `${count} different automated valuations have`;
  return `${seen} been seen in this browser. A chart appears once there are ${MIN_HISTORY_POINTS}.`;
}

export default function ValuationHistoryChart({ propertyId, evidence }: { propertyId: string; evidence: ValuationEvidence }) {
  const points = valuationSeries(useSeenValuations(evidence), propertyId);
  return (
    <section aria-labelledby="valuation-history-title">
      <SectionHeader id="valuation-history-title" eyebrow="Value over time" title="How the valuation has moved" />
      {hasEnoughPoints(points) ? (
        <>
          <LineChart
            labels={points.map((point) => formatAsOf(point.date) ?? point.date)}
            series={[{ key: "value", label: "Automated valuation", color: COLORS.accent, values: points.map((point) => point.value) }]}
            metric="Automated valuation"
            formatValue={formatCurrency}
            formatTick={formatCompactCurrency}
            hasAreaFill
          />
          <div className="mt-3">
            <SourceNote>Automated valuations seen in this browser, not a full history. Points are evenly spaced, so read the dates for the time between them.</SourceNote>
          </div>
        </>
      ) : (
        <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{countSentence(points.length)}</p>
      )}
    </section>
  );
}
