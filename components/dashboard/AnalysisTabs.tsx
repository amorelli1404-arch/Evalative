"use client";

/**
 * components/dashboard/AnalysisTabs.tsx
 *
 * The property analysis page in four parts (verdict and risk, valuation,
 * money, next steps) under one sticky bar. Once the property header has
 * scrolled away, the bar also carries the figures the decision rests on, so
 * they stay in sight while reading the detail.
 *
 * Every part stays in the page: the closed ones are hidden on screen only,
 * so printing the analysis still prints all of it.
 */

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { formatPercent } from "../../lib/chartScale";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { RATING_COPY } from "./InvestmentAssessmentPanel";
import { DURATION_MS } from "../../lib/motion";
import { EASE_EDITORIAL, MARKER_MOVE, seconds } from "./motion";
import { COLORS, TYPE } from "./theme";
import { formatCurrency, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

export type AnalysisTabKey = "verdict" | "valuation" | "money" | "next";

export interface AnalysisTab {
  key: AnalysisTabKey;
  label: string;
  content: ReactNode;
}

function KeyFigure({ label, value, color, className = "flex" }: { label: string; value: string; color?: string; className?: string }) {
  return (
    <span className={`${className} flex-col items-end leading-tight`}>
      <span style={{ ...TYPE.fieldLabel, fontSize: "14px", color: COLORS.inkFaint }}>{label}</span>
      <span style={{ ...TYPE.figure, fontSize: "16px", fontWeight: 600, color: color ?? COLORS.ink }}>{value}</span>
    </span>
  );
}

/** The decision in five figures, shown in the bar once the header is out of view. The two prices need a wide screen. */
function BarFigures({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { evidence, assessment, yields, baseCase } = metrics;
  const rating = RATING_COPY[assessment.rating];
  const cash = baseCase.monthlyCashFlow;
  return (
    <span className="hidden md:flex items-center gap-6">
      <KeyFigure label="As a rental" value={evidence.isStartingPrice ? "—" : rating.label} color={evidence.isStartingPrice ? undefined : rating.color} />
      <KeyFigure className="hidden xl:flex" label="Value" value={evidence.estimatedValue === null ? "—" : formatCurrency(roundEstimate(evidence.estimatedValue))} />
      <KeyFigure className="hidden xl:flex" label="Price" value={evidence.isStartingPrice ? "—" : formatCurrency(assumptions.homeValue)} />
      <KeyFigure label="Cash / mo" value={formatSignedCurrency(cash)} color={cash < 0 ? COLORS.clay : COLORS.moss} />
      <KeyFigure label="Yield" value={formatPercent(yields.grossYieldPercent)} />
    </span>
  );
}

export default function AnalysisTabs({
  tabs, active, onSelect, metrics, watchRef,
}: {
  tabs: AnalysisTab[];
  active: AnalysisTabKey;
  onSelect: (key: AnalysisTabKey) => void;
  metrics: WorkspaceMetrics;
  /** The element whose leaving the screen brings the figures into the bar (the property header). */
  watchRef: React.RefObject<HTMLElement | null>;
}) {
  const [isHeaderGone, setIsHeaderGone] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const target = watchRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setIsHeaderGone(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [watchRef]);

  // Arrow keys, Home and End move between tabs, as a tab list should.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.key === active);
    const next =
      event.key === "ArrowRight" ? (index + 1) % tabs.length
        : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home" ? 0
            : event.key === "End" ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    onSelect(tabs[next].key);
    tabRefs.current[tabs[next].key]?.focus();
  };

  return (
    <div>
      <div
        className="ws-analysis-bar no-print sticky z-[50] -mx-4 md:-mx-6 lg:mx-0 px-4 md:px-6 lg:px-0 flex items-center justify-between gap-6"
        style={{ top: "var(--ws-header-h)", backgroundColor: COLORS.canvas, borderBottom: `1px solid ${COLORS.hairline}` }}
      >
        <div role="tablist" aria-label="Parts of the analysis" onKeyDown={onKeyDown} className="ws-scroll flex md:gap-1 overflow-x-auto -mx-3">
          {tabs.map((tab) => {
            const isActive = tab.key === active;
            return (
              <button
                key={tab.key}
                ref={(node) => { tabRefs.current[tab.key] = node; }}
                type="button"
                role="tab"
                id={`analysis-tab-${tab.key}`}
                aria-selected={isActive}
                aria-controls={`analysis-panel-${tab.key}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => onSelect(tab.key)}
                className="ws-tab relative px-3 h-12 whitespace-nowrap"
                style={{ ...TYPE.body, fontWeight: isActive ? 600 : 500, color: isActive ? COLORS.ink : COLORS.inkMuted }}
              >
                {tab.label}
                {isActive && <motion.span layoutId="ws-analysis-tab" layoutDependency={active} aria-hidden="true" className="absolute left-3 right-3 bottom-0" style={{ height: 2, backgroundColor: COLORS.accent }} transition={MARKER_MOVE} />}
              </button>
            );
          })}
        </div>
        <AnimatePresence>
          {isHeaderGone && (
            <motion.div key="figures" className="hidden md:block" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: seconds(DURATION_MS.base), ease: EASE_EDITORIAL }}>
              <BarFigures metrics={metrics} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <div
            key={tab.key}
            role="tabpanel"
            id={`analysis-panel-${tab.key}`}
            aria-labelledby={`analysis-tab-${tab.key}`}
            tabIndex={0}
            className={isActive ? "ws-tabpanel pt-5" : "ws-tabpanel ws-tabpanel-closed pt-5"}
            style={{ outline: "none" }}
          >
            {/* The same element open or closed, so nothing typed in a part is lost by leaving it. */}
            <div className="ws-tabpanel-body">{tab.content}</div>
          </div>
        );
      })}
    </div>
  );
}
