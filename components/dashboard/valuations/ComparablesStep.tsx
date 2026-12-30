"use client";

/**
 * components/dashboard/valuations/ComparablesStep.tsx
 *
 * Step two: the comparable homes. The agent first confirms they may use the
 * data, then chooses from the suggested homes, types homes in or reads them
 * from a CSV file.
 */

import { useId, useRef, useState } from "react";
import { ORDER_RULE, closestFirst, comparisonText, lastTypedSource } from "../../../lib/comparableSuggestions";
import { MAX_VALUATION_COMPARABLES, changeComparable, withComparables, type NewComparable, type Valuation, type ValuationComparable, type ValuationProperty } from "../../../lib/valuations";
import { MIN_SALES } from "../../../lib/valuationRange";
import { Card, SecondaryButton } from "../cards";
import { dayText, sqftText } from "../listings/listingText";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction, formatCurrency, type DataTableColumn } from "../ui";
import { draftKey, useDraftShelf, type DraftShelf } from "../useKeptDraft";
import type { PanelProps } from "../PremiumDashboard";
import ComparableEntry from "./ComparableEntry";
import CsvImport from "./CsvImport";
import SuggestedHomes from "./SuggestedHomes";
import type { PatchValuation } from "./useValuationDesk";

const withIds = (homes: readonly NewComparable[]) => homes.map((home) => ({ ...home, id: crypto.randomUUID() }));
const roomsText = ({ bedrooms, bathrooms }: ValuationComparable): string => (bedrooms === null && bathrooms === null ? "Not given" : `${bedrooms ?? "?"} bed, ${bathrooms ?? "?"} bath`);

interface RowActions {
  onEdit: (id: string) => void;
  onRemove: (home: ValuationComparable) => void;
}

const columnsFor = (property: ValuationProperty, today: string, { onEdit, onRemove }: RowActions): DataTableColumn<ValuationComparable>[] => [
  {
    key: "address", label: "Home", isRowHeader: true, minWidth: 230, sortValue: ({ address }) => address,
    cell: (home) => (
      <span className="block min-w-0 break-words" style={{ ...TYPE.body, fontWeight: 600 }}>
        {home.address}
        <span className="block" style={{ fontWeight: 400, color: COLORS.ink }}>{comparisonText(home, property, today)}</span>
        <span className="block" style={{ ...TYPE.caption, fontWeight: 400, color: COLORS.inkMuted }}>{home.source || "Source not named"}</span>
      </span>
    ),
  },
  { key: "kind", label: "Status", sortValue: ({ kind }) => kind, cell: ({ kind, isIncluded }) => `${kind === "sold" ? "Sold" : "For sale"}${isIncluded ? "" : ", left out"}` },
  { key: "price", label: "Price", isNumeric: true, color: COLORS.ink, sortValue: ({ price }) => price, cell: ({ price }) => formatCurrency(price) },
  { key: "soldOn", label: "Sale date", sortFirstDirection: "descending", sortValue: ({ soldOn }) => soldOn, cell: ({ soldOn, kind }) => (soldOn !== null ? dayText(soldOn) : kind === "sold" ? "Not given" : "Not sold") },
  { key: "sqft", label: "Size", isNumeric: true, sortValue: ({ sqft }) => sqft, cell: ({ sqft }) => (sqft === null ? "Not given" : sqftText(sqft)) },
  { key: "rooms", label: "Rooms", cell: roomsText },
  { key: "distance", label: "Distance", isNumeric: true, sortValue: ({ distanceMiles }) => distanceMiles, cell: ({ distanceMiles }) => (distanceMiles === null ? "Not given" : `${distanceMiles} mi`) },
  {
    key: "actions", label: "Change",
    cell: (home) => (
      <span className="inline-flex flex-wrap items-center gap-x-4">
        <TextAction className="min-h-[44px]" onClick={() => onEdit(home.id)}>Edit<span className="sr-only"> {home.address}</span></TextAction>
        <TextAction className="min-h-[44px]" onClick={() => onRemove(home)}>Remove<span className="sr-only"> {home.address}</span></TextAction>
      </span>
    ),
  },
];

