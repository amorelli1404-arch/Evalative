"use client";

/**
 * components/dashboard/kitchen/KitchenOutcome.tsx
 *
 * Stage 5: what the renovation may do to the property's value, how long it
 * takes, and a side-by-side of configurations the user has saved.
 */

import type { RenovationTimeline } from "../../../lib/kitchenRenovation/timeline";
import { RECOUP_RATE_SOURCE, type RemodelClass, type ValueImpact } from "../../../lib/kitchenRenovation/valueImpact";
import { formatPercent, formatSignedPercent } from "../../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "../theme";
import { Eyebrow, Figure, SourceNote, StatRow, TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import { OptionalNumber, StageHeading, Warning } from "./controls";

export interface SavedConfiguration {
  id: string;
  name: string;
  low: number;
  expected: number;
  high: number;
  weeks: string;
  valueAdded: number | null;
  roiPercent: number | null;
}

export function weeksLabel(timeline: RenovationTimeline): string {
  if (timeline.phases.length === 0) return "—";
  return timeline.minWeeks === timeline.maxWeeks ? `${timeline.minWeeks} wk` : `${timeline.minWeeks}–${timeline.maxWeeks} wk`;
}

interface ValueImpactPanelProps {
  impact: ValueImpact | null;
  remodelClass: RemodelClass;
  currentValue: number | undefined;
  currentValueNote: string;
  onCurrentValue: (value: number | undefined) => void;
  afterValue: number | undefined;
  onAfterValue: (value: number | undefined) => void;
  renovationCost: number;
}

function ImpactResult({ impact, remodelClass, currentValue, renovationCost }: Pick<ValueImpactPanelProps, "remodelClass" | "currentValue" | "renovationCost"> & { impact: ValueImpact }) {
  const roiColor = impact.roiPercent >= 0 ? COLORS.moss : COLORS.ochre;
  const summary = impact.netGain >= 0
    ? `The work may add ${formatCurrency(impact.netGain)} more than it costs.`
    : `The work may add ${formatCurrency(Math.abs(impact.netGain))} less than it costs. That can still be worth doing for your own use, but it is not a profit on resale.`;
  const basisNote = impact.basis === "user_after_value"
    ? "Value added is the after-work value you entered minus today's value."
    : `Value added uses the US national average share of cost recovered at resale for a ${remodelClass} kitchen remodel: ${impact.recoupRatePercent}% (${RECOUP_RATE_SOURCE}). It is not specific to this property, street or city, and local results vary widely. Enter an agent's or appraiser's figure above to replace it.`;

  return (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 mt-8">
      <div>
        <Eyebrow>Return on the renovation</Eyebrow>
        <Figure size="xl" color={roiColor}>{formatSignedPercent(impact.roiPercent)}</Figure>
        <p className="mt-3 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{summary}</p>
      </div>
      <div>
        <StatRow label="Value today" value={formatCurrency(currentValue ?? 0)} />
        <StatRow label="Expected renovation cost" value={formatCurrency(renovationCost)} />
        <StatRow label="Value added" value={formatSignedCurrency(impact.valueAdded)} />
        <StatRow label="Value after the work" value={formatCurrency(impact.afterValue)} strong />
        <StatRow label="Cost as a share of today's value" value={`${impact.costShareOfValuePercent}%`} />
        <div className="mt-3"><SourceNote>{basisNote}</SourceNote></div>
      </div>
    </div>
  );
}

export function ValueImpactPanel(props: ValueImpactPanelProps) {
  const { impact, currentValue, currentValueNote, onCurrentValue, afterValue, onAfterValue, renovationCost } = props;
  const missingMessage = renovationCost > 0
    ? "Enter the property's value today to see the value impact. Without it there is nothing reliable to compare the cost against."
    : "The value impact appears once the estimate above has a cost.";

  return (
    <section aria-label="Value and return">
      <StageHeading number="05" title="Value and return">
        Money spent on a kitchen does not turn into the same amount of value. This compares the expected cost with what the work may add.
      </StageHeading>

      <div className="grid gap-x-6 gap-y-4 grid-cols-1 sm:grid-cols-2 max-w-2xl no-print">
        <div>
          <OptionalNumber label="Property value today" unit="USD" value={currentValue} onChange={onCurrentValue} />
          <div className="mt-1.5"><SourceNote>{currentValueNote}</SourceNote></div>
        </div>
        <div>
          <OptionalNumber label="Value after the work (optional)" unit="USD" value={afterValue} onChange={onAfterValue} />
          <div className="mt-1.5"><SourceNote>From an agent or appraiser. Leave empty to use the national average instead.</SourceNote></div>
        </div>
      </div>

      {impact === null
        ? <div className="mt-6"><Warning>{missingMessage}</Warning></div>
        : <ImpactResult impact={impact} remodelClass={props.remodelClass} currentValue={currentValue} renovationCost={renovationCost} />}
    </section>
  );
}

function daysLabel(min: number, max: number): string {
  if (min === max) return `${min} day${min === 1 ? "" : "s"}`;
  return `${min}–${max} days`;
}

export function TimelinePanel({ timeline }: { timeline: RenovationTimeline }) {
  if (timeline.phases.length === 0) return null;
  // Each bar starts where the previous phases' longest durations end.
  const starts = timeline.phases.map((_, index) => timeline.phases.slice(0, index).reduce((sum, phase) => sum + phase.maxDays, 0));

  return (
    <section aria-label="Timeline">
      <Eyebrow className="mb-4">Timeline · {timeline.minDays}–{timeline.maxDays} working days ({weeksLabel(timeline)})</Eyebrow>
      <ol>
        {timeline.phases.map((phase, index) => (
          <li key={phase.key} className="grid gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div>
              <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                <span className="mr-2 text-[11px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkFaint }}>{String(index + 1).padStart(2, "0")}</span>
                {phase.label}
              </span>
              <span className="block text-[11px] mt-0.5 leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{phase.detail}</span>
            </div>
            <div>
              <div className="relative w-full" style={{ height: 6, backgroundColor: COLORS.hairline }} aria-hidden="true">
                <div
                  className="absolute top-0"
                  style={{
                    height: 6,
                    left: `${(starts[index] / timeline.maxDays) * 100}%`,
                    width: `${(phase.maxDays / timeline.maxDays) * 100}%`,
                    backgroundColor: phase.isWaiting ? "transparent" : COLORS.forest,
                    border: phase.isWaiting ? `1px dashed ${COLORS.ochre}` : "none",
                  }}
                />
              </div>
              <span className="block mt-1.5 text-[11px] tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: phase.isWaiting ? COLORS.ochre : COLORS.inkMuted }}>
                {daysLabel(phase.minDays, phase.maxDays)}
                {phase.isWaiting && " · waiting, not site work"}
                {index > 0 && ` · after ${timeline.phases[index - 1].label.toLowerCase()}`}
              </span>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3">
        <SourceNote>Durations are Evalative&apos;s planning assumptions for one crew working in sequence, not published data. Ordering lead times, permits and inspections come on top. Ask your contractor for a schedule.</SourceNote>
      </div>
    </section>
  );
}

const COMPARISON_HEADINGS = ["Configuration", "Low", "Expected", "High", "Time", "Value added", "Return", ""];
const MAX_SAVED_CONFIGURATIONS = 3;

interface ComparisonPanelProps {
  current: SavedConfiguration;
  saved: SavedConfiguration[];
  onSave: () => void;
  onRemove: (id: string) => void;
  hasCost: boolean;
}

export function ComparisonPanel({ current, saved, onSave, onRemove, hasCost }: ComparisonPanelProps) {
  const rows = [...saved, current];
  const isFull = saved.length >= MAX_SAVED_CONFIGURATIONS;
  const cell = "py-2.5 pr-4 text-sm tabular-nums whitespace-nowrap";

  return (
    <section aria-label="Compare configurations">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-3">
        <Eyebrow className="">Compare configurations</Eyebrow>
        <span className="no-print">
          {hasCost && !isFull ? <TextAction onClick={onSave}>Save this configuration to compare</TextAction> : (
            <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {isFull ? "Remove one to save another (three at most)." : "Needs a priced estimate first."}
            </span>
          )}
        </span>
      </div>
      {saved.length === 0 ? (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Save a configuration, change the choices above, and the two appear side by side here.
        </p>
      ) : (
        <div className="overflow-x-auto ws-scroll">
          <table className="w-full text-left" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${COLORS.lineStrong}` }}>
                {COMPARISON_HEADINGS.map((heading) => (
                  <th key={heading} scope="col" className="py-2 pr-4 text-[10.5px] uppercase font-medium whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.1em" }}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isCurrent = row.id === current.id;
                return (
                  <tr key={row.id} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                    <th scope="row" className="py-2.5 pr-4 text-sm font-normal whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.body, color: isCurrent ? COLORS.moss : COLORS.ink }}>{row.name}</th>
                    <td className={cell} style={{ color: COLORS.inkMuted }}>{formatCurrency(row.low)}</td>
                    <td className={cell}>{formatCurrency(row.expected)}</td>
                    <td className={cell} style={{ color: COLORS.inkMuted }}>{formatCurrency(row.high)}</td>
                    <td className={cell}>{row.weeks}</td>
                    <td className={cell}>{row.valueAdded === null ? "—" : formatSignedCurrency(row.valueAdded)}</td>
                    <td className={cell}>{row.roiPercent === null ? "—" : formatPercent(row.roiPercent)}</td>
                    <td className="py-2.5 text-right no-print">
                      {!isCurrent && <TextAction onClick={() => onRemove(row.id)} className="!text-xs">Remove</TextAction>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export { MAX_SAVED_CONFIGURATIONS };
