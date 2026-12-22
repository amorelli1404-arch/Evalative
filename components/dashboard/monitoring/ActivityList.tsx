"use client";

/**
 * components/dashboard/monitoring/ActivityList.tsx
 *
 * One home's dated values, changes and saved work, newest first.
 */

import { useState } from "react";
import { formatMonthLabel } from "../../../lib/marketHistory";
import { WATCHES, type MonitorEvent } from "../../../lib/monitoring";
import { formatAsOf } from "../../../lib/sourceMeta";
import type { TabKey } from "../PremiumDashboard";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, TextAction } from "../ui";

const SHOWN = 5;
const LIST_ID = "monitoring-activity";

export function eventDate({ asOf, isMonthly }: MonitorEvent): string {
  return (isMonthly && asOf ? formatMonthLabel(asOf) : formatAsOf(asOf)) ?? "Date not recorded";
}

function EventRow({ event, onOpen }: { event: MonitorEvent; onOpen: (view: TabKey) => void }) {
  return (
    <li className="py-3.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>{WATCHES[event.watch].label}</span>
        <span style={{ ...TYPE.source, color: COLORS.inkMuted }}>{eventDate(event)}</span>
      </div>
      <p className="mt-1 break-words" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{event.title}</p>
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{event.detail}</p>
      {event.whyItMatters && <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.ink }}>{event.whyItMatters}</p>}
      <p className="mt-1 mb-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Source: {event.source}</p>
      <TextAction onClick={() => onOpen(event.view)}>{event.actionLabel}<span className="sr-only">: {event.title}</span></TextAction>
    </li>
  );
}

export default function ActivityList({ events, onOpen }: { events: readonly MonitorEvent[]; onOpen: (view: TabKey) => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  return (
    <section aria-labelledby="activity-title">
      <SectionHeader id="activity-title" level="sub" title="Recent activity" />
      {events.length === 0 ? (
        <EmptyState title="Nothing recorded yet">Changes in value and the work you save for this home will be listed here.</EmptyState>
      ) : (
        <ul id={LIST_ID}>
          {(isExpanded ? events : events.slice(0, SHOWN)).map((event) => <EventRow key={event.id} event={event} onOpen={onOpen} />)}
        </ul>
      )}
      {events.length > SHOWN && (
        <button type="button" aria-expanded={isExpanded} aria-controls={LIST_ID} onClick={() => setIsExpanded(!isExpanded)} className="ws-link mt-3" style={{ ...TYPE.caption, color: COLORS.ink }}>
          {isExpanded ? `Show the first ${SHOWN}` : `Show all ${events.length}`}
        </button>
      )}
    </section>
  );
}