function DataRights({ isConfirmed, problem, onChange }: { isConfirmed: boolean; problem: string | null; onChange: (isConfirmed: boolean) => void }) {
  const id = useId();
  return (
    <Card title="Your right to use the data" titleId={`${id}-title`}>
      <label className="flex min-h-[44px] items-start gap-3 max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>
        <input type="checkbox" checked={isConfirmed} aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${id}-problem` : undefined} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
        I have the right to use this data and to show it to my client, for example under my MLS agreement.
      </label>
      {problem && <p id={`${id}-problem`} role="alert" className="mt-1" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Card>
  );
}

type Mode = { kind: "list" } | { kind: "add" } | { kind: "import" } | { kind: "suggest" } | { kind: "edit"; id: string };
const LIST: Mode = { kind: "list" };

/** What is typed about one home is kept under its id, or under "new" for one that is being added. */
export const entryName = (valuationId: string, homeId: string | null): string => `${draftKey("compared", valuationId)}/${homeId === null ? "new" : `home:${encodeURIComponent(homeId)}`}`;

/** Open again on the home where something was typed and not saved. */
function firstMode(shelf: DraftShelf, { id, comparables }: Valuation): Mode {
  if (shelf.find(entryName(id, null)) !== null) return { kind: "add" };
  const home = comparables.find((comparable) => shelf.find(entryName(id, comparable.id)) !== null);
  return home === undefined ? LIST : { kind: "edit", id: home.id };
}

interface ComparablesStepProps extends Pick<PanelProps, "onNavigate"> {
  valuation: Valuation;
  today: string;
  onPatch: PatchValuation;
}

export default function ComparablesStep({ valuation, today, onPatch, onNavigate }: ComparablesStepProps) {
  const shelf = useDraftShelf();
  const [mode, setMode] = useState<Mode>(() => firstMode(shelf, valuation));
  const [problem, setProblem] = useState<string | null>(null);
  /** Kept here, so looking at another form does not lose what was ticked. */
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const [removed, setRemoved] = useState<{ home: ValuationComparable; at: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { comparables, hasDataRights, property } = valuation;
  const lastSource = lastTypedSource(comparables);
  const soldHomes = comparables.filter(({ kind }) => kind === "sold");
  const soldCount = soldHomes.length;
  const ordered = [...closestFirst(soldHomes, property, today), ...comparables.filter(({ kind }) => kind === "asking")];
  const leftOutCount = comparables.filter(({ kind, isIncluded }) => kind === "sold" && !isIncluded).length;
  const editing = mode.kind === "edit" ? comparables.find(({ id }) => id === mode.id) ?? null : null;

  const openForm = (next: Mode) => {
    setRemoved(null);
    if (!hasDataRights) setProblem("Confirm this first. Then you can add homes.");
    else if (next.kind !== "edit" && comparables.length >= MAX_VALUATION_COMPARABLES) setProblem(`A valuation holds up to ${MAX_VALUATION_COMPARABLES} homes. Remove one to add another.`);
    else { setProblem(null); setMode(next); }
  };
  const close = () => {
    setMode(LIST);
    window.requestAnimationFrame(() => listRef.current?.focus());
  };
  const add = (homes: readonly NewComparable[]) => onPatch((current) => ({ comparables: withComparables(current.comparables, withIds(homes)) }), `${homes.length} ${homes.length === 1 ? "home" : "homes"} added.`);
  const remove = (home: ValuationComparable) => {
    const at = comparables.findIndex(({ id }) => id === home.id);
    const wrong = onPatch((current) => ({ comparables: current.comparables.filter(({ id }) => id !== home.id) }), `${home.address} was removed.`);
    setProblem(wrong);
    if (wrong === null) {
      setRemoved({ home, at });
      shelf.forget(entryName(valuation.id, home.id));
      if (mode.kind === "edit" && mode.id === home.id) setMode(LIST);
    }
    listRef.current?.focus();
  };
  const putBack = () => {
    if (removed === null) return;
    const { home, at } = removed;
    setProblem(onPatch((current) => ({ comparables: [...current.comparables.slice(0, at), home, ...current.comparables.slice(at)] }), `${home.address} is back.`));
    setRemoved(null);
    listRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-5">
      <DataRights isConfirmed={hasDataRights} problem={hasDataRights ? null : problem} onChange={(isConfirmed) => setProblem(onPatch(() => ({ hasDataRights: isConfirmed }), isConfirmed ? "Confirmed." : "No longer confirmed."))} />
      {mode.kind === "add" && <Card title="Add a home" titleId="add-home-title"><ComparableEntry draftName={entryName(valuation.id, null)} home={null} others={comparables} subjectAddress={property.address} lastSource={lastSource} today={today} onSave={(home) => add([home])} onClose={close} /></Card>}
      {mode.kind === "suggest" && <Card title="Suggested homes" titleId="suggested-homes-title"><SuggestedHomes valuation={valuation} today={today} ticked={ticked} onTick={setTicked} onAdd={add} onClose={() => { setTicked([]); close(); }} onNavigate={onNavigate} /></Card>}
      {mode.kind === "import" && <Card title="Import from a CSV file" titleId="import-title"><CsvImport valuation={valuation} lastSource={lastSource} today={today} onAdd={add} onClose={close} /></Card>}
      {editing !== null && (
        <Card title={`Edit ${editing.address}`} titleId="edit-home-title">
          <ComparableEntry
            key={editing.id} draftName={entryName(valuation.id, editing.id)} home={editing} others={comparables.filter(({ id }) => id !== editing.id)} subjectAddress={property.address} lastSource={lastSource} today={today}
            onSave={(_, edits) => onPatch((current) => ({ comparables: changeComparable(current.comparables, editing.id, () => edits) }), `${edits.address ?? editing.address} saved.`)} onClose={close}
          />
        </Card>
      )}
      <div ref={listRef} tabIndex={-1} style={{ outline: "none" }}>
        <Card
          title="Comparable homes" titleId="comparable-homes-title"
          description={comparables.length === 0 ? undefined : `${soldCount} sold${leftOutCount > 0 ? `, ${leftOutCount} of them left out,` : ""} and ${comparables.length - soldCount} for sale. The value range needs at least ${MIN_SALES} included homes that sold.`}
          action={mode.kind === "list" ? (
            <div className="flex flex-wrap gap-2">
              <SecondaryButton size="md" onClick={() => openForm({ kind: "suggest" })}>Suggest homes</SecondaryButton>
              <SecondaryButton size="md" onClick={() => openForm({ kind: "add" })}>Add a home</SecondaryButton>
              <SecondaryButton size="md" onClick={() => openForm({ kind: "import" })}>Import a CSV file</SecondaryButton>
            </div>
          ) : undefined}
        >
          <div className="flex flex-col gap-3">
            {hasDataRights && problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
            {removed && <p style={{ ...TYPE.body, color: COLORS.ink }}>{removed.home.address} was removed. <TextAction className="min-h-[44px]" onClick={putBack}>Undo</TextAction></p>}
            {comparables.length === 0
              ? <EmptyState title="No homes yet">Choose homes near the property that sold recently and are close to it in size. Homes for sale can be added too. They show what your client competes with and never count toward the value range.</EmptyState>
              : (
                <>
                  {soldCount > 1 && <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{ORDER_RULE}{soldCount < comparables.length && " Homes for sale come after the sales."}</p>}
                  <div className="min-w-0 overflow-x-auto"><DataTable caption="Comparable homes" mobile="stack" columns={columnsFor(property, today, { onEdit: (id) => openForm({ kind: "edit", id }), onRemove: remove })} rows={ordered} rowKey={({ id }) => id} /></div>
                </>
              )}
          </div>
        </Card>
      </div>
    </div>
  );
}
