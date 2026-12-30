"use client";

/**
 * components/dashboard/performance/LeadResults.tsx
 *
 * The leads an agency received in a period beside the period before: how many,
 * how fast they were answered, by whom, and how many led to an appointment.
 * For owners only; the service refuses everybody else (GET
 * /agency/leads/results), so for an agent nothing is even asked.
 */

import { useMemo, useRef, useState } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import type { LeadResults as Results } from "../../../lib/api/leads";
import { leadAppointments, leadsBehind, personRows, teamRows, type LeadAppointments, type LeadFigure, type Who } from "../../../lib/leadResults";
import { MIN_SAMPLE } from "../../../lib/marketRecords";
import type { Period } from "../../../lib/profit/periods";
import { useAgency } from "../agency/AgencyProvider";
import { Card, Notice, SecondaryButton, StatGrid, StatTile } from "../cards";
import { useLeadAccount } from "../leads/useLeadDesk";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState, ErrorState, LoadingState, UnavailableState } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { SourceNote } from "../ui";
import LeadResultsBehind from "./leadResultsBehind";
import { useLeadResults } from "./leadResultsRequest";
import { FIGURE_LABELS, FigureButton, RowFigures, TotalFigures, countText, leadsText, percentText, type PeriodTitles, type Which } from "./leadResultsTable";

export interface LeadResultsProps {
  period: Period;
  /** The period before it, of the same length. */
  previous: Period;
  /** YYYY-MM-DD where the owner is. */
  today: string;
  /** Lets a lead or its listing be opened on its own page. Without it their names are plain text. */
  onNavigate?: PanelProps["onNavigate"];
}

const EVERYBODY: Who = { name: "Whole agency", memberIds: null };

type Behind = LeadFigure | "appointment" | "noAppointment";
const BEHIND_TEXT: Record<Behind, { label: string; description: string }> = {
  time: { label: FIGURE_LABELS.time, description: "The answers this middle value is made of." },
  received: { label: FIGURE_LABELS.received, description: "For a person or a team, the leads they were given." },
  answered: { label: FIGURE_LABELS.answered, description: "Whoever recorded the first contact answered the lead." },
  missed: { label: FIGURE_LABELS.missed, description: "The figure counts every time somebody ran out of time, so one lead can count more than once." },
  appointment: { label: "Led to an appointment", description: "By the first appointment day on or after the day the lead came in." },
  noAppointment: { label: "No appointment on record", description: "Enter the appointment day on the listing, or record the meeting on the lead, and it counts." },
};

interface Opened {
  who: Who;
  behind: Behind;
  which: Which;
  request: number;
}

const PartTitle = ({ children }: { children: string }) => <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{children}</h4>;

function TimesCard({ now, before, titles, tag, onOpen }: { now: Results; before: Results; titles: PeriodTitles; tag?: "Sample data"; onOpen: (who: Who, figure: LeadFigure, which: Which) => void }) {
  const teams = teamRows(now, before);
  const people = personRows(now, before);
  return (
    <Card headingLevel={3} titleId="lead-results-times" title="Leads and response times" tag={tag} description={`${titles.now} beside ${titles.before}. Leads from your website form and API only.`}>
      <div className={SPACE.view}>
        <TotalFigures who={EVERYBODY} now={now.total} before={before.total} titles={titles} onOpen={onOpen} />
        {teams.length > 0 && <section aria-label="Leads by team" className={SPACE.stack}><PartTitle>By team</PartTitle><RowFigures rows={teams} titles={titles} heading="Team" caption={`Leads and response times of each team, ${titles.now}`} onOpen={onOpen} /></section>}
        {people.length > 0 && <section aria-label="Leads by person" className={SPACE.stack}><PartTitle>By person</PartTitle><RowFigures rows={people} titles={titles} heading="Person" caption={`Leads and response times of each person, ${titles.now}`} onOpen={onOpen} /></section>}
        <SourceNote>
          Response time runs in office hours, from the moment somebody gets a lead to their first recorded contact. The automatic reply does not count. It is the middle value, shown from {MIN_SAMPLE} answers.
          {" "}A lead that several people had counts for each of them and once for the agency.{teams.length > 0 && " People count for the team they are in now."} Everybody without a lead in either period is left out.
        </SourceNote>
      </div>
    </Card>
  );
}

function AppointmentTiles({ found, title, onOpen }: { found: LeadAppointments; title: string; onOpen: (behind: Behind) => void }) {
  const total = found.leads.length;
  if (total === 0) return <StatTile label={title}>No leads</StatTile>;
  const led = found.found.size;
  const without = total - led;
  const ledText = `${countText(led)} of ${leadsText(total)}`;
  const button = (behind: Behind, text: string) => <FigureButton label={`${BEHIND_TEXT[behind].label}, ${title}: ${text}`} onOpen={() => onOpen(behind)}>{text}</FigureButton>;
  return (
    <StatTile
      label={title}
      detail={<>
        {led > 0 && <span className="block">{countText(found.fromListing)} with an appointment on a listing, {countText(found.fromMeeting)} with a recorded meeting only.</span>}
        {without > 0 && button("noAppointment", `${countText(without)} without an appointment on record`)}
      </>}
    >
      {led === 0 ? ledText : button("appointment", ledText)}{percentText(led, total)}
    </StatTile>
  );
}

