/**
 * components/assistant/conversation.ts
 *
 * What was asked in this tab, so that it is still there on the next page.
 * It stays in the browser and goes with the tab.
 */

import { finderFor, isOtherLanguage } from "../../lib/assistant/match";
import { TOPICS, topicOf, type Topic } from "./topics";

export interface Turn {
  /** As it was typed, or the question that was picked. */
  asked: string;
  topic: Topic | null;
  /** Without an answer: what might be meant. */
  near: readonly Topic[];
  /** Asked in another language than the answers are written in. */
  isForeign: boolean;
}

const KEY = "evalative_assistant";
const MOST = 30;
export const LONGEST = 300;

const finder = finderFor(TOPICS);

export function answerTo(text: string): Turn {
  const asked = text.trim().slice(0, LONGEST);
  // First: a word of another language can look like an English one with a slip in it.
  if (isOtherLanguage(asked)) return { asked, topic: null, near: [], isForeign: true };
  const { topic, near } = finder.find(asked);
  return { asked, topic, near: topic ? [] : near, isForeign: false };
}

export const turnOf = (topic: Topic): Turn => ({ asked: topic.question, topic, near: [], isForeign: false });

export function readTurns(): Turn[] {
  try {
    const kept: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(kept)) return [];
    return kept.flatMap((entry): Turn[] => {
      const { asked, id } = (entry ?? {}) as { asked?: unknown; id?: unknown };
      if (typeof asked !== "string" || asked === "") return [];
      const topic = typeof id === "string" ? topicOf(id) : null;
      return [topic ? { asked, topic, near: [], isForeign: false } : answerTo(asked)];
    });
  } catch {
    return [];
  }
}

export function keepTurns(turns: readonly Turn[]): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-MOST).map(({ asked, topic }) => ({ asked, id: topic?.id ?? null }))));
  } catch {
    // Full or switched off: the conversation lasts as long as this page.
  }
}
