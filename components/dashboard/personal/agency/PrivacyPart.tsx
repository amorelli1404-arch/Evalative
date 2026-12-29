"use client";

/**
 * components/dashboard/personal/agency/PrivacyPart.tsx
 *
 * Whether everybody at the agency sees everything, or agents only their own
 * clients and work. An owner turns it on after checking whose everything will
 * be (PrivacyCheck.tsx), and off again. Everybody else sees which it is and
 * what it means for them. The rule itself is the server's.
 */

import { useEffect, useRef, useState } from "react";
import type { AgencyState } from "../../../../lib/api/agency";
import { SecondaryButton } from "../../cards";
import { useDraftShelf } from "../../useKeptDraft";
import Part from "../Part";
import ConfirmStep from "./ConfirmStep";
import PrivacyCheck, { privacyDraft } from "./PrivacyCheck";
import { BODY, NAME, PROBLEM } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

type Say = (text: string) => void;
const SWITCH_NAME = "Agents see only their own clients and work";

/**
 * Turning it on or off opens the workspace afresh, a moment after it was
 * said here that it worked. So it is said once more on the page that comes.
 */
const SAY_AGAIN_WITHIN_MS = 30_000;
let lastSaid: { agencyId: string; text: string; at: number } | null = null;
function takeLastSaid(agencyId: string): string | null {
  const said = lastSaid;
  lastSaid = null;
  return said !== null && said.agencyId === agencyId && Date.now() - said.at < SAY_AGAIN_WITHIN_MS ? said.text : null;
}

/** What an agent or manager sees, in one or two sentences. */
function describeMine({ team, teams, is_private: isPrivate }: AgencyState): string {
  const me = team.find((person) => person.is_you);
  const mine = teams.find(({ id }) => id === me?.team_id);
  const place = mine === undefined ? "" : me?.is_manager ? ` You manage ${mine.name}.` : ` Your team is ${mine.name}.`;
  if (!isPrivate) return `Everybody at the agency sees and can change all clients and work.${place}`;
  if (mine !== undefined && me?.is_manager) return `You see your own clients and work and those of everybody in ${mine.name}, which you manage. Owners see everything.`;
  return `You see only your own clients and work. Owners see everything, and ${mine === undefined ? "managers see their team's" : "a manager of your team sees yours too"}.${place}`;
}

function TurnOff({ agencyId, onDone }: { agencyId: string; onDone: Say }) {
  const { act, isBusy, problem } = useAgencyAction();
  const turnOff = async () => {
    if (await act((api) => api.shareAllWork(agencyId))) onDone("Everybody sees everything again.");
  };
  return (
    <>
      <p style={BODY}>Agents see their own clients and work, managers also see their team&apos;s, and owners see everything. What nobody looks after is seen by owners only. Give it to somebody with “Give to...” on its page.</p>
      <p style={BODY}>Ask everybody to reload the page once, so nothing from before stays on their screen.</p>
      <ConfirmStep
        trigger={(ask) => <SecondaryButton size="md" onClick={ask}>Turn off</SecondaryButton>}
        question="Let everybody see everything again?"
        confirm="Turn off"
        cancel="Keep it on"
        isBusy={isBusy}
        onConfirm={() => void turnOff()}
      >
        Every agent will then see all colleagues&apos; clients, with their contact details, income and mortgages, and all their other work. Who looks after what stays as it is, for when you turn it on again.
      </ConfirmStep>
      {problem && <p role="alert" style={PROBLEM}>{problem}</p>}
    </>
  );
}

function OwnerSwitch({ state, agencyId, onStatus }: { state: AgencyState; agencyId: string; onStatus: Say }) {
  const shelf = useDraftShelf();
  const [isChecking, setIsChecking] = useState(() => shelf.find(privacyDraft(agencyId)) !== null);
  const top = useRef<HTMLDivElement>(null);
  const { is_private: isPrivate } = state;
  // The pressed button is gone afterwards, so the keyboard goes to what took its place.
  const close = () => {
    setIsChecking(false);
    window.requestAnimationFrame(() => top.current?.focus());
  };
  const done = (text: string) => {
    lastSaid = { agencyId, text, at: Date.now() };
    onStatus(text);
    close();
  };
  useEffect(() => {
    const text = takeLastSaid(agencyId);
    if (text === null) return;
    onStatus(text);
    top.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  return (
    <>
      <div ref={top} tabIndex={-1}>
        <p style={NAME}>{SWITCH_NAME}: {isPrivate ? "On" : "Off"}</p>
        {!isPrivate && !isChecking && <p style={BODY}>Everybody at the agency sees and can change all clients and work. Before you turn this on, you check who looks after what. Nothing changes until you confirm.</p>}
      </div>
      {isPrivate && <TurnOff agencyId={agencyId} onDone={done} />}
      {!isPrivate && !isChecking && <div><SecondaryButton size="md" onClick={() => setIsChecking(true)}>Check and turn on</SecondaryButton></div>}
      {!isPrivate && isChecking && <PrivacyCheck state={state} agencyId={agencyId} onDone={done} onCancel={close} />}
    </>
  );
}

export default function PrivacyPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: Say }) {
  if (state.agency === null) return null;
  return (
    <Part title="Who sees what" saved={saved}>
      {state.role === "owner"
        ? <OwnerSwitch state={state} agencyId={state.agency.id} onStatus={onStatus} />
        : (
          <>
            <p style={NAME}>{SWITCH_NAME}: {state.is_private ? "On" : "Off"}</p>
            <p style={BODY}>{describeMine(state)}</p>
          </>
        )}
    </Part>
  );
}
