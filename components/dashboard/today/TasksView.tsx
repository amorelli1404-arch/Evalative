"use client";

/** components/dashboard/today/TasksView.tsx: everything that needs doing, and the agent's own follow-ups. The Dashboard shows the first five that are due. */

import { clientRows } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { WHO_SEES } from "../../../lib/agency/workScope";
import { settingsOf } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import KeptWhere from "../agency/KeptWhere";
import PeopleFilter from "../agency/PeopleFilter";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { useWhoseWork } from "../agency/useWorkScope";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useTypicalDays } from "../agency/useListingMarket";
import WaitingForAccount from "../agency/WaitingForAccount";
import type { PanelProps } from "../PremiumDashboard";
import { SectionHeader, SourceNote } from "../ui";
import Attention from "./Attention";
import { useTodayActions } from "./useTodayActions";

export default function TasksView({ onNavigate }: PanelProps) {
  const { clients, listings, valuations, isReady, isSample, opportunitySettings } = useAgency();
  const { staleAfterDays } = settingsOf(opportunitySettings);
  const { records, ownRecords, recordOf } = useAgencyProperties();
  const { typicalOf, isLoading } = useTypicalDays(listings, records);
  const actions = useTodayActions(onNavigate);
  const today = localDay(new Date());
  const whoseWork = useWhoseWork();
  const { name: choiceName, isYours, isShown } = usePeopleChoice();
  const ofFollowUps = isYours ? "your own follow-ups" : "follow-ups";
  if (!isReady) return <WaitingForAccount what="tasks" />;
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" eyebrow={choiceName ?? whoseWork} title="Tasks" description={`Next steps with clients, listing tasks, prices to review, draft reports and ${ofFollowUps}.`} />
      <PeopleFilter />
      <Attention rows={clientRows(clients.filter(({ id }) => isShown("client", id)), records, today)} clients={clients} listings={listings.filter(({ id }) => isShown("listing", id))} valuations={valuations} recordOf={recordOf} typicalOf={typicalOf} staleAfterDays={staleAfterDays} today={today} ownRecords={ownRecords} isSample={isSample} isLoadingTypical={isLoading} actions={actions} />
      <SourceNote><KeptWhere shared="Tasks and follow-ups are kept with your agency, and shared with your team." apart={(scope) => <>Tasks and follow-ups are kept with your agency. {WHO_SEES[scope]}</>} here="Tasks and follow-ups are kept in this browser only: not backed up, and not visible on another device or to a colleague." /></SourceNote>
    </div>
  );
}
