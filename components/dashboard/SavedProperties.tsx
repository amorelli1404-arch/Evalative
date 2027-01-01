"use client";

/**
 * components/dashboard/SavedProperties.tsx
 *
 * Properties saved in this browser: save the workspace's current figures
 * under a name, open one back into the workspace, and compare them all.
 * These are the user's own figures -- labelled as such, never as synced or
 * market data. Rules and arithmetic: lib/localPortfolio.ts.
 *
 * Removing one also removes everything else this browser keeps for it
 * (lib/propertySlots.ts, lib/photoStore.ts), so the confirmation lists it.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useIsShared } from "./agency/AgencyAccountProvider";
import KeptWhere from "./agency/KeptWhere";
import WaitingForAccount from "./agency/WaitingForAccount";
import { useAccountId } from "./agency/useAccountId";
import { NothingChosen } from "./agency/PeopleFilter";
import { titled, useIsHomeShown, usePeopleChoice } from "./agency/usePeopleChoice";
import { useWorkScope } from "./agency/useWorkScope";
import { WHO_SEES, type WorkScope } from "../../lib/agency/workScope";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, fullListText, localTotals, matchesSaved, type LocalPortfolioRow, type LocalPortfolioTotals } from "../../lib/localPortfolio";
import { clearOwnDraft } from "../../lib/ownDraft";
import { deletePropertyPhotos } from "../../lib/photoStore";
import { leadCounts, type RankMetric } from "../../lib/propertyComparison";
import { clearPropertyFacts } from "../../lib/propertyFacts";
import { asChange, confirmFigures, enteredFigures, notesWhenSaved, readConfirmedFigures, type EnteredFigures } from "../../lib/enteredFigures";
import { removeMonthlyHome } from "./monthly/removeMonthlyHome";
import { copySampleWork, hasSlotWork, removePropertySlots } from "../../lib/propertySlots";
import { useAssumptions } from "./AssumptionsContext";
import { Card, Notice, SecondaryButton, StatGrid, StatTile, signTone } from "./cards";
import { EmptyState } from "./states";
import { COLORS, TYPE } from "./theme";
import { DataTable, INPUT_STYLE, SourceNote, formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import { useLocalPortfolio } from "./useLocalPortfolio";
import { FACTS_CHANGED_EVENT, factStore } from "./usePropertyFacts";
import { ownDraftStore, useWorkspace } from "./workspace/WorkspaceProvider";

const METRIC_WORDS: Record<RankMetric, string> = {
  value: "highest value",
  valuePerSqft: "lowest price per sq ft",
  grossYieldPercent: "highest gross yield",
  monthlyCashFlow: "best monthly cash flow",
  monthlyRent: "highest rent",
  equity: "most equity",
};

const NOTES_REFUSED = "The property was saved, but this browser refused to note which figures you typed, so some may read as not entered.";
/** Whose properties the list has, where an agency keeps work apart. */
const WHOSE_PROPERTIES: Record<WorkScope, string> = { own: "Your properties", team: "Your team's properties", all: "The whole agency's properties" };
const dash = "—";
const money = (value: number | null) => (value === null ? dash : formatCurrency(value));
const signed = (value: number | null) => (value === null ? dash : formatSignedCurrency(value));
const percent = (value: number | null) => (value === null ? dash : formatPercent(value));

const inWords = (items: readonly string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const BODY = { ...TYPE.body, color: COLORS.ink } as const;

/** Asks before a removal and says what goes with it. */
function RemoveConfirmation({ name, isOpen, onConfirm, onCancel }: { name: string; isOpen: boolean; onConfirm: () => void; onCancel: () => void }) {
  const titleId = useId();
  const textId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { keepRef.current?.focus(); }, []);
  return (
    <div role="group" aria-labelledby={titleId} aria-describedby={textId} className="mb-4">
      <Notice
        tone="negative"
        title={<span id={titleId}>Remove {name}?</span>}
        actions={
          <>
            <button type="button" className="ws-secondary px-4 min-h-[44px] text-[16px]" aria-describedby={textId} onClick={onConfirm}><span style={{ color: COLORS.clay }}>Yes, remove</span></button>
            <button ref={keepRef} type="button" className="ws-secondary px-4 min-h-[44px] text-[16px]" onClick={onCancel}>Keep</button>
          </>
        }
      >
        <p id={textId} className="max-w-3xl">
          <KeptWhere shared="It is removed for your whole team. " apart={() => "It is removed for everybody at your agency who can open it. "} here="" />Everything saved for it goes too: its figures and any unsaved changes, the details you entered, photos, scenarios, renovation plans, notes, saved reports, its price history, its place in client updates, and any kitchen plans, projects or contractor reports made for it earlier. A client or listing it belongs to stays, without the property. Follow-ups you wrote about it stay too. This cannot be undone.
          {isOpen ? " The workspace then goes back to the sample property." : ""}
        </p>
      </Notice>
    </div>
  );
}

