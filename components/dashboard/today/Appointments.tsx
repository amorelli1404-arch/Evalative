"use client";

/**
 * components/dashboard/today/Appointments.tsx
 *
 * The listing appointments of today and the next days, each with how far it
 * is prepared, and the ones that are behind without a word on how they went
 * (lib/upcomingAppointments.ts). Each opens its listing. Not there when there
 * is none.
 */

import { useMemo } from "react";
import { missingClient } from "../../../lib/agency/workScope";
import { appointmentWork, valuationStanding } from "../../../lib/appointmentPrep";
import type { Listing } from "../../../lib/listings";
import { valuationsByProperty } from "../../../lib/presentedValuation";
import { DAYS_AHEAD, appointmentDayText, upcomingAppointments } from "../../../lib/upcomingAppointments";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { useWorkScope } from "../agency/useWorkScope";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { NO_PROPERTY } from "./attentionItems";
import type { TodayActions } from "./useTodayActions";

const TITLE_ID = "appointments-title";

/** From the line that counts them, on the same page. */
export function showAppointments() {
  const heading = document.getElementById(TITLE_ID);
  if (heading === null) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  heading.closest("section")?.scrollIntoView({ block: "start" });
}

/** In each part; the pipeline has the rest. */
const SHOWN = 5;

interface Row {
  id: string;
  title: string;
  client: string;
  day: string;
  standing: string;
}

function AppointmentRow({ row: { title, client, day, standing }, onOpen }: { row: Row; onOpen: () => void }) {
  return (
    <li className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <button type="button" onClick={onOpen} className="ws-row grid min-h-[44px] w-full gap-x-6 gap-y-0.5 px-2 py-2.5 text-left md:grid-cols-[180px_minmax(0,1fr)_minmax(0,1fr)]">
        <span style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{day}</span>
        <span className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>
          <span className="block" style={{ fontWeight: 600 }}>{title}</span>
          <span className="block" style={{ color: COLORS.inkMuted }}>{client}</span>
        </span>
        <span className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{standing}</span>
      </button>
    </li>
  );
}

function Part({ title, note, rows, onOpen }: { title: string; note?: string; rows: readonly Row[]; onOpen: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h3 style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</h3>
      {note !== undefined && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{note}</p>}
      <ul className="mt-2">{rows.slice(0, SHOWN).map((row) => <AppointmentRow key={row.id} row={row} onOpen={() => onOpen(row.id)} />)}</ul>
      {rows.length > SHOWN && <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{rows.length - SHOWN} more in the pipeline.</p>}
    </div>
  );
}

interface AppointmentsProps {
  /** Of the people chosen on the Dashboard. */
  listings: readonly Listing[];
  /** YYYY-MM-DD, the agent's own day. */
  today: string;
  actions: Pick<TodayActions, "openListing" | "openListings">;
}

export default function Appointments({ listings, today, actions }: AppointmentsProps) {
  const { clients, valuations, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { name } = usePeopleChoice();
  const scope = useWorkScope();
  const appointments = useMemo(() => upcomingAppointments(listings, today), [listings, today]);
  const valuationsOf = useMemo(() => valuationsByProperty(valuations), [valuations]);
  const rowOf = (listing: Listing, isBehind = false): Row => ({
    id: listing.id,
    title: recordOf(listing.propertyId)?.title ?? NO_PROPERTY,
    client: listing.clientId === null ? "No client linked" : clients.find(({ id }) => id === listing.clientId)?.name ?? missingClient(scope),
    day: appointmentDayText(listing.appointmentOn ?? today, today),
    standing: isBehind ? "How did it go?" : `Valuation: ${valuationStanding(appointmentWork(valuationsOf.get(listing.propertyId) ?? [], listing))}`,
  });
  const { today: now, next, past } = appointments;
  if (now.length + next.length + past.length === 0) return null;
  return (
    <Card
      className="ws-anchor" headingLevel={2} titleId={TITLE_ID} title={titled("Listing appointments", name)} tag={isSample ? "Sample data" : undefined}
      action={<TextAction className="no-print min-h-[44px] text-[16px]" onClick={() => actions.openListings("appointment")}>All at this stage</TextAction>}
    >
      <div className="flex flex-col gap-5">
        <Part title="Today" rows={now.map((listing) => rowOf(listing))} onOpen={actions.openListing} />
        <Part title={`Next ${DAYS_AHEAD} days`} rows={next.map((listing) => rowOf(listing))} onOpen={actions.openListing} />
        <Part title="How did it go?" note="The day has passed and the stage is still Appointment. Open the listing and set its stage." rows={past.map((listing) => rowOf(listing, true))} onOpen={actions.openListing} />
      </div>
    </Card>
  );
}
