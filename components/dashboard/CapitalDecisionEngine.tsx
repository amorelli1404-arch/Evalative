"use client";

/**
 * components/dashboard/CapitalDecisionEngine.tsx
 *
 * The four decisions from one shared set of assumptions (lib/decisions.ts).
 * A new reader is asked which one they face and gets a page with that one
 * decision on it: the question, the answer and why, the key figures, a button
 * that opens them for editing, then the detail. All four side by side are one press away, and are what a returning reader opens on.
 */

import { motion } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ALL_DECISION_FIGURES, DECISION_FIGURES } from "../../lib/decisionFigures";
import { GUIDE_QUESTION } from "../../lib/decisionGuide";
import type { DecisionId, RefinanceInputs, RenovateVsSellInputs } from "../../lib/decisions";
import type { ProjectType } from "../../lib/premiumTypes";
import { restsOnOwnFigures } from "../../lib/ownFigures";
import type { DecisionChoice } from "../../lib/viewUrl";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, SecondaryButton, StatGrid, StatTile } from "./cards";
import DecisionReportCard from "./DecisionReportCard";
import DecisionResult from "./decisions/DecisionResult";
import { useDecisionEdits } from "./decisions/DecisionEditsProvider";
import EditFigures from "./decisions/EditFigures";
import GuideChoices from "./decisions/GuideChoices";
import { RefinanceFields, RenovationFields } from "./decisions/OwnFields";
import { AdvancedFields, FIELD_GRID, SharedFields } from "./decisions/SharedFields";
import StartingFigures, { useStartingNotice } from "./decisions/StartingFigures";
import { useDecisionChoice } from "./decisions/useDecisionChoice";
import useDecisions, { type Decision, type Decisions } from "./decisions/useDecisions";
import { MARKER_MOVE } from "./motion";
import { marketNote, useInputProvenance } from "./Lever";
import type { PanelProps } from "./PremiumDashboard";
import { DataTag } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { EngineHeader, TextAction, formatCurrency } from "./ui";
import { useIsSampleHome, useOpenProperty } from "./workspace/useOpenProperty";

