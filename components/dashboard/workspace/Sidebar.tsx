"use client";

/**
 * components/dashboard/workspace/Sidebar.tsx
 *
 * The workspace's sidebar on wide screens, a panel of its own: the logo, the
 * open property (which is also the switcher), pinned tools and saved views,
 * the sections with the open one's views under it, and at the foot whose
 * workspace it is. Collapsed (from the top bar), it is a rail of icons and
 * the views move to the strip above the content.
 */

import { motion } from "framer-motion";
import Link from "next/link";
import { Fragment, useEffect, useId, useState, type ReactNode } from "react";
import { isStepEntryView, stepOfView, visitedStepKeys } from "../../../lib/analysisPath";
import { isSameQuery } from "../../../lib/propertyQuery";
import { MAX_PINNED, togglePinned } from "../../../lib/workspacePrefs";
import { groupViews, sectionsFor, viewOf, type WorkspaceSection, type WorkspaceView, type WorkspaceViewGroup } from "../../../lib/workspaceNav";
import BrandWordmark from "../../BrandWordmark";
import type { DashboardTier, TabKey } from "../PremiumDashboard";
import { MARKER_MOVE } from "../motion";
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
  /** The icon rail (useSidebarRail). */
  isCollapsed: boolean;
  activeSection: WorkspaceSection;
  activeView: TabKey;
  tier: DashboardTier;
  visitedViews: readonly string[];
  openProperty: OpenPropertyLabel;
  onSelect: (tab: TabKey) => void;
  onPrint: () => void;
  onAddProperty: () => void;
}

/** The fill behind the open item, with a short bar on its left edge; it slides from the last one to this one. */
function Marker({ place }: { place: string }) {
  return (
    <motion.span layoutId="ws-view-marker" layoutDependency={place} aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden" style={{ backgroundColor: COLORS.accentSoft, borderRadius: "var(--ws-radius)" }} transition={MARKER_MOVE}>
      <span className="absolute left-0 top-1/2 -translate-y-1/2" style={{ width: 3, height: 18, borderRadius: "0 2px 2px 0", backgroundColor: COLORS.accent }} />
    </motion.span>
  );
}

/** Left out of the list while the row at the foot of the sidebar has the same name. With a name typed in, that row carries the name instead. */
const PROFILE_VIEW = "profile";

/** Icons sit on one line whether the sidebar is open or a rail, so nothing jumps when it changes width. */
const ICON_INSET_PX = 14;

interface RowProps {
  icon?: IconName;
  label: string;
  isCurrent?: boolean;
  isStrong?: boolean;
  isCollapsed?: boolean;
  isExpanded?: boolean;
  /** On the row that carries the marker: the open view, and whether this is its own row or its section's. The marker only slides when this changes. */
  markerPlace?: string;
  trailing?: ReactNode;
  onClick: () => void;
}

function Row({ icon, label, isCurrent = false, isStrong = false, isCollapsed = false, isExpanded, markerPlace, trailing, onClick }: RowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={isCollapsed ? label : undefined}
      aria-label={isCollapsed ? label : undefined}
      aria-current={isCurrent ? "page" : undefined}
      aria-expanded={isExpanded}
      data-guide={icon === "print" ? "print" : undefined}
      className={`ws-nav-item relative isolate w-full min-w-0 h-10 flex items-center text-left text-[14px] ${icon ? "gap-3" : "gap-2 pr-1"}`}
      style={{ fontFamily: TYPE.body.fontFamily, paddingLeft: ICON_INSET_PX, paddingRight: icon ? 12 : undefined, borderRadius: "var(--ws-radius)", color: isStrong ? COLORS.ink : COLORS.inkMuted, fontWeight: isStrong ? 600 : 500 }}
    >
      {markerPlace && <Marker place={markerPlace} />}
      {icon && <span className="ws-nav-icon flex" style={{ color: isStrong ? COLORS.accent : undefined }}><Icon name={icon} size={18} /></span>}
      {!isCollapsed && <span className={`ws-nav-label min-w-0 flex-1 ${icon ? "truncate" : "leading-[1.2]"}`}>{label.split(" ").map((word, index) => <Fragment key={index}>{index > 0 && " "}<span className="whitespace-nowrap">{word}</span></Fragment>)}</span>}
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
      className="ws-pin absolute right-1.5 top-2 h-6 w-6 flex items-center justify-center"
      style={{ color: isPinned ? COLORS.accent : COLORS.inkFaint, borderRadius: "var(--ws-radius)" }}
    >
      <Icon name="pin" size={13} />
    </button>
  );
}

function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="mb-1" style={{ ...TYPE.fieldLabel, paddingLeft: ICON_INSET_PX, color: COLORS.inkFaint }}>{children}</p>;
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

