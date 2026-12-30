"use client";

/**
 * components/dashboard/performance/AgencyPerformance.tsx
 *
 * Agency performance, for owners only: a month or quarter beside the one
 * before it, with the records behind every figure. It opens on the last
 * period that is over, because a running one always looks worse than a whole.
 */

import { useMemo, useState } from "react";
import { datesToFill, pipelineCommission, resultsIn } from "../../../lib/agencyResults";
import { PERIOD_KINDS, periodOf, type Period, type PeriodKind } from "../../../lib/profit/periods";
import { useAgency } from "../agency/AgencyProvider";
import { Card, SecondaryButton } from "../cards";
import { useLeadAccount, type LeadAccount } from "../leads/useLeadDesk";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import OwnersOnly from "../profit/OwnersOnly";
import SlidingTabs from "../SlidingTabs";
import { DemoNotice, EmptyState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction } from "../ui";
import AmongSales from "./AmongSales";
import CommissionReceived from "./CommissionReceived";
import DatesToFill from "./DatesToFill";
import GroupTable, { groupsOf } from "./GroupTables";
import LeadResults from "./LeadResults";
import PeriodFigures from "./PeriodFigures";
import PipelineCommission from "./PipelineCommission";
import Trend from "./Trend";
import { usePerformance, type Performance } from "./usePerformance";

type Kind = Exclude<PeriodKind, "year">;
const KINDS = (["month", "quarter"] as const).map((key) => ({ key, label: PERIOD_KINDS[key] }));
const LAST_COMPLETE = -1;
const NO_TEAM = "none";
const UNMATCHED = "No team member matched";

interface PeriodChoice {
  kind: Kind;
  /** Periods back from the one today is in; negative. */
  steps: number;
}

function PeriodControl({ choice: { kind, steps }, period, previous, today, onChoose }: { choice: PeriodChoice; period: Period; previous: Period; today: string; onChoose: (choice: PeriodChoice) => void }) {
  const isRunning = steps === 0;
  return (
    <Card headingLevel={3} titleId="performance-period" title={isRunning ? `${period.title}, so far` : period.title} description={isRunning ? `${dayText(period.from)} to ${dayText(today)}. The ${kind} is not over, and ${previous.title} beside it is a whole one.` : `${dayText(period.from)} to ${dayText(period.to)}, beside ${previous.title}.`}>
      <div className="no-print flex flex-wrap items-center gap-3">
        <SlidingTabs label="Period" options={KINDS} active={kind} onChange={(next) => onChoose({ kind: next, steps: LAST_COMPLETE })} className="w-full max-w-xs" />
        <SecondaryButton size="md" ariaLabel={`Previous ${kind}`} onClick={() => onChoose({ kind, steps: steps - 1 })}>Previous</SecondaryButton>
        <SecondaryButton size="md" ariaLabel={`Next ${kind}`} disabled={isRunning} onClick={() => onChoose({ kind, steps: steps + 1 })}>Next</SecondaryButton>
        <span role="status" className="sr-only">{isRunning ? `${period.title}, so far` : period.title}</span>
      </div>
    </Card>
  );
}

interface PartProps {
  performance: Performance;
  account: LeadAccount;
  period: Period;
  previous: Period;
  onNavigate: PanelProps["onNavigate"];
}

