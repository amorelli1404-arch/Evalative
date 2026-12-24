"use client";

/**
 * components/dashboard/clients/ClientsView.tsx
 *
 * An agency's clients: who needs something next, and for the chosen one
 * their homes, the options for each and the report to give them. On a wide
 * screen the list and the client sit side by side; on a phone one replaces
 * the other. Everything is typed in and kept in this browser (lib/clients.ts).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { addClient, assignProperty, clientRows, clientTotals, removeClient, searchClients, updateClient, type ClientDetails, type ClientRow } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { Card, StatGrid, StatTile } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { TextField } from "../personal/fields";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatEstimate } from "../ui";
import { useKnownRecords } from "../useKnownRecords";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ClientDetail from "./ClientDetail";
import ClientForm from "./ClientForm";
import { useClients } from "./ClientsProvider";
import DueText from "./DueText";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
/** A shorter list is read at a glance. */
const MIN_CLIENTS_TO_SEARCH = 6;
const ACCOUNT_WAIT_MS = 8000;

const homeCount = (count: number): string => (count === 0 ? "No home yet" : count === 1 ? "1 home" : `${count} homes`);

function Totals({ rows }: { rows: readonly ClientRow[] }) {
  const { openCount, homeCount: homes, totalValue, valuedCount, dueCount } = clientTotals(rows);
  return (
    <StatGrid label="Your open clients together" isPaired>
      <StatTile label="Open clients">{openCount}</StatTile>
      <StatTile label="Their homes">{homes}</StatTile>
      <StatTile label="Combined value" detail={totalValue !== null && valuedCount < homes ? `From ${valuedCount} of ${homes} homes` : undefined}>{totalValue === null ? "Not known" : formatEstimate(totalValue)}</StatTile>
      <StatTile label="Next steps due" tone={dueCount > 0 ? "warning" : "neutral"}>{dueCount}</StatTile>
    </StatGrid>
  );
}

