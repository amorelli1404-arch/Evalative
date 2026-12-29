"use client";

/** components/dashboard/personal/leads/RoutingFold.tsx: who gets a lead, and how long they have to answer it. Saved as it is chosen. */

import { updateLeadSettings, type LeadSettings, type LeadSettingsChange } from "../../../../lib/api/leads";
import { useWorkScope } from "../../agency/useWorkScope";
import Fold from "../../Fold";
import { SelectField } from "../fields";
import { BODY, Choices, Problem } from "./controls";
import { AFTER_HOURS, RULES, RULE_PROMISE, answerOptions, minutesText } from "./leadSettingsText";
import { useInstant, useLeadAction } from "./useLeadAction";

export default function RoutingFold({ settings, onStatus }: { settings: LeadSettings; onStatus: (text: string | null) => void }) {
  const routing = useLeadAction();
  const time = useLeadAction();
  const closed = useLeadAction();
  const saving = ({ act }: typeof routing) => async (change: LeadSettingsChange): Promise<boolean> => {
    const isTaken = await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, change));
    if (isTaken) onStatus("Lead settings saved.");
    return isTaken;
  };
  const rule = useInstant(settings.rule, (value) => saving(routing)({ rule: value }));
  const minutes = useInstant(settings.answer_minutes, (value) => saving(time)({ answer_minutes: value }));
  const afterHours = useInstant(settings.after_hours, (value) => saving(closed)({ after_hours: value }));
  const label = RULES.find(({ value }) => value === rule.value)?.label ?? "";
  const isApart = useWorkScope() !== null;
  const countsEveryHour = afterHours.value === "run";
  return (
    <Fold headingLevel={3} title="Who gets a lead" detail={`${label}, ${minutesText(minutes.value)} to answer`}>
      <Choices legend="Who gets a new lead" choices={RULES} value={rule.value} onChoose={rule.choose} />
      {isApart && <p style={BODY}>Your agents see only their own clients. So a lead from a client goes first to whoever looks after them, and only that agent, their manager, the owners and whoever is given the lead see it.</p>}
      <p style={BODY}>{RULE_PROMISE}</p>
      <Problem>{routing.problem}</Problem>
      <div className="max-w-xs">
        <SelectField
          label="Time to answer"
          hint={`Then the lead goes to the next person. ${countsEveryHour ? "Every hour counts." : "Only office hours count."}`}
          value={String(minutes.value)}
          onChange={(value) => minutes.choose(Number(value))}
          options={answerOptions(minutes.value)}
        />
      </div>
      <p style={BODY}>A lead counts as answered once somebody records a call, an email or a meeting. When everyone has had their turn, the owners are told.</p>
      <Problem>{time.problem}</Problem>
      <Choices legend="When a lead arrives outside office hours" choices={AFTER_HOURS} value={afterHours.value} onChoose={afterHours.choose} />
      <Problem>{closed.problem}</Problem>
    </Fold>
  );
}
