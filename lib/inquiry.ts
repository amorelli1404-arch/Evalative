/**
 * lib/inquiry.ts
 *
 * The two inquiry forms: Real Estate Professionals (custom pricing) and the
 * one-time property report. What they ask, what counts as filled in, and
 * where an inquiry goes. No page here says a message was sent unless the
 * service that takes it has said so.
 *
 * Where it goes (see .env.example):
 *   NEXT_PUBLIC_SALES_ENDPOINT  a form service that takes a JSON POST
 *   NEXT_PUBLIC_SALES_EMAIL     otherwise: an address to write to. The form
 *                               then prepares an email in the visitor's own
 *                               email app, and they press Send themselves.
 * With neither set, the address in the Terms of Service is used.
 */

export type InquiryKind = "professionals" | "report";

export type InquiryFieldName = "name" | "email" | "company" | "teamSize" | "monthlyAnalyses" | "decision" | "message";

export interface InquiryField {
  name: InquiryFieldName;
  label: string;
  control: "text" | "email" | "select" | "textarea";
  isOptional?: boolean;
  autoComplete?: string;
  options?: readonly string[];
  /** What to say when it is left empty. */
  whenEmpty?: string;
}

const NAME_FIELD: InquiryField = { name: "name", label: "Name", control: "text", autoComplete: "name", whenEmpty: "Enter your name." };
const MESSAGE_FIELD: InquiryField = { name: "message", label: "Message", control: "textarea", isOptional: true };

export const INQUIRY_FIELDS: Record<InquiryKind, readonly InquiryField[]> = {
  professionals: [
    NAME_FIELD,
    { name: "email", label: "Business email", control: "email", autoComplete: "email", whenEmpty: "Enter your business email." },
    { name: "company", label: "Company name", control: "text", autoComplete: "organization", whenEmpty: "Enter your company name." },
    {
      name: "teamSize", label: "Number of team members", control: "select", whenEmpty: "Choose the size of your team.",
      options: ["Just me", "2 to 5", "6 to 20", "21 to 50", "More than 50"],
    },
    {
      name: "monthlyAnalyses", label: "Estimated property analyses a month", control: "select", whenEmpty: "Choose how many. A rough guess is fine.",
      options: ["Up to 10", "11 to 50", "51 to 200", "More than 200", "Not sure yet"],
    },
    MESSAGE_FIELD,
  ],
  report: [
    NAME_FIELD,
    { name: "email", label: "Email", control: "email", autoComplete: "email", whenEmpty: "Enter your email address." },
    {
      name: "decision", label: "What are you trying to decide?", control: "select", whenEmpty: "Choose what you are deciding.",
      options: ["Buy or keep renting", "Sell or rent out", "Renovate or sell as is", "Refinance or keep my current mortgage", "More than one of these"],
    },
    MESSAGE_FIELD,
  ],
};

export type InquiryDraft = Partial<Record<InquiryFieldName, string>>;
export type InquiryErrors = Partial<Record<InquiryFieldName, string>>;

export const TEXT_MAX_LENGTH = 120;
/** Short enough that every email app takes the whole message from a link. */
export const MESSAGE_MAX_LENGTH = 1000;

export const maxLengthOf = (field: InquiryField): number => (field.control === "textarea" ? MESSAGE_MAX_LENGTH : TEXT_MAX_LENGTH);

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** One line, no stray spaces. A message keeps its line breaks. */
function clean(field: InquiryField, raw: string | undefined): string {
  const text = raw ?? "";
  return field.control === "textarea" ? text.replace(/\r\n?/g, "\n").trim() : text.replace(/\s+/g, " ").trim();
}

function problemWith(field: InquiryField, value: string): string | null {
  if (value === "") return field.isOptional ? null : field.whenEmpty ?? "Fill this in.";
  if (value.length > maxLengthOf(field)) return `Keep this under ${maxLengthOf(field)} characters.`;
  if (field.control === "email" && !EMAIL_SHAPE.test(value)) return "Enter an email address like name@example.com.";
  if (field.options && !field.options.includes(value)) return field.whenEmpty ?? "Choose one of the options.";
  return null;
}

export interface CheckedInquiry {
  /** Every field that was filled in, cleaned up, in the order of the form. */
  values: InquiryDraft;
  /** Empty when the inquiry can go out. */
  errors: InquiryErrors;
}

export function checkInquiry(kind: InquiryKind, draft: InquiryDraft): CheckedInquiry {
  return INQUIRY_FIELDS[kind].reduce<CheckedInquiry>(
    ({ values, errors }, field) => {
      const value = clean(field, draft[field.name]);
      const problem = problemWith(field, value);
      return {
        values: value === "" ? values : { ...values, [field.name]: value },
        errors: problem === null ? errors : { ...errors, [field.name]: problem },
      };
    },
    { values: {}, errors: {} },
  );
}

// ---------------------------------------------------------------------------
// Where it goes
// ---------------------------------------------------------------------------

/** The company's own address, as published in the Terms of Service. */
export const COMPANY_EMAIL = "support@evalative.com";

export type InquiryDestination = { by: "service"; url: string } | { by: "email"; address: string };

/** Only a secure address may receive a visitor's details. */
function serviceUrl(raw: string | undefined): string | null {
  try {
    const url = new URL((raw ?? "").trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function inquiryDestination(endpoint: string | undefined, email: string | undefined): InquiryDestination {
  const url = serviceUrl(endpoint);
  if (url !== null) return { by: "service", url };
  const address = (email ?? "").trim();
  return { by: "email", address: EMAIL_SHAPE.test(address) ? address : COMPANY_EMAIL };
}

export const INQUIRY_SUBJECT: Record<InquiryKind, string> = {
  professionals: "Evalative for real estate professionals",
  report: "One-time property report",
};

/** The inquiry as plain lines: "Company name: Acme". */
export function inquiryText(kind: InquiryKind, values: InquiryDraft): string {
  const lines = INQUIRY_FIELDS[kind].filter((field) => values[field.name] && field.control !== "textarea").map((field) => `${field.label}: ${values[field.name]}`);
  return values.message ? [...lines, "", values.message].join("\n") : lines.join("\n");
}

/** A link that opens an email with everything filled in. Nothing is sent by opening it. */
export function inquiryMailto(kind: InquiryKind, values: InquiryDraft, address: string): string {
  const body = inquiryText(kind, values).replace(/\n/g, "\r\n");
  return `mailto:${encodeURIComponent(address).replace("%40", "@")}?subject=${encodeURIComponent(INQUIRY_SUBJECT[kind])}&body=${encodeURIComponent(body)}`;
}

const SEND_TIMEOUT_MS = 15_000;

/** Hands the inquiry to the service. True only when the service has accepted it. */
export async function sendInquiry(url: string, kind: InquiryKind, values: InquiryDraft, send: typeof fetch = fetch): Promise<boolean> {
  try {
    const response = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ subject: INQUIRY_SUBJECT[kind], about: kind, ...values }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false; // the form says it did not go through, and keeps what was typed
  }
}
