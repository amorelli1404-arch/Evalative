"use client";

import { useEffect, useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

interface DataSource {
  label: string;
  description: string;
}

const DATA_SOURCES: DataSource[] = [
  { label: "Direct MLS feeds", description: "Live listing and sale data, not a scraped cache." },
  { label: "Tax assessor & deed records", description: "Public filings for every comparable sale nearby." },
  { label: "Local permit data", description: "What renovations actually cost and recoup in this market." },
  { label: "Current mortgage rate feeds", description: "Updated rate sheets, not a number from last quarter." },
];

function ConfidenceRing({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setDisplay(value);
      return;
    }
    const durationMs = 700;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - display / 100);

  return (
    <div className="relative shrink-0" style={{ width: 84, height: 84 }}>
      <svg width="84" height="84" viewBox="0 0 84 84" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="42" cy="42" r={radius} fill="none" stroke={MARKETING_COLORS.hairlineOnLight} strokeWidth="5" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={MARKETING_COLORS.indigo}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ fontFamily: MARKETING_FONT.sans, fontSize: "20px", fontWeight: 700, color: MARKETING_COLORS.ink }}
      >
        {display}%
      </div>
    </div>
  );
}

export default function Methodology() {
  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20 grid lg:grid-cols-2 gap-12 items-start">
        <Reveal>
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", lineHeight: 1.15, color: MARKETING_COLORS.ink }}>
            Where the numbers will come from
          </h2>
          <p className="mt-4 mb-8 max-w-sm" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "15px", color: MARKETING_COLORS.inkMuted }}>
            Every verdict is built from primary records, not a single scraped listing price.
          </p>

          <div>
            {DATA_SOURCES.map((source, i) => (
              <div
                key={source.label}
                className="grid grid-cols-2 gap-6 py-4"
                style={{ borderTop: i === 0 ? "none" : `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}
              >
                <span style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: "15px" }}>
                  {source.label}
                </span>
                <span style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted, fontSize: "14px" }}>
                  {source.description}
                </span>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delayMs={140} className="lg:sticky lg:top-24">
          <div style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2, padding: "32px", boxShadow: "0 2px 4px rgba(10,12,30,0.1), 0 30px 60px -24px rgba(10,12,30,0.25)" }}>
            <div className="flex items-center gap-5 mb-4">
              <ConfidenceRing value={84} />
              <h3 style={{ fontFamily: MARKETING_FONT.sans, fontSize: "19px", fontWeight: 700, color: MARKETING_COLORS.ink }}>
                How sure we are
              </h3>
            </div>
            <p className="text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              Every property gets a confidence score and margin of error, not just a single number — calculated
              from comparable-sale density nearby, how recently records were updated, and how much our scenario
              models agree with each other for that address.
            </p>

            <div className="my-6" style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }} />

            <h4 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: "15px" }}>
              Tracked monthly, not once
            </h4>
            <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              Your evaluation refreshes as local prices, rates, and material costs move — not a one-time number
              that goes stale in a month.
            </p>

            <div className="my-6" style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }} />

            <h4 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: "15px" }}>
              One verdict, not a spreadsheet
            </h4>
            <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              A single answer, the number behind it, and one next step. The full data is there if you want it —
              never forced on you.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
