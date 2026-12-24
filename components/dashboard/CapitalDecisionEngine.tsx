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
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ALL_DECISION_FIGURES, DECISION_FIGURES } from "../../lib/decisionFigures";
import { refinanceKeyFigures, renovationKeyFigures, rentVsBuyKeyFigures, sellVsRentKeyFigures, type KeyFigure, type KindOfOrigin } from "../../lib/decisionKeyFigures";
import { GUIDE_QUESTION } from "../../lib/decisionGuide";
import { refinanceInsight, renovateVsSellInsight, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "../../lib/decisionInsight";
import {
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  refinanceInputsWith,
  renovateVsSellInputsFrom,
  type DecisionId,
  type DecisionReport,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "../../lib/decisions";
import { NATIONAL_ROI_BY_PROJECT, type ProjectType } from "../../lib/premiumTypes";
import { refinanceFigureKind, renovationFigureKind, restsOnOwnFigures, startingKind } from "../../lib/ownFigures";
import type { DecisionChoice } from "../../lib/viewUrl";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, SecondaryButton, StatGrid, StatTile } from "./cards";
import DecisionReportCard from "./DecisionReportCard";
import { useDecisionEdits } from "./decisions/DecisionEditsProvider";
import EditFigures from "./decisions/EditFigures";
import GuideChoices from "./decisions/GuideChoices";
import { RefinanceFields, RenovationFields } from "./decisions/OwnFields";
import { AdvancedFields, FIELD_GRID, SharedFields } from "./decisions/SharedFields";
import StartingFigures, { useStartingNotice } from "./decisions/StartingFigures";
import { useDecisionChoice } from "./decisions/useDecisionChoice";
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
function DecisionChooser({ reports, active, onSelect }: { reports: DecisionReport[]; active: DecisionId; onSelect: (id: DecisionId) => void }) {
  return (
    <div role="tablist" aria-label="Decisions" data-guide="decisions" onKeyDown={handleTabKeys} className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {reports.map((report) => {
        const isActive = report.id === active;
        const answer = report.status === "ok" ? report.recommendation : "Needs more information";
        const detail = report.status === "ok" ? `${formatCurrency(report.advantage)} ahead ${report.horizon}` : `${report.missing.length} figure${report.missing.length === 1 ? "" : "s"} missing`;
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
            <span className="relative flex flex-col gap-1">
              <span style={{ ...TYPE.fieldLabel, color: isActive ? COLORS.accent : COLORS.inkMuted }}>{report.title}</span>
              <span style={{ ...TYPE.subTitle, color: report.status === "ok" ? COLORS.ink : COLORS.ochre }}>{answer}</span>
              <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>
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

const DEFAULT_MONTHS_OF_WORK = 3;
const EYEBROW = "Compare your options";
const ALL_TITLE = "Four decisions, one set of numbers";

/** What waits in the fold of the shared figures. The renovation and the refinance name their own (OwnFields.tsx). */
const ADVANCED_CONTENTS: Record<DecisionId | "all", string> = {
  rent_vs_buy: "taxes, insurance, fees",
  sell_vs_rent: "taxes, insurance, empty months",
  renovate_vs_sell: "selling costs",
  refinance: "loan terms",
  all: "taxes, insurance, fees, empty months",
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

interface Decision {
  report: DecisionReport;
  insight: DecisionInsight | null;
  /** The ones it rests on, the period first. */
  keyFigures: readonly KeyFigure[];
  /** The figures only this decision needs. `isAlone` adds the shared ones it reads. */
  ownFields?: (isAlone: boolean) => ReactNode;
}

/** An insight explains an answer, so there is none until there is one. */
const withInsight = <Inputs,>(report: DecisionReport, insightOf: (inputs: Inputs) => DecisionInsight, inputs: Inputs): Pick<Decision, "report" | "insight"> => ({
  report,
  insight: report.status === "ok" ? insightOf(inputs) : null,
});

/**
 * Renovation and refinance need figures the shared assumptions do not hold;
 * those start from the shared home, loan and published project costs, and
 * only what the user actually changes is kept, so they keep following the
 * shared figures everywhere else.
 */
function useDecisions(): Record<DecisionId, Decision> {
  const { assumptions, financing } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  const { edits, changeEdits } = useDecisionEdits();
  const { projectType, renovation: renovationEdits, refinance: refinanceEdits } = edits;

  const renovation = useMemo(
    () => ({ ...renovateVsSellInputsFrom(assumptions, projectType, DEFAULT_MONTHS_OF_WORK), ...renovationEdits }),
    [assumptions, projectType, renovationEdits],
  );
  const refinance = useMemo(() => refinanceInputsWith(refinanceInputsFrom(assumptions), refinanceEdits), [assumptions, refinanceEdits]);

  const rentVsBuy = useMemo(() => withInsight(decideRentVsBuy(assumptions), rentVsBuyInsight, assumptions), [assumptions]);
  const sellVsRent = useMemo(() => withInsight(decideSellVsRent(assumptions), sellVsRentInsight, assumptions), [assumptions]);
  const renovateVsSell = useMemo(() => withInsight(decideRenovateVsSell(renovation), renovateVsSellInsight, renovation), [renovation]);
  const refinanced = useMemo(() => withInsight(decideRefinance(refinance), refinanceInsight, refinance), [refinance]);

  const changeRefinance = (change: Partial<RefinanceInputs>) => changeEdits((current) => ({ ...current, refinance: { ...current.refinance, ...change } }));
  const editRenovation = (key: keyof RenovateVsSellInputs) => (value: number) => changeEdits((current) => ({ ...current, renovation: { ...current.renovation, [key]: value } }));
  const editRefinance = (key: keyof RefinanceInputs) => (value: number) => changeRefinance({ [key]: value });
  const changeProject = (type: ProjectType) =>
    changeEdits((current) => {
      // A new project brings its own published cost and resale share.
      const { renovationCost: _cost, valueAdded: _value, ...rest } = current.renovation;
      return { ...current, projectType: type, renovation: rest };
    });

  const monthly = { mortgagePayment: financing.monthlyMortgagePayment, ownCost: financing.totalMonthlyCost };
  const kindOf: KindOfOrigin = (origin) => startingKind(origin, provenance, isSampleHome);
  return {
    rent_vs_buy: { ...rentVsBuy, keyFigures: rentVsBuyKeyFigures(assumptions, monthly, kindOf) },
    sell_vs_rent: { ...sellVsRent, keyFigures: sellVsRentKeyFigures(assumptions, monthly, kindOf) },
    renovate_vs_sell: {
      ...renovateVsSell,
      keyFigures: renovationKeyFigures(renovation, NATIONAL_ROI_BY_PROJECT[projectType].label, kindOf({ copyOf: "homeValue" }), (field) => renovationFigureKind(field, renovationEdits, provenance, isSampleHome)),
      ownFields: (isAlone) => <RenovationFields projectType={projectType} onProjectChange={changeProject} inputs={renovation} edits={renovationEdits} edit={editRenovation} isAlone={isAlone} />,
    },
    refinance: {
      ...refinanced,
      keyFigures: refinanceKeyFigures(refinance, (field) => refinanceFigureKind(field, refinanceEdits, provenance, isSampleHome)),
      ownFields: () => <RefinanceFields inputs={refinance} edits={refinanceEdits} edit={editRefinance} onRollCostsChange={(rollCostsIntoLoan) => changeRefinance({ rollCostsIntoLoan })} />,
    },
  };
}

const DECISION_ORDER: readonly DecisionId[] = ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"];

/** All four side by side: a tile for each answer, the figures they share, and the chosen one in full. */
function AllDecisions({ decisions, onNavigate, onAsk }: { decisions: Record<DecisionId, Decision>; onAsk: () => void } & Pick<PanelProps, "onNavigate">) {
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
      <DecisionChooser reports={DECISION_ORDER.map((id) => decisions[id].report)} active={active} onSelect={setActive} />
      <StartingFigures notice={notice} />
      <SharedFigures onNavigate={onNavigate} isNeeded={notice !== null} />
      <div>
        {DECISION_ORDER.map((id) => {
          const { report, insight, keyFigures, ownFields } = decisions[id];
          return (
            <DecisionPanel key={id} id={id} active={active}>
              <DecisionReportCard report={report} insight={insight} keyFigures={keyFigures}>{ownFields?.(false)}</DecisionReportCard>
            </DecisionPanel>
          );
        })}
      </div>
    </>
  );
}

/** One decision on a page of its own: the question, its answer, and the figures behind it. */
function OneDecision({ id, decision, onAsk, onShowAll }: { id: DecisionId; decision: Decision; onAsk: () => void; onShowAll: () => void }) {
  const isSampleHome = useIsSampleHome();
  const provenance = useInputProvenance();
  const { edits } = useDecisionEdits();
  const notice = useStartingNotice(id);
  const { essential, advanced, labels } = DECISION_FIGURES[id];
  const { report, insight, keyFigures, ownFields } = decision;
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
        {ownFields?.(true) ?? (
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
  const shownTitle = choice === null ? GUIDE_QUESTION : choice === "all" ? ALL_TITLE : decisions[choice].report.question;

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
      {choice !== null && choice !== "all" && <OneDecision key={choice} id={choice} decision={decisions[choice]} onAsk={askAgain} onShowAll={() => choose("all")} />}
    </div>
  );
}

/** Keyed on the open home, so another home starts at its own answer and not halfway through this one's. */
export default function CapitalDecisionEngine(props: PanelProps) {
  return <DecisionEngine key={useOpenProperty().id ?? "sample"} {...props} />;
}
