/**
 * lib/renovationProjects/schedule.ts
 *
 * Places a project's dated steps along one line of time. The dates are the
 * user's plan: nothing here predicts how long work takes, and a step with no
 * usable date is listed rather than placed.
 */

import type { ProjectStep } from "./types";

const DAY_MS = 86_400_000;

export interface PlacedStep {
  step: ProjectStep;
  start: string;
  end: string;
  /** First and last day included. */
  days: number;
  /** Position along the whole schedule, in percent. */
  left: number;
  width: number;
  /** Not marked done, and its last planned day has passed. */
  isLate: boolean;
}

export interface Schedule {
  placed: PlacedStep[];
  /** Steps with no dates, or an end before the start. */
  unplaced: ProjectStep[];
  start: string | null;
  end: string | null;
  days: number;
  /** Where today falls, in percent; null outside the schedule. */
  todayAt: number | null;
  doneCount: number;
}

const dayNumber = (day: string): number => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

export const isBackwards = (step: Pick<ProjectStep, "start" | "end">): boolean => step.start !== null && step.end !== null && step.end < step.start;

/** A step with one date is that one day. */
function spanOf(step: ProjectStep): { start: string; end: string } | null {
  const start = step.start ?? step.end;
  const end = step.end ?? step.start;
  return start === null || end === null || end < start ? null : { start, end };
}

export function buildSchedule(steps: readonly ProjectStep[], today: string): Schedule {
  const spans = steps.flatMap((step) => {
    const span = spanOf(step);
    return span === null ? [] : [{ step, ...span }];
  });
  const unplaced = steps.filter((step) => spanOf(step) === null);
  const doneCount = steps.filter((step) => step.isDone).length;
  if (spans.length === 0) return { placed: [], unplaced, start: null, end: null, days: 0, todayAt: null, doneCount };

  const start = spans.reduce((first, span) => (span.start < first ? span.start : first), spans[0].start);
  const end = spans.reduce((last, span) => (span.end > last ? span.end : last), spans[0].end);
  const origin = dayNumber(start);
  const days = dayNumber(end) - origin + 1;
  const percent = (count: number) => (count / days) * 100;
  const placed = spans
    .map(({ step, start: from, end: to }) => {
      const length = dayNumber(to) - dayNumber(from) + 1;
      return { step, start: from, end: to, days: length, left: percent(dayNumber(from) - origin), width: percent(length), isLate: !step.isDone && to < today };
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const isTodayInside = today >= start && today <= end;
  return { placed, unplaced, start, end, days, todayAt: isTodayInside ? percent(dayNumber(today) - origin + 0.5) : null, doneCount };
}
