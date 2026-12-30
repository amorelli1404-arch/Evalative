"use client";

/** components/dashboard/agencyAssistant/SchedulePanel.tsx: which reviews and summaries are made ready, and on which day. */

import { ROUTINES, WEEKDAYS, dueRoutines, withRoutine, withWeekday } from "../../../lib/agencyAssistant/schedule";
import type { TopicKey } from "../../../lib/agencyAssistant/types";
import { Card, SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { Tick } from "../personal/leads/controls";
import { COLORS, TYPE } from "../theme";
import type { Schedule } from "./useAssistant";

const WORKDAYS = [1, 2, 3, 4, 5, 6, 0].map((value) => ({ value: String(value), label: WEEKDAYS[value] }));

export default function SchedulePanel({ schedule, today, onOpen }: { schedule: Schedule; today: string; onOpen: (topic: TopicKey) => void }) {
  const { choices, update, isKept } = schedule;
  const due = dueRoutines(choices, today).map(({ topic }) => topic);
  return (
    <Card title="Scheduled reviews" titleId="assistant-schedule-title" description="Each is ready on its day, here and on your Dashboard, until you open it. Nothing is emailed. The schedule is yours alone and kept in this browser.">
      <ul className="flex flex-col">
        {ROUTINES.map(({ topic, label, detail, every }) => {
          const choice = choices.find((one) => one.topic === topic);
          return (
            <li key={topic} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <div className="min-w-0 flex-1 basis-56">
                <Tick label={label} isOn={choice !== undefined} onChange={(isOn) => update((list) => withRoutine(list, topic, isOn, today))} />
                <p className="break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</p>
              </div>
              {choice !== undefined && (
                <div className="flex flex-wrap items-end gap-3">
                  {every === "week" ? <div className="w-40"><SelectField label="Every week on" value={String(choice.weekday)} options={WORKDAYS} onChange={(value) => update((list) => withWeekday(list, topic, Number(value), today))} /></div> : <p className="min-h-[44px] py-2.5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>On the first of each month</p>}
                  {due.includes(topic) && <SecondaryButton size="md" onClick={() => onOpen(topic)}>Open, it is ready<span className="sr-only">: {label}</span></SecondaryButton>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!isKept && <p role="alert" className="mt-2" style={{ ...TYPE.body, color: COLORS.clay }}>This browser refused to keep the schedule. Its storage may be full or blocked.</p>}
    </Card>
  );
}
