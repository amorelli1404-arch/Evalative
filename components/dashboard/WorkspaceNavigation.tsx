"use client";

/**
 * components/dashboard/WorkspaceNavigation.tsx
 *
 * The workspace's navigation: the sidebar (wide screens), the bottom tab
 * bar and view pills (narrow screens) and the suggested next step at the
 * foot of a view. The marker of the open section or view slides to its new
 * place (a shared Framer Motion layoutId) instead of jumping. Sections, views and their order come from lib/workspaceNav.ts
 * and lib/analysisPath.ts; nothing here names a section itself.
 */

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { VIEW_PATH, isStepEntryView, nextViewStep, stepOfView, viewPathPosition, visitedStepKeys } from "../../lib/analysisPath";
import { WORKSPACE_SECTIONS, type WorkspaceSection, type WorkspaceView } from "../../lib/workspaceNav";
import type { DashboardTier, TabKey } from "./PremiumDashboard";
import { StatusDot } from "./states";
import { SLIDE_SPRING } from "./motion";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";

/** The open item's accent bar on the sidebar's left edge; one per list, so it slides between items. */
function NavMarker({ id }: { id: string }) {
  return (
    <motion.span
      layoutId={id}
      aria-hidden="true"
      className="absolute left-0 top-1 bottom-1"
      style={{ width: 2, backgroundColor: COLORS.accent, borderRadius: 1 }}
      transition={SLIDE_SPRING}
    />
  );
}

interface NavProps {
  activeSection: WorkspaceSection;
  activeView: TabKey;
  tier: DashboardTier;
  onSelect: (tab: TabKey) => void;
}

function MaxMark({ view, tier, color }: { view: WorkspaceView; tier: DashboardTier; color?: string }) {
  if (!view.maxOnly) return null;
  return (
    <span className="ml-1.5 text-[11px] uppercase" style={{ letterSpacing: "0.08em", color: color ?? (tier === "max" ? COLORS.accent : COLORS.inkFaint) }}>
      Max
    </span>
  );
}

