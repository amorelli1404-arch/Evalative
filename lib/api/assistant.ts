/**
 * lib/api/assistant.ts
 *
 * The optional AI of the Assistant (routes/agency_assistant.py). It does two
 * things: it says which of the Assistant's questions a sentence asks, and it
 * rewrites a message the agent has in front of them. It never sees the
 * agency's records and never states a fact. Without a key at the service, or
 * with a service from before it, the Assistant works without it.
 */

import { z } from "zod";
import { TOPIC_KEYS, type TopicKey } from "../agencyAssistant/types";
import { ApiError, TIMEOUT_ERROR_NAME, request, type GetToken } from "./client";

const PATH = "/agency/assistant";
const inAgency = (path: string, agencyId: string): string => `${path}?agency_id=${encodeURIComponent(agencyId)}`;

export const REWRITE_STYLES = { shorter: "Make it shorter", warmer: "Make it warmer", formal: "Make it more formal" } as const;
export type RewriteStyle = keyof typeof REWRITE_STYLES;

const TOO_MANY = 429;
const SERVER_ERROR_MIN = 500;
const NOT_AVAILABLE = {
  question: "Your question could not be read right now. Try again in a moment, or choose one of the questions below.",
  rewrite: "It could not be rewritten right now. Your text is unchanged. Try again in a moment.",
} as const;
const NOT_REACHED = {
  question: "Your question could not be sent. Check your connection and try again, or choose one of the questions below.",
  rewrite: "It could not be rewritten. Your text is unchanged. Check your connection and try again.",
} as const;

/**
 * What to tell the agent when the service did not ask the AI or got no answer
 * from it. Used up for today: the service's own sentence, which says when to
 * try again. A lost connection: in our words, never the browser's. Null for any other error, which is not about the AI.
 */
export function describeAiRefusal(err: unknown, asked: keyof typeof NOT_AVAILABLE): string | null {
  if (err instanceof TypeError || (err instanceof Error && err.name === TIMEOUT_ERROR_NAME)) return NOT_REACHED[asked];
  if (!(err instanceof ApiError)) return null;
  if (err.status === TOO_MANY) return err.message;
  return err.status >= SERVER_ERROR_MIN ? NOT_AVAILABLE[asked] : null;
}

export const getAssistantAi = (getToken: GetToken, agencyId: string): Promise<{ is_on: boolean }> => request(getToken, inAgency(PATH, agencyId), z.object({ is_on: z.boolean() }));

export const readQuestion = (getToken: GetToken, agencyId: string, question: string): Promise<{ topic: TopicKey | null }> =>
  request(getToken, inAgency(`${PATH}/question`, agencyId), z.object({ topic: z.enum(TOPIC_KEYS).nullable() }), { method: "POST", body: JSON.stringify({ question }) });

export const rewriteMessage = (getToken: GetToken, agencyId: string, text: string, style: RewriteStyle): Promise<{ text: string }> =>
  request(getToken, inAgency(`${PATH}/rewrite`, agencyId), z.object({ text: z.string() }), { method: "POST", body: JSON.stringify({ text, style }) });
