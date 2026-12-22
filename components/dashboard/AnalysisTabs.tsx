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
import { EASE_EDITORIAL, SLIDE_SPRING } from "./motion";
import { COLORS, TYPE, alpha } from "./theme";
import { formatCurrency, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

export type AnalysisTabKey = "verdict" | "valuation" | "money" | "next";

export interface AnalysisTab {
  key: AnalysisTabKey;
  label: string;
  content: ReactNode;
}

function KeyFigure({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <span className="flex flex-col items-end leading-tight">
      <span style={{ ...TYPE.fieldLabel, fontSize: "10px", color: COLORS.inkFaint }}>{label}</span>
      <span style={{ ...TYPE.figure, fontSize: "14px", fontWeight: 600, color: color ?? COLORS.ink }}>{value}</span>
    </span>
  );
}

/** The decision in five figures, shown in the bar once the header is out of view. */
function BarFigures({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { evidence, assessment, yields, baseCase } = metrics;
  const rating = RATING_COPY[assessment.rating];
  const cash = baseCase.monthlyCashFlow;
  return (
    <span className="hidden md:flex items-center gap-6">
      <KeyFigure label="Value" value={evidence.estimatedValue === null ? "—" : formatCurrency(roundEstimate(evidence.estimatedValue))} />
      <KeyFigure label="Price" value={evidence.isStartingPrice ? "—" : formatCurrency(assumptions.homeValue)} />
      <KeyFigure label="Yield" value={formatPercent(yields.grossYieldPercent)} />
      <KeyFigure label="Cash / mo" value={formatSignedCurrency(cash)} color={cash < 0 ? COLORS.clay : COLORS.moss} />
      <KeyFigure label="Verdict" value={evidence.isStartingPrice ? "—" : rating.label} color={evidence.isStartingPrice ? undefined : rating.color} />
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
  watchRef: React.RefObject<HTMLElement>;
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
        style={{ top: "var(--ws-header-h)", backgroundColor: alpha(COLORS.canvas, 0.94), backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", borderBottom: `1px solid ${COLORS.hairline}` }}
      >
        <div role="tablist" aria-label="Parts of the analysis" onKeyDown={onKeyDown} className="ws-scroll flex gap-1 overflow-x-auto -mx-1">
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
                className="ws-tab relative px-3 py-4 text-sm whitespace-nowrap"
                style={{ ...TYPE.body, fontWeight: isActive ? 600 : 500, color: isActive ? COLORS.ink : COLORS.inkMuted }}
              >
                {tab.label}
                {isActive && <motion.span layoutId="ws-analysis-tab" aria-hidden="true" className="absolute left-3 right-3 bottom-0" style={{ height: 2, backgroundColor: COLORS.accent }} transition={SLIDE_SPRING} />}
              </button>
            );
          })}
        </div>
        <AnimatePresence>
          {isHeaderGone && (
            <motion.div key="figures" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: EASE_EDITORIAL }}>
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
            className={isActive ? "ws-tabpanel pt-12 lg:pt-16" : "ws-tabpanel ws-tabpanel-closed pt-12 lg:pt-16"}
            style={{ outline: "none" }}
          >
            {isActive ? (
              <motion.div key={tab.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }} transition={{ duration: 0.3, ease: EASE_EDITORIAL }}>
                {tab.content}
              </motion.div>
            ) : (
              tab.content
            )}
          </div>
        );
      })}
    </div>
  );
}
