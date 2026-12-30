"use client";

/** components/dashboard/opportunities/SettingsFields.tsx: the numbers of days an agency sets for its opportunities (lib/opportunitySettings.ts). */

import { DEFAULT_CONTACT_EVERY_DAYS, DEFAULT_STALE_AFTER_DAYS, MAX_SETTING_DAYS, settingsOf, withSetting } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import { useWorkScope } from "../agency/useWorkScope";
import { AmountField, type AmountRule } from "../listings/fields";
import { daysText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";

const RULE: AmountRule = { min: 1, max: MAX_SETTING_DAYS, isWhole: true, message: "Enter a whole number of days, 1 or more." };

export default function SettingsFields({ notKept }: { notKept: string }) {
  const { opportunitySettings, updateOpportunitySettings } = useAgency();
  const { contactEveryDays, staleAfterDays, quietAfterDays } = settingsOf(opportunitySettings);
  // They count for the whole agency, so where work is kept apart an agent reads them and does not change them.
  if (useWorkScope() === "own") {
    return <p className="mt-3 max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>Your agency marks an active listing after {daysText(staleAfterDays)}, and leaves {daysText(contactEveryDays)} between reminders about one past client.{quietAfterDays !== null && ` It marks the marketing of a listing after ${daysText(quietAfterDays)} without an inquiry, showing or offer.`} An owner or a manager can change this.</p>;
  }
  const save = (change: Parameters<typeof withSetting>[1]): string | null => (updateOpportunitySettings((list) => withSetting(list, change)) ? null : notKept);
  return (
    <div className="mt-3 grid max-w-3xl gap-x-6 gap-y-5 sm:grid-cols-2">
      <AmountField label="Mark an active listing after this many days" value={staleAfterDays} emptyValue={DEFAULT_STALE_AFTER_DAYS} rule={RULE} hint={`${DEFAULT_STALE_AFTER_DAYS} days unless you change it.`} onCommit={(value) => save({ staleAfterDays: value })} />
      <AmountField label="Days between reminders about one past client" value={contactEveryDays} emptyValue={DEFAULT_CONTACT_EVERY_DAYS} rule={RULE} hint={`${DEFAULT_CONTACT_EVERY_DAYS} days unless you change it.`} onCommit={(value) => save({ contactEveryDays: value })} />
      <AmountField label="Review the marketing after this many quiet days" value={quietAfterDays} rule={RULE} hint="Days without an inquiry, showing or offer. Only for listings where you record them. Leave it empty to turn this off." onCommit={(value) => save({ quietAfterDays: value })} />
    </div>
  );
}
