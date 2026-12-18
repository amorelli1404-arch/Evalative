"use client";

import { useId, useState } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/WaitlistForm.tsx
 *
 * Email waitlist for the paid plans. Where the emails are stored has not
 * been decided yet, so the form only accepts emails once
 * NEXT_PUBLIC_WAITLIST_ENDPOINT is set (any service that accepts a JSON
 * POST, e.g. a Formspree form URL). Until then it renders a clearly
 * closed state: the field and button are disabled, a note says why, and
 * nothing can be submitted. There is never a success message for an email
 * that wasn't stored (design brief §6.1).
 *
 * Variants: light (ink text on white / ivory / goldSoft) and onDark (on
 * ink). Every text colour below meets WCAG 2.2 AA on its surface.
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
  const open = ENDPOINT !== "";

  // Light: ink 17.4:1, inkMuted 6.5:1 on white (6.0 on ivory, 5.6 on goldSoft).
  // Dark: onDark 16:1, onDarkMuted 6.9:1 on ink. Errors: #B3261E 6.5:1 on
  // white, #FFB4AB 10:1 on ink. Input borders: inputBorder 3.4:1 on white,
  // onDarkMuted 6.9:1 on ink (non-text 3:1 rule).
  const fg = onDark ? C.onDark : C.ink;
  const muted = onDark ? C.onDarkMuted : C.inkMuted;
  const border = onDark ? C.onDarkMuted : C.inputBorder;
  const fieldBg = onDark ? C.ink : C.white;
  const errColor = onDark ? "#FFB4AB" : "#B3261E";
  const placeholder = onDark ? "placeholder:text-[#A3A3A3]" : "placeholder:text-[#767676]";

  const label = plan === "general" ? "Email address" : `Email for ${PLAN_NAME[plan]} launch updates`;
  const buttonLabel = plan === "general" ? "Join the waitlist" : `Join the ${PLAN_NAME[plan]} waitlist`;

  const labelEl = (
    <label htmlFor={inputId} className="mb-2 block text-[14px] font-semibold" style={{ fontFamily: F.sans, color: fg }}>
      {label}
    </label>
  );

  if (!open) {
    return (
      <div className="w-full">
        {labelEl}
        <div className={`flex w-full gap-2 ${compact ? "flex-col" : "flex-col sm:flex-row"}`}>
          <input
            id={inputId}
            type="email"
            disabled
            aria-describedby={noteId}
            className="min-h-[48px] w-full flex-1 px-4"
            style={{ fontFamily: F.sans, fontSize: "16px", color: fg, backgroundColor: fieldBg, border: `1px dashed ${border}`, borderRadius: 2, cursor: "not-allowed" }}
          />
          <button
            type="button"
            disabled
            aria-describedby={noteId}
            className="min-h-[48px] px-5 text-[15px] font-semibold"
            // Styled explicitly (not mk-btn) so the closed label keeps full contrast.
            style={{ fontFamily: F.sans, borderRadius: 2, backgroundColor: "transparent", color: fg, border: `1px dashed ${border}`, cursor: "not-allowed" }}
          >
            Waitlist opens soon
          </button>
        </div>
        <p id={noteId} className="mt-2 text-[13px]" style={{ fontFamily: F.sans, lineHeight: 1.5, color: muted }}>
          The waitlist isn&apos;t open yet. We&apos;re choosing a privacy-safe place to store emails, and we won&apos;t collect any until then.
        </p>
      </div>
    );
  }

  if (state === "done") {
    return (
      <p role="status" className="text-[14px]" style={{ fontFamily: F.sans, lineHeight: 1.55, color: fg }}>
        You&apos;re on the {plan === "general" ? "" : `${PLAN_NAME[plan]} `}waitlist. We&apos;ll email you once, when {PLAN_NAME[plan]}{" "}
        {plan === "general" ? "open" : "opens"}.
      </p>
    );
  }

  const describedBy = [error ? errId : "", noteId].filter(Boolean).join(" ");

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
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
      }}
      className="w-full"
    >
      {labelEl}
      <div className={`flex w-full gap-2 ${compact ? "flex-col" : "flex-col sm:flex-row"}`}>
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
          aria-describedby={describedBy}
          className={`min-h-[48px] w-full flex-1 px-4 ${placeholder}`}
          style={{ fontFamily: F.sans, fontSize: "16px", color: fg, backgroundColor: fieldBg, border: `1px solid ${error ? errColor : border}`, borderRadius: 2 }}
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="mk-btn min-h-[48px] px-5 text-[15px] font-semibold"
          style={{ fontFamily: F.sans, borderRadius: 2, backgroundColor: onDark ? C.gold : C.ink, color: onDark ? C.ink : C.white, border: `1px solid ${onDark ? C.gold : C.ink}` }}
        >
          {state === "sending" ? "Joining…" : buttonLabel}
        </button>
      </div>
      {error && (
        <p id={errId} role="alert" className="mt-2 text-[13px] font-medium" style={{ fontFamily: F.sans, color: errColor }}>
          {error}
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="mt-2 text-[13px] font-medium" style={{ fontFamily: F.sans, color: errColor }}>
          That didn&apos;t go through, so you&apos;re not on the list yet. Please try again in a minute.
        </p>
      )}
      <p id={noteId} className="mt-2 text-[13px]" style={{ fontFamily: F.sans, lineHeight: 1.5, color: muted }}>
        We&apos;ll only email you about Evalative&apos;s paid plans. See our{" "}
        <a href="/privacy" className="underline underline-offset-2" style={{ color: fg }}>
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
