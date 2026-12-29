"use client";

/**
 * components/dashboard/workspace/CommandMenu.tsx
 *
 * Search across the workspace: every view, client, listing, valuation, property and saved report and a few
 * actions, from Ctrl+K (or Cmd+K) or the sidebar. Limited to properties it is also the
 * property switcher. A native modal <dialog> keeps focus inside and hands it
 * back on close; the list follows the combobox pattern, so focus stays in
 * the field while the arrow keys move the choice. In an agency, a person's or
 * a team's name finds the work they look after.
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { capGroups, gatherGroups, searchCommands, type CommandEntry } from "../../../lib/commandSearch";
import { LISTING_STAGES } from "../../../lib/listings";
import { resolveRecent } from "../../../lib/recentActivity";
import { listSavedReports, reportView } from "../../../lib/savedReports";
import { formatMoment } from "../../../lib/sourceMeta";
import { WORKSPACE_SECTIONS, listedViews, viewOf } from "../../../lib/workspaceNav";
import { useLeadAccount } from "../leads/useLeadDesk";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useWorkPeople } from "../agency/WorkPerson";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { SecondaryButton } from "../cards";
import { valueLabel, valueText } from "../propertyValue";
import { StatusDot } from "../states";
import { COLORS, TYPE } from "../theme";
import type { TabKey } from "../PremiumDashboard";
import { browserStore } from "../usePersistedAssumptions";
import { Icon, type IconName } from "./icons";
import { RECORD_STATUS_COLOR } from "./recordStatus";
import { useOpenProperty } from "./useOpenProperty";
import { useKnownRecords } from "../useKnownRecords";
import { progressText } from "../valuations/ValuationList";
import { useRecentActivity } from "./useRecentActivity";
import { useWorkspace, type CommandScope } from "./WorkspaceProvider";

interface Command extends CommandEntry {
  group: "Recent" | "Clients" | "Listings" | "Valuations" | "Properties" | "Go to" | "Reports" | "Actions";
  /** Offered only before anything is typed, or only as a result. Always, when left out. */
  only?: "browsing" | "results";
  detail?: string;
  icon?: IconName;
  dot?: string;
  run: () => void;
}

interface CommandMenuProps {
  onNavigate: (tab: TabKey) => void;
  onAddProperty: () => void;
  onPrint: () => void;
  /** As it is on screen, which on a narrow window is not what the preference says. */
  isSidebarCollapsed: boolean;
  /** Null where there is no sidebar to show or hide. */
  onToggleSidebar: (() => void) | null;
}

/** How many of each are listed before anything is typed; every report can be found by typing. */
const RECENT_SHOWN = 4;
const REPORTS_SHOWN = 4;
/** How many of one kind are listed at most. */
const GROUP_SHOWN = 50;

const LIST_ID = "ws-command-list";
const optionId = (index: number) => `ws-command-${index}`;

/** The homes worked on last, each opening on the view it was left on. */
function useRecentCommands(onNavigate: CommandMenuProps["onNavigate"]): Command[] {
  const { records, openRecord } = useWorkspace();
  const { recent } = useRecentActivity();
  return useMemo(
    () =>
      resolveRecent(recent, records).slice(0, RECENT_SHOWN).map(({ visit, record }): Command => ({
        // Its own id: the same home is also listed under Properties.
        id: `recent:${record.id}`, group: "Recent", only: "browsing", label: record.title, detail: viewOf(visit.view)?.label, dot: RECORD_STATUS_COLOR[record.status],
        run: () => {
          if (!record.isActive) openRecord(record.id);
          onNavigate(visit.view);
        },
      })),
    [recent, records, openRecord, onNavigate],
  );
}

