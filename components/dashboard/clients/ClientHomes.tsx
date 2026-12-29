"use client";

/**
 * components/dashboard/clients/ClientHomes.tsx
 *
 * One client's properties: open the tool their goal leads to, make the
 * property report, or file another property under the client.
 */

import { useId, useRef, useState } from "react";
import { GOAL_TOOL, clientOfProperty, type Client, type ClientRow, type GoalTool } from "../../../lib/clients";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { ANALYZABLE_SAMPLE_ID, isSampleId } from "../../../lib/sampleAgency";
import type { SellerChoice } from "../../../lib/viewUrl";
import { useClientPeople } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import type { TabKey } from "../PremiumDashboard";
import { useListPriceText, valueLabel, valueText } from "../propertyValue";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import ClientHomeForm from "./ClientHomeForm";

const RULE = `1px solid ${COLORS.hairline}`;
const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const ACTION = "min-h-[44px] px-1";

type OpenView = (view: TabKey, decision?: SellerChoice) => void;

export interface ClientHomesProps {
  row: ClientRow;
  clients: readonly Client[];
  records: readonly PropertyRecord[];
  /** A client of the made-up agency: a saved property cannot be filed under one. */
  isSample: boolean;
  /** A null client takes the property off this one. Returns what went wrong, or null. */
  onAssign: (propertyId: string, clientId: string | null, message: string) => string | null;
  onOpenHome: (propertyId: string, view: TabKey, decision?: SellerChoice) => void;
}

function Figure({ label, isLoss = false, children }: { label: string; isLoss?: boolean; children: string }) {
  return (
    <div>
      <dt style={MUTED}>{label}</dt>
      <dd style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: isLoss ? COLORS.clay : COLORS.ink }}>{children}</dd>
    </div>
  );
}

function HomeFigures({ home }: { home: PropertyRecord }) {
  const { monthlyRent, monthlyCashFlow } = home;
  const listPrice = useListPriceText()(home.id);
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1">
      <Figure label={valueLabel(home)}>{valueText(home) ?? (home.status === "own" ? "Not entered" : "Not known")}</Figure>
      {listPrice !== null && <Figure label="List price">{listPrice}</Figure>}
      <Figure label="Rent per month">{monthlyRent === null ? "Not known" : formatCurrency(monthlyRent)}</Figure>
      <Figure label="Cash flow per month" isLoss={monthlyCashFlow !== null && monthlyCashFlow < 0}>{monthlyCashFlow === null ? "Not known" : formatSignedCurrency(monthlyCashFlow)}</Figure>
    </dl>
  );
}

function HomeRow({ home, tool, onOpen, onTakeOff }: { home: PropertyRecord; tool: GoalTool | null; onOpen: OpenView; onTakeOff: () => void }) {
  const named = (action: string) => <>{action}<span className="sr-only">: {home.title}</span></>;
  const canOpen = !isSampleId(home.id) || home.id === ANALYZABLE_SAMPLE_ID;
  return (
    <li className="py-4" style={{ borderTop: RULE }}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{home.title}</p>
          <p style={MUTED}>{[home.locality, home.statusLabel].filter(Boolean).join(" · ")}</p>
        </div>
        <HomeFigures home={home} />
      </div>
      <div className="no-print mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {canOpen ? (
          <>
            {tool && <SecondaryButton size="md" onClick={() => onOpen(tool.view, tool.decision)}>{named(tool.label)}</SecondaryButton>}
            <SecondaryButton size="md" onClick={() => onOpen("export")}>{named("Property report")}</SecondaryButton>
            <TextAction className={ACTION} onClick={() => onOpen("overview")}>{named("Open the analysis")}</TextAction>
          </>
        ) : (
          <p style={MUTED}>Made up for the sample, so there is no analysis to open.</p>
        )}
        <TextAction className={ACTION} onClick={onTakeOff}>{named("Take off this client")}</TextAction>
      </div>
    </li>
  );
}

function ExistingHome({ row, clients, records, onAssign }: Pick<ClientHomesProps, "row" | "clients" | "records" | "onAssign">) {
  const id = useId();
  const { labelOf } = useClientPeople();
  const others = records.filter((record) => !row.client.propertyIds.includes(record.id));
  if (others.length === 0) return null;
  const label = (record: PropertyRecord) => {
    const holder = clientOfProperty(clients, record.id);
    return holder ? `${record.title} (now with ${labelOf(holder)})` : record.title;
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
      <label htmlFor={id} style={MUTED}>Choose a saved property</label>
      <select
        id={id}
        value=""
        onChange={(event) => {
          const home = others.find((record) => record.id === event.target.value);
          if (home) onAssign(home.id, row.client.id, `${home.title} is now with ${row.client.name}.`);
        }}
        className="ws-input h-11 px-3 border min-w-0 max-w-full sm:max-w-[280px]"
        style={{ ...INPUT_STYLE, ...TYPE.caption }}
      >
        <option value="">Choose a property</option>
        {others.map((record) => <option key={record.id} value={record.id}>{label(record)}</option>)}
      </select>
    </div>
  );
}

export default function ClientHomes({ row, clients, records, isSample, onAssign, onOpenHome }: ClientHomesProps) {
  const { client, homes } = row;
  const draftName = draftKey("home", client.id);
  const shelf = useDraftShelf();
  // Open again where something was typed and not saved.
  const [isAdding, setIsAdding] = useState(() => shelf.find(draftName) !== null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // What was pressed is gone after each of these, so the focus stays with the list it changed.
  const close = () => {
    setIsAdding(false);
    headingRef.current?.focus();
  };
  const takeOff = (home: PropertyRecord) => {
    if (onAssign(home.id, null, `${home.title} is no longer with ${client.name}. The property stays under All properties.`) === null) headingRef.current?.focus();
  };
  const fileNew = (id: string, name: string): string | null => {
    const problem = onAssign(id, client.id, `${name} was added for ${client.name}.`);
    if (problem === null) close();
    return problem;
  };
  return (
    <section aria-labelledby="client-homes-title">
      <h4 ref={headingRef} tabIndex={-1} id="client-homes-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Properties</h4>
      {homes.length === 0 && !isAdding && <EmptyState title="No property yet">{client.goal === "buy" ? "A buyer can wait with this. Add a property they are considering to compare it and make a report." : "Add this client\u2019s property to go through their options and make a report with your agency\u2019s name on it."}</EmptyState>}
      {homes.length > 0 && (
        <ul>
          {homes.map((home) => (
            <HomeRow key={home.id} home={home} tool={GOAL_TOOL[client.goal]} onOpen={(view, decision) => onOpenHome(home.id, view, decision)} onTakeOff={() => takeOff(home)} />
          ))}
        </ul>
      )}
      <div className="no-print mt-4 pt-4" style={{ borderTop: RULE }}>
        {isAdding ? (
          <ClientHomeForm draftName={draftName} onCancel={close} onAdded={fileNew} />
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {isSample ? <p style={MUTED}>To add a property, add a client of your own first.</p> : <SecondaryButton size="md" onClick={() => setIsAdding(true)}>Add a property</SecondaryButton>}
            <ExistingHome row={row} clients={clients} records={records} onAssign={onAssign} />
          </div>
        )}
      </div>
    </section>
  );
}
