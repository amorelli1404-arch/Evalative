"use client";

/**
 * components/dashboard/monitoring/SourceFreshness.tsx
 *
 * How old each figure for a property is, by source. The limits behind "Fresh",
 * "Getting old" and "Old" are FRESHNESS_DAYS in lib/monitoring.ts.
 */

import { useRef } from "react";
import { formatMonthLabel } from "../../../lib/marketHistory";
import { FRESHNESS_DAYS, FRESHNESS_LABEL, freshnessOf, type Freshness, type FreshnessSource } from "../../../lib/monitoring";
import { formatAsOf } from "../../../lib/sourceMeta";
import { Card, SecondaryButton } from "../cards";
import { StatusDot } from "../states";
import { COLORS, TYPE } from "../theme";
import { Disclosure } from "../ui";
import type { HomeMonitor } from "./useMonitoringData";
import { useSourceReadings, type SourceReading } from "./useSourceReadings";

const FRESHNESS_COLOR: Record<Freshness, string> = { fresh: COLORS.moss, aging: COLORS.ochre, old: COLORS.clay, never: COLORS.slate };

const LIMIT_LABEL: Record<FreshnessSource, string> = {
  valuation: "Computer estimate",
  entered: "Figures you entered",
  rent: "Rent estimate",
  market: "Asking prices",
  mortgage: "Mortgage rate",
  comparables: "Comparables",
};

export function FreshnessMark({ source, asOf, now, isMonthly = false }: { source: FreshnessSource; asOf: string | null; now: Date; isMonthly?: boolean }) {
  const freshness = freshnessOf(source, asOf, now);
  const date = freshness === "never" || asOf === null ? null : isMonthly ? formatMonthLabel(asOf) : formatAsOf(asOf);
  return (
    <span className="inline-flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      <StatusDot color={FRESHNESS_COLOR[freshness]} />
      <span>{FRESHNESS_LABEL[freshness]}{date && ` · ${date}`}</span>
    </span>
  );
}

function ReadingRow({ reading, now }: { reading: SourceReading; now: Date }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <span className="min-w-0">
        <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{reading.label}</span>
        <span className="block" style={{ ...TYPE.body, color: reading.value === null ? COLORS.inkMuted : COLORS.ink }}>{reading.value ?? reading.note}</span>
      </span>
      {reading.value !== null && <FreshnessMark source={reading.source} asOf={reading.asOf} now={now} isMonthly={reading.isMonthly} />}
    </li>
  );
}

export default function SourceFreshness({ home, now, onOpenHome }: { home: HomeMonitor; now: Date; onOpenHome: () => void }) {
  const { readings, needsOpening, retry } = useSourceReadings(home);
  const sectionRef = useRef<HTMLDivElement>(null);
  const isOwn = home.record.status === "own";
  // The buttons below go away once they have worked; the section keeps the keyboard's place.
  const keepingFocus = (action: () => void) => () => {
    sectionRef.current?.focus({ preventScroll: true });
    action();
  };
  return (
    <div ref={sectionRef} tabIndex={-1} style={{ outline: "none" }}>
      <Card
        titleId="freshness-title"
        title="How old the figures are"
        description={isOwn ? "These are the figures you saved. Rent estimates, local asking prices and mortgage rates only come with a connected property." : "Figures are refreshed when the property updates, not in between."}
      >
        <ul style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          {readings.map((reading) => <ReadingRow key={reading.label} reading={reading} now={now} />)}
        </ul>
        {needsOpening && (
          <div className="mt-4">
            <p className="mb-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Rent, market and mortgage rate figures are read for the open property only.</p>
            <SecondaryButton onClick={keepingFocus(onOpenHome)}>Open this property</SecondaryButton>
          </div>
        )}
        {retry && (
          <div role="alert" className="mt-4">
            <p className="mb-2" style={{ ...TYPE.body, color: COLORS.ink }}>Some figures could not be read. None are shown in their place.</p>
            <SecondaryButton onClick={keepingFocus(retry)}>Try again</SecondaryButton>
          </div>
        )}
        <Disclosure summary="What counts as fresh">
          <ul>
            {Array.from(new Set(readings.map((reading) => reading.source))).map((source) => (
              <li key={source}>{LIMIT_LABEL[source]}: fresh up to {FRESHNESS_DAYS[source].freshDays} days, old after {FRESHNESS_DAYS[source].agingDays} days.</li>
            ))}
          </ul>
        </Disclosure>
      </Card>
    </div>
  );
}
