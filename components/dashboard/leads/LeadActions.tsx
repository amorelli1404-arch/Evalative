"use client";

/**
 * components/dashboard/leads/LeadActions.tsx
 *
 * Who should have the lead, and whether it is one at all. An owner gives it
 * to somebody, and a manager the leads of their team, where the service says
 * so. Both, and whoever has it, may call it spam. Deleting is an owner's.
 */

import { useEffect, useRef, useState } from "react";
import { personOptions } from "../../../lib/agency/teamNames";
import type { Lead } from "../../../lib/api/leads";
import { isUnanswered } from "../../../lib/leads";
import { Card, Notice, SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import type { LeadAccount, RunLeadChange } from "./useLeadDesk";

interface LeadActionsProps {
  lead: Lead;
  account: LeadAccount;
  run: RunLeadChange;
  onDone: (text: string) => void;
  /** It is gone, so there is nothing left to show. */
  onDeleted: (text: string) => void;
}

/** Asks first: a deleted lead cannot be brought back. */
function DeleteQuestion({ lead, isBusy, onDelete, onKeep }: { lead: Lead; isBusy: boolean; onDelete: () => void; onKeep: () => void }) {
  const groupRef = useRef<HTMLDivElement>(null);
  useEffect(() => { groupRef.current?.querySelector<HTMLElement>("[data-keep] button")?.focus(); }, []);
  return (
    <div ref={groupRef} role="group" aria-label={`Delete the lead from ${lead.name}`}>
      <Notice
        tone="negative"
        title={`Delete the lead from ${lead.name}?`}
        actions={
          <>
            <SecondaryButton size="md" isBusy={isBusy} onClick={onDelete}><span style={{ color: COLORS.clay }}>{isBusy ? "Deleting…" : "Yes, delete for good"}</span></SecondaryButton>
            <span data-keep><SecondaryButton size="md" onClick={onKeep}>Keep</SecondaryButton></span>
          </>
        }
      >
        Its messages and recorded contacts are deleted for good. A client or listing made from it stays in your Pipeline.
      </Notice>
    </div>
  );
}

function AssignForm({ lead, team, teams = [], isBusy, onAssign }: Pick<LeadAccount, "team" | "teams"> & { lead: Lead; isBusy: boolean; onAssign: (memberId: string, name: string) => void }) {
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const others = team.filter(({ id }) => id !== lead.holder?.id);
  if (others.length === 0) return null;
  const submit = () => {
    const person = others.find(({ id }) => id === memberId);
    if (!person) return setError("Choose who gets this lead.");
    return onAssign(person.id, person.name);
  };
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (!isBusy) submit(); }} className="flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-72">
        <SelectField label="Give this lead to" value={memberId} onChange={(value) => { setMemberId(value); setError(undefined); }} emptyLabel="Choose a person" options={personOptions(others, teams, ({ name, is_you: isYou }) => (isYou ? `${name} (you)` : name))} error={error} />
      </div>
      <SecondaryButton type="submit" size="md" isBusy={isBusy}>Give the lead</SecondaryButton>
    </form>
  );
}

export default function LeadActions({ lead, account, run, onDone, onDeleted }: LeadActionsProps) {
  const [busy, setBusy] = useState<"assign" | "spam" | "delete" | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { isOwner } = account;
  const isSpam = lead.status === "spam";
  const canMarkSpam = !isSpam && isUnanswered(lead) && (isOwner || lead.is_yours || lead.can_assign);
  if (!isOwner && !canMarkSpam) return null;

  const change = async (what: NonNullable<typeof busy>, action: Parameters<RunLeadChange>[0], done: () => void) => {
    setProblem(null);
    setBusy(what);
    const wrong = await run(action);
    setBusy(null);
    if (wrong === null) done();
    else setProblem(wrong);
  };
  // An agent cannot see what is held as spam, so for them the lead is closed.
  const markSpam = () => change("spam", (leads) => leads.markSpam(lead.id), () => (isOwner ? onDone : onDeleted)("The lead is held as spam. Its timer has stopped."));
  const markNotSpam = () => {
    let joinedId = lead.id;
    return change("spam", async (leads) => { joinedId = (await leads.markNotSpam(lead.id)).id; }, () => {
      if (joinedId === lead.id) onDone("The lead is back, and is handed out like a new one.");
      else onDeleted("This person already has an open lead. The messages were added to it.");
    });
  };
  const remove = () => change("delete", (leads) => leads.remove(lead.id), () => onDeleted(`The lead from ${lead.name} was deleted.`));

  return (
    <Card headingLevel={3} titleId="lead-manage" title="Manage this lead">
      <div className="flex flex-col gap-4">
        {lead.can_assign && !isSpam && <AssignForm key={lead.holder?.id ?? "nobody"} lead={lead} team={account.managedTeam ?? account.team} teams={account.teams} isBusy={busy === "assign"} onAssign={(memberId, name) => void change("assign", (leads) => leads.assign(lead.id, memberId), () => onDone(`${name} has this lead now.`))} />}
        {isAsking
          ? <DeleteQuestion lead={lead} isBusy={busy === "delete"} onDelete={() => void remove()} onKeep={() => setIsAsking(false)} />
          : (
            <div className="flex flex-wrap gap-3">
              {(canMarkSpam || (isSpam && isOwner)) && <SecondaryButton size="md" isBusy={busy === "spam"} onClick={() => void (isSpam ? markNotSpam() : markSpam())}>{isSpam ? "This is not spam" : "Mark as spam"}</SecondaryButton>}
              {isOwner && <SecondaryButton size="md" onClick={() => setIsAsking(true)}>Delete this lead</SecondaryButton>}
            </div>
          )}
        {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      </div>
    </Card>
  );
}