const TAB_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Arrow keys move along the decisions, wrapping at the ends, and open the one they land on. */
function handleTabKeys(event: KeyboardEvent<HTMLElement>): void {
  const step = TAB_STEP[event.key];
  if (!step) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const current = tabs.findIndex((tab) => tab === document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const next = tabs[(current + step + tabs.length) % tabs.length];
  next.focus();
  next.click();
}

/** The four decisions as tiles: each shows its answer, and picking one opens it in full below. */
function DecisionChooser({ decisions, active, onSelect }: { decisions: Decisions["byId"]; active: DecisionId; onSelect: (id: DecisionId) => void }) {
  return (
    <div role="tablist" aria-label="Decisions" data-guide="decisions" onKeyDown={handleTabKeys} className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {DECISION_ORDER.map((id) => {
        const { report, keyFigures } = decisions[id];
        const isActive = id === active;
        return (
          <button
            key={report.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`decision-panel-${report.id}`}
            id={`decision-tab-${report.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(report.id)}
            className="ws-panel ws-lift relative flex items-start text-left p-4"
          >
            {isActive && <motion.span layoutId="ws-decision-marker" layoutDependency={active} aria-hidden="true" className="ws-tab-marker" style={{ borderRadius: "calc(var(--ws-radius-panel) - 1px)" }} transition={MARKER_MOVE} />}
            <span className="relative flex w-full min-w-0 flex-col">
              <span style={{ ...TYPE.body, lineHeight: 1.35, fontWeight: 600, color: isActive ? COLORS.accent : COLORS.inkMuted }}>{report.title}</span>
              {/* The chosen one lists its figures in full right below; on a phone that is enough. */}
              <DecisionResult report={report} keyFigures={keyFigures} hidesFiguresOnPhone />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One decision's panel; closed ones are hidden on screen but still print. */
function DecisionPanel({ id, active, children }: { id: DecisionId; active: DecisionId; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`decision-panel-${id}`} aria-labelledby={`decision-tab-${id}`} className={id === active ? "ws-tabpanel" : "ws-tabpanel ws-tabpanel-closed"}>
      {children}
    </div>
  );
}

const EYEBROW = "Compare your options";
const ALL_TITLE = "Four decisions, one set of numbers";

/** What waits in the fold of the shared figures. The renovation and the refinance name their own (OwnFields.tsx). */
const ADVANCED_CONTENTS: Record<DecisionId | "all", string> = {
  rent_vs_buy: "taxes, insurance, fees, yearly rises",
  sell_vs_rent: "taxes, insurance, empty months, yearly rises",
  renovate_vs_sell: "selling costs",
  refinance: "loan terms",
  all: "taxes, insurance, fees, empty months, yearly rises",
};

/** The figures all four decisions read, with what owning costs a month beside them. */
function SharedFigures({ onNavigate, isNeeded }: Pick<PanelProps, "onNavigate"> & { isNeeded: boolean }) {
  const { capitalInputs } = useAssumptions();
  return (
    <EditFigures label="Edit the figures all four share" headingLevel={3} isNeeded={isNeeded}>
      <div className="ws-panel grid gap-5 p-4 md:p-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8 min-w-0">
          <div className={FIELD_GRID}><SharedFields keys={ALL_DECISION_FIGURES.essential} /></div>
          <AdvancedFields contents={ADVANCED_CONTENTS.all}><SharedFields keys={ALL_DECISION_FIGURES.advanced} /></AdvancedFields>
        </div>
        <StatGrid className="lg:col-span-4 self-start">
          <StatTile
            label="Total monthly cost of owning"
            tag={<DataTag kind="Estimate" />}
            detail={
              <>
                Mortgage, taxes, insurance, HOA and upkeep, worked out from these figures.{" "}
                <TextAction onClick={() => onNavigate("financial")}>Edit financing</TextAction>
              </>
            }
          >
            <ChangingFigure value={capitalInputs.monthlyOwnCost} format={formatCurrency} />
          </StatTile>
        </StatGrid>
      </div>
    </EditFigures>
  );
}

/** The figures only the renovation or the refinance needs. `isAlone` adds the shared ones it reads. */
function OwnFigures({ id, isAlone, renovation, refinance }: { id: "renovate_vs_sell" | "refinance"; isAlone: boolean; renovation: RenovateVsSellInputs; refinance: RefinanceInputs }) {
  const { edits, changeEdits } = useDecisionEdits();
  const changeRefinance = (change: Partial<RefinanceInputs>) => changeEdits((current) => ({ ...current, refinance: { ...current.refinance, ...change } }));
  const editRenovation = (key: keyof RenovateVsSellInputs) => (value: number) => changeEdits((current) => ({ ...current, renovation: { ...current.renovation, [key]: value } }));
  const editRefinance = (key: keyof RefinanceInputs) => (value: number) => changeRefinance({ [key]: value });
  const changeProject = (type: ProjectType) =>
    changeEdits((current) => {
      // A new project brings its own published cost and resale share.
      const { renovationCost: _cost, valueAdded: _value, ...rest } = current.renovation;
      return { ...current, projectType: type, renovation: rest };
    });
  if (id === "refinance") return <RefinanceFields inputs={refinance} edits={edits.refinance} edit={editRefinance} onRollCostsChange={(rollCostsIntoLoan) => changeRefinance({ rollCostsIntoLoan })} />;
  return <RenovationFields projectType={edits.projectType} onProjectChange={changeProject} inputs={renovation} edits={edits.renovation} edit={editRenovation} isAlone={isAlone} />;
}

const hasOwnFigures = (id: DecisionId): id is "renovate_vs_sell" | "refinance" => id === "renovate_vs_sell" || id === "refinance";

const DECISION_ORDER: readonly DecisionId[] = ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"];

/** All four side by side: a tile for each answer, the figures they share, and the chosen one in full. */
function AllDecisions({ decisions, onNavigate, onAsk }: { decisions: Decisions; onAsk: () => void } & Pick<PanelProps, "onNavigate">) {
  const [active, setActive] = useState<DecisionId>("rent_vs_buy");
  const notice = useStartingNotice("all");
  return (
    <>
      <EngineHeader
        className=""
        level="view"
        eyebrow={EYEBROW}
        title={ALL_TITLE}
        description="Pick a decision to see its answer in full."
        action={<TextAction onClick={onAsk} className="no-print">Just one decision</TextAction>}
      />
      <DecisionChooser decisions={decisions.byId} active={active} onSelect={setActive} />
      <StartingFigures notice={notice} />
      <SharedFigures onNavigate={onNavigate} isNeeded={notice !== null} />
      <div>
        {DECISION_ORDER.map((id) => {
          const { report, insight, keyFigures } = decisions.byId[id];
          return (
            <DecisionPanel key={id} id={id} active={active}>
              <DecisionReportCard report={report} insight={insight} keyFigures={keyFigures}>{hasOwnFigures(id) && <OwnFigures id={id} isAlone={false} renovation={decisions.renovation} refinance={decisions.refinance} />}</DecisionReportCard>
            </DecisionPanel>
          );
        })}
      </div>
    </>
  );
}

/** One decision on a page of its own: the question, its answer, and the figures behind it. */
function OneDecision({ id, decisions, onAsk, onShowAll }: { id: DecisionId; decisions: Decisions; onAsk: () => void; onShowAll: () => void }) {
  const isSampleHome = useIsSampleHome();
  const provenance = useInputProvenance();
  const { edits } = useDecisionEdits();
  const notice = useStartingNotice(id);
  const { essential, advanced, labels } = DECISION_FIGURES[id];
  const { report, insight, keyFigures }: Decision = decisions.byId[id];
  const sampleNote = restsOnOwnFigures(id, provenance, edits)
    ? "This answer uses your figures, and the sample home\u2019s for the rest."
    : "This answer uses a sample home. Choose Edit figures to put in your own.";
  return (
    <>
      <EngineHeader
        className=""
        level="view"
        eyebrow={EYEBROW}
        title={report.question}
        description={isSampleHome ? sampleNote : undefined}
        action={
          <div data-guide="decisions" className="no-print flex flex-wrap gap-2">
            <SecondaryButton onClick={onAsk}>Change question</SecondaryButton>
            <SecondaryButton onClick={onShowAll}>Explore all decisions</SecondaryButton>
          </div>
        }
      />
      <StartingFigures notice={notice} />
      <DecisionReportCard report={report} insight={insight} hasQuestion={false} keyFigures={keyFigures} isEditNeeded={notice !== null}>
        {hasOwnFigures(id) ? <OwnFigures id={id} isAlone renovation={decisions.renovation} refinance={decisions.refinance} /> : (
          <>
            <div className={FIELD_GRID}><SharedFields keys={essential} labels={labels} /></div>
            <AdvancedFields contents={ADVANCED_CONTENTS[id]}><SharedFields keys={advanced} labels={labels} /></AdvancedFields>
          </>
        )}
      </DecisionReportCard>
    </>
  );
}

function GuideQuestion({ tier, onChoose }: Pick<PanelProps, "tier"> & { onChoose: (choice: DecisionChoice) => void }) {
  const isSampleHome = useIsSampleHome();
  return (
    <>
      <EngineHeader
        className=""
        level="view"
        eyebrow={EYEBROW}
        title={GUIDE_QUESTION}
        description={isSampleHome ? "Pick one. You see the answer for a sample home first, then put in your own figures." : "Pick one. You see the answer, what it depends on, and the figures behind it."}
      />
      <GuideChoices tier={tier} onChoose={(option) => onChoose(option.choice)} />
    </>
  );
}

function DecisionEngine({ tier, onNavigate }: PanelProps) {
  const decisions = useDecisions();
  const { choice, choose, askAgain } = useDecisionChoice();
  const topRef = useRef<HTMLDivElement>(null);
  const shown = useRef(choice);
  // What a screen reader hears when the focus lands on the new page.
  const shownTitle = choice === null ? GUIDE_QUESTION : choice === "all" ? ALL_TITLE : decisions.byId[choice].report.question;

  // The button that changed the page went with the old one: the reader and the keyboard start at the top of the new one.
  useEffect(() => {
    if (shown.current === choice) return;
    shown.current = choice;
    topRef.current?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: "start" });
  }, [choice]);

  return (
    <div ref={topRef} tabIndex={-1} role="group" aria-label={shownTitle} className={`ws-anchor ${SPACE.block}`} style={{ outline: "none" }}>
      {choice === null && <GuideQuestion tier={tier} onChoose={choose} />}
      {choice === "all" && <AllDecisions decisions={decisions} onNavigate={onNavigate} onAsk={askAgain} />}
      {choice !== null && choice !== "all" && <OneDecision key={choice} id={choice} decisions={decisions} onAsk={askAgain} onShowAll={() => choose("all")} />}
    </div>
  );
}

/** Keyed on the open home, so another home starts at its own answer and not halfway through this one's. */
export default function CapitalDecisionEngine(props: PanelProps) {
  return <DecisionEngine key={useOpenProperty().id ?? "sample"} {...props} />;
}
