"use client";

/**
 * components/dashboard/monitoring/PeriodSummary.tsx
 *
 * What was recorded for every property in the last 7 or 30 days, from dated
 * entries only.
 */

import { useMemo, useState } from "react";
import { formatSignedPercent } from "../../../lib/chartScale";
import { BASIS_LABEL, PERIODS, summarisePeriod, summaryHeadline, type MonitoredHome, type Period, type PeriodSummary as Summary } from "../../../lib/monitoring";
import KeptWhere from "../agency/KeptWhere";
import { Card } from "../cards";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { SourceNote, formatSignedCurrency, useShowMore } from "../ui";
import { eventDate } from "./ActivityList";

const PERIOD_OPTIONS = (Object.keys(PERIODS) as Period[]).map((key) => ({ key, label: PERIODS[key].label }));

function HomeSummary({ home }: { home: Summary["homes"][number] }) {
  return (
    <li className="py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
        {home.title}
        {home.client && <span style={{ fontWeight: 400, color: COLORS.inkMuted }}> · {home.client}</span>}
      </p>
      {home.netChange && home.basis && (
        <p style={{ ...TYPE.body, color: COLORS.ink }}>
          {BASIS_LABEL[home.basis]}: {formatSignedCurrency(home.netChange.changeAmount)} ({formatSignedPercent(home.netChange.changePercent)}) over the period
        </p>
      )}
      <ul className="mt-1">
        {home.events.map((event) => (
          <li key={event.id} className="flex flex-wrap justify-between gap-x-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <span className="min-w-0 break-words">{event.title}</span>
            <span>{eventDate(event)}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function PeriodSummary({ homes, now }: { homes: readonly MonitoredHome[]; now: Date }) {
  const [period, setPeriod] = useState<Period>("week");
  const summary = useMemo(() => summarisePeriod(homes, period, now), [homes, period, now]);
  const { shown, more } = useShowMore(summary.homes);
  return (
    <Card titleId="period-title" title="Summary for all properties" action={<SlidingTabs label="Period" options={PERIOD_OPTIONS} active={period} onChange={setPeriod} />}>
      <p role="status" className="mb-3" style={{ ...TYPE.body, color: COLORS.ink }}>{summaryHeadline(summary)}</p>
      {shown.length > 0 && <ul>{shown.map((home) => <HomeSummary key={home.id} home={home} />)}</ul>}
      {more}
      <div className="mt-3">
        <SourceNote><KeptWhere shared="Built from the dated entries of your team." apart={(scope) => ({ own: "Built from your own dated entries.", team: "Built from your own and your team's dated entries.", all: "Built from the dated entries of the whole agency." })[scope]} here="Built from dated entries in this browser." /> Valuations are compared when a property updates or you open the workspace, so a move in between shows up later. Entries without a date are left out.</SourceNote>
      </div>
    </Card>
  );
}
