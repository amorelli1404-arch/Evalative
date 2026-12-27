"use client";

/**
 * components/dashboard/CapitalDecisionEngine.tsx
 *
 * Seller advice, opened from inside a listing: sell or rent out, and renovate or sell as-is, side
 * by side from one shared set of figures (lib/decisions.ts), with the chosen
 * one in full below. An address can open either on its own (`&decision=`).
 */

import { motion } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CLIENT_DECISIONS } from "../../lib/clientWording";
import type { SellerChoice } from "../../lib/viewUrl";
import { CLIENT_FIGURE_LABELS, DECISION_FIGURES } from "../../lib/decisionFigures";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, SecondaryButton, StatGrid, StatTile } from "./cards";
import DecisionReportCard from "./DecisionReportCard";
import ConsultationProperty from "./decisions/ConsultationProperty";
import DecisionResult from "./decisions/DecisionResult";
import EditFigures from "./decisions/EditFigures";
import OneDecision, { ADVANCED_CONTENTS, OwnFigures, hasOwnFigures } from "./decisions/OneDecision";
import { AdvancedFields, FIELD_GRID, SharedFields } from "./decisions/SharedFields";
import StartingFigures, { useStartingNotice } from "./decisions/StartingFigures";
import { useDecisionChoice } from "./decisions/useDecisionChoice";
import useDecisions, { type Decisions } from "./decisions/useDecisions";
import { MARKER_MOVE } from "./motion";
import type { PanelProps } from "./PremiumDashboard";
import { DataTag } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { EngineHeader, SourceNote, TextAction, formatCurrency } from "./ui";
import { useOpenProperty } from "./workspace/useOpenProperty";

type SellerDecision = Exclude<SellerChoice, "all">;

const SELLER_DECISIONS: readonly SellerDecision[] = ["sell_vs_rent", "renovate_vs_sell"];
const EYEBROW = "Seller advice";
const BOTH_TITLE = "Sell, rent out or renovate first?";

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

/** Both decisions as tiles: each shows its answer, and picking one opens it in full below. */
function DecisionChooser({ decisions, active, onSelect }: { decisions: Decisions["byId"]; active: SellerDecision; onSelect: (id: SellerDecision) => void }) {
  return (
    <div role="tablist" aria-label="Decisions" data-guide="decisions" onKeyDown={handleTabKeys} className="no-print grid gap-3 sm:grid-cols-2 md:gap-4">
      {SELLER_DECISIONS.map((id) => {
        const { report, keyFigures } = decisions[id];
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`decision-panel-${id}`}
            id={`decision-tab-${id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(id)}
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

/** One decision's panel; the closed one is hidden on screen but still prints. */
function DecisionPanel({ id, active, children }: { id: SellerDecision; active: SellerDecision; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`decision-panel-${id}`} aria-labelledby={`decision-tab-${id}`} className={id === active ? "ws-tabpanel" : "ws-tabpanel ws-tabpanel-closed"}>
      {children}
    </div>
  );
}

/** The figures both decisions read, with what owning costs a month beside them. */
function SharedFigures({ onNavigate, isNeeded }: Pick<PanelProps, "onNavigate"> & { isNeeded: boolean }) {
  const { capitalInputs } = useAssumptions();
  const { essential, advanced } = DECISION_FIGURES.sell_vs_rent;
  const labels = CLIENT_FIGURE_LABELS.sell_vs_rent;
  return (
    <EditFigures label="Edit the figures both answers share" headingLevel={3} isNeeded={isNeeded}>
      <div className="ws-panel grid gap-5 p-4 md:p-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8 min-w-0">
          <div className={FIELD_GRID}><SharedFields keys={essential} labels={labels} /></div>
          <AdvancedFields contents={ADVANCED_CONTENTS.sell_vs_rent}><SharedFields keys={advanced} labels={labels} /></AdvancedFields>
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

/** Both side by side: a tile for each answer, the figures they share, and the chosen one in full. */
function BothDecisions({ decisions, onNavigate }: { decisions: Decisions } & Pick<PanelProps, "onNavigate">) {
  const [active, setActive] = useState<SellerDecision>("sell_vs_rent");
  const notice = useStartingNotice("all");
  return (
    <>
      <EngineHeader className="" level="view" eyebrow={EYEBROW} title={BOTH_TITLE} description="Two answers for your client from one set of figures. Pick one to see it in full." />
      <ConsultationProperty onNavigate={onNavigate} hasClient />
      <DecisionChooser decisions={decisions.byId} active={active} onSelect={setActive} />
      <StartingFigures notice={notice} />
      <SharedFigures onNavigate={onNavigate} isNeeded={notice !== null} />
      <div>
        {SELLER_DECISIONS.map((id) => {
          const { report, insight, keyFigures } = decisions.byId[id];
          return (
            <DecisionPanel key={id} id={id} active={active}>
              <DecisionReportCard report={report} insight={insight} keyFigures={keyFigures}>
                {hasOwnFigures(id) && <OwnFigures isAlone={false} renovation={decisions.renovation} />}
              </DecisionReportCard>
            </DecisionPanel>
          );
        })}
      </div>
    </>
  );
}

function SellerAdvice({ onNavigate }: PanelProps) {
  const decisions = useDecisions();
  const { choice, choose } = useDecisionChoice();
  const topRef = useRef<HTMLDivElement>(null);
  const shown = useRef(choice);
  // What a screen reader hears when the focus lands on the new page.
  const shownTitle = choice === "all" ? BOTH_TITLE : CLIENT_DECISIONS[choice].question;

  // The button that changed the page went with the old one: the reader and the keyboard start at the top of the new one.
  useEffect(() => {
    if (shown.current === choice) return;
    shown.current = choice;
    topRef.current?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: "start" });
  }, [choice]);

  const wayBack = (
    <div data-guide="decisions" className="no-print">
      <SecondaryButton size="md" onClick={() => choose("all")}>See both answers</SecondaryButton>
    </div>
  );
  return (
    <div ref={topRef} tabIndex={-1} role="group" aria-label={shownTitle} className={`ws-anchor ${SPACE.block}`} style={{ outline: "none" }}>
      {choice === "all" ? <BothDecisions decisions={decisions} onNavigate={onNavigate} /> : (
        <OneDecision
          key={choice}
          id={choice}
          decisions={decisions}
          eyebrow={EYEBROW}
          action={wayBack}
          subject={<ConsultationProperty onNavigate={onNavigate} hasClient />}
        />
      )}
      <SourceNote>Estimates from the figures shown, not an appraisal. Not financial, tax or lending advice.</SourceNote>
    </div>
  );
}

/** Keyed on the open property, so another one starts at its own answer and not halfway through this one's. */
export default function CapitalDecisionEngine(props: PanelProps) {
  return <SellerAdvice key={useOpenProperty().id ?? "sample"} {...props} />;
}
