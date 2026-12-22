"use client";

/**
 * components/dashboard/projects/ProjectTimeline.tsx
 *
 * The steps of a project with the dates the user planned, on one line of
 * time (lib/renovationProjects/schedule.ts). Each row says its dates and
 * state in words; the bar only repeats them, so it is hidden from screen
 * readers. On a phone the bar goes under the words.
 */

import { useState } from "react";
import { PROJECT_LIMITS, buildSchedule, emptyStep, isBackwards, patchEntry, withoutEntry, type PlacedStep, type ProjectStep, type Schedule } from "../../../lib/renovationProjects";
import { formatAsOf } from "../../../lib/sourceMeta";
import { CheckRow } from "../kitchen/controls";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, TextAction } from "../ui";
import type { ProjectSectionProps } from "./ProjectDetail";
import { DateField, Note, RemoveAction, TextField, useFocusAfterRemove } from "./fields";
import { newId } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;
const MIN_BAR_PX = 4;
const nameOf = (step: ProjectStep): string => step.label.trim() || "Unnamed step";
const dayCount = (days: number): string => `${days} ${days === 1 ? "day" : "days"}`;
const spanText = ({ start, end }: { start: string; end: string }): string => (start === end ? formatAsOf(start) ?? "" : `${formatAsOf(start)} to ${formatAsOf(end)}`);

function stateOf({ step, isLate }: PlacedStep): { label: string; color: string } {
  if (step.isDone) return { label: "Done", color: COLORS.moss };
  return isLate ? { label: "Past its planned end", color: COLORS.ochre } : { label: "Planned", color: COLORS.accent };
}

function ScheduleRow({ entry, todayAt }: { entry: PlacedStep; todayAt: number | null }) {
  const state = stateOf(entry);
  return (
    <li className="py-3 grid sm:grid-cols-12 gap-x-6 gap-y-2 items-center" style={{ borderTop: RULE }}>
      <div className="sm:col-span-5 min-w-0">
        <p className="break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{nameOf(entry.step)}</p>
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {spanText(entry)}, {dayCount(entry.days)}. <span style={{ color: state.color }}>{state.label}</span>
        </p>
      </div>
      <div aria-hidden="true" className="sm:col-span-7 relative h-3" style={{ backgroundColor: COLORS.hairline }}>
        <span className="ws-grow absolute top-0 bottom-0" style={{ left: `${entry.left}%`, width: `${entry.width}%`, minWidth: MIN_BAR_PX, backgroundColor: state.color }} />
        {todayAt !== null && <span className="absolute -top-1 -bottom-1" style={{ left: `${todayAt}%`, width: 1, backgroundColor: COLORS.ink }} />}
      </div>
    </li>
  );
}

function ScheduleChart({ schedule, stepCount }: { schedule: Schedule; stepCount: number }) {
  if (schedule.start === null || schedule.end === null) return null;
  return (
    <div className="mb-8">
      <p className="mb-3" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        {spanText({ start: schedule.start, end: schedule.end })}, {dayCount(schedule.days)}. {schedule.doneCount} of {stepCount} {stepCount === 1 ? "step" : "steps"} done.
        {schedule.todayAt !== null && " The thin line marks today."}
      </p>
      <ol aria-label="Schedule" style={{ borderBottom: RULE }}>
        {schedule.placed.map((entry) => <ScheduleRow key={entry.step.id} entry={entry} todayAt={schedule.todayAt} />)}
      </ol>
      {schedule.unplaced.length > 0 && <div className="mt-3"><Note>Not on the schedule until the dates are entered in order: {schedule.unplaced.map(nameOf).join(", ")}.</Note></div>}
    </div>
  );
}

function StepEditor({ step, isNew, onChange, onRemove }: { step: ProjectStep; isNew: boolean; onChange: (change: Partial<Omit<ProjectStep, "id">>) => void; onRemove: () => void }) {
  return (
    <li className="py-4" style={{ borderBottom: RULE }}>
      <div role="group" aria-label={nameOf(step)} className="grid grid-cols-2 md:grid-cols-12 gap-x-4 gap-y-3 items-end">
        <div className="col-span-2 md:col-span-6"><TextField label="Step" value={step.label} maxLength={PROJECT_LIMITS.label} placeholder="Demolition, inspection, tiling" autoFocus={isNew} onChange={(label) => onChange({ label })} /></div>
        <div className="md:col-span-3"><DateField label="Planned start" value={step.start} onChange={(start) => onChange({ start })} /></div>
        <div className="md:col-span-3"><DateField label="Planned end" value={step.end} onChange={(end) => onChange({ end })} /></div>
        <div className="col-span-2 md:col-span-12 flex flex-col gap-2">
          {isBackwards(step) && <Note tone="caution">The planned end is before the start. Check the two dates.</Note>}
          <CheckRow label="Done" checked={step.isDone} onChange={(isDone) => onChange({ isDone })} />
          <RemoveAction what={nameOf(step)} isEmpty={step.label.trim() === "" && step.start === null && step.end === null} onRemove={onRemove} />
        </div>
      </div>
    </li>
  );
}

export default function ProjectTimeline({ project, today, onChange }: ProjectSectionProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const { addRef, focusAdd } = useFocusAfterRemove();
  const { steps } = project;
  const isFull = steps.length >= PROJECT_LIMITS.steps;

  const add = () => {
    const id = newId();
    setAddedId(id);
    onChange({ steps: [...steps, emptyStep(id)] });
  };
  const remove = (id: string) => {
    focusAdd();
    onChange({ steps: withoutEntry(steps, id) });
  };

  return (
    <section aria-label="Timeline">
      <SectionHeader level="sub" title="Timeline" description="The dates you have planned or agreed. Evalative does not predict how long the work takes and does not send reminders." />
      <ScheduleChart schedule={buildSchedule(steps, today)} stepCount={steps.length} />
      {steps.length > 0 && (
        <ul style={{ borderTop: RULE }}>
          {steps.map((step) => (
            <StepEditor key={step.id} step={step} isNew={step.id === addedId} onChange={(change) => onChange({ steps: patchEntry(steps, step.id, change) })} onRemove={() => remove(step.id)} />
          ))}
        </ul>
      )}
      <div ref={addRef} className={steps.length > 0 ? "mt-4" : ""}>
        {isFull ? <Note>A project holds up to {PROJECT_LIMITS.steps} steps.</Note> : <TextAction onClick={add}>Add a step</TextAction>}
      </div>
    </section>
  );
}
