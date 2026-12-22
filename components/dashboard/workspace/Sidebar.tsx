"use client";

/**
 * components/dashboard/workspace/Sidebar.tsx
 *
 * The workspace's sidebar on wide screens: whose workspace it is, the open
 * property (which is also the switcher), search, pinned tools and saved
 * views, then the sections with the open one's views under it. Collapsed, it is a rail of icons and
 * the views move to the strip above the content. It is set back from the
 * content: only the open item is in full ink.
 */

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { isStepEntryView, stepOfView, visitedStepKeys } from "../../../lib/analysisPath";
import { workspaceTitle } from "../../../lib/profile";
import { isSameQuery } from "../../../lib/propertyQuery";
import { MAX_PINNED, togglePinned } from "../../../lib/workspacePrefs";
import { WORKSPACE_SECTIONS, viewOf, type WorkspaceSection } from "../../../lib/workspaceNav";
import type { DashboardTier, TabKey } from "../PremiumDashboard";
import { SLIDE_SPRING } from "../motion";
import Avatar from "../personal/Avatar";
import { StatusDot } from "../states";
import { COLORS, TYPE } from "../theme";
import { Icon, type IconName } from "./icons";
import { useProfile } from "./ProfileProvider";
import { useWorkspace } from "./WorkspaceProvider";

export interface OpenPropertyLabel {
  label: string;
  state: string;
  dot: string;
}

interface SidebarProps {
  activeSection: WorkspaceSection;
  activeView: TabKey;
  tier: DashboardTier;
  visitedViews: readonly string[];
  openProperty: OpenPropertyLabel;
  badge: ReactNode;
  onSelect: (tab: TabKey) => void;
  onPrint: () => void;
}

function Marker() {
  return <motion.span layoutId="ws-view-marker" aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5" style={{ width: 2, backgroundColor: COLORS.accent, borderRadius: 1 }} transition={SLIDE_SPRING} />;
}

interface RowProps {
  icon?: IconName;
  label: string;
  isCurrent?: boolean;
  isStrong?: boolean;
  isCollapsed?: boolean;
  isExpanded?: boolean;
  hasMarker?: boolean;
  trailing?: ReactNode;
  onClick: () => void;
}

function Row({ icon, label, isCurrent = false, isStrong = false, isCollapsed = false, isExpanded, hasMarker = false, trailing, onClick }: RowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={isCollapsed ? label : undefined}
      aria-label={isCollapsed ? label : undefined}
      aria-current={isCurrent ? "page" : undefined}
      aria-expanded={isExpanded}
      className={`ws-nav-item relative w-full min-w-0 flex items-center gap-2.5 text-left text-[13px] ${isCollapsed ? "justify-center h-10" : icon ? "px-2.5 h-9" : "pl-[38px] pr-2 h-8"}`}
      style={{ fontFamily: TYPE.body.fontFamily, borderRadius: "var(--ws-radius)", color: isStrong ? COLORS.ink : COLORS.inkMuted, fontWeight: isStrong ? 550 : 450, backgroundColor: isStrong && (isCurrent || isCollapsed) ? COLORS.raised : undefined }}
    >
      {hasMarker && <Marker />}
      {icon && <Icon name={icon} size={17} />}
      {!isCollapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!isCollapsed && trailing}
    </button>
  );
}

function PinButton({ view, label }: { view: TabKey; label: string }) {
  const { prefs, updatePrefs } = useWorkspace();
  const isPinned = prefs.pinned.includes(view);
  const isFull = !isPinned && prefs.pinned.length >= MAX_PINNED;
  return (
    <button
      type="button"
      aria-pressed={isPinned}
      aria-label={`Pin ${label}`}
      title={isFull ? `You can pin ${MAX_PINNED} tools` : isPinned ? "Unpin" : "Pin to the top"}
      disabled={isFull}
      onClick={() => updatePrefs((current) => ({ ...current, pinned: togglePinned(current.pinned, view) }))}
      className="ws-pin absolute right-1 top-1 h-6 w-6 flex items-center justify-center"
      style={{ color: isPinned ? COLORS.accent : COLORS.inkFaint, borderRadius: "var(--ws-radius)" }}
    >
      <Icon name="pin" size={13} />
    </button>
  );
}

function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="px-2.5 mb-1" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>{children}</p>;
}

