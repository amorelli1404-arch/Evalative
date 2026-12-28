"use client";

/**
 * components/dashboard/decisions/OneDecision.tsx
 *
 * One decision on its own: the question about the client, the answer and why,
 * the key figures, the button that opens them for editing, then the detail.
 */

import type { ReactNode } from "react";
import { CLIENT_FIGURE_LABELS, DECISION_FIGURES } from "../../../lib/decisionFigures";
import type { RenovateVsSellInputs } from "../../../lib/decisions";
import { restsOnOwnFigures } from "../../../lib/ownFigures";
import type { ProjectType } from "../../../lib/premiumTypes";
import DecisionReportCard from "../DecisionReportCard";
import { useInputProvenance } from "../Lever";
import { EngineHeader } from "../ui";
import { useIsSampleHome } from "../workspace/useOpenProperty";
import { useDecisionEdits } from "./DecisionEditsProvider";
import { RenovationFields } from "./OwnFields";
import { AdvancedFields, FIELD_GRID, SharedFields } from "./SharedFields";
import StartingFigures, { useStartingNotice } from "./StartingFigures";
import type { Decisions, SellerDecisionId } from "./useDecisions";

/** What waits in the fold of the shared figures. The renovation names its own (OwnFields.tsx). */
export const ADVANCED_CONTENTS = {
  sell_vs_rent: "taxes, insurance, empty months, yearly rises",
} as const;

export const hasOwnFigures = (id: SellerDecisionId): id is "renovate_vs_sell" => id === "renovate_vs_sell";

interface OwnFiguresProps {
  /** Adds the shared figures it reads, where nothing else on the page asks for them. */
  isAlone: boolean;
  renovation: RenovateVsSellInputs;
}

/** The figures only the renovation needs. */
export function OwnFigures({ isAlone, renovation }: OwnFiguresProps) {
  const { edits, changeEdits } = useDecisionEdits();
  const editRenovation = (key: keyof RenovateVsSellInputs) => (value: number) => changeEdits((current) => ({ ...current, renovation: { ...current.renovation, [key]: value } }));
  const changeProject = (type: ProjectType) =>
    changeEdits((current) => {
      // A new project brings its own published cost and resale share.
      const { renovationCost: _cost, valueAdded: _value, ...rest } = current.renovation;
      return { ...current, projectType: type, renovation: rest };
    });
  return <RenovationFields projectType={edits.projectType} onProjectChange={changeProject} inputs={renovation} edits={edits.renovation} edit={editRenovation} isAlone={isAlone} />;
}

function DecisionFields({ id, decisions }: { id: SellerDecisionId; decisions: Decisions }) {
  if (hasOwnFigures(id)) return <OwnFigures isAlone renovation={decisions.renovation} />;
  const { essential, advanced } = DECISION_FIGURES[id];
  const labels = CLIENT_FIGURE_LABELS[id];
  return (
    <>
      <div className={FIELD_GRID}><SharedFields keys={essential} labels={labels} /></div>
      <AdvancedFields contents={ADVANCED_CONTENTS[id]}><SharedFields keys={advanced} labels={labels} /></AdvancedFields>
    </>
  );
}

interface OneDecisionProps {
  id: SellerDecisionId;
  decisions: Decisions;
  eyebrow?: string;
  /** "view" where the question is the title of the page. */
  level?: "view" | "section";
  action?: ReactNode;
  /** Between the question and its answer: what it is about. */
  subject?: ReactNode;
}

export default function OneDecision({ id, decisions, eyebrow, level = "view", action, subject }: OneDecisionProps) {
  const isSampleHome = useIsSampleHome();
  const provenance = useInputProvenance();
  const { edits } = useDecisionEdits();
  const notice = useStartingNotice(id);
  const { report, insight, keyFigures } = decisions.byId[id];
  const sampleNote = restsOnOwnFigures(id, provenance, edits)
    ? "This answer uses the figures you typed, and the sample property\u2019s for the rest."
    : "This answer uses the sample property. Choose Edit figures to put in your client\u2019s.";
  return (
    <>
      <EngineHeader className="" level={level} eyebrow={eyebrow} title={report.question} description={isSampleHome ? sampleNote : undefined} action={action} />
      {subject}
      <StartingFigures notice={notice} />
      <DecisionReportCard report={report} insight={insight} hasQuestion={false} keyFigures={keyFigures} isEditNeeded={notice !== null}>
        <DecisionFields id={id} decisions={decisions} />
      </DecisionReportCard>
    </>
  );
}
