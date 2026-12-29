"use client";

/**
 * components/dashboard/workspace/Sidebar.tsx
 *
 * The workspace's sidebar on wide screens, a panel of its own: the logo, the
 * open property (which is also the switcher), pinned tools and saved views,
 * the sections with the open one's views under it, the Deal Analyzer under
 * Tools, and at the foot Settings, Help and whose workspace it is. Collapsed (from the top bar), it is a rail of icons and
 * the views move to the strip above the content.
 */

import { motion } from "framer-motion";
import Link from "next/link";
import { Fragment, useEffect, useId, useState, type ReactNode } from "react";
import { isStepEntryView, stepOfView, visitedStepKeys } from "../../../lib/analysisPath";
import { isSameQuery } from "../../../lib/propertyQuery";
import { MAX_PINNED, togglePinned } from "../../../lib/workspacePrefs";
import { groupViews, listedViews, openingViewOf, sectionsAt, viewOf, type SectionPlace, type WorkspaceSection, type WorkspaceView, type WorkspaceViewGroup } from "../../../lib/workspaceNav";
import BrandWordmark from "../../BrandWordmark";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import LeadCount, { leadCountText } from "../leads/LeadCount";
import { useLeadAccount, useLeadCount } from "../leads/useLeadDesk";
import type { TabKey } from "../PremiumDashboard";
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
  visitedViews: readonly string[];
  openProperty: OpenPropertyLabel;
  onSelect: (tab: TabKey) => void;
  onPrint: () => void;
}

/** The fill behind the open item; it slides from the last one to this one. */
function Marker({ place }: { place: string }) {
  return (
    <motion.span layoutId="ws-view-marker" layoutDependency={place} aria-hidden="true" className="absolute inset-0 -z-10" style={{ backgroundColor: COLORS.accentSoft, borderRadius: "var(--ws-radius)" }} transition={MARKER_MOVE} />
  );
}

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
  /** A dot on the icon, for the rail, which has no room for a number. The label says what it is. */
  hasNews?: boolean;
  onClick: () => void;
}

