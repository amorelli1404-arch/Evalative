"use client";

import { useId, useState } from "react";
import { buttonProps } from "./ui";
import "./pricing.css";

/**
 * components/marketing/WaitlistForm.tsx
 *
 * Email waitlist for the paid plans. Where the emails are stored has not
 * been decided yet, so the form only accepts emails once
 * NEXT_PUBLIC_WAITLIST_ENDPOINT is set (any service that accepts a JSON
 * POST, e.g. a Formspree form URL). Until then there is no form at all, only
 * a line that says so and why: nothing here looks as if it could be filled
 * in. There is never a success message for an email that wasn't stored
 * (design brief §6.1).
 *
 * The form is a line to write on, on whatever sheet it stands: it takes the
 * sheet's ink. `onDark` is for the dyed sheet (Max), `compact` for the plan
 * cards on /pricing. Every colour meets WCAG 2.2 AA on its surface, and the
 * line one writes on meets 3:1.
 */
const ENDPOINT = process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT || "";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Plan = "pro" | "max" | "general";
type State = "idle" | "sending" | "done" | "error";

const PLAN_NAME: Record<Plan, string> = { pro: "Pro", max: "Max", general: "Pro and Max" };

export default function WaitlistForm({ plan, onDark = false, compact = false }: { plan: Plan; onDark?: boolean; compact?: boolean }) {
  const id = useId();
  const inputId = `${id}-email`;
  const noteId = `${id}-note`;
  const errId = `${id}-err`;
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const box = `waitlist ${onDark ? "waitlist--dark" : ""} ${compact ? "waitlist--compact" : ""}`;

  if (ENDPOINT === "") {
    return (
      <div className={box}>
        <p className="waitlist__state">Waitlist opens soon</p>
        <p className="waitlist__note">
          The waitlist isn&apos;t open yet. We&apos;re choosing a privacy-safe place to store emails, and we won&apos;t collect any until then.
        </p>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className={box}>
        <p role="status" className="waitlist__done">
          You&apos;re on the {plan === "general" ? "" : `${PLAN_NAME[plan]} `}waitlist. We&apos;ll email you once, when {PLAN_NAME[plan]}{" "}
          {plan === "general" ? "open" : "opens"}.
        </p>
      </div>
    );
  }

  const send = async () => {
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError("Enter an email address like name@example.com.");
      return;
    }
    setError("");
    setState("sending");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: value, plan }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
    } catch {
      setState("error");
    }
  };

  const button = buttonProps(onDark ? "outlineDark" : "ink");
  return (
    <form
      noValidate
      className={box}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label htmlFor={inputId}>{plan === "general" ? "Email address" : `Email for ${PLAN_NAME[plan]} launch updates`}</label>
      <div className="waitlist__line">
        <input
          id={inputId}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            const next = e.target.value;
            setEmail(next);
            // No new errors while typing; only clear an existing one once the address is valid.
            if (error && EMAIL_RE.test(next.trim())) setError("");
            if (state === "error") setState("idle");
          }}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errId : "", noteId].filter(Boolean).join(" ")}
        />
        <button type="submit" disabled={state === "sending"} className={button.className} style={button.style}>
          {state === "sending" ? "Joining…" : plan === "general" ? "Join the waitlist" : `Join the ${PLAN_NAME[plan]} waitlist`}
        </button>
      </div>
      {error ? (
        <p id={errId} role="alert" className="waitlist__bad">
          {error}
        </p>
      ) : null}
      {state === "error" ? (
        <p role="alert" className="waitlist__bad">
          That didn&apos;t go through, so you&apos;re not on the list yet. Please try again in a minute.
        </p>
      ) : null}
      <p id={noteId} className="waitlist__note">
        We&apos;ll only email you about Evalative&apos;s paid plans. See our{" "}
        <a href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
