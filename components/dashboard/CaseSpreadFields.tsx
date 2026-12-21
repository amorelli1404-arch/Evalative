"use client";

/**
 * components/dashboard/CaseSpreadFields.tsx
 *
 * How far the conservative and optimistic cases sit from the user's inputs,
 * the same distance each way. Capital decisions do not read this choice, and
 * the note here says so.
 */

import { CASE_SPREAD_LIMITS, DEFAULT_CASE_SPREAD, isStandardSpread, type CaseSpread } from "../../lib/caseSpread";
import { COLORS, TYPE } from "./theme";
import { Eyebrow, NumberField } from "./ui";
import type { CaseSpreadControl } from "./useCaseSpread";

const FIELDS: readonly { key: keyof CaseSpread; label: string; step: number }[] = [
  { key: "appreciationPoints", label: "Value growth (points a year)", step: 0.5 },
  { key: "rentPercent", label: "Rent (%)", step: 1 },
  { key: "costPercent", label: "Maintenance and property tax (%)", step: 1 },
];

export default function CaseSpreadFields({ spread, setSpread, storageWarning }: CaseSpreadControl) {
  const isStandard = isStandardSpread(spread);
  const standard = DEFAULT_CASE_SPREAD;
  return (
    <div role="group" aria-labelledby="case-spread-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 mb-3">
        <div id="case-spread-title"><Eyebrow className="">How far apart the cases are, each way</Eyebrow></div>
        <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Kept in this browser</span>
      </div>
      <div className="no-print grid sm:grid-cols-3 gap-4 items-end">
        {FIELDS.map(({ key, label, step }) => (
          <NumberField
            key={key}
            label={label}
            value={spread[key]}
            step={step}
            min={CASE_SPREAD_LIMITS[key].min}
            max={CASE_SPREAD_LIMITS[key].max}
            onChange={(value) => setSpread({ ...spread, [key]: value })}
          />
        ))}
      </div>
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        A stress test of your own numbers, not a market forecast. It applies to every home you open. Capital decisions
        keep the standard spread: {standard.appreciationPoints} points, {standard.rentPercent}% and {standard.costPercent}%.
      </p>
      <p role="status" className={storageWarning ? "mt-2" : ""} style={{ ...TYPE.caption, color: COLORS.ochre }}>{storageWarning}</p>
      <div className="no-print mt-2">
        {/* Stays focusable once used, so the keyboard does not lose its place. */}
        <button type="button" aria-disabled={isStandard} onClick={() => { if (!isStandard) setSpread({ ...standard }); }} className="ws-link text-sm" style={{ ...TYPE.caption, color: isStandard ? COLORS.inkFaint : COLORS.ink }}>
          <span role="status">{isStandard ? "Using the standard spread" : "Use the standard spread"}</span>
        </button>
      </div>
    </div>
  );
}
