"use client";

/**
 * components/dashboard/personal/leads/LeadSettingsPart.tsx
 *
 * How the agency takes in leads and hands them out, for an owner. Each part
 * says in its closed row how it is set, so the card reads as a summary.
 */

import { updateLeadSettings, type LeadSettings } from "../../../../lib/api/leads";
import { Notice } from "../../cards";
import { SPACE } from "../../theme";
import { BODY, Problem, Tick } from "./controls";
import HoursFold from "./HoursFold";
import KeyFold from "./KeyFold";
import LeadsCard, { type LeadsPartProps } from "./LeadsCard";
import PeopleFold from "./PeopleFold";
import ReplyFold from "./ReplyFold";
import RoutingFold from "./RoutingFold";
import { useInstant, useLeadAction } from "./useLeadAction";
import WebsiteFormFold from "./WebsiteFormFold";
import ZoneNotice from "./ZoneNotice";

function Switch({ settings, onStatus }: { settings: LeadSettings; onStatus: (text: string | null) => void }) {
  const { act, problem } = useLeadAction();
  const { value, choose } = useInstant(settings.is_on, async (isOn) => {
    const isTaken = await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, { is_on: isOn }));
    if (isTaken) onStatus(isOn ? "Leads are on." : "Leads are off.");
    return isTaken;
  });
  const isNobodyThere = settings.members.every((member) => !member.takes_leads);
  return (
    <div className="flex flex-col gap-2">
      <div><Tick label="Take in new leads" isOn={value} onChange={choose} /></div>
      <p style={BODY}>{value ? "Your form and your key take in new leads." : "Off. Your form is closed and your key takes in nothing."}</p>
      <Problem>{problem}</Problem>
      {value && isNobodyThere && <Notice tone="warning" title="Nobody takes leads yet.">New leads wait with the owners. Choose who takes them under People.</Notice>}
      <p style={BODY}>Leads are checked within a minute while someone has the dashboard open, and at least every 30 minutes when nobody does.</p>
    </div>
  );
}

export default function LeadSettingsPart({ agencyId, agencyName, saved, onStatus }: LeadsPartProps & { agencyName: string }) {
  return (
    <LeadsCard agencyId={agencyId} saved={saved} title="Leads" description="People who write to your agency, and who on your team answers them.">
      {(settings) => (
        <>
          <Switch settings={settings} onStatus={onStatus} />
          {settings.is_on && <ZoneNotice settings={settings} onStatus={onStatus} />}
          <div className={SPACE.folds}>
            <WebsiteFormFold settings={settings} agencyName={agencyName} />
            <RoutingFold settings={settings} onStatus={onStatus} />
            <HoursFold settings={settings} onStatus={onStatus} />
            <PeopleFold settings={settings} onStatus={onStatus} />
            <ReplyFold settings={settings} agencyName={agencyName} onStatus={onStatus} />
            <KeyFold settings={settings} onStatus={onStatus} />
          </div>
        </>
      )}
    </LeadsCard>
  );
}
