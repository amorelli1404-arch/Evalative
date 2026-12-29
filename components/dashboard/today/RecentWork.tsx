"use client";

/**
 * components/dashboard/today/RecentWork.tsx
 *
 * On Pipeline (listings/ListingsView.tsx), the way back to what the agent works on: the clients with the nearest next
 * step or added last, and the properties opened last.
 */

import type { ReactNode } from "react";
import { CLIENT_GOALS, clientOfProperty, clientRows, type Client, type ClientRow } from "../../../lib/clients";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { resolveRecent } from "../../../lib/recentActivity";
import { formatMoment } from "../../../lib/sourceMeta";
import { useAgency } from "../agency/AgencyProvider";
import { NothingChosen } from "../agency/PeopleFilter";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { Card, SecondaryButton } from "../cards";
import DueText from "../clients/DueText";
import type { PanelProps } from "../PremiumDashboard";
import { useListPriceText, valueLabel, valueText } from "../propertyValue";
import { EmptyState, Skeleton } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { Icon } from "../workspace/icons";
import { useRecentActivity } from "../workspace/useRecentActivity";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { canOpenProperty, useTodayActions, type TodayActions } from "./useTodayActions";

const SHOWN = 4;
const NO_DAY = "9999";

/** Clients still being worked for: the nearest next step first, then the ones added last. */
function recentClients(rows: readonly ClientRow[]): ClientRow[] {
  return rows
    .filter(({ client }) => client.stage !== "closed")
    .sort((a, b) => (a.client.nextStepOn ?? NO_DAY).localeCompare(b.client.nextStepOn ?? NO_DAY) || b.client.addedAt.localeCompare(a.client.addedAt))
    .slice(0, SHOWN);
}

/** One line of either list. Without `onOpen` there is nothing behind it to open. */
function Row({ onOpen, title, details, aside }: { onOpen?: () => void; title: string; details: readonly string[]; aside: ReactNode }) {
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</span>
        {details.filter(Boolean).map((detail) => <span key={detail} className="block break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>)}
      </span>
      <span className="max-w-[45%] text-right">{aside}</span>
      <span aria-hidden="true" className="no-print" style={{ color: COLORS.inkFaint, visibility: onOpen ? undefined : "hidden" }}><Icon name="chevron" size={16} /></span>
    </>
  );
  const className = "flex w-full items-center gap-3 px-2 py-3 text-left";
  return (
    <li className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {onOpen ? <button type="button" onClick={onOpen} className={`ws-row min-h-[44px] ${className}`}>{content}</button> : <div className={className}>{content}</div>}
    </li>
  );
}

function RecentClients({ rows, hasAny, isSample, actions }: { rows: readonly ClientRow[]; hasAny: boolean; isSample: boolean; actions: TodayActions }) {
  const { name, nothing } = usePeopleChoice();
  const shown = recentClients(rows);
  const title = titled("Recent clients", name);
  if (rows.length === 0 && hasAny && nothing !== null) return <Card headingLevel={3} titleId="recent-clients-title" title={title}><NothingChosen /></Card>;
  if (shown.length === 0) {
    return (
      <Card headingLevel={3} titleId="recent-clients-title" title={title}>
        <EmptyState title={rows.length === 0 ? "No clients yet" : "No open clients"} action={<SecondaryButton size="md" onClick={actions.openClients}>{rows.length === 0 ? "Add a client" : "All clients"}</SecondaryButton>}>
          Clients you are working for appear here, with what you do next for each.
        </EmptyState>
      </Card>
    );
  }
  return (
    <Card headingLevel={3} titleId="recent-clients-title" title={title} tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={actions.openClients}>All clients</TextAction>}>
      <ul>
        {shown.map(({ client, homes, due }) => (
          <Row
            key={client.id}
            onOpen={() => actions.openClient(client.id)}
            title={client.name}
            details={[[CLIENT_GOALS[client.goal], ...homes.map((home) => home.title)].join(" \u00b7 "), client.nextStep]}
            aside={due ? <DueText due={due} /> : <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{client.nextStep === "" ? "No next step" : "No date set"}</span>}
          />
        ))}
      </ul>
    </Card>
  );
}

/** The value and what kind of figure it is: an estimate, or the price somebody typed in. */
function ValueOf({ record }: { record: PropertyRecord }) {
  const value = valueText(record);
  if (value === null) return <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{record.status === "own" ? "No value entered" : "No estimate yet"}</span>;
  return (
    <>
      <span className="block tabular-nums" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{value}</span>
      <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{valueLabel(record)}</span>
    </>
  );
}

interface RecentPropertiesProps {
  clients: readonly Client[];
  /** What the clients on screen link to: made up while the sample agency is shown. */
  records: readonly PropertyRecord[];
  ownRecords: readonly PropertyRecord[];
  isSample: boolean;
  actions: TodayActions;
}

function RecentProperties({ clients, records, ownRecords, isSample, actions }: RecentPropertiesProps) {
  const { recent } = useRecentActivity();
  const { isLoading } = useWorkspace();
  const listPriceOf = useListPriceText();
  const visits = resolveRecent(recent, ownRecords);
  // A property the visitor saved themselves comes before the made-up ones.
  const showsSample = isSample && ownRecords.length === 0;
  const saved = showsSample ? records : ownRecords;
  const shown = (visits.length > 0 ? visits.map(({ visit, record }) => ({ record, at: formatMoment(visit.at) })) : saved.map((record) => ({ record, at: null }))).slice(0, SHOWN);

  if (shown.length === 0) {
    return (
      <Card headingLevel={3} titleId="recent-properties-title" title="Recent properties">
        {isLoading ? <Skeleton label="Loading your properties" variant="rows" rows={SHOWN} /> : <EmptyState title="No properties yet">Properties you analyze appear here, the one opened last first.</EmptyState>}
      </Card>
    );
  }
  return (
    <Card headingLevel={3} titleId="recent-properties-title" title="Recent properties" tag={showsSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={actions.openProperties}>All properties</TextAction>}>
      <ul>
        {shown.map(({ record, at }) => (
          <Row
            key={record.id}
            onOpen={canOpenProperty(record.id) ? () => actions.openProperty(record.id) : undefined}
            title={record.title}
            details={[[record.locality, clientOfProperty(clients, record.id)?.name ?? record.client].filter(Boolean).join(" \u00b7 "), [listPriceOf(record.id) === null ? "" : `List price ${listPriceOf(record.id)}`, at ? `Opened ${at}` : ""].filter(Boolean).join(" \u00b7 ")]}
            aside={<ValueOf record={record} />}
          />
        ))}
      </ul>
    </Card>
  );
}

export default function RecentWork({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { clients, isSample } = useAgency();
  const { records, ownRecords } = useAgencyProperties();
  const { isShown } = usePeopleChoice();
  const actions = useTodayActions(onNavigate);
  // Nothing to go back to yet: the page above already says how to start.
  if (clients.length === 0 && records.length === 0) return null;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <RecentClients rows={clientRows(clients.filter(({ id }) => isShown("client", id)), records, today)} hasAny={clients.length > 0} isSample={isSample} actions={actions} />
      <RecentProperties clients={clients} records={records} ownRecords={ownRecords} isSample={isSample} actions={actions} />
    </div>
  );
}