function Groups({ performance: { book, team, links }, account: { teams = [] }, period, previous, onNavigate }: PartProps) {
  const agents = useMemo(() => {
    const names = new Map(team.map(({ id, name }) => [id, name]));
    return groupsOf(book, period, previous, ({ person }) => person, (key) => names.get(key ?? "") ?? UNMATCHED);
  }, [book, team, period, previous]);
  const teamsKey = teams.map(({ id, name }) => `${id} ${name}`).join("\n");
  const offices = useMemo(() => {
    const teamOf = new Map(team.map(({ id, team_id }) => [id, team_id ?? NO_TEAM]));
    const names = new Map(teams.map(({ id, name }) => [id, name]));
    return groupsOf(book, period, previous, ({ person }) => (person === null ? null : teamOf.get(person) ?? NO_TEAM), (key) => (key === null ? UNMATCHED : names.get(key) ?? "No team"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the teams are made anew with every answer, so what they say is compared
  }, [book, team, teamsKey, period, previous]);
  const areas = useMemo(() => groupsOf(book, period, previous, ({ area }) => area, (key) => key ?? "Area not known"), [book, period, previous]);
  const shared = { period, previous, links };
  return (
    <>
      <GroupTable {...shared} id="performance-agents" title="By agent" what="Agent" groups={agents} description="In alphabetical order. A record counts for the agent named on it, or, when none is named, for whoever looks after it. Agents with nothing in either period are left out." action={<TextAction className="no-print min-h-[44px]" onClick={() => onNavigate("profit")}>Profit per agent</TextAction>} />
      {teams.length > 0 && <GroupTable {...shared} id="performance-teams" title="By team" what="Team" groups={offices} description="In alphabetical order, by the team each agent is in today." />}
      <GroupTable {...shared} id="performance-areas" title="By area" what="Area" groups={areas} hasMedians description="By the ZIP code of each home, or else its town. The last two columns are medians and need 5 sold listings." />
    </>
  );
}

function Desk({ account, onNavigate }: Pick<PartProps, "account" | "onNavigate">) {
  const { valuations } = useAgency();
  const performance = usePerformance(account, onNavigate);
  const { book, team, links, today } = performance;
  const [choice, setChoice] = useState<PeriodChoice>({ kind: "month", steps: LAST_COMPLETE });
  const { kind, steps } = choice;
  const { period, previous } = useMemo(() => ({ period: periodOf(kind, today, steps), previous: periodOf(kind, today, steps - 1) }), [kind, today, steps]);
  const pair = useMemo(() => ({ period, previous, now: resultsIn(book, period), before: resultsIn(book, previous) }), [book, period, previous]);
  const toFill = useMemo(() => datesToFill(book), [book]);
  const stages = useMemo(() => pipelineCommission(book, valuations), [book, valuations]);
  const hasRecords = book.listings.length + valuations.length > 0;
  const money = <CommissionReceived agencyId={account.agencyId} team={team} period={period} previous={previous} today={today} onOpenProfit={() => onNavigate("profit")} />;
  const leads = <LeadResults period={period} previous={previous} today={today} onNavigate={onNavigate} />;
  return (
    <>
      <PeriodControl choice={choice} period={period} previous={previous} today={today} onChoose={setChoice} />
      {!hasRecords && <Card><EmptyState title="No listings or valuations yet" action={<PrimaryButton onClick={() => onNavigate("listings")}>Open Listings</PrimaryButton>}>Results appear here once your agency&apos;s listings carry the days they were signed, listed and closed.</EmptyState></Card>}
      {/* By period, so that another one closes what was opened in the last. */}
      {hasRecords && <PeriodFigures key={`figures ${period.title}`} pair={pair} links={links} />}
      <DatesToFill items={toFill} onOpen={links.openRecord} />
      {leads}
      {money}
      {hasRecords && <PipelineCommission stages={stages} links={links} />}
      {hasRecords && <Groups key={`groups ${period.title}`} performance={performance} account={account} period={period} previous={previous} onNavigate={onNavigate} />}
      {hasRecords && <AmongSales key={`files ${period.title}`} book={book} period={period} links={links} onOpenMarket={() => onNavigate("market_records")} />}
      {hasRecords && <Trend book={book} period={period} />}
      <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>These figures count what your agency recorded in Evalative and nothing else. They say what happened, not what will.</p>
    </>
  );
}

export default function AgencyPerformance({ onNavigate }: PanelProps) {
  const account = useLeadAccount();
  const { isReady, isSample } = useAgency();
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" title="Agency performance" description="What your agency won, sold and earned in a month or quarter, with the records behind every figure. Only owners see this page." />
      {isSample && <DemoNotice>These listings, valuations, leads and deals are made up.</DemoNotice>}
      {!account.isOwner && (
        <OwnersOnly
          page="Agency performance" hasAgency={account.agencyId !== null} waitingFor="listings" onNavigate={onNavigate}
          shows="It shows the results of the whole agency and of each agent." inOwn="In your own dashboard, an owner sees here what the agency won, sold and earned in each month and quarter."
        />
      )}
      {account.isOwner && (isReady ? <Desk account={account} onNavigate={onNavigate} /> : <LoadingState label="Loading your agency's records" />)}
    </div>
  );
}
