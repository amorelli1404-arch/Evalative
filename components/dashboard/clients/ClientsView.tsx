"use client";

/**
 * components/dashboard/clients/ClientsView.tsx
 *
 * An agency's clients: who needs something next, and for the chosen one
 * their properties, the tool for what they want to do and their listings. On a
 * wide screen the list and the client sit side by side; on a phone one replaces
 * the other. Everything is typed in and kept in this browser (lib/clients.ts);
 * the demo opens on made-up clients until the visitor adds one.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import KeptWhere from "../agency/KeptWhere";
import { WHO_SEES } from "../../../lib/agency/workScope";
import type { AgencyPerson } from "../../../lib/api/agency";
import { CLIENT_GOALS, addClient, allowContact, assignProperty, clientRows, clientTotals, markContacted, removeDeal, searchClients, updateClient, type ClientDetails, type ClientRow } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { listingsOfClient } from "../../../lib/listings";
import { addDeals, type NewDeal } from "../../../lib/pastDealImport";
import type { PastDeal } from "../../../lib/pastDeals";
import { isSampleId } from "../../../lib/sampleAgency";
import type { SellerChoice } from "../../../lib/viewUrl";
import { useAgency, type Removal } from "../agency/AgencyProvider";
import PeopleFilter, { NothingChosen } from "../agency/PeopleFilter";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useGiveWork } from "../agency/useGiveWork";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { useClientPeople, useWhoseWork, useWorkScope } from "../agency/useWorkScope";
import { useWorkPeople } from "../agency/WorkPerson";
import { Card, SecondaryButton, StatGrid, StatTile } from "../cards";
import DownloadCsv from "../DownloadCsv";
import type { PanelProps, TabKey } from "../PremiumDashboard";
import { TextField } from "../personal/fields";
import RecentlyDeleted from "../removed/RecentlyDeleted";
import { afterRemoval } from "../removed/removedText";
import { DemoNotice, EmptyState, ErrorState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatEstimate, useShowMore } from "../ui";
import { newDraftKey, useDraftShelf } from "../useKeptDraft";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ClientDetail from "./ClientDetail";
import { useClientFor } from "./ClientFor";
import ClientForm from "./ClientForm";
import DueText from "./DueText";
import PastDealImport from "./PastDealImport";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
/** A shorter list is read at a glance. */
const MIN_CLIENTS_TO_SEARCH = 6;
const ACCOUNT_WAIT_MS = 8000;

const propertyCount = (count: number): string => (count === 0 ? "No property yet" : count === 1 ? "1 property" : `${count} properties`);
/** "Sell · 1 property": what tells one client in the list from the next. */
const summaryOf = ({ client, homes }: ClientRow): string =>
  [client.goal === "unsure" ? null : CLIENT_GOALS[client.goal], propertyCount(homes.length), client.stage === "closed" ? "Closed" : null].filter(Boolean).join(" · ");

/** `name`: whose clients they are, while the page shows only some people's. */
function Totals({ rows, name }: { rows: readonly ClientRow[]; name: string | null }) {
  const { openCount, homeCount: homes, totalValue, valuedCount, dueCount } = clientTotals(rows);
  return (
    <StatGrid label={name === null ? "Your open clients together" : `Open clients together: ${name}`} isPaired>
      <StatTile label="Open clients">{openCount}</StatTile>
      <StatTile label="Their properties">{homes}</StatTile>
      <StatTile label="Combined value" detail={totalValue !== null && valuedCount < homes ? `From ${valuedCount} of ${homes} properties` : undefined}>{totalValue === null ? "Not known" : formatEstimate(totalValue)}</StatTile>
      <StatTile label="Next steps due" tone={dueCount > 0 ? "warning" : "neutral"}>{dueCount}</StatTile>
    </StatGrid>
  );
}