function AppointmentsCard({ now, before, titles, isCut, tag, onOpen }: { now: LeadAppointments; before: LeadAppointments; titles: PeriodTitles; isCut: boolean; tag?: "Sample data"; onOpen: (behind: Behind, which: Which) => void }) {
  return (
    <Card headingLevel={3} titleId="lead-results-appointments" title="From lead to appointment" tag={tag} description="How many of the leads received led to an appointment. Leads from your website form and API only.">
      <div className={SPACE.block}>
        <StatGrid label="Leads that led to an appointment" minWidth={260}>
          <AppointmentTiles found={now} title={titles.now} onOpen={(behind) => onOpen(behind, "now")} />
          <AppointmentTiles found={before} title={titles.before} onOpen={(behind) => onOpen(behind, "before")} />
        </StatGrid>
        <SourceNote>
          A lead counts once, when its listing or a listing of its client has an appointment on or after the day the lead came in, or when a meeting was recorded. Meetings nobody recorded and listings that were removed are not counted. Recent leads can still lead to one. A percentage is shown from {MIN_SAMPLE} leads.
          {isCut && " A period with more leads than can be listed is counted over the newest ones listed here."}
        </SourceNote>
      </div>
    </Card>
  );
}

/** Where the figures come from, and what makes the two periods differ in length. */
function sourceText({ time_zone: timeZone }: Results, period: Period, previous: Period, today: string): string {
  const zone = timeZone.replace(/_/g, " ");
  const isRunning = period.from <= today && period.to > today;
  return `Source: your agency's leads received ${dayText(period.from)} to ${dayText(isRunning ? today : period.to)} and ${dayText(previous.from)} to ${dayText(previous.to)}, by the day in ${zone}.${isRunning ? ` ${period.title} is not over yet, so it has fewer days than ${previous.title}.` : ""} Spam and deleted leads are not counted.`;
}

interface BoardProps extends LeadResultsProps {
  now: Results;
  before: Results;
}

function Board({ now, before, period, previous, today, onNavigate }: BoardProps) {
  const { listings, isSample, setChosenLeadId, setChosenListingId } = useAgency();
  const [opened, setOpened] = useState<Opened | null>(null);
  const openerRef = useRef<Element | null>(null);
  const appointments = useMemo(() => ({ now: leadAppointments(now, listings), before: leadAppointments(before, listings) }), [now, before, listings]);
  const titles: PeriodTitles = { now: period.title, before: previous.title };
  const tag = isSample ? "Sample data" as const : undefined;

  const open = (who: Who, behind: Behind, which: Which) => {
    openerRef.current = document.activeElement;
    setOpened((last) => ({ who, behind, which, request: (last?.request ?? 0) + 1 }));
  };
  const close = () => {
    setOpened(null);
    if (openerRef.current instanceof HTMLElement && openerRef.current.isConnected) openerRef.current.focus();
  };
  const leadsOf = ({ who, behind, which }: Opened) => {
    const { leads, found } = appointments[which];
    if (behind === "appointment") return leads.filter(({ id }) => found.has(id));
    if (behind === "noAppointment") return leads.filter(({ id }) => !found.has(id));
    return leadsBehind({ leads }, who, behind);
  };

  if (now.total.received === 0 && before.total.received === 0) {
    return <Card headingLevel={3} title="Leads and response times" tag={tag}><EmptyState title={`No leads in ${titles.now} or ${titles.before}`}>Leads from your website form and API are counted here once they come in.</EmptyState></Card>;
  }
  return (
    <>
      <TimesCard now={now} before={before} titles={titles} tag={tag} onOpen={open} />
      <AppointmentsCard now={appointments.now} before={appointments.before} titles={titles} isCut={now.is_cut || before.is_cut} tag={tag} onOpen={(behind, which) => open(EVERYBODY, behind, which)} />
      {opened !== null && (
        <LeadResultsBehind
          title={`${BEHIND_TEXT[opened.behind].label}, ${opened.who.name}, ${titles[opened.which]}`} description={BEHIND_TEXT[opened.behind].description}
          leads={leadsOf(opened)} results={opened.which === "now" ? now : before} appointments={appointments[opened.which].found} today={today} request={opened.request}
          onOpenLead={onNavigate ? (id) => { setChosenLeadId(id); onNavigate("leads"); } : null}
          onOpenListing={onNavigate ? (id) => { setChosenListingId(id); onNavigate("listings"); } : null}
          onClose={close}
        />
      )}
      <SourceNote>{sourceText(now, period, previous, today)}</SourceNote>
    </>
  );
}

export default function LeadResults(props: LeadResultsProps) {
  const { period, previous } = props;
  const { agencyId, isOwner } = useLeadAccount();
  const { isReady } = useAgency();
  const ownersAgencyId = isOwner ? agencyId : null;
  const now = useLeadResults(ownersAgencyId, period);
  const before = useLeadResults(ownersAgencyId, previous);
  const error = now.error ?? before.error;
  const retry = () => { now.refresh(); before.refresh(); };

  if (ownersAgencyId === null) return <Card headingLevel={3} title="Leads and response times"><EmptyState title="Only owners see these figures">An owner of your agency can open them.</EmptyState></Card>;
  if (now.isMissing || before.isMissing) return <UnavailableState what="Leads by period">Leads by month and quarter are not available yet for your agency. The latest response times are on the Leads page.</UnavailableState>;
  // Without the listings, a lead with an appointment would be shown as one without.
  if (isReady && now.results && before.results) {
    return (
      <div className={SPACE.view}>
        {error !== undefined && <Notice tone="warning" title="These figures may be out of date" actions={<SecondaryButton size="md" onClick={retry}>Try again</SecondaryButton>}>{describeSyncError(error)}</Notice>}
        {/* What was opened belongs to the period it was opened in. */}
        <Board key={`${period.from} ${period.to}`} {...props} now={now.results} before={before.results} />
      </div>
    );
  }
  if (error !== undefined) return <ErrorState message="The leads of this period could not be loaded." onRetry={retry}>{describeSyncError(error)}</ErrorState>;
  return <LoadingState label="Loading your leads" />;
}
