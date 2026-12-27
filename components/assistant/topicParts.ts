/**
 * components/assistant/topicParts.ts
 *
 * What one ready answer of the assistant is made of, and how an answer that
 * already stands on /faq or in the dashboard's Help is taken from there, so
 * the assistant can never say something else.
 */

import type { Askable } from "../../lib/assistant/match";
import { HELP_QUESTIONS } from "../../lib/helpGuide";
import type { WorkspaceViewKey } from "../../lib/workspaceNav";
import { GROUPS } from "../marketing/page/faq/questions";

export type TopicGroup = "start" | "pricing" | "work" | "deals" | "agency" | "plan" | "words" | "more";

/** Something the assistant does instead of leading somewhere. */
export type AssistantAct = "walk";

export type TopicLink =
  | { label: string; href: string }
  /** A page of the dashboard: the one that is open, or the sample. */
  | { label: string; view: WorkspaceViewKey }
  | { label: string; act: AssistantAct };

export interface Topic extends Askable {
  /** Null: answered when asked, but not in the list of questions. */
  group: TopicGroup | null;
  /** Paragraphs. */
  answer: readonly string[];
  /** Set under the answer as a list. */
  list?: readonly { term: string; text: string }[];
  links?: readonly TopicLink[];
  next?: readonly string[];
  /** About the public pages, so not offered from the dashboard's list. */
  isPublicOnly?: true;
}

type Taken = Pick<Topic, "id" | "question" | "answer">;

/** A question of /faq, with its answer as it stands there. */
export function faq(id: string): Taken {
  const found = GROUPS.flatMap((group) => group.questions).find((q) => q.id === id);
  if (!found) throw new Error(`No such question on /faq: ${id}`);
  return { id, question: found.question, answer: [found.answer] };
}

/** The answer of the dashboard's Help page to one of its questions. */
export function helpAnswer(id: string): readonly string[] {
  const found = HELP_QUESTIONS.find((q) => q.id === id);
  if (!found) throw new Error(`No such question in Help: ${id}`);
  return found.answer;
}
