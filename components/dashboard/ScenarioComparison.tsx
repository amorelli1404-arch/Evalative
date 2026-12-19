"use client";

/**
 * components/dashboard/ScenarioComparison.tsx
 *
 * Saved scenarios beside the current model: every outcome, how far each is
 * from the current model, and which inputs differ. Figures and differences
 * come from buildScenarioComparison (lib/scenarioCompare.ts), which runs the
 * same calculators as the rest of the workspace. Ends with where each input
 * came from, so market data, starting values and the reader's own figures
 * are never mistaken for one another.
 */

import {
  ASSUMPTION_KEYS,
  ASSUMPTION_LABEL,
  MAX_SCENARIOS,
  PROVENANCE_DESCRIPTION,
  SCENARIO_METRICS,
  buildScenarioComparison,
  classifyAssumptions,
  formatAssumption,
  formatMetricDelta,
  formatMetricValue,
  type InputProvenance,
  type ScenarioColumn,
  type ScenarioMetric,
} from "../../lib/scenarioCompare";
import { useAssumptions } from "./AssumptionsContext";
import SaveScenarioForm from "./SaveScenarioForm";
import { COLORS, FONT_FAMILY } from "./theme";
import { DataTable, Disclosure, Eyebrow, SourceNote, TextAction, type DataTableColumn } from "./ui";
import type { SavedScenarios } from "./useSavedScenarios";

const PROVENANCE_ORDER: { key: InputProvenance; title: string }[] = [
  { key: "market data", title: "Market data" },
  { key: "model estimate", title: "Starting values" },
  { key: "your assumption", title: "Your assumptions" },
];
const LABEL_COLUMN_PX = 170;
const SCENARIO_COLUMN_PX = 140;

/** Colour and wording for a difference; the words carry the meaning on their own. */
export function differenceTone(isBetter: boolean | null): { color: string; word: string } {
  if (isBetter === null) return { color: COLORS.inkMuted, word: "" };
  return isBetter ? { color: COLORS.moss, word: " · better" } : { color: COLORS.clay, word: " · worse" };
}

function MetricCell({ column, metric }: { column: ScenarioColumn; metric: ScenarioMetric }) {
  const diff = column.diffs.find((d) => d.key === metric.key);
  const tone = differenceTone(diff?.isBetter ?? null);
  return (
    <span className="block">
      <span className="block" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatMetricValue(metric.unit, column.outcome[metric.key])}</span>
      {diff && diff.delta !== null && (
        <span className="block text-[11px] mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: tone.color }}>
          {formatMetricDelta(metric.unit, diff.delta)}{tone.word}
        </span>
      )}
    </span>
  );
}

function ChangedInputs({ column, onLoad, onRemove }: { column: ScenarioColumn; onLoad: () => void; onRemove: () => void }) {
  return (
    <li className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <span className="text-sm min-w-0 break-words" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 500, color: COLORS.ink }}>{column.name}</span>
        <span className="no-print flex gap-5">
          <TextAction onClick={onLoad}>Use these numbers<span className="sr-only"> from {column.name}</span></TextAction>
          <TextAction onClick={onRemove}>Remove<span className="sr-only"> {column.name}</span></TextAction>
        </span>
      </div>
      {column.changedInputs.length === 0 ? (
        <p className="mt-1 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Same inputs as the current model.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {column.changedInputs.map((input) => (
            <li key={input.key}>
              {input.label}: <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatAssumption(input.key, input.to)}</span>{" "}
              instead of {formatAssumption(input.key, input.from)}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function InputSources() {
  const { assumptions, connectedProperty } = useAssumptions();
  const { property, marketData } = connectedProperty;
  const provenance = classifyAssumptions(assumptions, {
    isSynced: property?.data_sync_status === "synced",
    marketValue: marketData?.current_avm_value ?? null,
    marketRatePercent: marketData?.mortgage_rate.current_rate_percent ?? null,
    livingAreaSqft: property?.living_area_sqft ?? null,
  });
  return (
    <Disclosure summary="Where each input comes from">
      <div className="grid sm:grid-cols-3 gap-8">
        {PROVENANCE_ORDER.map(({ key, title }) => {
          const inputs = ASSUMPTION_KEYS.filter((input) => provenance[input] === key);
          return (
            <div key={key}>
              <Eyebrow className="mb-1">{title}</Eyebrow>
              <p className="text-[11px] mb-2">{PROVENANCE_DESCRIPTION[key]}</p>
              {inputs.length === 0 ? (
                <p className="text-xs">None right now.</p>
              ) : (
                <ul className="flex flex-col gap-1 text-xs">
                  {inputs.map((input) => (
                    <li key={input} className="flex justify-between gap-3">
                      {ASSUMPTION_LABEL[input]}
                      <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatAssumption(input, assumptions[input])}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </Disclosure>
  );
}

export default function ScenarioComparison({ saved }: { saved: SavedScenarios }) {
  const { assumptions, applyAssumptions } = useAssumptions();
  const { scenarios, save, remove, storageWarning } = saved;
  const columns = buildScenarioComparison(assumptions, scenarios);
  const tableColumns: DataTableColumn<ScenarioMetric>[] = [
    { key: "metric", label: "Outcome", isRowHeader: true, minWidth: LABEL_COLUMN_PX, cell: (metric) => metric.label },
    ...columns.map((column) => ({
      key: column.id,
      label: column.name,
      isNumeric: true,
      minWidth: SCENARIO_COLUMN_PX,
      cell: (metric: ScenarioMetric) => <MetricCell column={column} metric={metric} />,
    })),
  ];

  const load = (id: string) => {
    const scenario = scenarios.find((s) => s.id === id);
    if (scenario) applyAssumptions(scenario.assumptions);
  };

  return (
    <div>
      <h3 className="mb-2" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1.15, color: COLORS.ink }}>
        Compare plans side by side.
      </h3>
      <p className="text-sm mb-6 max-w-2xl leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Save the numbers as they stand, change something, and the saved version stays here to compare against. Up to{" "}
        {MAX_SCENARIOS} per property, kept in this browser.
      </p>
      <SaveScenarioForm id="save-current-scenario" label="Save the current model as" placeholder="e.g. 30% deposit" onSave={(name) => save(name, assumptions)} />
      {storageWarning && <p role="alert" className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre }}>{storageWarning}</p>}

      {scenarios.length === 0 ? (
        <p className="mt-2 py-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}`, borderBottom: `1px solid ${COLORS.hairline}` }}>
          Nothing saved yet. Save the current model, or a stress test above, to see it beside your live numbers.
        </p>
      ) : (
        <div className="mt-4">
          <DataTable
            caption="Scenario outcomes compared with the current model"
            columns={tableColumns}
            rows={SCENARIO_METRICS}
            rowKey={(metric) => metric.key}
            minWidth={LABEL_COLUMN_PX + SCENARIO_COLUMN_PX * columns.length}
          />
          <Eyebrow className="mt-8 mb-0">What is different</Eyebrow>
          <ul>
            {columns.slice(1).map((column) => (
              <ChangedInputs key={column.id} column={column} onLoad={() => load(column.id)} onRemove={() => remove(column.id)} />
            ))}
          </ul>
        </div>
      )}
      <div className="mt-6"><InputSources /></div>
      <div className="mt-4">
        <SourceNote>Every outcome is a model estimate calculated from the inputs, not a forecast or a guarantee.</SourceNote>
      </div>
    </div>
  );
}
