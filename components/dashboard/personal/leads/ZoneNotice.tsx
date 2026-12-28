"use client";

/** components/dashboard/personal/leads/ZoneNotice.tsx: says so when the office hours are counted in another time than the reader's own. */

import { updateLeadSettings, type LeadSettings } from "../../../../lib/api/leads";
import { Notice, SecondaryButton } from "../../cards";
import { Problem } from "./controls";
import { hasOtherClock, zoneLabel } from "./leadSettingsText";
import { useLeadAction } from "./useLeadAction";

export default function ZoneNotice({ settings, onStatus }: { settings: LeadSettings; onStatus: (text: string | null) => void }) {
  const { act, isBusy, problem } = useLeadAction();
  const ownZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!ownZone || !hasOtherClock(settings.time_zone, ownZone)) return null;
  const change = async () => {
    if (await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, { time_zone: ownZone }))) onStatus("Time zone saved.");
  };
  return (
    <>
      <Notice
        tone="warning"
        title={`Your office hours are counted in ${zoneLabel(settings.time_zone)} time.`}
        actions={<SecondaryButton size="md" isBusy={isBusy} onClick={() => void change()}>Use {zoneLabel(ownZone)} time</SecondaryButton>}
      >
        This computer is on {zoneLabel(ownZone)} time.
      </Notice>
      <Problem>{problem}</Problem>
    </>
  );
}
