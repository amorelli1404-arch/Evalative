"use client";

import { useRef } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import LineReveal from "./motion/LineReveal";
import { useStaggerRise } from "./motion/StaggerRise";

/**
 * components/marketing/ValueProps.tsx
 *
 * The statement and ledger of chapter 06 "Independent by design"
 * (build-spec §1, §6 WP-E). The chapter wrapper (chapters/ChIndependence
 * .tsx) supplies the section, the full-bleed photo F with the opener (h2,
 * promise "No commissions, no referral fees, no stake in what you
 * decide.", "Compare plans") and, after this, the comparison, all on ink.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The "not enough data" refusal is not built in the engine yet, so its row
 * is worded as design intent, not as something that happens today.
 *
 * Motion: the statement rises line by line (LineReveal: an sr-only copy is
 * read, only an aria-hidden copy is split); the ledger rows rise in as a
 * group (StaggerRise). Reduced motion, the failsafe or no JS: final state.
 * The root paints ink itself so the block stays readable wherever it is
 * rendered.
 */

const LEDGER: { label: string; rows: string[] }[] = [
  {
    label: "Your verdict is",
    rows: ["Not paid for by a commission", "Not paid for by a referral fee", "Not a lead form for anyone else"],
  },
  {
    label: "Our numbers are",
    rows: ["Made by formulas, not by AI", "Shown with a confidence score", "Designed to be withheld when the data is too thin"],
  },
];

function GoldCheck() {
  return (
    <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
      <path d="M2.5 7.4 5.6 10.4 11.5 3.8" stroke={C.gold} strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export default function ValueProps({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef} className={`mk-focus-dark w-full ${className}`} style={{ backgroundColor: C.navy }}>
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:px-12">
        <div className="lg:col-span-6">
          <h3
            id="independence-statement"
            style={{
              fontFamily: F.display,
              fontWeight: 500,
              fontSize: "clamp(1.75rem, 1.3rem + 1.6vw, 2.625rem)",
              lineHeight: 1.12,
              letterSpacing: "-0.01em",
              color: C.onDark,
              textWrap: "balance",
            }}
          >
            <LineReveal text="Evalative has no stake in what you decide." />{" "}
            <LineReveal text="So the answer has no one else to please." className="text-[#D4AF37]" />
          </h3>
          <p
            data-rise=""
            className="mt-8 max-w-[56ch]"
            style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: C.onDarkMuted, textWrap: "pretty" }}
          >
            We don&apos;t sell homes, loans or renovations, and we don&apos;t take commissions or referral fees. Agents, lenders
            and contractors do valuable work; Evalative is the second opinion you check before you call them.
          </p>
        </div>

        <div className="p-6 sm:p-8 lg:col-span-5 lg:col-start-8" style={{ border: `1px solid ${C.navyHairline}`, borderRadius: 2 }}>
          {LEDGER.map((group, g) => {
            const headingId = `independence-ledger-${g}`;
            return (
              <div key={group.label} className={g > 0 ? "mt-8 pt-8" : ""} style={g > 0 ? { borderTop: `1px solid ${C.navyHairline}` } : undefined}>
                <h4
                  id={headingId}
                  className="uppercase"
                  style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.1em", color: C.onDarkMuted }}
                >
                  {group.label}
                </h4>
                <ul aria-labelledby={headingId} className="mt-3">
                  {group.rows.map((row) => (
                    <li
                      key={row}
                      data-rise=""
                      className="flex items-center gap-3 py-3"
                      style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.5, color: C.onDark }}
                    >
                      <span>{row}</span>
                      {/* Dotted leader to the check. Decorative; the row text carries the meaning. */}
                      <span
                        aria-hidden="true"
                        className="min-w-[24px] flex-1 self-end"
                        style={{ borderBottom: `1px dotted ${C.onDarkMuted}`, opacity: 0.5, marginBottom: "0.4em" }}
                      />
                      <GoldCheck />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
