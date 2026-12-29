"use client";

/** components/dashboard/opportunities/SettingsFields.tsx: the two numbers of days an agency sets for its opportunities (lib/opportunitySettings.ts). */

import { DEFAULT_CONTACT_EVERY_DAYS, DEFAULT_STALE_AFTER_DAYS, MAX_SETTING_DAYS, settingsOf, withSetting } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import { AmountField, type AmountRule } from "../listings/fields";

const RULE: AmountRule = { min: 1, max: MAX_SETTING_DAYS, isWhole: true, message: "Enter a whole number of days, 1 or more." };

export default function SettingsFields({ notKept }: { notKept: string }) {
  const { opportunitySettings, updateOpportunitySettings } = useAgency();
  const { contactEveryDays, staleAfterDays } = settingsOf(opportunitySettings);
  const save = (change: Parameters<typeof withSetting>[1]): string | null => (updateOpportunitySettings((list) => withSetting(list, change)) ? null : notKept);
  return (
    <div className="mt-3 grid max-w-3xl gap-x-6 gap-y-5 sm:grid-cols-2">
      <AmountField label="Mark an active listing after this many days" value={staleAfterDays} emptyValue={DEFAULT_STALE_AFTER_DAYS} rule={RULE} hint={`${DEFAULT_STALE_AFTER_DAYS} days unless you change it.`} onCommit={(value) => save({ staleAfterDays: value })} />
      <AmountField label="Days between reminders about one past client" value={contactEveryDays} emptyValue={DEFAULT_CONTACT_EVERY_DAYS} rule={RULE} hint={`${DEFAULT_CONTACT_EVERY_DAYS} days unless you change it.`} onCommit={(value) => save({ contactEveryDays: value })} />
    </div>
  );
}
