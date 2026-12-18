"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/Roadmap.tsx
 *
 * Honest status: what works today and what is being built, in build
 * order. Keep this list in step with reality; nothing moves to "Works
 * today" until it does.
 */
const TODAY = [
  { title: "The verdict format", body: "Four-part cards with a confidence score, shown on sample data." },
  { title: "Interactive sample demo", body: "Pick a decision, answer a few questions, get a sample verdict." },
  { title: "Pro and Max dashboards", body: "Full analysis workspaces you can explore with sample data." },
  { title: "Drone home tours", body: "3D scans of real homes by independent creators, with demo prices, at evalative.com/tours." },
];

const NEXT = [
  { title: "Live US data", body: "FRED, Zillow Research, Redfin, BLS and Census data feeding the formulas." },
  { title: "Published accuracy test", body: "Predicted vs. actual results on about 50 real sales, shared openly." },
  { title: "AI card on live numbers", body: "The writing layer connected to the live engine, validator included." },
  { title: "Accounts, plan limits and payments", body: "Secure server-side checks, then Pro and Max on sale." },
  { title: "Reports and imports", body: "PDF export, listing import and document upload." },
  { title: "Refinance", body: "The fourth decision." },
];

const FACTS = [
  { k: "Stage", v: "Prototype" },
  { k: "Market", v: "United States" },
  { k: "Model", v: "Subscription" },
  { k: "Next milestone", v: "Accuracy back-test" },
];

export default function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal className="max-w-[760px]">
          <Eyebrow>Built in the open</Eyebrow>
          <SectionTitle id="roadmap-title" className="mt-5">
            What works today, and what we&apos;re building next.
          </SectionTitle>
          <Lede className="mt-5">
            Evalative is a prototype. Here is exactly where it stands, so you never have to guess whether a number is real.
          </Lede>
          <p className="mt-3" style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.08em", textTransform: "uppercase", color: C.inkMuted }}>
            Last updated December 2026
          </p>
        </Reveal>

        <Reveal delayMs={80}>
          <dl className="mt-10 grid grid-cols-2 sm:grid-cols-4" style={{ borderTop: `1px solid ${C.ink}`, borderBottom: `1px solid ${C.hairlineOnLight}` }}>
            {FACTS.map((f) => (
              <div key={f.k} className="py-5 pr-4 sm:pl-6 sm:first:pl-0">
                <dt style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: C.inkMuted }}>{f.k}</dt>
                <dd className="mt-2" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, color: C.ink }}>
                  {f.v}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div className="flex items-center justify-between gap-3 pb-4" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <h3 style={{ fontFamily: F.sans, fontSize: "18px", fontWeight: 600, color: C.ink }}>Works today</h3>
              <StatusTag tone="live" />
            </div>
            <ul>
              {TODAY.map((t) => (
                <li key={t.title} className="grid grid-cols-[20px_1fr] gap-3 py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="mt-1">
                    <circle cx="8" cy="8" r="7.25" fill="none" stroke="#2F7D4F" strokeWidth="1.5" />
                    <path d="m4.8 8.2 2.1 2.1 4.3-4.6" fill="none" stroke="#2F7D4F" strokeWidth="1.5" />
                  </svg>
                  <div>
                    <p style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{t.title}</p>
                    <p className="mt-1" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.6, color: C.inkMuted }}>
                      {t.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delayMs={100}>
            <div className="flex items-center justify-between gap-3 pb-4" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <h3 style={{ fontFamily: F.sans, fontSize: "18px", fontWeight: 600, color: C.ink }}>Building next, in order</h3>
              <StatusTag tone="soon">In progress</StatusTag>
            </div>
            <ol>
              {NEXT.map((t, i) => (
                <li key={t.title} className="grid grid-cols-[28px_1fr] gap-3 py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <span style={{ fontFamily: F.mono, fontSize: "13px", color: C.goldText, paddingTop: 2 }}>{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{t.title}</p>
                    <p className="mt-1" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.6, color: C.inkMuted }}>
                      {t.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
