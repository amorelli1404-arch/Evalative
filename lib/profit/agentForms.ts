/**
 * lib/profit/agentForms.ts
 *
 * What is typed about an agent's usual split and cap, and about a cost put
 * down to them, and the records they make. No split, cap or amount is ever
 * filled in for the owner.
 */

import type { CostData, TermsData } from "../api/profit";
import { isDay, tidy } from "../listings";
import { AMOUNT_ERROR, FIRST_DAY, MAX_NAME, MAX_NOTE, NO_AGENT, PERCENT_ERROR } from "./dealForm";
import { centsDraft, readCents, readPercent } from "./money";
import type { AgentCost, AgentRef, AgentTerms, CostKind, SplitBase } from "./types";

const LAST_DAY = "2100-12-31";
const DAY_ERROR = "Enter the day.";
const isLikelyDay = (day: string | null): day is string => isDay(day) && day >= FIRST_DAY && day <= LAST_DAY;

export interface TermsDraft {
  agent: AgentRef;
  startsOn: string | null;
  split: string;
  splitBase: SplitBase | "";
  hasCap: boolean;
  cap: string;
  capMonth: string;
  capDay: string;
  capUsed: string;
}

export type TermsErrors = Partial<Record<Exclude<keyof TermsDraft, "hasCap">, string>>;
export const newTermsDraft = (agent: AgentRef = NO_AGENT): TermsDraft => ({ agent, startsOn: null, split: "", splitBase: "", hasCap: false, cap: "", capMonth: "", capDay: "", capUsed: "" });

export function draftOfTerms({ agent, startsOn, split, splitBase, cap, capYearStarts, capUsed }: AgentTerms): TermsDraft {
  const [capMonth = "", capDay = ""] = capYearStarts?.split("-") ?? [];
  return { agent, startsOn, split: String(split), splitBase: splitBase ?? "", hasCap: cap !== null, cap: centsDraft(cap), capMonth, capDay: capDay.replace(/^0/, ""), capUsed: centsDraft(capUsed) };
}

/** February 29 is not in every year, so a cap year cannot start on it. */
function readYearDay(month: string, day: string): string | null {
  const starts = `${month}-${day.trim().padStart(2, "0")}`;
  return isDay(`2001-${starts}`) ? starts : null;
}

/** `isTaken` says whether the agent has other terms from that day. */
export function readTermsDraft(draft: TermsDraft, isTaken: (agent: AgentRef, startsOn: string) => boolean): { data: TermsData } | { errors: TermsErrors } {
  const { startsOn, hasCap } = draft;
  const name = tidy(draft.agent.name, MAX_NAME);
  const split = readPercent(draft.split);
  const cap = hasCap ? readCents(draft.cap) : null;
  const capUsed = hasCap ? readCents(draft.capUsed) : null;
  const capYearStarts = hasCap ? readYearDay(draft.capMonth, draft.capDay) : null;
  const errors: TermsErrors = {
    ...(name === "" ? { agent: "Choose the agent." } : {}),
    ...(!isLikelyDay(startsOn) ? { startsOn: DAY_ERROR } : name !== "" && isTaken(draft.agent, startsOn) ? { startsOn: "This agent has a split from that day already. Change that one instead." } : {}),
    ...(typeof split !== "number" ? { split: PERCENT_ERROR } : {}),
    ...(draft.splitBase === "" ? { splitBase: "Choose what the split is taken from." } : {}),
    ...(hasCap && typeof cap !== "number" ? { cap: "Enter the cap in dollars, such as 18,000." } : {}),
    ...(hasCap && draft.capMonth === "" ? { capMonth: "Choose the month." } : {}),
    ...(hasCap && draft.capMonth !== "" && capYearStarts === null ? { capDay: "Enter a day of that month." } : {}),
    ...(capUsed === undefined ? { capUsed: AMOUNT_ERROR } : {}),
  };
  if (Object.keys(errors).length > 0 || typeof split !== "number" || startsOn === null || draft.splitBase === "") return { errors };
  return { data: { agent: { id: draft.agent.id, name }, startsOn, split, splitBase: draft.splitBase, cap: cap ?? null, capYearStarts, capUsed: capUsed ?? null } };
}

export interface CostDraft {
  agent: AgentRef;
  kind: CostKind | "";
  amount: string;
  isMonthly: boolean;
  startsOn: string | null;
  endsOn: string | null;
  note: string;
}

export type CostErrors = Partial<Record<Exclude<keyof CostDraft, "isMonthly" | "note">, string>>;
export const newCostDraft = (agent: AgentRef = NO_AGENT): CostDraft => ({ agent, kind: "", amount: "", isMonthly: false, startsOn: null, endsOn: null, note: "" });
export const draftOfCost = ({ agent, kind, amount, isMonthly, startsOn, endsOn, note }: AgentCost): CostDraft => ({ agent, kind, amount: centsDraft(amount), isMonthly, startsOn, endsOn, note });

export function readCostDraft(draft: CostDraft): { data: CostData } | { errors: CostErrors } {
  const { startsOn, isMonthly, kind } = draft;
  const endsOn = isMonthly ? draft.endsOn : null;
  const name = tidy(draft.agent.name, MAX_NAME);
  const amount = readCents(draft.amount);
  const errors: CostErrors = {
    ...(name === "" ? { agent: "Choose the agent." } : {}),
    ...(kind === "" ? { kind: "Choose what it was for." } : {}),
    ...(!amount ? { amount: "Enter an amount in dollars, such as 250." } : {}),
    ...(!isLikelyDay(startsOn) ? { startsOn: DAY_ERROR } : {}),
    ...(endsOn !== null && (!isLikelyDay(endsOn) || (startsOn !== null && endsOn < startsOn)) ? { endsOn: "The last day comes after the first." } : {}),
  };
  if (Object.keys(errors).length > 0 || !amount || startsOn === null || kind === "") return { errors };
  return { data: { agent: { id: draft.agent.id, name }, kind, amount, startsOn, isMonthly, endsOn, note: tidy(draft.note, MAX_NOTE) } };
}
