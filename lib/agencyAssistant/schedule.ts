/**
 * lib/agencyAssistant/schedule.ts
 *
 * The reviews and summaries somebody wants to see regularly. Each is ready on
 * its day, on the Dashboard and in the Assistant, and stays there until it is
 * opened. It is worked out when it is opened, from the records of that moment.
 * Nothing runs while the dashboard is closed and nothing is emailed, so the
 * page must not promise either.
 */

import { daysBefore } from "../marketRecords";
import { isDay } from "../listings";
import type { TopicKey } from "./types";

export const scheduleKey = (accountId: string | null): string => `evalative.assistant.schedule.v1:${encodeURIComponent(accountId ?? "guest")}`;

export const ROUTINES = [
  { topic: "price_reviews", label: "Listing review", detail: "Active listings that are due for a price review.", every: "week" },
  { topic: "opportunities", label: "Opportunity review", detail: "What you could act on, with the evidence.", every: "week" },
  { topic: "market_week", label: "Market summary", detail: "What your newest market file changed.", every: "week" },
  { topic: "valuation_reviews", label: "Valuation review", detail: "Valuations that are old or wait for approval.", every: "week" },
  { topic: "performance", label: "Agency performance", detail: "This month against the month before.", every: "month" },
] as const satisfies readonly { topic: TopicKey; label: string; detail: string; every: "week" | "month" }[];
export type RoutineTopic = (typeof ROUTINES)[number]["topic"];

/** By getUTCDay(). */
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const DEFAULT_WEEKDAY = 1;

export interface RoutineChoice {
  topic: RoutineTopic;
  /** The day of the week it is ready on. A monthly one is ready on the first of the month. */
  weekday: number;
  /** It was switched on that day; it is first due on the next of its days, or the same day. */
  since: string;
  /** The day it was opened last. */
  openedOn: string | null;
}

const everyOf = (topic: RoutineTopic): "week" | "month" => ROUTINES.find((routine) => routine.topic === topic)?.every ?? "week";

/** The latest of its days up to today. */
export function lastDay({ topic, weekday }: Pick<RoutineChoice, "topic" | "weekday">, today: string): string {
  if (everyOf(topic) === "month") return `${today.slice(0, 7)}-01`;
  return daysBefore(today, (new Date(`${today}T00:00:00Z`).getUTCDay() - weekday + 7) % 7);
}

export function isDue(choice: RoutineChoice, today: string): boolean {
  const on = lastDay(choice, today);
  return on >= choice.since && (choice.openedOn === null || choice.openedOn < on);
}

export const dueRoutines = (choices: readonly RoutineChoice[], today: string): (typeof ROUTINES)[number][] => ROUTINES.filter(({ topic }) => choices.some((choice) => choice.topic === topic && isDue(choice, today)));

export const withRoutine = (choices: readonly RoutineChoice[], topic: RoutineTopic, isOn: boolean, today: string): RoutineChoice[] =>
  isOn ? [...choices.filter((choice) => choice.topic !== topic), { topic, weekday: DEFAULT_WEEKDAY, since: today, openedOn: null }] : choices.filter((choice) => choice.topic !== topic);
/** A new day starts from today: a day of this week that has passed is not suddenly late. */
export const withWeekday = (choices: readonly RoutineChoice[], topic: RoutineTopic, weekday: number, today: string): RoutineChoice[] => choices.map((choice) => (choice.topic === topic ? { ...choice, weekday, since: today } : choice));
export const withOpened = (choices: readonly RoutineChoice[], topic: TopicKey, today: string): RoutineChoice[] => choices.map((choice) => (choice.topic === topic ? { ...choice, openedOn: today } : choice));

export function parseSchedule(raw: string | null): RoutineChoice[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    return ROUTINES.flatMap(({ topic }): RoutineChoice[] => {
      const found = stored.find((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null && (entry as Record<string, unknown>).topic === topic);
      if (found === undefined || !isDay(found.since)) return [];
      const { weekday } = found;
      return [{ topic, weekday: typeof weekday === "number" && Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 ? weekday : DEFAULT_WEEKDAY, since: found.since, openedOn: isDay(found.openedOn) ? found.openedOn : null }];
    });
  } catch {
    return [];
  }
}