function Row({ icon, label, isCurrent = false, isStrong = false, isCollapsed = false, isExpanded, markerPlace, trailing, hasNews = false, onClick }: RowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={isCollapsed ? label : undefined}
      aria-label={isCollapsed ? label : undefined}
      aria-current={isCurrent ? "page" : undefined}
      aria-expanded={isExpanded}
      data-guide={icon === "print" ? "print" : undefined}
      className={`ws-nav-item relative isolate w-full min-w-0 h-11 flex items-center text-left text-[14px] ${icon ? "gap-3" : "gap-2 pr-1"}`}
      style={{ fontFamily: TYPE.body.fontFamily, paddingLeft: ICON_INSET_PX, paddingRight: icon ? 12 : undefined, borderRadius: "var(--ws-radius)", color: isStrong ? COLORS.ink : COLORS.inkMuted, fontWeight: isStrong ? 600 : 500 }}
    >
      {markerPlace && <Marker place={markerPlace} />}
      {icon && <span className="ws-nav-icon relative flex" style={{ color: isStrong ? COLORS.accent : undefined }}><Icon name={icon} size={18} />{hasNews && <StatusDot color={COLORS.ochre} size={8} className="absolute -right-1 -top-1" />}</span>}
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
      className="ws-pin absolute right-0 top-0 h-11 w-8 flex items-center justify-center"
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

type ViewRowProps = Pick<SidebarProps, "activeView" | "onSelect"> & { view: WorkspaceView; hasBeenOpened: boolean };

function ViewRow({ view, hasBeenOpened, activeView, onSelect }: ViewRowProps) {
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
          <span className="flex items-center gap-2" style={{ marginRight: prefs.pinned.includes(view.key) ? 30 : hasBeenOpened ? 4 : 0 }}>
            {view.key === "leads" && <LeadCount />}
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

function SectionList({ place, activeSection, activeView, visitedViews, onSelect, isCollapsed }: SidebarProps & { place: SectionPlace }) {
  const openedSteps = visitedStepKeys(visitedViews);
  const leadCount = useLeadCount();
  const { isOwner } = useLeadAccount();
  const isOpened = (key: string) => {
    const step = isStepEntryView(key) ? stepOfView(key) : null;
    return step !== null && openedSteps.includes(step.stepKey);
  };
  return (
    <ul className="flex flex-col gap-0.5">
      {sectionsAt(place).map((section) => {
        const isActive = section.key === activeSection.key;
        const views = listedViews(section, isOwner);
        const hasViews = views.length > 1;
        const isOpen = isActive && hasViews && !isCollapsed;
        // Beside Leads itself once the section is open.
        const hasLeads = section.key === "pipeline" && leadCount > 0 && !isOpen;
        return (
          <li key={section.key}>
            <Row icon={section.key} label={hasLeads && isCollapsed ? `${section.label}, ${leadCountText(leadCount)}` : section.label} hasNews={hasLeads && isCollapsed} trailing={hasLeads ? <LeadCount /> : undefined} isCollapsed={isCollapsed} isStrong={isActive} isCurrent={isActive && !hasViews} isExpanded={hasViews && !isCollapsed ? isActive : undefined} markerPlace={isActive && !isOpen ? activeView : undefined} onClick={() => onSelect(openingViewOf(section))} />
            {isOpen && (
              <ul data-guide="views" className="ws-enter mt-0.5 mb-2 pl-1.5 flex flex-col gap-0.5" style={{ marginLeft: ICON_INSET_PX + 8, borderLeft: `1px solid ${COLORS.hairline}` }}>
                {groupViews(views).map((group) => {
                  const rows = group.views.map((view) => <ViewRow key={view.key} view={view} hasBeenOpened={isOpened(view.key)} activeView={activeView} onSelect={onSelect} />);
                  return group.label === null ? <Fragment key={group.views[0].key}>{rows}</Fragment> : <ViewGroup key={group.label} group={group} activeView={activeView}>{rows}</ViewGroup>;
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Sections(props: SidebarProps) {
  const titleId = useId();
  return (
    <nav aria-label="Workspace sections" data-guide="navigation">
      <SectionList {...props} place="main" />
      <div role="group" aria-labelledby={titleId} className="mt-4">
        {/* On the rail there is no room for the word, so a line stands in for it. */}
        <p id={titleId} className={props.isCollapsed ? "sr-only" : "pb-1"} style={{ ...TYPE.caption, paddingLeft: ICON_INSET_PX, color: COLORS.inkMuted }}>Tools</p>
        {props.isCollapsed && <div className="mb-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }} />}
        <SectionList {...props} place="tools" />
        <Row icon="print" label="Print analysis" isCollapsed={props.isCollapsed} onClick={props.onPrint} />
      </div>
    </nav>
  );
}

/** The logo, or its first letter's worth of it on the collapsed rail. */
function Brand({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <Link href="/" aria-label="Evalative home" className="shrink-0 flex items-center h-11 mb-4 overflow-hidden" style={{ paddingLeft: ICON_INSET_PX - 1 }}>
      {isCollapsed ? <span className="block overflow-hidden" style={{ width: 20 }}><BrandWordmark height={26} onDark alt="" /></span> : <BrandWordmark height={27} onDark alt="" />}
    </Link>
  );
}

/** Whose workspace this is: the agent and their agency; opens the settings. */
function Identity({ isCollapsed, isCurrent, onOpen }: { isCollapsed: boolean; isCurrent: boolean; onOpen: () => void }) {
  const { name, photoUrl } = useProfile();
  const { branding } = useAgencyIdentity();
  const title = name ?? branding?.contact_name ?? "Agent and agency details";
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
      <Avatar name={name ?? branding?.contact_name ?? null} photoUrl={photoUrl} size={34} />
      {!isCollapsed && (
        <span className="ws-nav-label min-w-0 flex-1">
          {/* A long name takes a second line rather than losing its end. */}
          <span className="line-clamp-2 text-[14px] leading-tight" style={{ fontWeight: 600, color: COLORS.ink }}>{title}</span>
          {branding?.agency_name && <span className="block truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{branding.agency_name}</span>}
          <span className="sr-only">Open your settings</span>
        </span>
      )}
    </button>
  );
}

export default function Sidebar(props: SidebarProps) {
  const { setCommandScope } = useWorkspace();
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

      <div className="shrink-0 h-2" />

      {/* Only the list scrolls, so the settings and the account stay in view on a short window. */}
      <div className="flex-1 min-h-[160px] overflow-y-auto overflow-x-hidden ws-scroll -mx-3 px-3">
        {!isCollapsed && <Shortcuts activeView={props.activeView} onSelect={props.onSelect} />}
        <Sections {...props} />
      </div>

      <div className="shrink-0 pt-3">
        <nav aria-label="Settings and help"><SectionList {...props} place="foot" /></nav>
        <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <Identity isCollapsed={isCollapsed} isCurrent={props.activeView === "profile"} onOpen={() => props.onSelect("profile")} />
        </div>
      </div>
    </aside>
  );
}
