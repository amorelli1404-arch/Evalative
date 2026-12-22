"use client";

/**
 * components/dashboard/CaseSpreadFields.tsx
 *
 * How far the conservative and optimistic cases sit from the user's inputs,
 * the same distance each way. Capital decisions do not read this choice, and
 * the note here says so.
 */

import { CASE_SPREAD_LIMITS, DEFAULT_CASE_SPREAD, isStandardSpread, type CaseSpread } from "../../lib/caseSpread";
import { Card } from "./cards";
import { COLORS, TYPE } from "./theme";
import { NumberField } from "./ui";
import type { CaseSpreadControl } from "./useCaseSpread";

const FIELDS: readonly { key: keyof CaseSpread; label: string; step: number }[] = [
  { key: "appreciationPoints", label: "Value growth (points a year)", step: 0.5 },
  { key: "rentPercent", label: "Rent (%)", step: 1 },
  { key: "costPercent", label: "Maintenance and property tax (%)", step: 1 },
];

function StandardSpreadButton({ spread, setSpread }: Pick<CaseSpreadControl, "spread" | "setSpread">) {
  const isStandard = isStandardSpread(spread);
  // Stays focusable once used, so the keyboard does not lose its place.
  return (
    <button
      type="button"
      aria-disabled={isStandard}
      onClick={() => { if (!isStandard) setSpread({ ...DEFAULT_CASE_SPREAD }); }}
      className="no-print min-h-[40px]"
      style={{ ...TYPE.caption, color: isStandard ? COLORS.inkFaint : COLORS.ink }}
    >
      <span role="status" className={isStandard ? "" : "ws-link"}>{isStandard ? "Using the standard spread" : "Use the standard spread"}</span>
    </button>
  );
}

export default function CaseSpreadFields({ spread, setSpread, storageWarning }: CaseSpreadControl) {
  const standard = DEFAULT_CASE_SPREAD;
  return (
    <Card>
      <div role="group" aria-labelledby="case-spread-title" className="grid xl:grid-cols-[280px_minmax(0,1fr)] gap-x-8 gap-y-3">
        <div>
          <h3 id="case-spread-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>How far apart the cases are, each way</h3>
          <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Kept in this browser, for every home you open.</p>
          <StandardSpreadButton spread={spread} setSpread={setSpread} />
        </div>
        <div>
          <div className="no-print grid grid-cols-3 gap-3 md:gap-4 items-end">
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
          <p role="status" className={storageWarning ? "mt-2" : ""} style={{ ...TYPE.caption, color: COLORS.ochre }}>{storageWarning}</p>
          <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            A stress test of your own numbers, not a market forecast. Capital decisions keep the standard spread:{" "}
            {standard.appreciationPoints} points, {standard.rentPercent}% and {standard.costPercent}%.
          </p>
        </div>
      </div>
    </Card>
  );
}
