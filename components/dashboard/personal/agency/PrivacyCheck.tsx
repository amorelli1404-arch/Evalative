"use client";

/**
 * components/dashboard/personal/agency/PrivacyCheck.tsx
 *
 * The page an owner goes through before agents see only their own clients
 * and work: whose everything will be, which homes two people will both see,
 * and what turning it on cannot do. Nothing changes until "Turn on", and only
 * what the owner changed or confirmed is sent. The rest the server proposes
 * again at that moment, with what was added in the meantime. The choices
 * stay while the owner looks at another page, and when the team changes the
 * proposal is read again.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { AgencyState, PrivacyPlan, WorkItem } from "../../../../lib/api/agency";
import { describeRequestError } from "../../../../lib/api/client";
import { assignWork, choicesToSend, choose, countWork, NO_WORK, sharedHomes, workId, type Choice, type WorkFilter } from "../../../../lib/agency/privacyPlan";
import { nameToPick, sharedNames } from "../../../../lib/agency/teamNames";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";
import { useKeptDraft } from "../../useKeptDraft";
import { SecondaryButton } from "../../cards";
import { ErrorState, Skeleton } from "../../states";
import { COLORS, SPACE, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import { PeopleCounts, SharedHomes } from "./PrivacySummary";
import PrivacyWork from "./PrivacyWork";
import { BODY, PROBLEM, countOf } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

interface PrivacyCheckProps {
  state: AgencyState;
  agencyId: string;
  onDone: (text: string) => void;
  onCancel: () => void;
}

type Reading = { phase: "reading" } | { phase: "failed"; message: string } | { phase: "ready"; plan: PrivacyPlan };

/** What the choices are held under while the dashboard is open (useKeptDraft.ts). */
export const privacyDraft = (agencyId: string): string => `privacy:new:${encodeURIComponent(agencyId)}`;

/** Whoever comes, goes or changes team can change what the server proposes. */
const teamKey = ({ team }: AgencyState): string => JSON.stringify(team.map(({ id, role, team_id: teamId, is_manager: isManager }) => [id, role, teamId ?? null, isManager]).sort());

/** The server's proposal, once what was typed here has arrived there. Read again when `about` changes. */
function usePrivacyPlan(agencyId: string, about: string): { reading: Reading; retry: () => void } {
  const { api, session } = useAgencyAccount();
  const [attempt, setAttempt] = useState(0);
  const [found, setReading] = useState<Reading & { about: string }>({ phase: "reading", about });
  useEffect(() => {
    if (api === null) return undefined;
    let isCurrent = true;
    const read = async () => {
      setReading({ phase: "reading", about });
      try {
        await session?.sync();
        const plan = await api.readPrivacyPlan(agencyId);
        if (isCurrent) setReading({ phase: "ready", plan, about });
      } catch (err) {
        if (isCurrent) setReading({ phase: "failed", message: describeRequestError(err), about });
      }
    };
    void read();
    return () => { isCurrent = false; };
  }, [api, session, agencyId, about, attempt]);
  // A proposal for the team as it was is not shown, not even for a moment.
  const reading: Reading = found.about === about ? found : { phase: "reading" };
  return { reading, retry: () => setAttempt((count) => count + 1) };
}

/** What the owner should know before the last press. */
function GoodToKnow({ leftOver }: { leftOver: number }) {
  return (
    <section aria-label="Good to know" className={SPACE.stack}>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Good to know</h4>
      <ul className="flex list-disc flex-col gap-2 pl-5" style={BODY}>
        <li>{leftOver === 0 ? "Everything has a person." : `${countOf(leftOver, "record has", "records have")} nobody. Only owners will see ${leftOver === 1 ? "it" : "them"} until you give ${leftOver === 1 ? "it" : "them"} to somebody.`}</li>
        <li>What people already downloaded, printed or sent cannot be taken back.</li>
        <li>Ask everybody to reload the page after you turn this on.</li>
        <li>An assistant who enters work for an agent no longer sees it once it is the agent&apos;s. If they need to, put both in a small team and make the assistant its manager.</li>
        <li>Imported market sales, what is decided about ended listings, watched areas and new leads that nobody has taken are still seen by everybody.</li>
        <li>Links to presentations that clients already have go on working.</li>
      </ul>
    </section>
  );
}

