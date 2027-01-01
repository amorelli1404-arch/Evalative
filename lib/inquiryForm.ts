/**
 * lib/inquiryForm.ts
 *
 * The contact form an agency puts on its own website (/inquiry/<form id>):
 * what counts as filled in, and the two calls behind it (routes/inquiries.py).
 * Nobody signs in to write to an agency, so this stands apart from
 * lib/api/client.ts, which asks for a session. Evalative's own "Book a demo"
 * form is another one: lib/inquiry.ts.
 */

import { z } from "zod";
import { API_BASE_URL } from "./api/config";

const TIMEOUT_MS = 20_000;
const NOT_FOUND = 404;
const TOO_MANY = 429;
/** The service has no room for more messages, or is not running. Trying again soon would not help. */
const NO_ROOM = 503;
const REFUSED = [400, 422];
const MAX_PAGE_URL_LENGTH = 500;

const FormSchema = z.object({
  agency_name: z.string().min(1),
  /** Used in a style, so anything that is not a plain color counts as none. */
  brand_color: z.string().regex(/^#[0-9a-f]{6}$/i).nullable().catch(null),
  /** When the form was opened, signed by the server. It goes back with the message. */
  started: z.string().min(1),
});
export type OpenForm = z.output<typeof FormSchema>;
const ReceivedSchema = z.object({ received: z.literal(true) });

export type FormField = "name" | "email" | "phone" | "property_address" | "message";
export type FormDraft = Record<FormField, string>;
export type FormErrors = Partial<Record<FormField, string>>;

/** In the order of the form, which is the order in which the first problem is looked for. */
export const FORM_FIELDS: readonly FormField[] = ["name", "email", "phone", "property_address", "message"];
export const EMPTY_DRAFT: FormDraft = { name: "", email: "", phone: "", property_address: "", message: "" };
export const MAX_LENGTH: Record<FormField, number> = { name: 80, email: 200, phone: 40, property_address: 200, message: 2000 };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** An extension is no part of the number, here as on the server. */
const EXTENSION = /x|ext/i;
const FEWEST_PHONE_DIGITS = 7;

/** One line, no stray spaces. The message keeps its line breaks. */
export function tidyDraft(draft: FormDraft): FormDraft {
  const line = (text: string) => text.replace(/\s+/g, " ").trim();
  return { name: line(draft.name), email: line(draft.email), phone: line(draft.phone), property_address: line(draft.property_address), message: draft.message.replace(/\r\n?/g, "\n").trim() };
}

/** Empty when the message can go out. */
export function checkDraft(draft: FormDraft): FormErrors {
  const { name, email, phone } = tidyDraft(draft);
  const isUnreachable = email === "" && phone === "";
  return {
    ...(name === "" && { name: "Enter your name." }),
    ...(isUnreachable && { email: "Enter your email or your phone number." }),
    ...(email !== "" && !EMAIL_SHAPE.test(email) && { email: "Enter an email address like name@example.com." }),
    ...(phone !== "" && phone.split(EXTENSION)[0].replace(/\D/g, "").length < FEWEST_PHONE_DIGITS && { phone: "Enter a phone number with its area code." }),
  };
}

const addressOf = (formId: string): string => `${API_BASE_URL}/inquiries/form/${encodeURIComponent(formId)}`;

export type OpenResult = { status: "open"; form: OpenForm } | { status: "closed" } | { status: "failed" };

/** "closed": there is no such form, or the agency has switched it off. */
export async function openForm(formId: string): Promise<OpenResult> {
  if (!API_BASE_URL) return { status: "closed" };
  try {
    const response = await fetch(addressOf(formId), { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === NOT_FOUND) return { status: "closed" };
    const read = FormSchema.safeParse(response.ok ? await response.json() : null);
    return read.success ? { status: "open", form: read.data } : { status: "failed" };
  } catch {
    return { status: "failed" }; // the page says so and offers to try again
  }
}

export type SendResult = "received" | "closed" | "busy" | "refused" | "unavailable" | "failed";

interface Sent {
  draft: FormDraft;
  /** The field no person sees. Only a program fills it in. */
  website: string;
  started: string;
  pageUrl: string | null;
}

/** "received" only when the server has said so. */
export async function sendForm(formId: string, { draft, website, started, pageUrl }: Sent): Promise<SendResult> {
  const filled = Object.fromEntries(Object.entries(tidyDraft(draft)).filter(([, value]) => value !== ""));
  try {
    const response = await fetch(addressOf(formId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...filled, ...(website !== "" && { website }), ...(pageUrl !== null && { page_url: pageUrl }), started }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return ReceivedSchema.safeParse(await response.json()).success ? "received" : "failed";
    if (response.status === NOT_FOUND) return "closed";
    if (response.status === TOO_MANY) return "busy";
    if (response.status === NO_ROOM) return "unavailable";
    return REFUSED.includes(response.status) ? "refused" : "failed";
  } catch {
    return "failed"; // what was typed stays in the form
  }
}

/** The page the person wrote from: the agency's own when the form stands inside it, as far as the browser tells. */
export function writtenFrom(referrer: string, ownAddress: string): string | null {
  const address = referrer || ownAddress;
  return /^https?:\/\//.test(address) && address.length <= MAX_PAGE_URL_LENGTH ? address : null;
}
