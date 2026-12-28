"use client";

/**
 * components/dashboard/monitoring/WatchSettings.tsx
 *
 * Which figures this view shows for one property. It only changes what
 * is shown: nothing is checked or sent because of it.
 */

import { useId } from "react";
import { WATCHES, watchesFor, type WatchKey } from "../../../lib/monitoring";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import type { HomeMonitor } from "./useMonitoringData";

export default function WatchSettings({ home, onToggle }: { home: HomeMonitor; onToggle: (key: WatchKey) => void }) {
  const baseId = useId();
  return (
    <Card
      titleId="watch-settings-title"
      title="What to show for this property"
      description="Applies to the figures above and the summary. Changes apply right away and are kept in this browser. The table of all properties always shows the value."
    >
      <div role="group" aria-labelledby="watch-settings-title">
        <ul className="grid sm:grid-cols-2 gap-x-10">
          {watchesFor(home.record.status).map((key) => (
            <li key={key} className="flex gap-3 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <input id={`${baseId}-${key}`} type="checkbox" checked={!home.hidden.includes(key)} aria-describedby={`${baseId}-${key}-note`} onChange={() => onToggle(key)} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
              <span className="min-w-0">
                <label htmlFor={`${baseId}-${key}`} className="block cursor-pointer" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{WATCHES[key].label}</label>
                <span id={`${baseId}-${key}-note`} className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{WATCHES[key].description}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