/** Wide screens: the five sections, with the open one's views listed under it. */
export function SideNav({ activeSection, activeView, tier, visitedViews, onSelect }: NavProps & { visitedViews: readonly string[] }) {
  const openedSteps = visitedStepKeys(visitedViews);
  const isOpened = (key: string) => {
    const step = isStepEntryView(key) ? stepOfView(key) : null;
    return step !== null && openedSteps.includes(step.stepKey);
  };
  return (
    <nav aria-label="Workspace sections">
      <ul className="flex flex-col gap-1">
        {WORKSPACE_SECTIONS.map((section) => {
          const isActive = section.key === activeSection.key;
          const hasViews = section.views.length > 1;
          return (
            <li key={section.key}>
              <button
                type="button"
                onClick={() => onSelect(section.views[0].key)}
                aria-current={isActive && !hasViews ? "page" : undefined}
                aria-expanded={hasViews ? isActive : undefined}
                className="ws-nav-item relative w-full text-left px-3 py-2.5 text-[15px]"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.ink : COLORS.inkMuted, fontWeight: isActive ? 600 : 400, borderRadius: "var(--ws-radius)", backgroundColor: isActive ? COLORS.hover : undefined }}
              >
                {isActive && <NavMarker id="ws-section-marker" />}
                {section.label}
              </button>
              {isActive && hasViews && (
                <ul className="ws-enter mt-1 mb-3 ml-3" style={{ borderLeft: `1px solid ${COLORS.hairline}` }}>
                  {section.views.map((view) => {
                    const isCurrent = view.key === activeView;
                    return (
                      <li key={view.key}>
                        <button
                          type="button"
                          onClick={() => onSelect(view.key)}
                          aria-current={isCurrent ? "page" : undefined}
                          className="ws-nav-item relative w-full text-left pl-3 pr-2 py-1.5 text-[13px] flex items-center justify-between gap-2"
                          style={{ fontFamily: FONT_FAMILY.body, color: isCurrent ? COLORS.ink : COLORS.inkMuted, fontWeight: isCurrent ? 600 : 400, marginLeft: -1 }}
                        >
                          {isCurrent && <NavMarker id="ws-view-marker" />}
                          <span>{view.label}<MaxMark view={view} tier={tier} /></span>
                          {isOpened(view.key) && (
                            <>
                              <StatusDot color={COLORS.moss} size={5} />
                              <span className="sr-only"> (opened)</span>
                            </>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const ICON_PATHS: Record<WorkspaceSection["key"], ReactNode> = {
  home: <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  overview: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  properties: <><rect x="3.5" y="4" width="7" height="7" rx="1" /><rect x="13.5" y="4" width="7" height="7" rx="1" /><rect x="3.5" y="14" width="7" height="6" rx="1" /><rect x="13.5" y="14" width="7" height="6" rx="1" /></>,
  market: <path d="M3.5 19.5h17M5 15l4.5-4.5 3.5 3.5L19.5 7" />,
  scenarios: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 4.5v5M10 14.5v5" />,
  reports: <><path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z" /><path d="M14.5 3.5V7H18M9.5 12.5h5M9.5 16h5" /></>,
};

/** Short labels for the bottom bar, where six items share a phone's width. */
const SHORT_LABEL: Record<WorkspaceSection["key"], string> = {
  home: "Home", overview: "Analysis", properties: "Properties", market: "Market", scenarios: "Scenarios", reports: "Reports",
};

/** Narrow screens: the six sections as a bar fixed to the bottom of the screen, within reach of a thumb. */
export function BottomTabBar({ activeSection, onSelect }: Pick<NavProps, "activeSection" | "onSelect">) {
  return (
    <nav
      aria-label="Workspace sections"
      className="ws-bottom-bar no-print lg:hidden fixed inset-x-0 bottom-0 z-[1100]"
      style={{ backgroundColor: "rgba(10, 14, 20, 0.92)", borderTop: `1px solid ${COLORS.hairline}`, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
    >
      <ul className="grid grid-cols-6 max-w-xl mx-auto">
        {WORKSPACE_SECTIONS.map((section) => {
          const isActive = section.key === activeSection.key;
          return (
            <li key={section.key}>
              <motion.button
                type="button"
                onClick={() => onSelect(section.views[0].key)}
                aria-current={isActive ? "page" : undefined}
                aria-label={section.label}
                whileTap={{ scale: 0.92 }}
                className="ws-tab relative w-full flex flex-col items-center gap-1 pt-2.5 pb-2"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.accent : COLORS.inkMuted }}
              >
                {isActive && (
                  <motion.span layoutId="ws-bottom-marker" aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2" style={{ width: 28, height: 2, backgroundColor: COLORS.accent, borderRadius: 1 }} transition={SLIDE_SPRING} />
                )}
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isActive ? 1.9 : 1.6} strokeLinecap="round" strokeLinejoin="round">
                  {ICON_PATHS[section.key]}
                </svg>
                <span className="text-[10.5px] leading-none" style={{ fontWeight: isActive ? 600 : 500, color: isActive ? COLORS.ink : COLORS.inkMuted }}>{SHORT_LABEL[section.key]}</span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Narrow screens: the open section's views. The open one is filled and bolder. */
export function ViewPills({ activeSection, activeView, tier, onSelect }: NavProps) {
  if (activeSection.views.length < 2) return null;
  return (
    <nav aria-label={`${activeSection.label} views`} className="ws-scroll no-print mb-9 -mx-1 overflow-x-auto lg:hidden">
      {/* The padding leaves room for the focus ring, which the scrolling strip would otherwise clip. */}
      <ul className="flex gap-1.5 min-w-max p-1.5">
        {activeSection.views.map((view) => {
          const isActive = view.key === activeView;
          return (
            <li key={view.key}>
              <button
                type="button"
                onClick={() => onSelect(view.key)}
                aria-current={isActive ? "page" : undefined}
                className="ws-pill relative px-3 py-2 text-xs whitespace-nowrap"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? COLORS.canvas : COLORS.inkMuted,
                  border: `1px solid ${isActive ? COLORS.ink : COLORS.hairline}`,
                  borderRadius: "var(--ws-radius)",
                }}
              >
                {/* The fill slides from the last open view to this one. */}
                {isActive && <motion.span layoutId="ws-pill-marker" aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: COLORS.ink, borderRadius: 3 }} transition={SLIDE_SPRING} />}
                <span className="relative">
                  {view.label}
                  <MaxMark view={view} tier={tier} color={isActive ? COLORS.canvas : undefined} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The suggested next step, at the foot of every view on the analysis path. */
export function PathFooter({ activeView, onSelect }: Pick<NavProps, "activeView" | "onSelect">) {
  const next = nextViewStep(activeView);
  if (!next) return null;
  return (
    <nav aria-label="Analysis path" className="no-print mt-20 pt-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <button type="button" onClick={() => onSelect(next.tab)} className="ws-path-next group w-full text-left flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <span>
          <span className="block text-[11px] uppercase mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
            {activeView === "overview" ? "Start the analysis" : "Next"} · step {viewPathPosition(next.tab)} of {VIEW_PATH.length} · {next.label}
          </span>
          <span className="block" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{next.question}</span>
        </span>
        <span aria-hidden="true" className="ws-path-arrow text-2xl pb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.accent }}>→</span>
      </button>
    </nav>
  );
}