/** Offers work done in the sample workspace to a property that has none of its own. */
function EarlierWorkOffer({ propertyId, name, onDone }: { propertyId: string; name: string; onDone: (message: string) => void }) {
  // Read after mount: the server cannot know what this browser holds.
  const [isOffered, setIsOffered] = useState(false);
  useEffect(() => {
    setIsOffered(!hasSlotWork(factStore, propertyId) && hasSlotWork(factStore, null));
  }, [propertyId]);
  if (!isOffered) return null;

  const bringIn = () => {
    const { copied, failed } = copySampleWork(factStore, propertyId);
    // With nothing copied the offer stays, so the user can try again.
    setIsOffered(copied.length === 0 && failed.length > 0);
    const refused = failed.length > 0 ? `This browser could not store the ${inWords(failed)}. It may be blocking storage or out of space.` : "";
    onDone([copied.length > 0 ? `Copied to ${name}: ${inWords(copied)}.` : "", refused].filter(Boolean).join(" "));
  };
  return (
    <Notice className="mb-4" title="You have earlier scenarios, plans or notes" actions={<SecondaryButton size="md" onClick={bringIn}>Bring in scenarios, plans and notes made earlier</SecondaryButton>}>
      {name} has none of its own yet. The earlier ones were made in the sample workspace and may belong to another property, so check them after copying. The originals stay with the sample property.
    </Notice>
  );
}

function TogetherFigures({ totals }: { totals: LocalPortfolioTotals }) {
  return (
    <div className="mt-6">
      <h4 className="mb-3" style={{ ...BODY, fontWeight: 600 }}>{totals.count} {totals.count === 1 ? "property" : "properties"} together</h4>
      <StatGrid label="Your saved properties together" isPaired>
        <StatTile label="Total value">{formatCurrency(totals.totalValue)}</StatTile>
        <StatTile label="Total loans">{formatCurrency(totals.totalLoans)}</StatTile>
        <StatTile label="Total equity">{formatCurrency(totals.totalEquity)}</StatTile>
        <StatTile label="Loans as a share of value">{percent(totals.loanToValuePercent)}</StatTile>
        <StatTile label="Rent per month">{formatCurrency(totals.monthlyRent)}</StatTile>
        <StatTile label="Cash flow per month" tone={signTone(totals.monthlyCashFlow)}>{formatSignedCurrency(totals.monthlyCashFlow)}</StatTile>
        <StatTile label="Gross yield overall">{percent(totals.grossYieldPercent)}</StatTile>
        <StatTile label="Cash needed to buy them all">{formatCurrency(totals.capitalRequired)}</StatTile>
      </StatGrid>
    </div>
  );
}

function HowTheyCompare({ countedCount, leaders, totals }: { countedCount: number; leaders: ReturnType<typeof leadCounts>; totals: LocalPortfolioTotals }) {
  return (
    <div className="mt-5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
      <h4 className="mb-1" style={{ ...BODY, fontWeight: 600 }}>How they compare</h4>
      {countedCount < 2 ? (
        <p>Save a second property with a price and a rent to see which one leads on what.</p>
      ) : leaders.length === 0 ? (
        <p>No property leads on any measure: the figures are tied.</p>
      ) : (
        <ul className="list-disc pl-5 space-y-1" style={{ color: COLORS.ink }}>
          {leaders.map((lead) => <li key={lead.id}><strong>{lead.address}</strong>: {lead.metrics.map((metric) => METRIC_WORDS[metric]).join(", ")}.</li>)}
        </ul>
      )}
      {totals.negativeCashFlowCount > 0 && (
        <p className="mt-2" style={{ color: COLORS.clay }}>{totals.negativeCashFlowCount} of {totals.count} cost more each month than the rent brings in.</p>
      )}
    </div>
  );
}

