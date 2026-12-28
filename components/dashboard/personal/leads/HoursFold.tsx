"use client";

/** components/dashboard/personal/leads/HoursFold.tsx: when the office is open. The time to answer a lead is counted in these hours. */

import { useId, useRef, useState, type FormEvent } from "react";
import { updateLeadSettings, type LeadSettings, type OfficeDay } from "../../../../lib/api/leads";
import Fold from "../../Fold";
import { COLORS, TYPE } from "../../theme";
import { INPUT_STYLE } from "../../ui";
import { SelectField } from "../fields";
import { Problem, SaveRow, Tick } from "./controls";
import { DAYS, officeHoursText, timeZoneOptions, zoneLabel } from "./leadSettingsText";
import { useInstant, useLeadAction } from "./useLeadAction";

type OnStatus = (text: string | null) => void;
interface DayDraft {
  isOpen: boolean;
  opens: string;
  closes: string;
}
/** What a closed day starts from when it is opened. */
const USUAL_HOURS = { opens: "09:00", closes: "17:00" } as const;
const TIME_LENGTH = "09:00".length;

const asDraft = (day: OfficeDay): DayDraft => (day === null ? { isOpen: false, ...USUAL_HOURS } : { isOpen: true, opens: day.opens.slice(0, TIME_LENGTH), closes: day.closes.slice(0, TIME_LENGTH) });
const asDay = ({ isOpen, opens, closes }: DayDraft): OfficeDay => (isOpen ? { opens, closes } : null);

function problemWith({ isOpen, opens, closes }: DayDraft): string | null {
  if (!isOpen) return null;
  if (opens === "" || closes === "") return "Enter both times.";
  return closes > opens ? null : "Closing has to be later than opening.";
}

function DayRow({ name, day, problem, onChange }: { name: string; day: DayDraft; problem: string | null; onChange: (day: DayDraft) => void }) {
  const id = useId();
  const time = (key: "opens" | "closes") => (
    <input
      type="time"
      aria-label={`${name} ${key}`}
      value={day[key]}
      aria-invalid={problem ? true : undefined}
      aria-describedby={problem ? id : undefined}
      onChange={(event) => onChange({ ...day, [key]: event.target.value })}
      className="ws-input h-11 w-full min-w-0 px-2 border"
      style={{ ...INPUT_STYLE, ...TYPE.body, colorScheme: "dark", borderColor: problem ? COLORS.clay : INPUT_STYLE.borderColor }}
    />
  );
  return (
    <li className="grid grid-cols-2 items-center gap-x-3 gap-y-1 sm:grid-cols-[9.5rem_9rem_9rem]">
      <div className="col-span-2 sm:col-span-1"><Tick label={name} isOn={day.isOpen} onChange={(isOpen) => onChange({ ...day, isOpen })} /></div>
      {day.isOpen ? <>{time("opens")}{time("closes")}</> : <p className="col-span-2 hidden sm:block" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Closed</p>}
      {problem && <p id={id} role="alert" className="col-span-full" style={{ ...TYPE.caption, color: COLORS.clay }}>{name}: {problem}</p>}
    </li>
  );
}

function HoursForm({ settings, onStatus }: { settings: LeadSettings; onStatus: OnStatus }) {
  const { act, isBusy, problem } = useLeadAction();
  const form = useRef<HTMLFormElement>(null);
  const [days, setDays] = useState<readonly DayDraft[]>(() => settings.office_hours.map(asDraft));
  const [hasTried, setHasTried] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const change = (index: number, day: DayDraft) => {
    setDays((current) => current.map((old, at) => (at === index ? day : old)));
    setIsSaved(false);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setHasTried(true);
    if (days.some((day) => problemWith(day) !== null)) {
      window.requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!(await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, { office_hours: days.map(asDay) })))) return;
    setIsSaved(true);
    onStatus("Office hours saved.");
  };
  return (
    <form ref={form} noValidate className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <ul aria-label="Office hours" className="flex flex-col gap-2">
        {days.map((day, index) => <DayRow key={DAYS[index]} name={DAYS[index]} day={day} problem={hasTried ? problemWith(day) : null} onChange={(next) => change(index, next)} />)}
      </ul>
      <SaveRow label="Save office hours" isBusy={isBusy} isSaved={isSaved} problem={problem} />
    </form>
  );
}

export default function HoursFold({ settings, onStatus }: { settings: LeadSettings; onStatus: OnStatus }) {
  const { act, problem } = useLeadAction();
  const zone = useInstant(settings.time_zone, async (timeZone) => {
    const isTaken = await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, { time_zone: timeZone }));
    if (isTaken) onStatus("Time zone saved.");
    return isTaken;
  });
  return (
    <Fold headingLevel={3} title="Office hours" detail={`${officeHoursText(settings.office_hours)}, ${zoneLabel(settings.time_zone)} time`}>
      <div className="max-w-xs"><SelectField label="Time zone" value={zone.value} onChange={zone.choose} options={timeZoneOptions(zone.value)} /></div>
      <Problem>{problem}</Problem>
      <HoursForm settings={settings} onStatus={onStatus} />
    </Fold>
  );
}