/** Reports saved in this browser. Read when the menu opens, which is never while the server renders. */
function useReportCommands(onNavigate: CommandMenuProps["onNavigate"]): Command[] {
  const { records, openRecord } = useWorkspace();
  const { id: openId } = useOpenProperty();
  return useMemo(
    () =>
      listSavedReports(browserStore, records).map((report, index): Command => ({
        id: `report:${report.key}`, group: "Reports", only: index < REPORTS_SHOWN ? undefined : "results",
        // Reports often share a title; the home tells them apart.
        label: report.propertyTitle === null || report.title.includes(report.propertyTitle) ? report.title : `${report.title}, ${report.propertyTitle}`,
        keywords: `${report.propertyTitle ?? ""} ${report.kind} report`,
        detail: `Version ${report.version}, ${formatMoment(report.savedAt) ?? "date not recorded"}`, icon: "reports",
        run: () => {
          if (report.propertyId !== openId) openRecord(report.propertyId);
          onNavigate(reportView(report.kind));
        },
      })),
    [records, openRecord, openId, onNavigate],
  );
}

/** Who looks after a piece of work: the words that find it, and a colleague's name to show beside it. */
function useWhoWords(): (kind: "client" | "listing" | "valuation", id: string) => { words: string; colleague: string | null } {
  const { state } = useAgencyAccount();
  const personOf = useWorkPeople();
  return useMemo(() => {
    const teams = new Map((state?.teams ?? []).map(({ id, name }) => [id, name]));
    return (kind, id) => {
      const person = personOf(kind, id);
      if (!person) return { words: "", colleague: null };
      const name = person.name?.trim() || person.email;
      return { words: `${name} ${teams.get(person.team_id ?? "") ?? ""}`, colleague: person.is_you ? null : name };
    };
  }, [state, personOf]);
}

/** Clients, listings and valuations by name. Sample ones say so. */
function useAgencyCommands(onNavigate: CommandMenuProps["onNavigate"]): Command[] {
  const { clients, listings, valuations, isSample, setChosenId, setChosenListingId, setChosenValuationId, requestValuation } = useAgency();
  const { recordOf } = useAgencyProperties();
  const whoOf = useWhoWords();
  return useMemo(
    () => [
      ...clients.map((client): Command => ({
        id: `client:${client.id}`, group: "Clients", only: "results", label: client.name, keywords: `client ${client.email} ${client.phone} ${whoOf("client", client.id).words}`, detail: isSample ? "Sample data" : whoOf("client", client.id).colleague ?? undefined, icon: "clients",
        run: () => { setChosenId(client.id); onNavigate("clients"); },
      })),
      ...listings.map((listing): Command => ({
        id: `listing:${listing.id}`, group: "Listings", only: "results", label: recordOf(listing.propertyId)?.title ?? "Listing without a property", keywords: `listing ${whoOf("listing", listing.id).words}`, detail: [LISTING_STAGES[listing.stage], isSample ? "sample data" : whoOf("listing", listing.id).colleague].filter(Boolean).join(", "), icon: "listings",
        run: () => { setChosenListingId(listing.id); onNavigate("listings"); },
      })),
      ...valuations.map((valuation): Command => ({
        id: `valuation:${valuation.id}`, group: "Valuations", only: "results", label: valuation.property.address, keywords: `valuation cma ${whoOf("valuation", valuation.id).words}`, detail: [progressText(valuation), isSample ? "sample data" : whoOf("valuation", valuation.id).colleague].filter(Boolean).join(", "), icon: "valuations",
        run: () => { setChosenValuationId(valuation.id); onNavigate("valuations"); },
      })),
      {
        id: "action:valuation", group: "Actions", label: "New valuation", keywords: "cma comparables price", icon: "plus",
        run: () => { requestValuation({ clientId: null, propertyId: null }); onNavigate("valuations"); },
      },
    ],
    [clients, listings, valuations, isSample, recordOf, whoOf, setChosenId, setChosenListingId, setChosenValuationId, requestValuation, onNavigate],
  );
}