/** Pinned tools and saved property views: the user's own shortcuts. */
function Shortcuts({ activeView, onSelect }: Pick<SidebarProps, "activeView" | "onSelect">) {
  const { prefs, updatePrefs } = useWorkspace();
  if (prefs.pinned.length === 0 && prefs.savedViews.length === 0) return null;
  return (
    <div className="mb-5">
      {prefs.pinned.length > 0 && (
        <>
          <GroupLabel>Pinned</GroupLabel>
          <ul className="mb-3">
            {prefs.pinned.map((key) => {
              const view = viewOf(key);
              return view && <li key={key}><Row icon="pin" label={view.label} isStrong={view.key === activeView} onClick={() => onSelect(view.key)} /></li>;
            })}
          </ul>
        </>
      )}
      {prefs.savedViews.length > 0 && (
        <>
          <GroupLabel>Saved views</GroupLabel>
          <ul>
            {prefs.savedViews.map((view) => (
              <li key={view.id}>
                <Row icon="table" label={view.name} isStrong={activeView === "properties" && isSameQuery(prefs.propertyQuery, view.query)} onClick={() => { updatePrefs((current) => ({ ...current, propertyQuery: view.query })); onSelect("properties"); }} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Sections({ activeSection, activeView, tier, visitedViews, onSelect, isCollapsed }: SidebarProps & { isCollapsed: boolean }) {
  const { prefs } = useWorkspace();
  const openedSteps = visitedStepKeys(visitedViews);
  const isOpened = (key: string) => {
    const step = isStepEntryView(key) ? stepOfView(key) : null;
    return step !== null && openedSteps.includes(step.stepKey);
  };
  return (
    <nav aria-label="Workspace sections">
      <ul className="flex flex-col gap-0.5">
        {WORKSPACE_SECTIONS.map((section) => {
          const isActive = section.key === activeSection.key;
          const hasViews = section.views.length > 1;
          const isOpen = isActive && hasViews && !isCollapsed;
          return (
            <li key={section.key}>
              <Row icon={section.key} label={section.label} isCollapsed={isCollapsed} isStrong={isActive} isCurrent={isActive && !hasViews} isExpanded={hasViews && !isCollapsed ? isActive : undefined} hasMarker={isActive && !isOpen} onClick={() => onSelect(section.views[0].key)} />
              {isOpen && (
                <ul className="ws-enter mt-0.5 mb-2">
                  {section.views.map((view) => {
                    const isCurrent = view.key === activeView;
                    return (
                      <li key={view.key} className="ws-pinnable relative">
                        <Row
                          label={view.label}
                          isCurrent={isCurrent}
                          isStrong={isCurrent}
                          hasMarker={isCurrent}
                          trailing={
                            <span className="flex items-center gap-2" style={{ marginRight: prefs.pinned.includes(view.key) ? 22 : 4 }}>
                              {view.maxOnly && <span style={{ ...TYPE.caption, fontSize: "11px", color: tier === "max" ? COLORS.accent : COLORS.inkFaint }}>Max</span>}
                              {isOpened(view.key) && <><StatusDot color={COLORS.moss} size={5} /><span className="sr-only"> (opened)</span></>}
                            </span>
                          }
                          onClick={() => onSelect(view.key)}
                        />
                        <PinButton view={view.key} label={view.label} />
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

/** Whose workspace this is; opens their profile. */
function Identity({ isCollapsed, isCurrent, onOpen }: { isCollapsed: boolean; isCurrent: boolean; onOpen: () => void }) {
  const { name, photoUrl } = useProfile();
  const title = workspaceTitle(name);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${title}. Open your profile`}
      aria-current={isCurrent ? "page" : undefined}
      title={isCollapsed ? title : undefined}
      className={`ws-nav-item w-full min-w-0 shrink-0 mb-3 flex items-center gap-2.5 text-left ${isCollapsed ? "justify-center h-10" : "px-2.5 py-1.5"}`}
      style={{ borderRadius: "var(--ws-radius)" }}
    >
      <Avatar name={name} photoUrl={photoUrl} size={28} />
      {!isCollapsed && <span className="min-w-0 flex-1 truncate" style={{ ...TYPE.caption, fontWeight: 550, color: COLORS.ink }}>{title}</span>}
    </button>
  );
}

export default function Sidebar(props: SidebarProps) {
  const { prefs, updatePrefs, setCommandScope } = useWorkspace();
  const { openProperty } = props;
  const isCollapsed = prefs.isSidebarCollapsed;
  const toggle = () => updatePrefs((current) => ({ ...current, isSidebarCollapsed: !current.isSidebarCollapsed }));

  return (
    <aside
      aria-label="Workspace"
      className={`no-print hidden lg:flex flex-col ws-sticky-top self-start overflow-y-auto overflow-x-hidden ws-scroll py-4 ${isCollapsed ? "px-2.5" : "px-3"}`}
      style={{ height: "calc(100vh - var(--ws-header-h))", borderRight: `1px solid ${COLORS.hairline}` }}
    >
      <Identity isCollapsed={isCollapsed} isCurrent={props.activeView === "profile"} onOpen={() => props.onSelect("profile")} />
      <button
        type="button"
        onClick={() => setCommandScope("properties")}
        aria-label={`Switch property. Open now: ${openProperty.label}, ${openProperty.state}`}
        title={isCollapsed ? openProperty.label : undefined}
        className={`ws-switcher w-full flex items-center gap-2.5 text-left ${isCollapsed ? "justify-center h-10" : "px-2.5 py-2.5"}`}
        style={{ border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)", backgroundColor: COLORS.paper }}
      >
        <StatusDot color={openProperty.dot} />
        {!isCollapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px]" style={{ fontWeight: 550, color: COLORS.ink }}>{openProperty.label}</span>
              <span className="block truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{openProperty.state}</span>
            </span>
            <span style={{ color: COLORS.inkFaint }}><Icon name="switcher" size={16} /></span>
          </>
        )}
      </button>
      <div className="mt-2 mb-5">
        <Row icon="search" label="Search" isCollapsed={isCollapsed} trailing={<kbd style={{ ...TYPE.caption, fontSize: "11px", color: COLORS.inkFaint }}>Ctrl K</kbd>} onClick={() => setCommandScope("all")} />
      </div>

      {!isCollapsed && <Shortcuts activeView={props.activeView} onSelect={props.onSelect} />}
      <Sections {...props} isCollapsed={isCollapsed} />

      <div className="mt-auto pt-6">
        <Row icon="print" label="Print analysis" isCollapsed={isCollapsed} onClick={props.onPrint} />
        <Row icon="sidebar" label={isCollapsed ? "Expand the sidebar" : "Collapse"} isCollapsed={isCollapsed} trailing={props.badge} onClick={toggle} />
      </div>
    </aside>
  );
}
