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
  formatAssumption,
  formatMetricDelta,
  formatMetricValue,
  type InputProvenance,
  type ScenarioColumn,
  type ScenarioMetric,
} from "../../lib/scenarioCompare";
import { useAssumptions } from "./AssumptionsContext";
import { useIsShared } from "./agency/AgencyAccountProvider";
import { useWorkScope } from "./agency/useWorkScope";
import { Card } from "./cards";
import { useInputProvenance } from "./Lever";
import SaveScenarioForm from "./SaveScenarioForm";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { DataTable, Disclosure, Eyebrow, SourceNote, TextAction, type DataTableColumn } from "./ui";
import type { SavedScenarios } from "./useSavedScenarios";
import { useIsSampleHome } from "./workspace/useOpenProperty";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";

interface InputSource {
  key: InputProvenance;
  title: string;
  description: string;
}

function inputSources(isSampleHome: boolean): InputSource[] {
  const untouched = isSampleHome ? { title: "Sample data", description: "Made up for the sample property, and not changed by you yet." } : { title: "Estimates", description: PROVENANCE_DESCRIPTION["model estimate"] };
  return [
    { key: "market data", title: "External data", description: PROVENANCE_DESCRIPTION["market data"] },
    { key: "model estimate", ...untouched },
    { key: "your assumption", title: "Your figures", description: PROVENANCE_DESCRIPTION["your assumption"] },
  ];
}

const LABEL_COLUMN_PX = 170;
const SCENARIO_COLUMN_PX = 140;

/** Where the simulator's "Save or compare" leads: this section, with the cursor in its name field. */
export const SCENARIO_COMPARISON_ID = WORKSPACE_ANCHORS.savedScenarios;
export const SAVE_CURRENT_FIELD_ID = "save-current-scenario";

/** Color and wording for a difference; the words carry the meaning on their own. */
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
        <span className="block text-[14px] mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: tone.color }}>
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
        <p className="mt-1 text-[14px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>The same as the current figures.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[14px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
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
  const { assumptions } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  return (
    <Disclosure summary="Where each figure comes from">
      <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">
        {inputSources(isSampleHome).map(({ key, title, description }) => {
          const inputs = ASSUMPTION_KEYS.filter((input) => provenance[input] === key);
          return (
            <div key={key}>
              <Eyebrow className="mb-1">{title}</Eyebrow>
              <p className="text-[14px] mb-2">{description}</p>
              {inputs.length === 0 ? (
                <p className="text-[14px]">None right now.</p>
              ) : (
                <ul className="flex flex-col gap-1 text-[14px]">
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
  const isShared = useIsShared();
  const isApart = useWorkScope() !== null;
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
    <Card
      titleId="scenario-comparison-title"
      title="Compare plans side by side"
      description={`Save the numbers as they stand, change something, and the saved version stays here to compare against. Up to ${MAX_SCENARIOS} per property, ${isApart ? "kept with your agency" : isShared ? "shared with your team" : "kept in this browser"}.`}
    >
      <SaveScenarioForm id={SAVE_CURRENT_FIELD_ID} label="Save these figures as" placeholder="e.g. 30% down payment" onSave={(name) => save(name, assumptions)} />
      {storageWarning && <p role="alert" className="mb-4" style={{ ...TYPE.caption, color: COLORS.ochre }}>{storageWarning}</p>}

      {scenarios.length === 0 ? (
        <p className="py-4" style={{ ...TYPE.caption, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}` }}>
          Nothing saved yet. Save your figures, or a what-if test above, to see them side by side.
        </p>
      ) : (
        <div className="mt-2">
          <DataTable
            caption="Saved plans compared with the current figures"
            columns={tableColumns}
            rows={SCENARIO_METRICS}
            rowKey={(metric) => metric.key}
            minWidth={LABEL_COLUMN_PX + SCENARIO_COLUMN_PX * columns.length}
          />
          <Eyebrow className="mt-6 mb-0">What is different</Eyebrow>
          <ul>
            {columns.slice(1).map((column) => (
              <ChangedInputs key={column.id} column={column} onLoad={() => load(column.id)} onRemove={() => remove(column.id)} />
            ))}
          </ul>
        </div>
      )}
      <InputSources />
      <div className="mt-2">
        <SourceNote>Every result is an estimate worked out from the figures. It is not a forecast or a guarantee.</SourceNote>
      </div>
    </Card>
  );
}
