"use client";

import { useId, useState } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/WaitlistForm.tsx
 *
 * Email waitlist for the paid plans. Where the emails are stored has not
 * been decided yet, so the form only accepts emails once
 * NEXT_PUBLIC_WAITLIST_ENDPOINT is set (any service that accepts a JSON
 * POST, e.g. a Formspree form URL). Until then it renders in a clearly
 * closed state instead of pretending to collect anything.
 */
const ENDPOINT = process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT || "";

type State = "idle" | "sending" | "done" | "error";

export default function WaitlistForm({ plan, onDark = false, compact = false }: { plan: "pro" | "max" | "general"; onDark?: boolean; compact?: boolean }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const open = ENDPOINT !== "";

  const fg = onDark ? C.onDark : C.ink;
  const muted = onDark ? C.onDarkMuted : C.inkMuted;
  const line = onDark ? "rgba(247,245,239,0.28)" : C.hairlineOnLight;

  if (!open) {
    return (
      <div className="w-full">
        <p
          className="flex min-h-[48px] w-full items-center justify-center gap-2.5 px-5 text-[15px] font-semibold"
          style={{ fontFamily: F.sans, borderRadius: 2, border: `1px dashed ${onDark ? "rgba(212,175,55,0.7)" : C.goldText}`, color: fg }}
        >
          <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: onDark ? C.gold : C.goldText }} />
          Waitlist opens soon
        </p>
        {!compact && (
          <p className="mt-2 text-[13px]" style={{ fontFamily: F.sans, color: muted }}>
            Paid plans are not on sale yet. The sample evaluation is free to try now.
          </p>
        )}
      </div>
    );
  }

  if (state === "done") {
    return (
      <p role="status" className="text-[14px]" style={{ fontFamily: F.sans, color: fg }}>
        You&apos;re on the list. We&apos;ll email you once when {plan === "general" ? "paid plans" : plan === "pro" ? "Pro" : "Max"} opens, and that&apos;s it.
      </p>
    );
  }

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const value = email.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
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
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <div className="flex w-full flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          className="min-h-[48px] w-full flex-1 px-4 outline-none"
          style={{ fontFamily: F.sans, fontSize: "16px", color: fg, backgroundColor: "transparent", border: `1px solid ${error ? "#B3261E" : line}`, borderRadius: 2 }}
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="mk-btn min-h-[48px] px-5 text-[15px] font-semibold"
          style={{ fontFamily: F.sans, borderRadius: 2, backgroundColor: onDark ? C.gold : C.ink, color: onDark ? C.ink : C.white }}
        >
          {state === "sending" ? "Joining…" : "Join the waitlist"}
        </button>
      </div>
      {error && (
        <p id={`${id}-err`} className="mt-2 text-[13px]" style={{ fontFamily: F.sans, color: onDark ? "#FFB4AB" : "#B3261E" }}>
          {error}
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="mt-2 text-[13px]" style={{ fontFamily: F.sans, color: onDark ? "#FFB4AB" : "#B3261E" }}>
          That didn&apos;t go through. Please try again in a minute.
        </p>
      )}
    </form>
  );
}
