"use client";

/**
 * components/dashboard/clients/ClientHomes.tsx
 *
 * One client's homes: open one, compare its options, make its report, or
 * file another under the client.
 */

import { useId, useRef, useState } from "react";
import { GOAL_DECISION, clientOfProperty, type Client, type ClientRow } from "../../../lib/clients";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { DecisionChoice } from "../../../lib/viewUrl";
import { SecondaryButton } from "../cards";
import type { DashboardTier, TabKey } from "../PremiumDashboard";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, TextAction, formatEstimate, formatSignedCurrency } from "../ui";
import ClientHomeForm from "./ClientHomeForm";

const RULE = `1px solid ${COLORS.hairline}`;
const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;

export interface ClientHomesProps {
  row: ClientRow;
  clients: readonly Client[];
  records: readonly PropertyRecord[];
  tier: DashboardTier;
  /** A null client takes the home off this one. Returns what went wrong, or null. */
  onAssign: (propertyId: string, clientId: string | null, message: string) => string | null;
  onOpenHome: (propertyId: string, view: TabKey, decision?: DecisionChoice) => void;
}

function HomeRow({ home, tier, decision, onOpen, onTakeOff }: { home: PropertyRecord; tier: DashboardTier; decision: DecisionChoice; onOpen: (view: TabKey, decision?: DecisionChoice) => void; onTakeOff: () => void }) {
  const named = (action: string) => <>{action}<span className="sr-only">: {home.title}</span></>;
  const isLosing = home.monthlyCashFlow !== null && home.monthlyCashFlow < 0;
  return (
    <li className="py-4" style={{ borderTop: RULE }}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{home.title}</p>
          <p style={MUTED}>{[home.locality, home.statusLabel].filter(Boolean).join(" · ")}</p>
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          <div>
            <dt style={MUTED}>{home.status === "own" ? "Your value" : "Estimated value"}</dt>
            <dd style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{home.value === null ? "Not entered" : formatEstimate(home.value)}</dd>
          </div>
          <div>
            <dt style={MUTED}>If rented, per month</dt>
            <dd style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: isLosing ? COLORS.clay : COLORS.ink }}>{home.monthlyCashFlow === null ? "Not known" : formatSignedCurrency(home.monthlyCashFlow)}</dd>
          </div>
        </dl>
      </div>
      <div className="no-print mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <SecondaryButton onClick={() => (tier === "max" ? onOpen("capital_decision", decision) : onOpen("overview"))}>{named(tier === "max" ? "Compare the options" : "Open the analysis")}</SecondaryButton>
        <SecondaryButton onClick={() => onOpen("export")}>{named("Make the report")}</SecondaryButton>
        {tier === "max" && <TextAction className="min-h-[40px] px-1" onClick={() => onOpen("overview")}>{named("Open the analysis")}</TextAction>}
        <TextAction className="min-h-[40px] px-1" onClick={onTakeOff}>{named("Take off this client")}</TextAction>
      </div>
    </li>
  );
}

function ExistingHome({ row, clients, records, onAssign }: Pick<ClientHomesProps, "row" | "clients" | "records" | "onAssign">) {
  const id = useId();
  const others = records.filter((record) => !row.client.propertyIds.includes(record.id));
  if (others.length === 0) return null;
  const label = (record: PropertyRecord) => {
    const holder = clientOfProperty(clients, record.id);
    return holder ? `${record.title} (now with ${holder.name})` : record.title;
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
      <label htmlFor={id} style={MUTED}>Or choose a saved one</label>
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
        <option value="">Choose a home</option>
        {others.map((record) => <option key={record.id} value={record.id}>{label(record)}</option>)}
      </select>
    </div>
  );
}

export default function ClientHomes({ row, clients, records, tier, onAssign, onOpenHome }: ClientHomesProps) {
  const [isAdding, setIsAdding] = useState(false);
  const { client, homes } = row;
  const headingRef = useRef<HTMLHeadingElement>(null);
  // What was pressed is gone after each of these, so the focus stays with the list it changed.
  const close = () => {
    setIsAdding(false);
    headingRef.current?.focus();
  };
  const takeOff = (home: PropertyRecord) => {
    if (onAssign(home.id, null, `${home.title} is no longer with ${client.name}. The home itself is still saved.`) === null) headingRef.current?.focus();
  };
  return (
    <section aria-labelledby="client-homes-title">
      <h4 ref={headingRef} tabIndex={-1} id="client-homes-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Homes</h4>
      {homes.length === 0 && !isAdding && <EmptyState title="No home yet">Add this client&apos;s home to compare their options and make a report with your agency&apos;s name on it.</EmptyState>}
      {homes.length > 0 && (
        <ul>
          {homes.map((home) => (
            <HomeRow key={home.id} home={home} tier={tier} decision={GOAL_DECISION[client.goal] ?? "all"} onOpen={(view, decision) => onOpenHome(home.id, view, decision)} onTakeOff={() => takeOff(home)} />
          ))}
        </ul>
      )}
      <div className="no-print mt-4 pt-4" style={{ borderTop: RULE }}>
        {isAdding ? (
          <ClientHomeForm
            onCancel={close}
            onAdded={(id, name) => {
              const problem = onAssign(id, client.id, `${name} was added for ${client.name}.`);
              if (problem === null) close();
              return problem;
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <SecondaryButton size="md" onClick={() => setIsAdding(true)}>Add a home</SecondaryButton>
            <ExistingHome row={row} clients={clients} records={records} onAssign={onAssign} />
          </div>
        )}
      </div>
    </section>
  );
}