function useCommands(scope: CommandScope, { onNavigate, onAddProperty, onPrint, isSidebarCollapsed, onToggleSidebar }: CommandMenuProps): Command[] {
  const { openRecord } = useWorkspace();
  const records = useKnownRecords();
  const recent = useRecentCommands(onNavigate);
  const reports = useReportCommands(onNavigate);
  const agency = useAgencyCommands(onNavigate);
  const { isOwner } = useLeadAccount();
  return useMemo(() => {
    const properties: Command[] = [
      ...records.map((record): Command => ({
        id: `property:${record.id}`, group: "Properties", label: record.title, keywords: `${record.locality} ${record.client ?? ""}`,
        detail: record.value === null ? record.statusLabel : `${valueLabel(record)} ${valueText(record)}`, dot: RECORD_STATUS_COLOR[record.status],
        run: () => { openRecord(record.id); onNavigate("overview"); },
      })),
      { id: "property:sample", group: "Properties", label: "Sample property", keywords: "demo example", detail: "Sample data", dot: COLORS.ochre, run: () => { openRecord(null); onNavigate("overview"); } },
      { id: "action:add", group: "Actions", label: "Analyze a property", keywords: "new address add connect", icon: "plus", run: onAddProperty },
    ];
    if (scope === "properties") return properties;
    const views = WORKSPACE_SECTIONS.flatMap((section) =>
      listedViews(section, isOwner).map((view): Command => ({
        id: `view:${view.key}`, group: "Go to", label: view.label, keywords: section.label, icon: section.key,
        detail: listedViews(section, isOwner).length > 1 ? section.label : undefined, run: () => onNavigate(view.key),
      })),
    );
    return [
      ...recent,
      ...agency.filter(({ group }) => group !== "Actions"),
      ...properties.slice(0, -1),
      ...views,
      ...reports,
      ...agency.filter(({ group }) => group === "Actions"),
      properties[properties.length - 1],
      { id: "action:print", group: "Actions", label: "Print the analysis", keywords: "pdf export", icon: "print", run: onPrint },
      ...(onToggleSidebar ? [{ id: "action:sidebar", group: "Actions" as const, label: isSidebarCollapsed ? "Expand the sidebar" : "Collapse the sidebar", icon: "sidebar" as const, run: onToggleSidebar }] : []),
    ];
  }, [records, openRecord, agency, scope, onNavigate, onAddProperty, onPrint, isSidebarCollapsed, onToggleSidebar, recent, reports, isOwner]);
}