function ClientList({ rows, chosenId, onChoose }: { rows: readonly ClientRow[]; chosenId: string | null; onChoose: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const found = searchClients(rows, search);
  return (
    <div className="ws-panel p-2">
      {rows.length >= MIN_CLIENTS_TO_SEARCH && <div className="p-2 pb-3"><TextField label="Find a client or home" value={search} onChange={setSearch} /></div>}
      {found.length === 0 && <p role="status" className="px-3 py-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>No client matches &quot;{search.trim()}&quot;.</p>}
      <ul aria-label="Clients" className="flex flex-col gap-0.5">
        {found.map(({ client, homes, due }) => {
          const isChosen = client.id === chosenId;
          return (
            <li key={client.id}>
              <button type="button" id={`client-${client.id}`} aria-current={isChosen ? "true" : undefined} onClick={() => onChoose(client.id)} className="ws-nav-item w-full min-w-0 px-3 py-3 text-left" style={{ borderRadius: "var(--ws-radius)", backgroundColor: isChosen ? COLORS.accentSoft : undefined }}>
                <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{client.name}</span>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{homeCount(homes.length)}{client.stage === "closed" ? " · Closed" : ""}</span>
                {due && client.stage !== "closed" && <DueText due={due} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The list joined to the homes, and every change to it with what to tell the user. */
function useClientDesk() {
  const { clients, isReady, updateClients, chosenId, setChosenId } = useClients();
  const records = useKnownRecords();
  const [status, setStatus] = useState("");
  const rows = useMemo(() => clientRows(clients, records, localDay(new Date())), [clients, records]);

  const change = (update: Parameters<typeof updateClients>[0], message: string): string | null => {
    const isKept = updateClients(update);
    setStatus(isKept ? message : NOT_KEPT);
    return isKept ? null : NOT_KEPT;
  };
  const add = (details: ClientDetails): string | null => {
    const id = crypto.randomUUID();
    const problem = change((list) => addClient(list, details, id, new Date()), `${details.name.trim()} was added.`);
    if (problem === null) setChosenId(id);
    return problem;
  };
  const save = (id: string, details: ClientDetails) => change((list) => updateClient(list, id, details), `${details.name.trim()} was saved.`);
  const assign = (propertyId: string, clientId: string | null, message: string) => change((list) => assignProperty(list, propertyId, clientId), message);
  const remove = (row: ClientRow) => {
    if (change((list) => removeClient(list, row.client.id), `${row.client.name} was removed. Their homes are still in My Properties.`) === null) setChosenId(null);
  };
  return { clients, isReady, records, rows, chosenId, setChosenId, status, add, save, assign, remove };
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
      Sign-in did not answer, so this page cannot tell whose clients to show. The list is still kept in this browser. Check your connection, or an ad blocker, and try again.
    </ErrorState>
  );
}

function FirstClient({ onAdd }: { onAdd: () => void }) {
  return (
    <Card>
      <EmptyState title="Add your first client" action={<PrimaryButton onClick={onAdd}>Add a client</PrimaryButton>}>
        Enter their name and their home. Then compare selling, renting out, renovating and refinancing, and print a report with your agency&apos;s name and theirs on it.
      </EmptyState>
    </Card>
  );
}

export default function ClientsView({ tier, onNavigate }: PanelProps) {
  const desk = useClientDesk();
  const { clients, isReady, records, rows, chosenId, setChosenId, status } = desk;
  const { openRecord, updatePrefs } = useWorkspace();
  const [isAdding, setIsAdding] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const shouldFocusClient = useRef(false);
  const chosen = rows.find((row) => row.client.id === chosenId) ?? null;
  // Beside the list there is always room for one; a phone shows it only when it was chosen.
  const [restingId, setRestingId] = useState<string | null>(null);
  const shown = chosen ?? rows.find((row) => row.client.id === restingId) ?? rows[0] ?? null;
  const shownId = shown?.client.id ?? null;
  // Saving can reorder the list. Whoever is open stays open, or the next change would land on somebody else.
  useEffect(() => setRestingId(shownId), [shownId]);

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
    window.requestAnimationFrame(() => document.getElementById(`client-${last}`)?.focus());
  };
  const cancelAdding = () => {
    setIsAdding(false);
    window.requestAnimationFrame(() => pageRef.current?.querySelector<HTMLElement>("button.ws-primary")?.focus());
  };
  const addNew = (details: ClientDetails): string | null => {
    const problem = desk.add(details);
    if (problem === null) {
      shouldFocusClient.current = true;
      setIsAdding(false);
      // Whoever has clients is an agency: the menu keeps Clients once another page is open.
      updatePrefs((current) => (current.role === "agency" ? current : { ...current, role: "agency" }));
    }
    return problem;
  };

  if (!isReady) return <WaitingForAccount />;
  return (
    <div ref={pageRef} className="flex flex-col gap-5">
      <SectionHeader
        level="view"
        className=""
        eyebrow="Agency"
        title="Your clients"
        description="Each client with their homes, what they are deciding and what you do next."
        action={rows.length > 0 && !isAdding ? <PrimaryButton onClick={() => setIsAdding(true)}>Add a client</PrimaryButton> : undefined}
      />
      <p ref={statusRef} role="status" tabIndex={-1} className={status === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink }}>{status}</p>
      {isAdding && <Card title="Add a client" titleId="add-client-title"><ClientForm clients={clients} client={null} onSave={addNew} onCancel={cancelAdding} /></Card>}
      {rows.length === 0 && !isAdding && <FirstClient onAdd={() => setIsAdding(true)} />}
      {rows.length > 0 && <Totals rows={rows} />}
      {shown && (
        <div className="grid gap-4 xl:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] items-start">
          <div className={chosen ? "hidden xl:block" : ""}><ClientList rows={rows} chosenId={shown.client.id} onChoose={choose} /></div>
          <div className={`min-w-0 ${chosen ? "" : "hidden xl:block"}`}>
            <TextAction className="no-print xl:hidden min-h-[44px]" onClick={backToList}>All clients</TextAction>
            <ClientDetail
              key={shown.client.id}
              row={shown}
              clients={clients}
              records={records}
              tier={tier}
              headingRef={headingRef}
              onSave={(details) => desk.save(shown.client.id, details)}
              onRemove={() => { desk.remove(shown); statusRef.current?.focus(); }}
              onAssign={desk.assign}
              onOpenHome={(propertyId, view, decision) => {
                // Marks whose home it is, so coming back returns to this client.
                setChosenId(shown.client.id);
                if (!records.some((record) => record.id === propertyId && record.isActive)) openRecord(propertyId);
                onNavigate(view, decision);
              }}
            />
          </div>
        </div>
      )}
      <SourceNote>Kept in this browser only: not backed up, and not visible on another device or to a colleague. Nothing here is sent to your clients.</SourceNote>
    </div>
  );
}
