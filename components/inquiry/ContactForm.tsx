"use client";

/**
 * components/inquiry/ContactForm.tsx
 *
 * The contact form of one agency (lib/inquiryForm.ts). "Has your message"
 * shows only once the server has said so; until then what was typed stays.
 * It never says when somebody will answer: that is the agency's to promise.
 */

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  EMPTY_DRAFT, FORM_FIELDS, MAX_LENGTH, checkDraft, openForm, sendForm, writtenFrom,
  type FormDraft, type FormErrors, type FormField, type OpenForm, type SendResult,
} from "../../lib/inquiryForm";
import { endSentence } from "../../lib/sentence";

/** The server refuses a form that was opened more than a day ago, so one left open is opened again first. */
const REOPEN_AFTER_MS = 12 * 60 * 60 * 1000;
/** It also refuses one sent within three seconds of being opened. */
const SETTLE_MS = 4_000;

const PROBLEM: Record<Exclude<SendResult, "received">, string> = {
  closed: "This form was just closed, so your message was not sent. Please contact the agency another way.",
  busy: "Too many messages were sent from here. What you typed is still here. Please try again later.",
  refused: "Some of these details were not accepted. Check your email and phone number, then send it again.",
  unavailable: "This form cannot take messages right now. What you typed is still here. Please call or email the agency instead.",
  failed: "Your message did not go through. What you typed is still here. Please try again.",
};

interface FieldSpec {
  label: string;
  isOptional?: boolean;
  hint?: string;
  type?: "text" | "email" | "tel";
  autoComplete?: string;
}
const FIELDS: Record<FormField, FieldSpec> = {
  name: { label: "Name", autoComplete: "name" },
  email: { label: "Email", type: "email", autoComplete: "email" },
  phone: { label: "Phone", type: "tel", autoComplete: "tel" },
  property_address: { label: "Property address", isOptional: true, autoComplete: "off" },
  message: { label: "Message", isOptional: true },
};

interface FieldProps {
  field: FormField;
  value: string;
  error?: string;
  /** Read out with the field: what stands above the two ways to be reached. */
  describedBy?: string;
  onChange: (field: FormField, value: string) => void;
}

function Field({ field, value, error, describedBy, onChange }: FieldProps) {
  const id = useId();
  const { label, isOptional = false, type = "text", autoComplete } = FIELDS[field];
  const shared = {
    id,
    name: field,
    value,
    maxLength: MAX_LENGTH[field],
    "aria-required": field === "name" ? true : undefined,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [describedBy, error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined,
    onChange: (event: { target: { value: string } }) => onChange(field, event.target.value),
  } as const;
  return (
    <div className={`contact__field contact__field--${field}`}>
      <label htmlFor={id}>{label}{isOptional && <span> (optional)</span>}</label>
      {field === "message" ? <textarea {...shared} rows={4} /> : <input {...shared} type={type} autoComplete={autoComplete} />}
      {error && <p id={`${id}-error`} className="contact__bad">{error}</p>}
    </div>
  );
}

function Frame({ color = null, children }: { color?: string | null; children: ReactNode }) {
  return (
    <main className="contact" style={color === null ? undefined : { borderTopColor: color }}>
      <div className="contact__in">{children}</div>
    </main>
  );
}

function PrivacyLink() {
  return <a href="/privacy" target="_blank" rel="noopener">Privacy Policy<span className="contact__unseen"> (opens in a new tab)</span></a>;
}

/** The sending: one at a time, with a form that is not too old for the server. */
function useSending(formId: string, form: OpenForm) {
  const [result, setResult] = useState<SendResult | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isBusy = useRef(false);
  const opened = useRef({ started: form.started, at: Date.now() });

  const freshStart = async (): Promise<string> => {
    if (Date.now() - opened.current.at < REOPEN_AFTER_MS) return opened.current.started;
    const again = await openForm(formId);
    if (again.status === "open") {
      opened.current = { started: again.form.started, at: Date.now() };
      await new Promise((resolve) => window.setTimeout(resolve, SETTLE_MS));
    }
    return opened.current.started;
  };

  const send = async (draft: FormDraft, website: string) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSending(true);
    setResult(null);
    const started = await freshStart();
    const pageUrl = writtenFrom(document.referrer, window.location.href);
    setResult(await sendForm(formId, { draft, website, started, pageUrl }));
    setIsSending(false);
    isBusy.current = false;
  };
  return { result, isSending, send };
}