type ViewRowProps = Pick<SidebarProps, "activeView" | "tier" | "onSelect"> & { view: WorkspaceView; hasBeenOpened: boolean };

function ViewRow({ view, hasBeenOpened, activeView, tier, onSelect }: ViewRowProps) {
  const { prefs } = useWorkspace();
  const isCurrent = view.key === activeView;
  return (
    <li className="ws-pinnable relative">
      <Row
        label={view.label}
        isCurrent={isCurrent}
        isStrong={isCurrent}
        markerPlace={isCurrent ? `${activeView}/view` : undefined}
        trailing={
          <span className="flex items-center gap-2" style={{ marginRight: prefs.pinned.includes(view.key) ? 26 : view.maxOnly || hasBeenOpened ? 4 : 0 }}>
            {view.maxOnly && <span style={{ ...TYPE.caption, color: tier === "max" ? COLORS.accent : COLORS.inkFaint }}>Max</span>}
            {hasBeenOpened && <><StatusDot color={COLORS.moss} size={5} /><span className="sr-only"> (opened)</span></>}
          </span>
        }
        onClick={() => onSelect(view.key)}
      />
      <PinButton view={view.key} label={view.label} />
    </li>
  );
}

/** Specialized tools behind one line. It opens when one of them comes on the screen, and otherwise stays the way the reader leaves it. */
function ViewGroup({ group, activeView, children }: { group: WorkspaceViewGroup; activeView: TabKey; children: ReactNode }) {
  const id = useId();
  const holdsActive = group.views.some((view) => view.key === activeView);
  const [isOpen, setIsOpen] = useState(holdsActive);
  // A tool can also be opened from search or a link: its name then has to be in sight here.
  useEffect(() => { if (holdsActive) setIsOpen(true); }, [holdsActive, activeView]);
  return (
    <li>
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen(!isOpen)} className="ws-nav-item flex h-11 w-full items-center justify-between gap-2 pr-2 text-left text-[14px]" style={{ paddingLeft: ICON_INSET_PX, borderRadius: "var(--ws-radius)", color: holdsActive ? COLORS.ink : COLORS.inkMuted, fontWeight: 500 }}>
        {group.label}
        <span aria-hidden="true" className="ws-turn" data-open={isOpen}><span className="inline-flex rotate-90"><Icon name="chevron" size={14} /></span></span>
      </button>
      <ul id={id} hidden={!isOpen} className="pl-3">{children}</ul>
    </li>
  );
}

