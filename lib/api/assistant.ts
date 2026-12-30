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
import { request, type GetToken } from "./client";

const PATH = "/agency/assistant";
const inAgency = (path: string, agencyId: string): string => `${path}?agency_id=${encodeURIComponent(agencyId)}`;

export const REWRITE_STYLES = { shorter: "Make it shorter", warmer: "Make it warmer", formal: "Make it more formal" } as const;
export type RewriteStyle = keyof typeof REWRITE_STYLES;

export const getAssistantAi = (getToken: GetToken, agencyId: string): Promise<{ is_on: boolean }> => request(getToken, inAgency(PATH, agencyId), z.object({ is_on: z.boolean() }));

export const readQuestion = (getToken: GetToken, agencyId: string, question: string): Promise<{ topic: TopicKey | null }> =>
  request(getToken, inAgency(`${PATH}/question`, agencyId), z.object({ topic: z.enum(TOPIC_KEYS).nullable() }), { method: "POST", body: JSON.stringify({ question }) });

export const rewriteMessage = (getToken: GetToken, agencyId: string, text: string, style: RewriteStyle): Promise<{ text: string }> =>
  request(getToken, inAgency(`${PATH}/rewrite`, agencyId), z.object({ text: z.string() }), { method: "POST", body: JSON.stringify({ text, style }) });