function Received({ agencyName }: { agencyName: string }) {
  const text = useRef<HTMLHeadingElement>(null);
  // The button that was pressed is gone, so the keyboard and the screen reader go to the answer.
  useEffect(() => text.current?.focus(), []);
  return <h1 ref={text} tabIndex={-1} className="contact__title">Thank you. {agencyName} has your message.</h1>;
}

function Closed() {
  return (
    <>
      <h1 className="contact__title">This form is not open.</h1>
      <p className="contact__text">Please contact the agency another way.</p>
    </>
  );
}

function OpenedForm({ formId, form }: { formId: string; form: OpenForm }) {
  const { agency_name: agencyName, brand_color: color } = form;
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<FormErrors>({});
  const { result, isSending, send } = useSending(formId, form);
  const element = useRef<HTMLFormElement>(null);
  const reachId = useId();

  const change = (field: FormField, value: string) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    // No new complaints while somebody types; one that is there goes once it is put right.
    const found = checkDraft(next);
    setErrors((now) => Object.fromEntries(Object.entries(now).filter(([key]) => found[key as FormField] !== undefined)));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = checkDraft(draft);
    setErrors(found);
    const first = FORM_FIELDS.find((field) => found[field]);
    if (first) return element.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    const website = new FormData(element.current ?? undefined).get("website");
    void send(draft, typeof website === "string" ? website : "");
  };

  if (result === "received") return <Frame color={color}><Received agencyName={agencyName} /></Frame>;
  const field = (name: FormField, describedBy?: string) => <Field field={name} value={draft[name]} error={errors[name]} describedBy={describedBy} onChange={change} />;
  return (
    <Frame color={color}>
      <h1 className="contact__title">Contact {agencyName}</h1>
      <form ref={element} noValidate className="contact__form" onSubmit={submit}>
        {field("name")}
        <p id={reachId} className="contact__text">Enter an email, a phone number, or both.</p>
        {field("email", reachId)}
        {field("phone", reachId)}
        {field("property_address")}
        {field("message")}
        {/* Out of sight and out of the keyboard's way: only a program that fills in every field finds it. */}
        <div className="contact__unseen" aria-hidden="true">
          <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" maxLength={200} /></label>
        </div>
        <button type="submit" aria-disabled={isSending || undefined}>{isSending ? "Sending…" : "Send message"}</button>
        <p role="alert" className="contact__bad">{result !== null && PROBLEM[result]}</p>
      </form>
      <p className="contact__text">{endSentence(`Your message goes to ${agencyName}`)} Evalative handles it for them. <PrivacyLink /></p>
    </Frame>
  );
}

type View = { status: "loading" } | Awaited<ReturnType<typeof openForm>>;

export default function ContactForm({ formId }: { formId: string }) {
  const [view, setView] = useState<View>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    setView({ status: "loading" });
    void openForm(formId).then((next) => { if (isCurrent) setView(next); });
    return () => { isCurrent = false; };
  }, [formId, attempt]);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (view.status === "open") return <OpenedForm formId={formId} form={view.form} />;
  if (view.status === "closed") return <Frame><Closed /></Frame>;
  if (view.status === "failed") {
    return (
      <Frame>
        <div role="alert">
          <h1 className="contact__title">The form could not be loaded.</h1>
          <p className="contact__text">Check your connection and try again.</p>
        </div>
        <button type="button" onClick={retry}>Try again</button>
      </Frame>
    );
  }
  return (
    <Frame>
      <p role="status" className="contact__text">Loading the form…</p>
      <noscript><p className="contact__text">This form needs JavaScript. Please turn it on, or contact the agency another way.</p></noscript>
    </Frame>
  );
}