function ClientList({ rows, chosenId, onChoose }: { rows: readonly ClientRow[]; chosenId: string | null; onChoose: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const found = searchClients(rows, search);
  const { shown, more } = useShowMore(found);
  const personOf = useWorkPeople();
  return (
    <div className="ws-panel p-2">
      {rows.length >= MIN_CLIENTS_TO_SEARCH && <div className="p-2 pb-3"><TextField label="Find a client or property" value={search} onChange={setSearch} /></div>}
      {found.length === 0 && <p role="status" className="px-3 py-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>No client matches &quot;{search.trim()}&quot;.</p>}
      <ul aria-label="Clients" className="flex flex-col gap-0.5">
        {shown.map((row) => {
          const { client, due } = row;
          const isChosen = client.id === chosenId;
          const person = personOf("client", client.id);
          return (
            <li key={client.id}>
              <button type="button" id={`client-${client.id}`} aria-current={isChosen ? "true" : undefined} onClick={() => onChoose(client.id)} className="ws-nav-item w-full min-w-0 px-3 py-3 text-left" style={{ borderRadius: "var(--ws-radius)", backgroundColor: isChosen ? COLORS.accentSoft : undefined }}>
                <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{client.name}</span>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{summaryOf(row)}</span>
                {person && !person.is_you && <span className="block break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Looked after by {person.name || person.email}</span>}
                {due && client.stage !== "closed" && <DueText due={due} />}
              </button>
            </li>
          );
        })}
      </ul>
      {more}
    </div>
  );
}

/** The list joined to the properties and listings, and every change to it with what to tell the user. */
function useClientDesk() {
  const { clients, listings, isReady, isSample, updateClients, removeRecord, repository, chosenId, setChosenId, setChosenListingId, requestListing } = useAgency();
  const { records, recordOf } = useAgencyProperties();
  const { myId, nameOf, personIdOf, clientsOf } = useClientPeople();
  const giveWork = useGiveWork();
  const [status, setStatus] = useState("");
  // Read on every render, so a list left open overnight marks what is due by the new day.
  const today = localDay(new Date());
  const rows = useMemo(() => clientRows(clients, records, today), [clients, records, today]);

  const change = (update: Parameters<typeof updateClients>[0], message: string): string | null => {
    const isKept = updateClients(update);
    setStatus(isKept ? message : NOT_KEPT);
    return isKept ? null : NOT_KEPT;
  };
  /** A client is always added as one's own first, so nothing is lost when they cannot be given to the colleague. */
  const giveNew = async (id: string, name: string, person: AgencyPerson): Promise<void> => {
    const problem = await giveWork({ kind: "client", key: encodeURIComponent(id) }, person.id, true);
    setStatus(problem === null
      ? `${name} was added for ${nameOf(person)}.`
      : `${name} was added, but could not be given to ${nameOf(person)}, so you look after them for now. ${problem} Use "Give to..." to try again.`);
  };
  const add = (details: ClientDetails, person: AgencyPerson | null): string | null => {
    const id = crypto.randomUUID();
    const name = details.name.trim();
    const problem = change((list) => addClient(list, details, id, new Date(), clientsOf(person?.id ?? myId)), person === null ? `${name} was added.` : `${name} was added. Giving them to ${nameOf(person)}…`);
    if (problem !== null) return problem;
    setChosenId(id);
    if (person !== null) void giveNew(id, name, person);
    return null;
  };
  const save = (id: string, details: ClientDetails) => change((list) => updateClient(list, id, details, clientsOf(personIdOf(id))), `${details.name.trim()} was saved.`);
  const assign = (propertyId: string, clientId: string | null, message: string) => change((list) => assignProperty(list, propertyId, clientId), message);
  /** Worked out before it is stored: what cannot be added must not look like a full browser. */
  const addPastDeals = (deals: readonly NewDeal[]): string | null => {
    const now = new Date();
    const newId = () => crypto.randomUUID();
    // A colleague's client of the same name is somebody else.
    const isMine = clientsOf(myId);
    const own = isSample ? [] : clients.filter(isMine);
    const result = addDeals(own, deals, now, newId);
    if ("error" in result) return result.error;
    const newCount = result.clients.length - own.length;
    return change((list) => {
      const current = isSample ? [] : list;
      const added = addDeals(current.filter(isMine), deals, now, newId);
      return "error" in added ? [...list] : [...current.filter((client) => !isMine(client)), ...added.clients];
    }, `${deals.length} past ${deals.length === 1 ? "deal was" : "deals were"} added${newCount === 0 ? "" : `, with ${newCount} new ${newCount === 1 ? "client" : "clients"}`}. Reasons to be in touch are under Opportunities.`);
  };
  const deskOf = (client: Pick<ClientRow["client"], "id" | "name">) => ({
    onAllowContact: (isAllowed: boolean) => void change((list) => allowContact(list, client.id, isAllowed), isAllowed ? `Reminders about ${client.name} are on again.` : `${client.name} is marked "Do not contact".`),
    onContacted: (day: string | null) => void change((list) => markContacted(list, client.id, day), day === null ? `The contact date of ${client.name} was cleared.` : `${client.name} was marked as contacted.`),
    onRemoveDeal: (deal: PastDeal) => void change((list) => removeDeal(list, client.id, deal.id), `${deal.address} was removed from the past deals of ${client.name}.`),
  });
  const remove = (row: ClientRow, isWithoutCopy: boolean): Removal => {
    const removal = removeRecord("client", row.client.id, isWithoutCopy);
    if (removal === "noRoom") return removal;
    if (removal === "refused") {
      setStatus(NOT_KEPT);
      return removal;
    }
    setStatus(`${afterRemoval(row.client.name, removal, "them")} Their properties and listings stay.`);
    if (!isSample && !repository.removeAffordability(row.client.id)) setStatus(`${row.client.name} was removed, but the income figures saved for them earlier could not be deleted from this browser.`);
    setChosenId(null);
    return removal;
  };
  return { clients, ownClients: isSample ? [] : clients.filter(clientsOf(myId)), listings, isReady, isSample, records, recordOf, rows, chosenId, setChosenId, setChosenListingId, requestListing, status, say: (text: string) => setStatus(text), clearStatus: () => setStatus(""), today, addPastDeals, deskOf, add, save, assign, remove };
}

/** The ways from a client to a tool, a property or a listing. */
function useWaysOut({ records, setChosenId, setChosenListingId, requestListing }: ReturnType<typeof useClientDesk>, onNavigate: PanelProps["onNavigate"]) {
  const { openRecord } = useWorkspace();
  /** Marks whose page it was, so coming back returns to this client. */
  const leaveFrom = (clientId: string, view: TabKey, decision?: SellerChoice) => {
    setChosenId(clientId);
    onNavigate(view, decision);
  };
  const openHome = (clientId: string, propertyId: string, view: TabKey, decision?: SellerChoice) => {
    // The one made-up property that can be opened is the workspace's own sample.
    if (isSampleId(propertyId)) openRecord(null);
    else if (!records.some((record) => record.id === propertyId && record.isActive)) openRecord(propertyId);
    leaveFrom(clientId, view, decision);
  };
  const openListing = (clientId: string, listingId: string | null) => {
    if (listingId === null) requestListing({ clientId, propertyId: null });
    else setChosenListingId(listingId);
    leaveFrom(clientId, "listings");
  };
  return { leaveFrom, openHome, openListing };
}

/** The list opens once sign-in says whose it is. When it never does, the page says so rather than wait for good. */
function WaitingForAccount() {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLate(true), ACCOUNT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!isLate) return <LoadingState label="Loading your clients" />;
  return (
    <ErrorState message="Your clients could not be opened." onRetry={() => window.location.reload()}>
      Sign-in did not answer, so this page cannot tell whose clients to show. Nothing is lost. Check your connection, or an ad blocker, and try again.
    </ErrorState>
  );
}

function FirstClient({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <Card>
      <EmptyState title="Add your first client" action={<div className="flex flex-wrap items-center gap-3"><PrimaryButton onClick={onAdd}>Add a client</PrimaryButton><SecondaryButton size="md" onClick={onImport}>Import past deals</SecondaryButton></div>}>
        Enter their name and what they want to do. Then add their property or a listing, go through their options, and prepare a report with your agency&apos;s name and theirs on it.
      </EmptyState>
    </Card>
  );
}

export default function ClientsView({ onNavigate }: PanelProps) {
  const desk = useClientDesk();
  const { clients, listings, isReady, isSample, records, recordOf, rows, chosenId, setChosenId, status } = desk;
  const { leaveFrom, openHome, openListing } = useWaysOut(desk, onNavigate);
  const shelf = useDraftShelf();
  const scope = useWorkScope();
  const whoseWork = useWhoseWork();
  const forPerson = useClientFor();
  // Open again where something was typed and not saved.
  const [isAdding, setIsAdding] = useState(() => shelf.find(newDraftKey("client", null)) !== null);
  const [isImporting, setIsImporting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const shouldFocusClient = useRef(false);
  const { choice, name: choiceName, isYours, isShown } = usePeopleChoice();
  const listed = useMemo(() => rows.filter((row) => isShown("client", row.client.id)), [rows, isShown]);
  // From all of them: a client opened from the search or a notification is not hidden by whose work the list shows.
  const chosen = rows.find((row) => row.client.id === chosenId) ?? null;
  // Beside the list there is always room for one; a phone shows it only when it was chosen.
  const [resting, setResting] = useState<{ id: string | null; choice: string }>({ id: null, choice });
  const shown = chosen ?? rows.find((row) => resting.choice === choice && row.client.id === resting.id) ?? listed[0] ?? null;
  const shownId = shown?.client.id ?? null;
  // Saving can reorder the list, and giving a client away can take them off it. Whoever is open stays open, or the next change would land on somebody else.
  useEffect(() => setResting({ id: shownId, choice }), [shownId, choice]);

  // What was pressed may be gone by now, so the focus goes to the client it opened.
  useEffect(() => {
    if (!shouldFocusClient.current) return;
    shouldFocusClient.current = false;
    headingRef.current?.focus();
  }, [chosenId, isAdding]);

  const choose = (id: string) => {
    shouldFocusClient.current = true;
    setIsAdding(false);
    setChosenId(id);
    if (id === chosenId) headingRef.current?.focus();
  };
  const backToList = () => {
    const last = chosenId;
    setChosenId(null);
    // Not in the list when whose work it shows, or its length, leaves that client out.
    window.requestAnimationFrame(() => (document.getElementById(`client-${last}`) ?? pageRef.current?.querySelector<HTMLElement>("button[id^='client-']"))?.focus());
  };
  const cancelAdding = () => {
    setIsAdding(false);
    window.requestAnimationFrame(() => pageRef.current?.querySelector<HTMLElement>("button.ws-primary")?.focus());
  };
  const closeImport = () => {
    setIsImporting(false);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const addNew = (details: ClientDetails): string | null => {
    const problem = desk.add(details, forPerson.person);
    if (problem === null) {
      forPerson.choose("");
      shouldFocusClient.current = true;
      setIsAdding(false);
    }
    return problem;
  };

  if (!isReady) return <WaitingForAccount />;
  return (
    <div ref={pageRef} className="flex flex-col gap-5">
      <SectionHeader
        level="view"
        className=""
        title={isYours ? "Your clients" : "Clients"}
        eyebrow={choiceName ?? (scope === "own" ? undefined : whoseWork)}
        description="Each client with their properties and listings, what they want to do and your next step."
        action={rows.length > 0 && !isAdding && !isImporting ? <div className="flex flex-wrap items-center gap-3"><DownloadCsv page="clients" hasRows onSaid={desk.say} /><SecondaryButton size="md" onClick={() => setIsImporting(true)}>Import past deals</SecondaryButton><PrimaryButton onClick={() => setIsAdding(true)}>Add a client</PrimaryButton></div> : undefined}
      />
      {isSample && <DemoNotice>These clients, properties and listings are made up. Your own first client or listing replaces them.</DemoNotice>}
      <p ref={statusRef} role="status" tabIndex={-1} className={status === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink }}>{status}</p>
      {isAdding && <Card title="Add a client" titleId="add-client-title"><ClientForm clients={clients} client={null} onSave={addNew} onCancel={cancelAdding} forPerson={forPerson} /></Card>}
      {isImporting && <Card title="Import past deals" titleId="import-deals-title"><PastDealImport clients={desk.ownClients} today={desk.today} onAdd={desk.addPastDeals} onClose={closeImport} /></Card>}
      {rows.length === 0 && !isAdding && !isImporting && <FirstClient onAdd={() => setIsAdding(true)} onImport={() => setIsImporting(true)} />}
      {rows.length > 0 && <PeopleFilter />}
      {listed.length > 0 && <Totals rows={listed} name={choiceName} />}
      {rows.length > 0 && shown === null && <Card><NothingChosen /></Card>}
      {shown && (
        <div className="grid gap-4 xl:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] items-start">
          <div className={chosen ? "hidden xl:block" : ""}>{listed.length === 0 ? <Card><NothingChosen /></Card> : <ClientList rows={listed} chosenId={shown.client.id} onChoose={choose} />}</div>
          <div className={`min-w-0 ${chosen ? "" : "hidden xl:block"}`}>
            <TextAction className="no-print xl:hidden min-h-[44px]" onClick={backToList}>All clients</TextAction>
            <ClientDetail
              key={shown.client.id}
              row={shown}
              clients={clients}
              records={records}
              isSample={isSample}
              listings={listingsOfClient(listings, shown.client.id)}
              recordOf={recordOf}
              headingRef={headingRef}
              onSave={(details) => desk.save(shown.client.id, details)}
              onRemove={(isWithoutCopy) => {
                const removal = desk.remove(shown, isWithoutCopy);
                if (removal !== "noRoom") statusRef.current?.focus();
                return removal;
              }}
              onAssign={desk.assign}
              today={desk.today}
              {...desk.deskOf(shown.client)}
              onOpenHome={(propertyId, view, decision) => openHome(shown.client.id, propertyId, view, decision)}
              onOpenListing={(listingId) => openListing(shown.client.id, listingId)}
            />
          </div>
        </div>
      )}
      <RecentlyDeleted kind="client" onChanged={desk.clearStatus} className={chosen ? "hidden xl:block" : ""} />
      <SourceNote><KeptWhere shared="Clients are kept with your agency: everyone on your team sees and can change them." apart={(seen) => <>Clients are kept with your agency. {WHO_SEES[seen]}</>} here="The clients you add are kept in this browser only: not backed up, and not visible on another device or to a colleague." /> Nothing here is sent to your clients.</SourceNote>
    </div>
  );
}
