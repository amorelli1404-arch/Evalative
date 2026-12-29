"use client";

// components/marketing/inquiry/InquiryForm.tsx
//
// The form of /book-a-demo. What it asks and where it goes: lib/inquiry.ts,
// .env.example.
//
// - With a form service set, "sent" shows only once the service has said yes.
//   If it doesn't, the form says so and keeps what was typed.
// - Without one, the button prepares an email in the visitor's own email app.
//   The page never says that was sent: only they can press Send.
// - Before the scripts are there the form still works, and never puts what was
//   typed into the page's address.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  INQUIRY_FIELDS, INQUIRY_SUBJECT, checkInquiry, inquiryDestination, inquiryMailto, inquiryText, maxLengthOf, sendInquiry,
  type InquiryDraft, type InquiryErrors, type InquiryField,
} from "../../../lib/inquiry";
import { buttonProps } from "../ui";

const DESTINATION = inquiryDestination(process.env.NEXT_PUBLIC_SALES_ENDPOINT, process.env.NEXT_PUBLIC_SALES_EMAIL);

type State = "idle" | "sending" | "sent" | "failed" | "prepared";

interface FieldProps {
  field: InquiryField;
  id: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

function Field({ field, id, value, error, onChange }: FieldProps) {
  const errorId = `${id}-error`;
  const shared = {
    id,
    name: field.name,
    value,
    required: !field.isOptional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  } as const;
  return (
    <div className="inquiry__field">
      <label htmlFor={id}>
        {field.label}
        {field.isOptional ? <span> (optional)</span> : null}
      </label>
      {field.control === "select" ? (
        <select {...shared}>
          <option value="">Choose one</option>
          {field.options?.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : field.control === "textarea" ? (
        <textarea {...shared} rows={4} maxLength={maxLengthOf(field)} />
      ) : (
        <input {...shared} type={field.control} autoComplete={field.autoComplete} maxLength={maxLengthOf(field)} />
      )}
      {error ? (
        <p id={errorId} className="inquiry__bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The email is ready in the visitor's own app, or here to copy when they have none. */
function PreparedEmail({ address, text, href }: { address: string; text: string; href: string }) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };
  return (
    <div className="inquiry__ready">
      <p role="status">
        <strong>One more step: press Send in your email app.</strong> We only get your message once you send it.
      </p>
      <p>
        Did no email open? <a href={href}>Try again</a>, or copy the text and send it to <span className="inquiry__address">{address}</span>.
      </p>
      <pre tabIndex={0} aria-label="Your message">{text}</pre>
      <button type="button" className="text-link" onClick={() => void copy()}>
        Copy the text
      </button>
      <span role="status" className="inquiry__copied">
        {copied === "yes" ? "Copied" : copied === "failed" ? "Copying was blocked. Select the text above instead." : ""}
      </span>
    </div>
  );
}

export default function InquiryForm() {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const sentRef = useRef<HTMLParagraphElement>(null);
  const [draft, setDraft] = useState<InquiryDraft>({});
  const [errors, setErrors] = useState<InquiryErrors>({});
  const [state, setState] = useState<State>("idle");
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    // On a slow connection people type before the scripts are there: what stands in the fields is kept.
    const controls = formRef.current?.elements;
    const typed: InquiryDraft = {};
    for (const { name } of INQUIRY_FIELDS) {
      const control = controls?.namedItem(name);
      if (control && "value" in control && control.value !== "") typed[name] = control.value;
    }
    setDraft((now) => ({ ...typed, ...now }));
    setIsReady(true);
  }, []);
  useEffect(() => {
    if (state === "sent") sentRef.current?.focus();
  }, [state]);

  const { values } = checkInquiry(draft);
  const gold = buttonProps("gold");

  const change = (field: InquiryField, value: string) => {
    const next = { ...draft, [field.name]: value };
    // On top of what is there by now: what was typed before the scripts arrived may not have been drawn yet.
    setDraft((now) => ({ ...now, [field.name]: value }));
    if (state !== "sending") setState("idle");
    // No new complaints while someone types; one that is there goes once the field is right.
    if (errors[field.name] && !checkInquiry(next).errors[field.name]) setErrors({ ...errors, [field.name]: undefined });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state === "sending") return;
    const checked = checkInquiry(draft);
    setErrors(checked.errors);
    const firstWrong = INQUIRY_FIELDS.find((field) => checked.errors[field.name]);
    if (firstWrong) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstWrong.name}"]`)?.focus();
      return;
    }
    if (DESTINATION.by === "email") {
      window.location.href = inquiryMailto(checked.values, DESTINATION.address);
      setState("prepared");
      return;
    }
    setState("sending");
    setState((await sendInquiry(DESTINATION.url, checked.values)) ? "sent" : "failed");
  };

  if (state === "sent") {
    return (
      <p ref={sentRef} tabIndex={-1} role="status" className="title title--sm inquiry__sent">
        Thank you. We have your message and will reply by email.
      </p>
    );
  }

  const isByEmail = DESTINATION.by === "email";
  return (
    <form
      ref={formRef}
      className="inquiry"
      noValidate={isReady}
      method="post"
      action={isByEmail ? `mailto:${DESTINATION.address}?subject=${encodeURIComponent(INQUIRY_SUBJECT)}` : DESTINATION.url}
      encType={isByEmail ? "text/plain" : undefined}
      onSubmit={(event) => void submit(event)}
    >
      {INQUIRY_FIELDS.map((field) => (
        <Field
          key={field.name}
          field={field}
          id={`${id}-${field.name}`}
          value={draft[field.name] ?? ""}
          error={errors[field.name]}
          onChange={(value) => change(field, value)}
        />
      ))}
      {DESTINATION.by === "email" ? (
        <p className="inquiry__note">The button writes an email to {DESTINATION.address} for you. You look it over and press Send.</p>
      ) : null}
      <button type="submit" aria-disabled={state === "sending" ? true : undefined} className={gold.className} style={gold.style}>
        <span>{isByEmail ? "Write the email for me" : state === "sending" ? "Sending\u2026" : "Send my request"}</span>
      </button>
      {state === "failed" ? (
        <p role="alert" className="inquiry__bad">
          That didn&apos;t go through, so we don&apos;t have your message. What you typed is still here. Please try again in a minute.
        </p>
      ) : null}
      {state === "prepared" && DESTINATION.by === "email" ? (
        <PreparedEmail address={DESTINATION.address} text={inquiryText(values)} href={inquiryMailto(values, DESTINATION.address)} />
      ) : (
        <p className="inquiry__note">
          {isByEmail ? null : "We only use this to answer you. "}
          <a href="/privacy">Privacy Policy</a>
        </p>
      )}
    </form>
  );
}
