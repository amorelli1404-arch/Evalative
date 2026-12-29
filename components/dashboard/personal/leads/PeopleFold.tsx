"use client";

/** components/dashboard/personal/leads/PeopleFold.tsx: who on the team takes leads, for an owner. */

import { updateLeadMember, type LeadMember, type LeadSettings } from "../../../../lib/api/leads";
import { formatMoment } from "../../../../lib/sourceMeta";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";
import Fold from "../../Fold";
import { COLORS, TYPE } from "../../theme";
import { Disclosure } from "../../ui";
import PeopleList from "../PeopleList";
import { BODY, Problem, Tick } from "./controls";
import MemberForm, { awayUntil } from "./MemberForm";
import { useInstant, useLeadAction } from "./useLeadAction";

type OnStatus = (text: string | null) => void;

/** Whether somebody takes leads, saved as it is ticked. */
export function TakesLeads({ member, about, onStatus }: { member: LeadMember; about?: string; onStatus: OnStatus }) {
  const { act, problem } = useLeadAction();
  const { value, choose } = useInstant(member.takes_leads, async (takesLeads) => {
    const isTaken = await act((getToken, agencyId) => updateLeadMember(getToken, agencyId, member.id, { takes_leads: takesLeads }));
    if (isTaken) onStatus("Lead settings saved.");
    return isTaken;
  });
  return (
    <>
      <div><Tick label={about === undefined ? "Take new leads" : "Takes new leads"} about={about} isOn={value} onChange={choose} /></div>
      <Problem>{problem}</Problem>
    </>
  );
}

function stateOf(member: LeadMember, timeZone: string): string {
  const away = awayUntil(member, timeZone);
  const count = member.lead_zips.length;
  return [
    member.role === "owner" ? "Owner" : "Agent",
    ...(away === "" ? [] : [`Away until ${formatMoment(away) ?? away}`]),
    ...(count === 0 ? [] : [`${count} ZIP ${count === 1 ? "code" : "codes"}`]),
  ].join(" · ");
}

export default function PeopleFold({ settings, onStatus }: { settings: LeadSettings; onStatus: OnStatus }) {
  const { state } = useAgencyAccount();
  const { members, time_zone: timeZone } = settings;
  const count = members.filter((member) => member.takes_leads).length;
  const team = new Map((state?.team ?? []).map((person) => [person.id, person]));
  const nameOf = (member: LeadMember): string => member.name ?? team.get(member.id)?.email ?? "Somebody without a name";
  const byName = [...members].sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map((member) => ({ ...member, email: team.get(member.id)?.email ?? "", team_id: team.get(member.id)?.team_id }));
  return (
    <Fold headingLevel={3} title="People" detail={count === 0 ? "Nobody takes leads yet" : `${count} of ${members.length} take new leads`}>
      <p style={BODY}>Ask everyone who takes leads to press “Email me about new leads” on their Leads page. Without it they only hear of a lead while the dashboard is open.</p>
      <PeopleList
        label="People who can take leads"
        people={byName}
        teams={state?.teams ?? []}
        row={(member, index) => (
          <li key={member.id} className={index === 0 ? "pb-3" : "py-3"} style={index === 0 ? undefined : { borderTop: `1px solid ${COLORS.hairline}` }}>
            <p className="break-words" style={{ ...TYPE.body, fontWeight: 550, color: COLORS.ink }}>{nameOf(member)}</p>
            <p style={BODY}>{stateOf(member, timeZone)}</p>
            <TakesLeads member={member} about={nameOf(member)} onStatus={onStatus} />
            <Disclosure summary={<>Away and ZIP codes<span className="sr-only"> of {nameOf(member)}</span></>}>
              <MemberForm member={member} settings={settings} onStatus={onStatus} />
            </Disclosure>
          </li>
        )}
      />
    </Fold>
  );
}