function Sections({ activeSection, activeView, tier, visitedViews, onSelect, isCollapsed }: SidebarProps) {
  const { name } = useProfile();
  const { prefs } = useWorkspace();
  const openedSteps = visitedStepKeys(visitedViews);
  const isOpened = (key: string) => {
    const step = isStepEntryView(key) ? stepOfView(key) : null;
    return step !== null && openedSteps.includes(step.stepKey);
  };
  return (
    <nav aria-label="Workspace sections" data-guide="navigation">
      <ul className="flex flex-col gap-0.5">
        {sectionsFor(prefs.role, activeSection.key).map((section) => {
          const isActive = section.key === activeSection.key;
          const hasViews = section.views.length > 1;
          const isOpen = isActive && hasViews && !isCollapsed;
          return (
            <li key={section.key}>
              <Row icon={section.key} label={section.label} isCollapsed={isCollapsed} isStrong={isActive} isCurrent={isActive && !hasViews} isExpanded={hasViews && !isCollapsed ? isActive : undefined} markerPlace={isActive && !isOpen ? activeView : undefined} onClick={() => onSelect(section.views[0].key)} />
              {isOpen && (
                <ul data-guide="views" className="ws-enter mt-0.5 mb-2 pl-1.5 flex flex-col gap-0.5" style={{ marginLeft: ICON_INSET_PX + 8, borderLeft: `1px solid ${COLORS.hairline}` }}>
                  {groupViews(section.views.filter((view) => name !== null || view.key !== PROFILE_VIEW)).map((group) => {
                    const rows = group.views.map((view) => <ViewRow key={view.key} view={view} hasBeenOpened={isOpened(view.key)} activeView={activeView} tier={tier} onSelect={onSelect} />);
                    return group.label === null ? <Fragment key={group.views[0].key}>{rows}</Fragment> : <ViewGroup key={group.label} group={group} activeView={activeView}>{rows}</ViewGroup>;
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

/** The logo, or its first letter's worth of it on the collapsed rail. */
function Brand({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <Link href="/" aria-label="Evalative home" className="shrink-0 flex items-center h-10 mb-4 overflow-hidden" style={{ paddingLeft: ICON_INSET_PX - 1 }}>
      {isCollapsed ? <span className="block overflow-hidden" style={{ width: 20 }}><BrandWordmark height={26} onDark alt="" /></span> : <BrandWordmark height={27} onDark alt="" />}
    </Link>
  );
}

/** Whose workspace this is, by their full name; opens their profile. */
function Identity({ tier, isCollapsed, isCurrent, onOpen }: { tier: DashboardTier; isCollapsed: boolean; isCurrent: boolean; onOpen: () => void }) {
  const { name, photoUrl } = useProfile();
  const title = name ?? "Your settings";
  // The dashboard that is open, not a plan someone has: the samples open without one.
  const tierLabel = tier === "max" ? "Max dashboard" : "Pro dashboard";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={isCollapsed ? `${title}. Open your settings` : undefined}
      aria-current={isCurrent ? "page" : undefined}
      title={isCollapsed ? title : undefined}
      className="ws-nav-item w-full min-w-0 shrink-0 flex items-center gap-3 text-left h-[52px] pr-2"
      style={{ paddingLeft: ICON_INSET_PX - 8, borderRadius: "var(--ws-radius)", backgroundColor: isCurrent ? COLORS.accentSoft : undefined }}
    >
      <Avatar name={name} photoUrl={photoUrl} size={34} />
      {!isCollapsed && (
        <span className="ws-nav-label min-w-0 flex-1">
          {/* A long name takes a second line rather than losing its end. */}
          <span className="line-clamp-2 text-[14px] leading-tight" style={{ fontWeight: 600, color: COLORS.ink }}>{title}</span>
          <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{tierLabel}</span>
          <span className="sr-only">Open your settings</span>
        </span>
      )}
    </button>
  );
}

export default function Sidebar(props: SidebarProps) {
  const { setCommandScope, canConnect, accountStatus } = useWorkspace();
  const { openProperty, isCollapsed } = props;

  return (
    <aside aria-label="Workspace" className="ws-sidebar ws-panel no-print hidden lg:flex flex-col self-start overflow-y-auto overflow-x-hidden ws-scroll p-3" style={{ backgroundColor: COLORS.sidebar }}>
      <Brand isCollapsed={isCollapsed} />
      <button
        type="button"
        onClick={() => setCommandScope("properties")}
        aria-label={isCollapsed ? `Switch property. Open now: ${openProperty.label}, ${openProperty.state}` : undefined}
        title={isCollapsed ? openProperty.label : undefined}
        className="ws-switcher w-full min-h-[44px] shrink-0 mb-2 flex items-center gap-3 text-left py-2 pr-3"
        style={{ paddingLeft: ICON_INSET_PX + 4, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)", backgroundColor: COLORS.canvas }}
      >
        <StatusDot color={openProperty.dot} />
        {!isCollapsed && (
          <>
            <span className="ws-nav-label min-w-0 flex-1">
              <span className="block truncate text-[14px]" style={{ fontWeight: 600, color: COLORS.ink }}>{openProperty.label}</span>
              <span className="block truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{openProperty.state}</span>
              <span className="sr-only">Switch property</span>
            </span>
            <span style={{ color: COLORS.inkFaint }}><Icon name="switcher" size={16} /></span>
          </>
        )}
      </button>

      {canConnect && accountStatus !== "signedOut" && (
        <button type="button" onClick={props.onAddProperty} title={isCollapsed ? "Add a home" : undefined} aria-label="Add a home" className="ws-secondary w-full h-11 shrink-0 flex items-center gap-3 text-left text-[14px]" style={{ paddingLeft: ICON_INSET_PX - 1, color: COLORS.accent, borderColor: COLORS.accent }}>
          <Icon name="plus" />
          {!isCollapsed && <span className="ws-nav-label truncate" style={{ fontWeight: 600 }}>Add a home</span>}
        </button>
      )}
      <div className="shrink-0 h-4" />

      {/* Only the list scrolls, so printing and the account stay in view on a short window. */}
      <div className="flex-1 min-h-[160px] overflow-y-auto overflow-x-hidden ws-scroll -mx-3 px-3">
        {!isCollapsed && <Shortcuts activeView={props.activeView} onSelect={props.onSelect} />}
        <Sections {...props} />
      </div>

      <div className="shrink-0 pt-3">
        <Row icon="print" label="Print analysis" isCollapsed={isCollapsed} onClick={props.onPrint} />
        <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <Identity tier={props.tier} isCollapsed={isCollapsed} isCurrent={props.activeView === "profile"} onOpen={() => props.onSelect("profile")} />
        </div>
      </div>
    </aside>
  );
}
