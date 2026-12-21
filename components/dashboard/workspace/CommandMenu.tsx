"use client";

/**
 * components/dashboard/workspace/CommandMenu.tsx
 *
 * Search across the workspace: every view, every property and a few actions,
 * from Ctrl+K (or Cmd+K) or the sidebar. Limited to properties it is also the
 * property switcher. A native modal <dialog> keeps focus inside and hands it
 * back on close; the list follows the combobox pattern, so focus stays in
 * the field while the arrow keys move the choice.
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { searchCommands, type CommandEntry } from "../../../lib/commandSearch";
import { ROLE_LABEL } from "../../../lib/workspacePrefs";
import { WORKSPACE_SECTIONS } from "../../../lib/workspaceNav";
import { StatusDot } from "../states";
import { COLORS, TYPE } from "../theme";
import { formatEstimate } from "../ui";
import type { TabKey } from "../PremiumDashboard";
import { Icon, type IconName } from "./icons";
import { RECORD_STATUS_COLOR } from "./recordStatus";
import { useWorkspace, type CommandScope } from "./WorkspaceProvider";

interface Command extends CommandEntry {
  group: "Properties" | "Go to" | "Actions";
  detail?: string;
  icon?: IconName;
  dot?: string;
  run: () => void;
}

interface CommandMenuProps {
  onNavigate: (tab: TabKey) => void;
  onAddProperty: () => void;
  onPrint: () => void;
}

const LIST_ID = "ws-command-list";
const optionId = (index: number) => `ws-command-${index}`;

function useCommands(scope: CommandScope, { onNavigate, onAddProperty, onPrint }: CommandMenuProps): Command[] {
  const { records, openRecord, prefs, updatePrefs } = useWorkspace();
  return useMemo(() => {
    const properties: Command[] = [
      ...records.map((record): Command => ({
        id: `property:${record.id}`, group: "Properties", label: record.title, keywords: `${record.locality} ${record.client ?? ""}`,
        detail: record.value === null ? record.statusLabel : formatEstimate(record.value), dot: RECORD_STATUS_COLOR[record.status],
        run: () => { openRecord(record.id); onNavigate("overview"); },
      })),
      { id: "property:sample", group: "Properties", label: "Sample property", keywords: "demo example", detail: "Illustrative figures", dot: COLORS.ochre, run: () => { openRecord(null); onNavigate("overview"); } },
      { id: "action:add", group: "Actions", label: "Add a property", keywords: "new address connect", icon: "plus", run: onAddProperty },
    ];
    if (scope === "properties") return properties;
    const views = WORKSPACE_SECTIONS.flatMap((section) =>
      section.views.map((view): Command => ({
        id: `view:${view.key}`, group: "Go to", label: view.label, keywords: section.label, icon: section.key,
        detail: section.views.length > 1 ? section.label : undefined, run: () => onNavigate(view.key),
      })),
    );
    const otherRole = prefs.role === "owner" ? "agency" : "owner";
    return [
      ...properties.slice(0, -1),
      ...views,
      properties[properties.length - 1],
      { id: "action:print", group: "Actions", label: "Print the analysis", keywords: "pdf export", icon: "print", run: onPrint },
      { id: "action:role", group: "Actions", label: `Switch to the ${ROLE_LABEL[otherRole].toLowerCase()} dashboard`, keywords: "layout role", icon: "home", run: () => { updatePrefs((p) => ({ ...p, role: otherRole })); onNavigate("home"); } },
      { id: "action:sidebar", group: "Actions", label: prefs.isSidebarCollapsed ? "Expand the sidebar" : "Collapse the sidebar", icon: "sidebar", run: () => updatePrefs((p) => ({ ...p, isSidebarCollapsed: !p.isSidebarCollapsed })) },
    ];
  }, [records, openRecord, prefs.role, prefs.isSidebarCollapsed, updatePrefs, scope, onNavigate, onAddProperty, onPrint]);
}

function Palette({ scope, onClose, ...actions }: CommandMenuProps & { scope: CommandScope; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const commands = useCommands(scope, actions);
  const found = searchCommands(commands, query);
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
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={LIST_ID}
          aria-activedescendant={found.length > 0 ? optionId(current) : undefined}
          aria-autocomplete="list"
          aria-label={scope === "properties" ? "Find a property" : "Search properties, views and actions"}
          placeholder={scope === "properties" ? "Find a property" : "Search properties, views and actions"}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className="ws-command-input w-full bg-transparent py-4"
          style={{ ...TYPE.body, fontSize: "16px", color: COLORS.ink, outline: "none" }}
        />
        <button type="button" onClick={onClose} aria-label="Close" className="ws-icon-button"><Icon name="close" size={16} /></button>
      </div>
      <ul ref={listRef} id={LIST_ID} role="listbox" aria-label="Results" className="ws-scroll overflow-y-auto p-2" style={{ maxHeight: "min(420px, 56vh)" }}>
        {found.map((command, index) => (
          <li key={command.id} role="presentation">
            {query.trim() === "" && command.group !== found[index - 1]?.group && (
              <span aria-hidden="true" className="block px-3 pt-3 pb-1.5" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>{command.group}</span>
            )}
            <div
              id={optionId(index)}
              role="option"
              aria-selected={index === current}
              onClick={() => choose(command)}
              onPointerMove={() => { if (index !== current) setActive(index); }}
              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer"
              style={{ ...TYPE.body, lineHeight: 1.3, borderRadius: "var(--ws-radius)", color: COLORS.ink, backgroundColor: index === current ? COLORS.raised : undefined }}
            >
              <span className="w-[18px] flex justify-center" style={{ color: COLORS.inkMuted }}>
                {command.icon ? <Icon name={command.icon} size={16} /> : <StatusDot color={command.dot ?? COLORS.slate} />}
              </span>
              <span className="min-w-0 flex-1 truncate">{command.label}</span>
              {command.detail && <span className="shrink-0" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{command.detail}</span>}
            </div>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p role="status" className="px-5 pb-5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing matches “{query.trim()}”.</p>}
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