function Palette({ scope, onClose, ...actions }: CommandMenuProps & { scope: CommandScope; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const commands = useCommands(scope, actions);
  const isBrowsing = query.trim() === "";
  const matches = searchCommands(commands.filter((command) => command.only !== (isBrowsing ? "results" : "browsing")), query);
  // While browsing the groups are already in order; results are gathered so a heading appears once.
  const { shown: found, isCut } = capGroups(isBrowsing ? matches : gatherGroups(matches), GROUP_SHOWN);
  const current = Math.min(active, Math.max(0, found.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(`#${optionId(current)}`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const choose = (command: Command) => {
    onClose();
    command.run();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step !== 0 && found.length > 0) {
      event.preventDefault();
      setActive((current + step + found.length) % found.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing && found[current]) {
      event.preventDefault();
      choose(found[current]);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4" style={{ borderBottom: `1px solid ${COLORS.hairline}`, color: COLORS.inkMuted }}>
        <Icon name="search" />
        <input
          ref={inputRef}
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={LIST_ID}
          aria-activedescendant={found.length > 0 ? optionId(current) : undefined}
          aria-autocomplete="list"
          aria-label={scope === "properties" ? "Find a property" : "Search clients, listings, valuations and tools"}
          placeholder={scope === "properties" ? "Find a property" : "Search clients, listings, valuations and tools"}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className="ws-command-input w-full bg-transparent py-4"
          style={{ ...TYPE.body, fontSize: "16px", color: COLORS.ink, outline: "none" }}
        />
        <button type="button" onClick={onClose} aria-label="Close" className="ws-icon-button" style={{ width: 44, height: 44 }}><Icon name="close" size={16} /></button>
      </div>
      <ul ref={listRef} id={LIST_ID} role="listbox" aria-label="Results" className="ws-scroll overflow-y-auto p-2" style={{ maxHeight: "min(420px, 56vh)" }}>
        {found.map((command, index) => (
          <li key={command.id} role="presentation">
            {command.group !== found[index - 1]?.group && (
              <span aria-hidden="true" className="block px-3 pt-3 pb-1" style={{ ...TYPE.fieldLabel, fontWeight: 600, color: COLORS.inkMuted }}>{command.group}</span>
            )}
            <div
              id={optionId(index)}
              role="option"
              aria-selected={index === current}
              onClick={() => choose(command)}
              onPointerMove={() => { if (index !== current) setActive(index); }}
              className="relative flex items-center gap-3 px-3 min-h-[44px] cursor-pointer"
              style={{ ...TYPE.body, lineHeight: 1.3, borderRadius: "var(--ws-radius)", color: COLORS.ink, fontWeight: index === current ? 600 : 400, backgroundColor: index === current ? COLORS.accentSoft : undefined }}
            >
              {index === current && <span aria-hidden="true" className="absolute left-0" style={{ top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: COLORS.accent }} />}
              <span className="w-[18px] flex justify-center" style={{ color: index === current ? COLORS.accent : COLORS.inkMuted }}>
                {command.icon ? <Icon name={command.icon} size={16} /> : <StatusDot color={command.dot ?? COLORS.slate} />}
              </span>
              <span className="min-w-0 flex-1 truncate">{command.label}</span>
              {command.detail && <span className="max-w-[50%] shrink-0 truncate" style={{ ...TYPE.caption, fontWeight: 400, color: COLORS.inkMuted }}>{command.detail}</span>}
            </div>
          </li>
        ))}
      </ul>
      {/* Always there, so that a screen reader hears it when it fills. */}
      <p role="status" className={isCut ? "px-5 py-2.5" : "sr-only"} style={{ ...TYPE.body, color: COLORS.inkMuted, borderTop: isCut ? `1px solid ${COLORS.hairline}` : undefined }}>{isCut ? "Type more to narrow this" : ""}</p>
      {found.length === 0 && (
        <div role="status" className="px-5 pb-5">
          <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Nothing matches “{query.trim()}”.</p>
          <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            {scope === "properties" ? "Try part of the street or the city, or analyze it as a new property." : "Try part of an address, a city, a client's name, or a page such as Scenarios or Reports."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <SecondaryButton onClick={() => { setQuery(""); setActive(0); inputRef.current?.focus(); }}>Clear the search</SecondaryButton>
            <SecondaryButton onClick={() => { onClose(); actions.onAddProperty(); }}>Analyze a property</SecondaryButton>
          </div>
        </div>
      )}
      <p className="hidden md:flex items-center gap-4 px-5 py-2.5" style={{ ...TYPE.source, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}` }}>
        <span><kbd className="ws-kbd">↑</kbd> <kbd className="ws-kbd">↓</kbd> to move</span>
        <span><kbd className="ws-kbd">Enter</kbd> to open</span>
        <span><kbd className="ws-kbd">Esc</kbd> to close</span>
      </p>
    </>
  );
}

export default function CommandMenu(props: CommandMenuProps) {
  const { commandScope, setCommandScope } = useWorkspace();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandScope("all");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandScope]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (commandScope !== null && !dialog.open) dialog.showModal();
    if (commandScope === null && dialog.open) dialog.close();
  }, [commandScope]);

  const close = () => {
    // Closed here as well as by the effect, so focus is back before a command moves it.
    dialogRef.current?.close();
    setCommandScope(null);
  };
  return (
    <dialog
      ref={dialogRef}
      aria-label={commandScope === "properties" ? "Switch property" : "Search the workspace"}
      onClose={() => setCommandScope(null)}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      className="ws-command no-print"
    >
      {commandScope !== null && <Palette {...props} scope={commandScope} onClose={close} />}
    </dialog>
  );
}
