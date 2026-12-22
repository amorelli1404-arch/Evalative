"use client";

/**
 * components/dashboard/PropertyCollection.tsx
 *
 * Every property, searched, filtered, sorted and shown as cards or a table,
 * with the arrangement kept under a name as a saved view. The rules are in
 * lib/propertyQuery.ts; the current arrangement lives in the workspace
 * preferences, so it is the same on the next visit.
 */

import { useDeferredValue, useState, type FormEvent } from "react";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import {
  ANY_CLIENT, CASH_FILTERS, DEFAULT_PROPERTY_QUERY, LAYOUTS, NO_CLIENT, SORTS, STATUS_FILTERS,
  activeFilterCount, applyPropertyQuery, clientFilter, isSameQuery, type PropertyQuery,
} from "../../lib/propertyQuery";
import type { PropertyRecord } from "../../lib/propertyRecords";
import { formatAsOf } from "../../lib/sourceMeta";
import { MAX_VIEW_NAME_LENGTH, SAVE_VIEW_ERROR_COPY, addSavedView, saveViewError } from "../../lib/workspacePrefs";
import PropertyCards, { movementColor, type OpenRecord } from "./PropertyCards";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { EmptyState, StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { DataTable, INPUT_STYLE, PrimaryButton, TextAction, formatEstimate, formatSignedCurrency } from "./ui";
import { Icon } from "./workspace/icons";
import { useKnownRecords } from "./useKnownRecords";
import { RECORD_STATUS_COLOR } from "./workspace/recordStatus";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const TABLE_MIN_WIDTH_PX = 860;

function Choice({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (value: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="ws-input h-9 px-2 border max-w-[180px]" style={{ ...INPUT_STYLE, ...TYPE.caption, fontSize: "13px", borderColor: COLORS.lineStrong }}>
      {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  );
}

function SaveViewForm({ onDone }: { onDone: () => void }) {
  const { prefs, updatePrefs } = useWorkspace();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = saveViewError(prefs.savedViews, name);
    if (problem) {
      setError(SAVE_VIEW_ERROR_COPY[problem]);
      return;
    }
    const id = `view-${Date.now().toString(36)}`;
    updatePrefs((current) => ({ ...current, savedViews: addSavedView(current.savedViews, name, current.propertyQuery, id) }));
    onDone();
  };
  return (
    <form onSubmit={submit} className="ws-enter flex flex-wrap items-center gap-2 mt-3">
      <input autoFocus aria-label="Name for this view" placeholder="Name this view" value={name} maxLength={MAX_VIEW_NAME_LENGTH} onChange={(event) => setName(event.target.value)} className="ws-input h-9 px-3 border w-56" style={{ ...INPUT_STYLE, ...TYPE.body }} />
      <PrimaryButton type="submit" size="sm">Save view</PrimaryButton>
      <TextAction onClick={onDone}>Cancel</TextAction>
      {error && <span role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{error}</span>}
    </form>
  );
}

/** "All properties" and the saved views, as a strip above the filters. */
function ViewStrip({ query, onQuery }: { query: PropertyQuery; onQuery: (query: PropertyQuery) => void }) {
  const { prefs, updatePrefs } = useWorkspace();
  if (prefs.savedViews.length === 0) return null;
  const views = [{ id: "all", name: "All properties", query: { ...DEFAULT_PROPERTY_QUERY, layout: query.layout } }, ...prefs.savedViews];
  return (
    <ul className="flex flex-wrap gap-1 mb-4" aria-label="Saved views">
      {views.map((view) => {
        const isOpen = isSameQuery(query, view.query);
        return (
          <li key={view.id} className="inline-flex items-center" style={{ borderRadius: "var(--ws-radius)", backgroundColor: isOpen ? COLORS.raised : undefined }}>
            <button type="button" aria-pressed={isOpen} onClick={() => onQuery(view.query)} className="ws-quick px-3 h-8" style={{ ...TYPE.caption, fontSize: "13px", fontWeight: isOpen ? 600 : 450, color: isOpen ? COLORS.ink : COLORS.inkMuted, borderRadius: "var(--ws-radius)" }}>{view.name}</button>
            {isOpen && view.id !== "all" && (
              <button type="button" aria-label={`Remove the view ${view.name}`} onClick={() => updatePrefs((current) => ({ ...current, savedViews: current.savedViews.filter((other) => other.id !== view.id) }))} className="ws-icon-button"><Icon name="close" size={12} /></button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function LayoutSwitch({ layout, onChange }: { layout: PropertyQuery["layout"]; onChange: (layout: PropertyQuery["layout"]) => void }) {
  return (
    <div role="radiogroup" aria-label="Layout" onKeyDown={handleRadioKeys} className="flex p-0.5" style={{ border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
      {(Object.keys(LAYOUTS) as PropertyQuery["layout"][]).map((key, index) => (
        <button key={key} type="button" role="radio" aria-checked={layout === key} aria-label={LAYOUTS[key]} title={LAYOUTS[key]} tabIndex={radioTabIndex(layout === key, index, true)} onClick={() => onChange(key)} className="ws-icon-button" style={{ width: 32, height: 30, color: layout === key ? COLORS.ink : COLORS.inkFaint, backgroundColor: layout === key ? COLORS.raised : undefined }}>
          <Icon name={key} size={16} />
        </button>
      ))}
    </div>
  );
}

function RecordTable({ records, onOpen }: { records: PropertyRecord[]; onOpen: OpenRecord }) {
  const missing = "—";
  return (
    <DataTable
      caption="Your properties"
      rows={records}
      rowKey={(row) => row.id}
      mobile="stack"
      minWidth={TABLE_MIN_WIDTH_PX}
      isRowEmphasised={(row) => row.isActive}
      columns={[
        {
          key: "name", label: "Property", isRowHeader: true, minWidth: 220,
          cell: (row) => (
            <>
              <button type="button" onClick={() => onOpen(row, "overview")} className="ws-link text-left" style={{ fontWeight: 550, color: COLORS.ink }}>{row.title}</button>
              <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{[row.locality, row.propertyType].filter(Boolean).join(" · ")}</span>
            </>
          ),
        },
        { key: "status", label: "Status", cell: (row) => <span className="inline-flex items-center gap-2 whitespace-nowrap" style={{ color: COLORS.inkMuted }}><StatusDot color={RECORD_STATUS_COLOR[row.status]} />{row.statusLabel}</span> },
        { key: "client", label: "Client", color: COLORS.inkMuted, cell: (row) => row.client ?? missing },
        { key: "value", label: "Value", isNumeric: true, color: COLORS.ink, cell: (row) => (row.value === null ? missing : formatEstimate(row.value)) },
        { key: "change", label: "Change", isNumeric: true, cell: (row) => (row.movement ? <span style={{ color: movementColor(row.movement.changeAmount) }}>{formatSignedPercent(row.movement.changePercent)}</span> : missing) },
        { key: "cash", label: "Cash flow / mo", isNumeric: true, cell: (row) => (row.monthlyCashFlow === null ? missing : <span style={{ color: row.monthlyCashFlow < 0 ? COLORS.clay : COLORS.moss }}>{formatSignedCurrency(row.monthlyCashFlow)}</span>) },
        { key: "yield", label: "Gross yield", isNumeric: true, cell: (row) => (row.grossYieldPercent === null ? missing : formatPercent(row.grossYieldPercent)) },
        { key: "valued", label: "Last valued", isNumeric: true, cell: (row) => (row.valuedAt ? formatAsOf(row.valuedAt) ?? missing : missing) },
      ]}
    />
  );
}

export default function PropertyCollection({ onOpen }: { onOpen: OpenRecord }) {
  const { prefs, updatePrefs } = useWorkspace();
  const records = useKnownRecords();
  const [isNaming, setIsNaming] = useState(false);
  const query = prefs.propertyQuery;
  const setQuery = (next: PropertyQuery) => updatePrefs((current) => ({ ...current, propertyQuery: next }));
  const found = applyPropertyQuery(records, useDeferredValue(query));
  const filters = activeFilterCount(query);
  const clients = Array.from(new Set(records.map((record) => record.client).filter((name): name is string => name !== null))).sort();
  const clientOptions: Record<string, string> = { [ANY_CLIENT]: "Any client", ...Object.fromEntries(clients.map((name) => [clientFilter(name), name])), [NO_CLIENT]: "No client" };
  // A view can name a client no property has any more; the filter still has to be visible to be removed.
  const options = query.client in clientOptions ? clientOptions : { ...clientOptions, [query.client]: query.client.replace(/^client:/, "") };
  const isSaved = prefs.savedViews.some((view) => isSameQuery(view.query, query));
  const canSave = !isSaved && !isSameQuery(query, { ...DEFAULT_PROPERTY_QUERY, layout: query.layout });

  return (
    <div>
      <ViewStrip query={query} onQuery={setQuery} />
      <div className="no-print flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search your properties</span>
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: COLORS.inkFaint }}><Icon name="search" size={15} /></span>
          <input type="search" value={query.text} maxLength={80} placeholder="Address, city or client" onChange={(event) => setQuery({ ...query, text: event.target.value })} className="ws-input w-full h-9 pl-8 pr-2 border" style={{ ...INPUT_STYLE, ...TYPE.body, borderColor: COLORS.lineStrong }} />
        </label>
        <Choice label="Status" value={query.status} options={STATUS_FILTERS} onChange={(status) => setQuery({ ...query, status: status as PropertyQuery["status"] })} />
        <Choice label="Cash flow" value={query.cash} options={CASH_FILTERS} onChange={(cash) => setQuery({ ...query, cash: cash as PropertyQuery["cash"] })} />
        {(clients.length > 0 || query.client !== ANY_CLIENT) && <Choice label="Client" value={query.client} options={options} onChange={(client) => setQuery({ ...query, client })} />}
        <span className="hidden md:block flex-1" />
        <Choice label="Sort by" value={query.sort} options={SORTS} onChange={(sort) => setQuery({ ...query, sort: sort as PropertyQuery["sort"] })} />
        <LayoutSwitch layout={query.layout} onChange={(layout) => setQuery({ ...query, layout })} />
      </div>

      <div className="mt-3 mb-5 min-h-[24px] flex flex-wrap items-center gap-x-5 gap-y-1">
        <p role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {filters > 0 ? `${found.length} of ${records.length} properties` : `${records.length} ${records.length === 1 ? "property" : "properties"}`}
        </p>
        {filters > 0 && <TextAction onClick={() => setQuery({ ...DEFAULT_PROPERTY_QUERY, sort: query.sort, layout: query.layout })}>Clear filters</TextAction>}
        {canSave && !isNaming && <TextAction onClick={() => setIsNaming(true)}>Save as a view</TextAction>}
      </div>
      {isNaming && <div className="-mt-4 mb-5"><SaveViewForm onDone={() => setIsNaming(false)} /></div>}

      {found.length === 0 ? (
        <EmptyState title="No property matches">Change or clear the filters to see the rest.</EmptyState>
      ) : query.layout === "table" ? (
        <RecordTable records={found} onOpen={onOpen} />
      ) : (
        <PropertyCards records={found} onOpen={onOpen} />
      )}
    </div>
  );
}