interface CheckFormProps extends PrivacyCheckProps {
  plan: PrivacyPlan;
  chosen: readonly Choice[];
  onChoose: (update: (current: readonly Choice[]) => readonly Choice[]) => void;
}

function CheckForm({ state, agencyId, plan, chosen, onChoose, onDone, onCancel }: CheckFormProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const choices = useMemo(() => new Map(chosen.map((choice) => [workId(choice), choice])), [chosen]);
  const [filter, setFilter] = useState<WorkFilter>("all");
  const workRef = useRef<HTMLDivElement>(null);
  const { team } = state;
  const people = useMemo(() => new Set(team.map(({ id }) => id)), [team]);
  const work = useMemo(() => assignWork(plan.work, choices, people), [plan, choices, people]);
  const counts = useMemo(() => countWork(work), [work]);
  const homes = useMemo(() => sharedHomes(work, plan.addresses), [work, plan]);
  const names = useMemo(() => {
    const shared = sharedNames(team);
    return new Map(team.map((person) => [person.id, nameToPick(person, shared)]));
  }, [team]);
  const nobodys = counts.get(null) ?? NO_WORK;

  const give = (items: readonly WorkItem[], personId: string | null) => onChoose((current) => [...choose(new Map(current.map((choice) => [workId(choice), choice])), items, personId).values()]);
  const show = (next: WorkFilter) => {
    setFilter(next);
    workRef.current?.focus();
  };
  const turnOn = async () => {
    if (await act((api) => api.keepWorkApart(agencyId, choicesToSend(choices, people)))) onDone("Agents now see only their own clients and work.");
  };
  return (
    <>
      <PeopleCounts team={team} teams={state.teams} counts={counts} onShow={show} />
      <div ref={workRef} tabIndex={-1} role="group" aria-label="Who looks after what">
        <PrivacyWork work={work} team={team} teams={state.teams} names={names} filter={filter} onFilter={setFilter} onGive={give} />
      </div>
      <SharedHomes homes={homes} names={names} />
      <GoodToKnow leftOver={nobodys.clients + nobodys.other} />
      {problem && <p role="alert" style={PROBLEM}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton isBusy={isBusy} onClick={() => void turnOn()}>{isBusy ? "Turning on…" : "Turn on"}</PrimaryButton>
        {!isBusy && <SecondaryButton size="md" onClick={onCancel}>Cancel</SecondaryButton>}
      </div>
    </>
  );
}

export default function PrivacyCheck(props: PrivacyCheckProps) {
  const { state, agencyId, onDone, onCancel } = props;
  const { reading, retry } = usePrivacyPlan(agencyId, teamKey(state));
  const { draft: chosen, setDraft, isReturned, isFresh, forget } = useKeptDraft<readonly Choice[]>(privacyDraft(agencyId), () => []);
  const intro = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (isFresh) intro.current?.focus(); }, [isFresh]);
  const done = (text: string) => { forget(); onDone(text); };
  const cancel = () => { forget(); onCancel(); };
  return (
    <div className={SPACE.view}>
      <p ref={intro} tabIndex={-1} style={BODY}>This is who will look after what. Only that person, the manager of their team and the owners will see it. A client&apos;s listings, valuations, properties and figures go with the client. Change what is not right, then turn it on.</p>
      {isReturned && <p style={BODY}>What you chose before is still here. Cancel lets go of it.</p>}
      {reading.phase === "reading" && <Skeleton label="Working out who looks after what" variant="rows" rows={4} />}
      {reading.phase === "failed" && <ErrorState message="Who looks after what could not be worked out." onRetry={retry} actions={<SecondaryButton onClick={cancel}>Cancel</SecondaryButton>}>{reading.message} Nothing was changed.</ErrorState>}
      {reading.phase === "ready" && <CheckForm {...props} plan={reading.plan} chosen={chosen} onChoose={setDraft} onDone={done} onCancel={cancel} />}
    </div>
  );
}
