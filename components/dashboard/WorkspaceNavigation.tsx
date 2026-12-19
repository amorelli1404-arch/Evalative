"use client";

/**
 * components/dashboard/WorkspaceNavigation.tsx
 *
 * The workspace's navigation: the sidebar (wide screens), the section tabs
 * and view pills (narrow screens) and the suggested next step at the foot
 * of a view. Sections, views and their order come from lib/workspaceNav.ts
 * and lib/analysisPath.ts; nothing here names a section itself.
 */

import { VIEW_PATH, isStepEntryView, nextViewStep, stepOfView, viewPathPosition, visitedStepKeys } from "../../lib/analysisPath";
import { WORKSPACE_SECTIONS, type WorkspaceSection, type WorkspaceView } from "../../lib/workspaceNav";
import type { DashboardTier, TabKey } from "./PremiumDashboard";
import { StatusDot } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";

interface NavProps {
  activeSection: WorkspaceSection;
  activeView: TabKey;
  tier: DashboardTier;
  onSelect: (tab: TabKey) => void;
}

function MaxMark({ view, tier, color }: { view: WorkspaceView; tier: DashboardTier; color?: string }) {
  if (!view.maxOnly) return null;
  return (
    <span className="ml-1.5 text-[9px] uppercase" style={{ letterSpacing: "0.12em", color: color ?? (tier === "max" ? COLORS.gold : COLORS.inkFaint) }}>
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
                className="ws-nav-item w-full text-left px-3 py-2.5 text-[15px]"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.ink : COLORS.inkMuted, fontWeight: isActive ? 500 : 400, boxShadow: isActive ? `inset 2px 0 0 ${COLORS.gold}` : "none" }}
              >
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
                          className="ws-nav-item w-full text-left pl-3 pr-2 py-1.5 text-[13px] flex items-center justify-between gap-2"
                          style={{ fontFamily: FONT_FAMILY.body, color: isCurrent ? COLORS.ink : COLORS.inkMuted }}
                        >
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

/** Narrow screens: the five sections as a row of tabs. */
export function SectionTabs({ activeSection, onSelect }: Pick<NavProps, "activeSection" | "onSelect">) {
  return (
    <nav aria-label="Workspace sections" className="ws-scroll no-print -mx-1 overflow-x-auto">
      <ul className="flex gap-1 min-w-max">
        {WORKSPACE_SECTIONS.map((section) => {
          const isActive = section.key === activeSection.key;
          return (
            <li key={section.key}>
              <button
                type="button"
                onClick={() => onSelect(section.views[0].key)}
                aria-current={isActive ? "page" : undefined}
                className="relative px-3 py-3.5 text-sm whitespace-nowrap transition-colors"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.ink : COLORS.inkMuted, fontWeight: isActive ? 500 : 400 }}
              >
                {section.label}
                <span
                  aria-hidden="true"
                  className="absolute left-3 right-3 bottom-0"
                  style={{ height: 2, backgroundColor: COLORS.gold, transform: isActive ? "scaleX(1)" : "scaleX(0)", transformOrigin: "left", transition: "transform 250ms cubic-bezier(0.16,1,0.3,1)" }}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Narrow screens: the open section's views. */
export function ViewPills({ activeSection, activeView, tier, onSelect }: NavProps) {
  if (activeSection.views.length < 2) return null;
  return (
    <nav aria-label={`${activeSection.label} views`} className="ws-scroll no-print mb-10 -mx-1 overflow-x-auto lg:hidden">
      <ul className="flex gap-1 min-w-max px-1">
        {activeSection.views.map((view) => {
          const isActive = view.key === activeView;
          return (
            <li key={view.key}>
              <button
                type="button"
                onClick={() => onSelect(view.key)}
                aria-current={isActive ? "page" : undefined}
                className="px-3 py-2 text-xs whitespace-nowrap transition-colors"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  color: isActive ? COLORS.canvas : COLORS.inkMuted,
                  backgroundColor: isActive ? COLORS.ink : "transparent",
                  border: `1px solid ${isActive ? COLORS.ink : COLORS.hairline}`,
                }}
              >
                {view.label}
                <MaxMark view={view} tier={tier} color={isActive ? COLORS.canvas : undefined} />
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
          <span className="block text-[10.5px] uppercase mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em" }}>
            {activeView === "overview" ? "Start the analysis" : "Next"} · step {viewPathPosition(next.tab)} of {VIEW_PATH.length} · {next.label}
          </span>
          <span className="block" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.5rem, 1.2rem + 1vw, 2rem)", lineHeight: 1.1, color: COLORS.ink }}>{next.question}</span>
        </span>
        <span aria-hidden="true" className="ws-path-arrow text-2xl pb-1" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.gold }}>→</span>
      </button>
    </nav>
  );
}
