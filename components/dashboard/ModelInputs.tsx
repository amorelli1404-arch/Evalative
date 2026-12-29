"use client";

/**
 * components/dashboard/ModelInputs.tsx
 *
 * Every input of the investment model on one card, in the order of a deal:
 * purchase, income, expenses, exit. Where there is room the first two groups
 * stand beside the last two, so the order also reads down each column. A
 * phone shows one group at a time, which keeps the results above in reach.
 * Each group shows what a first answer needs and folds the rest away.
 */

import { Fragment, useState } from "react";
import KeptWhere from "./agency/KeptWhere";
import type { AssumptionKey } from "../../lib/assumptionStorage";
import { ADVANCED_TITLE } from "../../lib/decisionFigures";
import { MODEL_INPUT_GROUPS, type ModelInputGroup, type ModelInputGroupKey } from "../../lib/modelInputs";
import { ASSUMPTION_KEYS, type InputProvenance } from "../../lib/scenarioCompare";
import { useAssumptions } from "./AssumptionsContext";
import { Card, SecondaryButton } from "./cards";
import { useDecisionEdits } from "./decisions/DecisionEditsProvider";
import Lever, { useInputProvenance } from "./Lever";
import styles from "./modelInputs.module.css";
import SalePriceControl from "./SalePriceControl";
import SlidingTabs from "./SlidingTabs";
import { COLORS, TYPE } from "./theme";
import { Disclosure, formatCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import { useIsSampleHome } from "./workspace/useOpenProperty";

const GROUP_TABS = MODEL_INPUT_GROUPS.map(({ key, title }) => ({ key, label: title }));
/** What waits in each group's fold, in a few words. */
const ADVANCED_CONTENTS: Record<ModelInputGroupKey, string> = {
  purchase: "loan length, closing costs",
  income: "empty months, rent growth",
  expenses: "HOA, upkeep, management",
  exit: "selling costs",
};
const COLUMNS: readonly (readonly ModelInputGroup[])[] = [MODEL_INPUT_GROUPS.slice(0, 2), MODEL_INPUT_GROUPS.slice(2)];

interface GroupProps {
  group: ModelInputGroup;
  metrics: WorkspaceMetrics;
  provenance: Record<AssumptionKey, InputProvenance>;
  /** The one group a narrow form shows. */
  isChosen: boolean;
}

function InputGroup({ group, metrics, provenance, isChosen }: GroupProps) {
  const titleId = `model-inputs-${group.key}`;
  const isExpenses = group.key === "expenses";
  return (
    <div role="group" aria-labelledby={titleId} className={`pt-4 pb-6 ${isChosen ? "" : styles.unchosen}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <h4 id={titleId} style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: 600, color: COLORS.ink }}>{group.title}</h4>
        {isExpenses && (
          <p className="tabular-nums" style={{ ...TYPE.caption, lineHeight: 1.4, color: COLORS.inkMuted }}>
            Running costs <span style={{ fontWeight: 600, color: COLORS.ink }}>{formatCurrency(metrics.yields.annualOperatingCosts)}/yr</span>
          </p>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {group.keys.map((key) => (
          <Fragment key={key}>
            <Lever assumptionKey={key} provenance={provenance[key]} />
            {/* The model stores the yearly growth; the price it leads to is the same choice said in dollars. */}
            {key === "annualAppreciationPercent" && <SalePriceControl projectedValue={metrics.baseCase.projectedValueAtExit} />}
          </Fragment>
        ))}
      </div>
      <Disclosure summary={`${ADVANCED_TITLE}: ${ADVANCED_CONTENTS[group.key]}`} isOpenInPrint>
        <div className="flex flex-col gap-4 pt-2">
          {group.advanced.map((key) => <Lever key={key} assumptionKey={key} provenance={provenance[key]} />)}
        </div>
      </Disclosure>
      {isExpenses && (
        <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          Running costs are property tax, insurance, HOA and maintenance together. They leave out empty months, management and the mortgage.
        </p>
      )}
    </div>
  );
}

export default function ModelInputs({ metrics }: { metrics: WorkspaceMetrics }) {
  const { resetAssumptions } = useAssumptions();
  const { resetEdits } = useDecisionEdits();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  const [chosen, setChosen] = useState<ModelInputGroupKey>("purchase");
  const untouched = ASSUMPTION_KEYS.filter((key) => provenance[key] === "model estimate").length;

  return (
    <Card
      titleId="model-inputs-title"
      title="Your figures"
      tag={isSampleHome && untouched > 0 ? "Sample data" : undefined}
      description={
        untouched > 0
          ? `${untouched} of ${ASSUMPTION_KEYS.length} figures are still the ones we filled in. A figure you change is marked, so check the others first.`
          : "Every figure has been set for this property."
      }
    >
      <div className={styles.form}>
        <SlidingTabs label="Inputs to show" options={GROUP_TABS} active={chosen} onChange={setChosen} className={styles.groupTabs} />
        <div className={styles.columns}>
          {COLUMNS.map((groups) => (
            <div key={groups[0].key} className="min-w-0">
              {groups.map((group) => <InputGroup key={group.key} group={group} metrics={metrics} provenance={provenance} isChosen={group.key === chosen} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="no-print pt-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-6 gap-y-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>Used on every page, and saved <KeptWhere shared="for your whole team" apart={() => "for everybody who can open this property"} here="in this browser" /> as you type.</p>
        <SecondaryButton className="sm:shrink-0" onClick={() => { resetAssumptions(); resetEdits(); }}>Put every figure back to its starting value</SecondaryButton>
      </div>
    </Card>
  );
}
