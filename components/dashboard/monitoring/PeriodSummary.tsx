"use client";

/**
 * components/dashboard/monitoring/PeriodSummary.tsx
 *
 * What was recorded for every home in the last 7 or 30 days, from dated
 * entries only.
 */

import { useMemo, useState } from "react";
import { formatSignedPercent } from "../../../lib/chartScale";
import { BASIS_LABEL, PERIODS, summarisePeriod, summaryHeadline, type MonitoredHome, type Period, type PeriodSummary as Summary } from "../../../lib/monitoring";
import { handleRadioKeys, radioTabIndex } from "../radioKeys";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, SourceNote, formatSignedCurrency } from "../ui";
import { eventDate } from "./ActivityList";

function PeriodSwitch({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  return (
    <div role="radiogroup" aria-label="Period" onKeyDown={handleRadioKeys} className="flex p-0.5" style={{ border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
      {(Object.keys(PERIODS) as Period[]).map((key, index) => {
        const isOn = key === period;
        return (
          <button key={key} type="button" role="radio" aria-checked={isOn} tabIndex={radioTabIndex(isOn, index, true)} onClick={() => onChange(key)} className="ws-quick px-3 h-8" style={{ ...TYPE.caption, fontWeight: isOn ? 600 : 450, color: isOn ? COLORS.ink : COLORS.inkMuted, backgroundColor: isOn ? COLORS.raised : undefined, borderRadius: "var(--ws-radius)" }}>
            {PERIODS[key].label}
          </button>
        );
      })}
    </div>
  );
}

function HomeSummary({ home }: { home: Summary["homes"][number] }) {
  return (
    <li className="py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{home.title}</p>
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
  return (
    <section aria-labelledby="period-title">
      <SectionHeader id="period-title" eyebrow="All homes" title="Summary" action={<PeriodSwitch period={period} onChange={setPeriod} />} />
      <p role="status" className="mb-4" style={{ ...TYPE.body, color: COLORS.ink }}>{summaryHeadline(summary)}</p>
      {summary.homes.length > 0 && <ul>{summary.homes.map((home) => <HomeSummary key={home.id} home={home} />)}</ul>}
      <div className="mt-3">
        <SourceNote>Built from dated entries in this browser. Valuations are compared when a home syncs or you open the workspace, so a move in between shows up later. Entries without a date are left out.</SourceNote>
      </div>
    </section>
  );
}
