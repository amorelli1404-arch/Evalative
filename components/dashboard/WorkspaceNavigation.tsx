"use client";

/**
 * components/dashboard/WorkspaceNavigation.tsx
 *
 * The workspace's navigation outside the sidebar (workspace/Sidebar.tsx):
 * the bottom tab bar (narrow screens), the view pills (narrow screens and a
 * collapsed sidebar) and the suggested next step at the foot of a view. The
 * marker of the open section or view slides to its new place (in the tab bar a
 * CSS transform, in the pills a shared Framer Motion layoutId) instead of
 * jumping. Sections, views and their order come from lib/workspaceNav.ts and
 * lib/analysisPath.ts; nothing here names a section itself.
 */

import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { VIEW_PATH, nextViewStep, viewPathPosition } from "../../lib/analysisPath";
import { barSectionsFor, type WorkspaceSection, type WorkspaceView } from "../../lib/workspaceNav";
import type { DashboardTier, TabKey } from "./PremiumDashboard";
import { MARKER_MOVE } from "./motion";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { Icon } from "./workspace/icons";
import { useWorkspace } from "./workspace/WorkspaceProvider";

interface NavProps {
  activeSection: WorkspaceSection;
  activeView: TabKey;
  tier: DashboardTier;
  onSelect: (tab: TabKey) => void;
}

function MaxMark({ view, tier }: { view: WorkspaceView; tier: DashboardTier }) {
  if (!view.maxOnly) return null;
  return (
    <span className="ml-1.5 text-[14px]" style={{ color: tier === "max" ? COLORS.accent : COLORS.inkFaint }}>
      Max
    </span>
  );
}

/** Short labels for the bottom bar, where six items share a phone's width. */
const SHORT_LABEL: Record<WorkspaceSection["key"], string> = {
  home: "Home", clients: "Clients", overview: "Analysis", properties: "Properties", market: "Market", scenarios: "Scenarios", reports: "Reports",
};

/** Narrow screens: six sections as a bar fixed to the bottom of the screen, within reach of a thumb. */
export function BottomTabBar({ activeSection, onSelect }: Pick<NavProps, "activeSection" | "onSelect">) {
  const { prefs } = useWorkspace();
  const sections = barSectionsFor(prefs.role, activeSection.key);
  const activeIndex = sections.findIndex((section) => section.key === activeSection.key);
  return (
    <nav
      aria-label="Workspace sections"
      className="ws-bottom-bar no-print lg:hidden fixed inset-x-0 bottom-0 z-[1100]"
      // Solid: a blur behind it would be worked out again for every frame of a scroll.
      style={{ backgroundColor: COLORS.paper, borderTop: `1px solid ${COLORS.hairline}` }}
    >
      <ul data-guide="navigation" className="relative grid grid-cols-6 max-w-xl mx-auto">
        {/* One marker for all six, moved by CSS alone: it slides while the next section is being drawn. None while the open section has no place in the bar. */}
        <li aria-hidden="true" hidden={activeIndex < 0} className="ws-bottom-marker absolute left-0 top-0 pointer-events-none" style={{ width: `${100 / sections.length}%`, transform: `translateX(${Math.max(activeIndex, 0) * 100}%)` }}>
          <span className="block mx-auto" style={{ width: 28, height: 2, backgroundColor: COLORS.accent, borderRadius: 1 }} />
        </li>
        {sections.map((section) => {
          const isActive = section.key === activeSection.key;
          return (
            <li key={section.key}>
              <button
                type="button"
                onClick={() => onSelect(section.views[0].key)}
                aria-current={isActive ? "page" : undefined}
                className="ws-tab relative w-full flex flex-col items-center gap-1 pt-2.5 pb-2"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.accent : COLORS.inkMuted }}
              >
                <Icon name={section.key} size={22} strokeWidth={isActive ? 1.9 : 1.6} />
                <span className="text-[clamp(12px,3.6vw,14px)] tracking-[-0.01em] leading-none" style={{ fontWeight: isActive ? 600 : 500, color: isActive ? COLORS.ink : COLORS.inkMuted }}>{SHORT_LABEL[section.key]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Up to this many views wrap onto a second line on a phone, so none is cut off; longer rows scroll. */
const MOST_WRAPPED = 4;

/** The open section's views, wherever the sidebar does not list them. The open one is tinted like the sidebar's and bolder. */
export function ViewPills({ activeSection, activeView, tier, isSidebarCollapsed, onSelect }: NavProps & { isSidebarCollapsed: boolean }) {
  const stripRef = useRef<HTMLElement>(null);
  // On a phone the row is wider than the screen, so the open view is brought into it. Only the row scrolls, never the page.
  useEffect(() => {
    const strip = stripRef.current;
    const pill = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !pill) return;
    const offset = pill.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollLeft += offset - (strip.clientWidth - pill.offsetWidth) / 2;
  }, [activeView]);
  if (activeSection.views.length < 2) return null;
  return (
    <nav ref={stripRef} data-guide="views" aria-label={`${activeSection.label} views`} className={`ws-scroll no-print mb-5 -mx-1 overflow-x-auto ${isSidebarCollapsed ? "" : "lg:hidden"}`}>
      {/* The padding leaves room for the focus ring, which the scrolling strip would otherwise clip. */}
      <ul className={`flex gap-1.5 p-1.5 ${activeSection.views.length > MOST_WRAPPED ? "min-w-max" : "flex-wrap"}`}>
        {activeSection.views.map((view) => {
          const isActive = view.key === activeView;
          return (
            <li key={view.key}>
              <button
                type="button"
                onClick={() => onSelect(view.key)}
                aria-current={isActive ? "page" : undefined}
                className="ws-pill relative px-3 min-h-[44px] text-[14px] whitespace-nowrap"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? COLORS.ink : COLORS.inkMuted,
                  border: `1px solid ${isActive ? COLORS.accent : COLORS.hairline}`,
                  borderRadius: "var(--ws-radius)",
                }}
              >
                {/* The fill slides from the last open view to this one. */}
                {isActive && <motion.span layoutId="ws-pill-marker" layoutDependency={activeView} aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: COLORS.accentSoft, borderRadius: "calc(var(--ws-radius) - 1px)" }} transition={MARKER_MOVE} />}
                <span className="relative">
                  {view.label}
                  <MaxMark view={view} tier={tier} />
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
    <nav aria-label="Analysis path" className="no-print mt-8">
      <button type="button" onClick={() => onSelect(next.tab)} className="ws-panel ws-lift ws-path-next group flex w-full items-center justify-between gap-6 px-4 py-4 text-left md:px-6">
        <span className="min-w-0">
          <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            {activeView === "overview" ? "Start the analysis" : "Next"} · step {viewPathPosition(next.tab)} of {VIEW_PATH.length} · {next.label}
          </span>
          <span className="mt-0.5 block" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{next.question}</span>
        </span>
        <span aria-hidden="true" className="ws-path-arrow shrink-0" style={{ ...TYPE.sectionTitle, color: COLORS.accent }}>→</span>
      </button>
    </nav>
  );
}