/** Wide enough for a street address to break after two or three words, not after each one. */
const NAME_MIN_WIDTH_PX = 140;
const FIELD_CLASS = "ws-input w-full px-3 h-11 border";
const FIELD_STYLE = { ...INPUT_STYLE, ...TYPE.body } as const;
const LABEL_STYLE = { ...TYPE.fieldLabel, color: COLORS.inkMuted } as const;

export default function SavedProperties() {
  const isShared = useIsShared();
  const scope = useWorkScope();
  const { name: choiceName, showOwn } = usePeopleChoice();
  const isShown = useIsHomeShown();
  const { assumptions, applyAssumptions, wasTyped, wasReset, connectedProperty } = useAssumptions();
  const { records, openRecord, adoptOwnRecord } = useWorkspace();
  const portfolio = useLocalPortfolio();
  const accountId = useAccountId();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const removeButtonId = useId();

  const isOnSample = connectedProperty.propertyId === null;

  /** Says what happened, and takes the focus from a control that is about to disappear. */
  const announce = (message: string) => {
    setStatus(message);
    statusRef.current?.focus();
  };

  const showingId = records.find((record) => record.isActive && record.status === "own")?.id ?? null;
  const showing = portfolio.properties.find((property) => property.id === showingId);
  /** Which figures on screen are the user's although they equal the starting ones. */
  const notes = () => notesWhenSaved(assumptions, showing ? { figures: showing.assumptions, confirmed: readConfirmedFigures(factStore, showing.id) } : null, wasTyped, wasReset());

  const save = () => {
    const result = portfolio.add(name, location, assumptions);
    if ("error" in result) {
      setFormError(result.error);
      return;
    }
    if (!confirmFigures(factStore, result.id, notes())) setStatus(NOTES_REFUSED);
    // The list was announced before its notes were there.
    window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
    setFormError(null);
    setName("");
    setLocation("");
    showOwn();
    // On a connected property this is a copy; that property stays open.
    if (isOnSample) adoptOwnRecord(result.id);
  };
  const replaceWithCurrent = (id: string) => {
    const before = readConfirmedFigures(factStore, id);
    if (!confirmFigures(factStore, id, notes()) || portfolio.update(id, assumptions) === null) {
      confirmFigures(factStore, id, asChange(before));
      announce("This browser refused to keep the change, so nothing was saved. The figures are still on screen.");
      return;
    }
    if (isOnSample) adoptOwnRecord(id);
    setStatus("");
  };

  const hasUnsavedChanges = showing !== undefined && !matchesSaved(showing, assumptions);
  const confirming = portfolio.properties.find((property) => property.id === confirmRemoveId);

  const undoChanges = () => {
    if (!showing) return;
    applyAssumptions(showing.assumptions);
    clearOwnDraft(ownDraftStore, showing.id);
    announce(`${showing.name} is back to its saved figures.`);
  };
  const cancelRemove = () => {
    document.getElementById(`${removeButtonId}-${confirmRemoveId}`)?.focus();
    setConfirmRemoveId(null);
  };
  const remove = async (id: string, propertyName: string) => {
    setConfirmRemoveId(null);
    announce(`Removing ${propertyName}.`);
    portfolio.remove(id);
    // Its figures must not stay on screen as if they were the sample's.
    if (id === showingId) openRecord(null);
    const cleared = [removePropertySlots(factStore, id), clearOwnDraft(ownDraftStore, id), clearPropertyFacts(factStore, id), removeMonthlyHome(id), await deletePropertyPhotos(id)];
    setStatus(
      cleared.every(Boolean)
        ? `${propertyName} was removed, with its photos, plans, projects, notes and reports. Follow-ups you wrote about it stay.`
        : `${propertyName} was removed from the list, but this browser did not allow some of its photos, plans or notes to be deleted. Clearing this site's data in the browser settings removes them.`,
    );
  };
  /** What the user has said about each property. A starting figure is left out of the table and the totals. */
  const recordsById = new Map(records.map((record) => [record.id, record]));
  const known = new Map(portfolio.properties.map((property) => [property.id, enteredFigures(property.assumptions, recordsById.get(property.id)?.confirmed)]));
  const isKnown = (row: LocalPortfolioRow, ...figures: (keyof EnteredFigures)[]) => figures.every((figure) => known.get(row.id)?.[figure]);
  const rows = portfolio.rows.filter(({ id }) => isShown(id));
  const countedRows = rows.filter((row) => isKnown(row, "price", "rent"));
  const leftOutCount = rows.length - countedRows.length;
  const leaders = leadCounts(countedRows).filter((lead) => lead.metrics.length > 0);
  const totals = localTotals(countedRows);
  const isFull = portfolio.properties.length >= portfolio.most;
  if (accountId === undefined) return <WaitingForAccount what="typed-in properties" />;

  return (
    <Card
      titleId="saved-here-title"
      title={titled(choiceName !== null ? "Typed-in properties" : scope !== null ? WHOSE_PROPERTIES[scope] : isShared ? "Your agency's properties" : "Saved in this browser", choiceName)}
      description="Your clients' properties side by side, on the figures you typed in. You can also save the figures now in the workspace here under a name of their own."
    >
      <div className="flex flex-wrap items-end gap-3 mb-2">
        <label className="block grow sm:max-w-xs min-w-[200px]">
          <span className="block mb-1.5" style={LABEL_STYLE}>Name or address</span>
          <input type="text" value={name} maxLength={MAX_NAME_LENGTH} disabled={isFull} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} className={FIELD_CLASS} style={FIELD_STYLE} />
        </label>
        <label className="block grow sm:max-w-xs min-w-[200px]">
          <span className="block mb-1.5" style={LABEL_STYLE}>City, state and ZIP code (optional)</span>
          <input type="text" value={location} maxLength={MAX_LOCATION_LENGTH} disabled={isFull} onChange={(event) => setLocation(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} className={FIELD_CLASS} style={FIELD_STYLE} />
        </label>
        <SecondaryButton size="md" onClick={save} disabled={isFull}>Save the current figures</SecondaryButton>
      </div>
      <p className="mb-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        Saves {formatCurrency(assumptions.homeValue)} at {formatCurrency(assumptions.monthlyRent)}/mo rent and every other figure now in the workspace.
        {isFull ? ` ${fullListText(portfolio.most)}` : ""}
      </p>
      {formError && <p role="alert" className="mb-4" style={{ ...TYPE.caption, color: COLORS.clay }}>{formError}</p>}

      <p ref={statusRef} role="status" tabIndex={-1} className={status === "" ? "sr-only" : "mb-4"} style={BODY}>{status}</p>
      {showing && <EarlierWorkOffer key={showing.id} propertyId={showing.id} name={showing.name} onDone={announce} />}
      {confirming && (
        <RemoveConfirmation key={`remove-${confirming.id}`} name={confirming.name} isOpen={confirming.id === showingId} onConfirm={() => void remove(confirming.id, confirming.name)} onCancel={cancelRemove} />
      )}

      {portfolio.rows.length === 0 ? (
        <EmptyState title="Nothing saved yet">Analyze a property with typed-in figures, or name the current figures above and save them. It appears here with its totals.</EmptyState>
      ) : rows.length === 0 ? <NothingChosen /> : (
        <>
          {/* Large figures can make the row wider than a tablet; the table scrolls then, not the page. */}
          <div className="relative overflow-x-auto print:overflow-visible">
            <DataTable<LocalPortfolioRow>
              caption={isShared ? "Properties saved with your agency" : "Properties saved in this browser"}
              rows={rows}
              isLong
              rowKey={(row) => row.id}
              mobile="stack"
              isRowEmphasised={(row) => row.id === showingId}
              columns={[
                {
                  key: "name",
                  label: "Property",
                  isRowHeader: true,
                  minWidth: NAME_MIN_WIDTH_PX,
                  cell: (row) => (
                    <span className="block">
                      <span className="block" style={{ color: COLORS.ink }}>{row.address}</span>
                      <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
                        {[row.location, row.id === showingId ? (hasUnsavedChanges ? "in the workspace now, with unsaved changes" : "in the workspace now") : "your figures", !isKnown(row, "price") && "no price entered", !isKnown(row, "rent") && "no rent entered"].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  ),
                },
                { key: "value", label: "Value", isNumeric: true, cell: (row) => money(isKnown(row, "price") ? row.value : null) },
                { key: "equity", label: "Equity", isNumeric: true, cell: (row) => money(isKnown(row, "price") ? row.equity : null) },
                { key: "rent", label: "Rent / mo", isNumeric: true, cell: (row) => money(isKnown(row, "rent") ? row.monthlyRent : null) },
                { key: "cashFlow", label: "Cash flow / mo", isNumeric: true, cell: (row) => <span style={{ color: isKnown(row, "price", "rent") && row.monthlyCashFlow !== null && row.monthlyCashFlow < 0 ? COLORS.clay : undefined }}>{signed(isKnown(row, "price", "rent") ? row.monthlyCashFlow : null)}</span> },
                { key: "yield", label: "Gross yield", isNumeric: true, cell: (row) => percent(isKnown(row, "price", "rent") ? row.grossYieldPercent : null) },
                { key: "cap", label: "Cap rate", isNumeric: true, cell: (row) => percent(isKnown(row, "price", "rent") ? row.capRatePercent : null) },
                { key: "coc", label: "Cash-on-cash", isNumeric: true, cell: (row) => percent(isKnown(row, "price", "rent") ? row.cashOnCashPercent : null) },
                {
                  key: "actions",
                  label: "Actions",
                  isNumeric: true,
                  cell: (row) => (
                    <span className="inline-flex flex-wrap justify-end gap-x-4 gap-y-2" style={{ ...TYPE.caption, color: COLORS.ink }}>
                      {row.id !== showingId && <button type="button" className="ws-link min-h-[44px]" onClick={() => openRecord(row.id)}>Open<span className="sr-only"> {row.address}</span></button>}
                      {(row.id !== showingId || hasUnsavedChanges) && <button type="button" className="ws-link min-h-[44px] whitespace-normal text-right" onClick={() => replaceWithCurrent(row.id)}>{row.id === showingId ? "Save changes" : "Replace with current figures"}<span className="sr-only">: {row.address}</span></button>}
                      {row.id === showingId && hasUnsavedChanges && <button type="button" className="ws-link min-h-[44px]" onClick={undoChanges}>Undo changes</button>}
                      <button type="button" id={`${removeButtonId}-${row.id}`} className="ws-link min-h-[44px]" onClick={() => setConfirmRemoveId(row.id)}>Remove<span className="sr-only"> {row.address}</span></button>
                    </span>
                  ),
                },
              ]}
            />
          </div>

          {leftOutCount > 0 && (
            <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              {leftOutCount === 1 ? "1 property is" : `${leftOutCount} properties are`} left out of the totals and the comparison, because no price or no rent has been entered.
            </p>
          )}
          {countedRows.length > 0 && <TogetherFigures totals={totals} />}
          {countedRows.length > 0 && <HowTheyCompare countedCount={countedRows.length} leaders={leaders} totals={totals} />}
        </>
      )}

      <div className="mt-4">
        <SourceNote>
          {portfolio.isKept
            ? scope !== null ? `Kept with your agency. ${WHO_SEES[scope]} The figures were typed in, not looked up.`
            : isShared ? "Kept with your agency and shared with your team. The figures were typed in, not looked up."
            : "Kept in this browser only: not looked up, not backed up, and not visible on another device."
            : "This browser is not allowing these to be kept, so the list lasts for this visit only."}{" "}
          Every figure is calculated from the numbers you saved, not from market data. Opening a saved property replaces the figures in the sample workspace. Changes you have not saved are set aside and come back when you open that property again.
        </SourceNote>
      </div>
    </Card>
  );
}
