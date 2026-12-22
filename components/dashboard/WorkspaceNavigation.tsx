"use client";

/**
 * components/dashboard/WorkspaceNavigation.tsx
 *
 * The workspace's navigation outside the sidebar (workspace/Sidebar.tsx):
 * the bottom tab bar (narrow screens), the view pills (narrow screens and a
 * collapsed sidebar) and the suggested next step at the foot of a view. The marker of the open section or view slides to its new
 * place (a shared Framer Motion layoutId) instead of jumping. Sections, views and their order come from lib/workspaceNav.ts
 * and lib/analysisPath.ts; nothing here names a section itself.
 */

import { motion } from "framer-motion";
import { VIEW_PATH, nextViewStep, viewPathPosition } from "../../lib/analysisPath";
import { WORKSPACE_SECTIONS, type WorkspaceSection, type WorkspaceView } from "../../lib/workspaceNav";
import type { DashboardTier, TabKey } from "./PremiumDashboard";
import { SLIDE_SPRING } from "./motion";
import { COLORS, FONT_FAMILY, TYPE, alpha } from "./theme";
import { Icon } from "./workspace/icons";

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
      style={{ backgroundColor: alpha(COLORS.paper, 0.96), borderTop: `1px solid ${COLORS.hairline}`, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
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
                <Icon name={section.key} size={22} strokeWidth={isActive ? 1.9 : 1.6} />
                <span className="text-[10.5px] leading-none" style={{ fontWeight: isActive ? 600 : 500, color: isActive ? COLORS.ink : COLORS.inkMuted }}>{SHORT_LABEL[section.key]}</span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The open section's views, wherever the sidebar does not list them. The open one is filled and bolder. */
export function ViewPills({ activeSection, activeView, tier, isSidebarCollapsed, onSelect }: NavProps & { isSidebarCollapsed: boolean }) {
  if (activeSection.views.length < 2) return null;
  return (
    <nav aria-label={`${activeSection.label} views`} className={`ws-scroll no-print mb-9 -mx-1 overflow-x-auto ${isSidebarCollapsed ? "" : "lg:hidden"}`}>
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
                {isActive && <motion.span layoutId="ws-pill-marker" aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: COLORS.ink, borderRadius: "calc(var(--ws-radius) - 1px)" }} transition={SLIDE_SPRING} />}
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
