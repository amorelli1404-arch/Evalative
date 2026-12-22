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
import { Card, SecondaryButton } from "../cards";
import { CheckRow } from "../kitchen/controls";
import { COLORS, TYPE, inkFill } from "../theme";
import type { ProjectSectionProps } from "./ProjectDetail";
import { DateField, LEVEL_WITH_FIELDS, Note, RemoveAction, TextField, useFocusAfterRemove } from "./fields";
import { newId } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;
const MIN_BAR_PX = 4;
const BAR_RADIUS_PX = 4;
const nameOf = (step: ProjectStep): string => step.label.trim() || "Unnamed step";
const dayCount = (days: number): string => `${days} ${days === 1 ? "day" : "days"}`;
const spanText = ({ start, end }: { start: string; end: string }): string => (start === end ? formatAsOf(start) ?? "" : `${formatAsOf(start)} to ${formatAsOf(end)}`);

function stateOf({ step, isLate }: PlacedStep): { label: string; color: string; ink: string } {
  if (step.isDone) return { label: "Done", color: COLORS.moss, ink: "#444" };
  return isLate ? { label: "Past its planned end", color: COLORS.ochre, ink: "#111" } : { label: "Planned", color: COLORS.accent, ink: "#888" };
}

function ScheduleRow({ entry, todayAt }: { entry: PlacedStep; todayAt: number | null }) {
  const state = stateOf(entry);
  return (
    <li className="py-2.5 grid sm:grid-cols-12 gap-x-6 gap-y-2 items-center" style={{ borderTop: RULE }}>
      <div className="sm:col-span-5 min-w-0">
        <p className="break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{nameOf(entry.step)}</p>
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {spanText(entry)}, {dayCount(entry.days)}. <span style={{ color: state.color }}>{state.label}</span>
        </p>
      </div>
      <div aria-hidden="true" className="ws-print-band sm:col-span-7 relative h-3" style={{ backgroundColor: COLORS.hairline, borderRadius: BAR_RADIUS_PX }}>
        <span className="ws-grow ws-print-ink absolute top-0 bottom-0" style={{ left: `${entry.left}%`, width: `${entry.width}%`, minWidth: MIN_BAR_PX, ...inkFill(state.color, state.ink), borderRadius: BAR_RADIUS_PX }} />
        {todayAt !== null && <span className="ws-print-ink absolute -top-1 -bottom-1" style={{ left: `${todayAt}%`, width: 1, ...inkFill(COLORS.ink, "#000") }} />}
      </div>
    </li>
  );
}

function ScheduleChart({ schedule, stepCount }: { schedule: Schedule; stepCount: number }) {
  if (schedule.start === null || schedule.end === null) return null;
  return (
    <div className="mb-5">
      <p className="mb-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {spanText({ start: schedule.start, end: schedule.end })}, {dayCount(schedule.days)}. {schedule.doneCount} of {stepCount} {stepCount === 1 ? "step" : "steps"} done.
        {schedule.todayAt !== null && " The thin line marks today."}
      </p>
      <ol aria-label="Schedule">
        {schedule.placed.map((entry) => <ScheduleRow key={entry.step.id} entry={entry} todayAt={schedule.todayAt} />)}
      </ol>
      {schedule.unplaced.length > 0 && <div className="mt-3"><Note>Not on the schedule until the dates are entered in order: {schedule.unplaced.map(nameOf).join(", ")}.</Note></div>}
    </div>
  );
}

/** On wide screens the rows share their columns, headed by the first row's labels. */
const ROW_GRID = "grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_10.5rem_10.5rem_auto_auto] gap-3 items-start";

function StepEditor({ step, isFirst, isNew, onChange, onRemove }: { step: ProjectStep; isFirst: boolean; isNew: boolean; onChange: (change: Partial<Omit<ProjectStep, "id">>) => void; onRemove: () => void }) {
  return (
    <li className="py-3" style={{ borderTop: RULE }}>
      <div role="group" aria-label={nameOf(step)} className={ROW_GRID}>
        <div className="col-span-2 md:col-span-1"><TextField label="Step" value={step.label} maxLength={PROJECT_LIMITS.label} placeholder="Demolition, inspection, tiling" autoFocus={isNew} isUnderHeading={!isFirst} onChange={(label) => onChange({ label })} /></div>
        <DateField label="Planned start" value={step.start} isUnderHeading={!isFirst} onChange={(start) => onChange({ start })} />
        <DateField label="Planned end" value={step.end} isUnderHeading={!isFirst} onChange={(end) => onChange({ end })} />
        <div className={isFirst ? LEVEL_WITH_FIELDS : ""}><CheckRow label="Done" checked={step.isDone} onChange={(isDone) => onChange({ isDone })} /></div>
        <RemoveAction what={nameOf(step)} isEmpty={step.label.trim() === "" && step.start === null && step.end === null} className={isFirst ? LEVEL_WITH_FIELDS : ""} onRemove={onRemove} />
        {isBackwards(step) && <div className="col-span-full"><Note tone="caution">The planned end is before the start. Check the two dates.</Note></div>}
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
    <Card title="Timeline" titleId="project-timeline" description="The dates you have planned or agreed. Evalative does not predict how long the work takes and does not send reminders.">
      <ScheduleChart schedule={buildSchedule(steps, today)} stepCount={steps.length} />
      {steps.length > 0 && (
        <ul>
          {steps.map((step, index) => (
            <StepEditor key={step.id} step={step} isFirst={index === 0} isNew={step.id === addedId} onChange={(change) => onChange({ steps: patchEntry(steps, step.id, change) })} onRemove={() => remove(step.id)} />
          ))}
        </ul>
      )}
      <div ref={addRef} className={steps.length > 0 ? "mt-3" : ""}>
        {isFull ? <Note>A project holds up to {PROJECT_LIMITS.steps} steps.</Note> : <SecondaryButton onClick={add}>Add a step</SecondaryButton>}
      </div>
    </Card>
  );
}
