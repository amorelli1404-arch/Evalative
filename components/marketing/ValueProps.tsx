import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow } from "./ui";

/**
 * components/marketing/ValueProps.tsx
 *
 * The one dark statement band (design brief §2.8, fixes C17–C19).
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The "not enough data" refusal is not built in the engine yet, so its row
 * is worded as design intent, not as something that happens today.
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

export default function ValueProps() {
  return (
    <section
      id="independence"
      aria-labelledby="independence-title"
      className="mk-focus-dark w-full"
      // The colour shift into the band is a 1px gold hairline at its top.
      style={{ backgroundColor: C.navy, borderTop: `1px solid ${C.gold}` }}
    >
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 py-[72px] sm:px-8 md:py-24 lg:grid-cols-12 lg:gap-8 lg:px-12 xl:py-32">
        <Reveal className="lg:col-span-6">
          <Eyebrow onDark>Independent by design</Eyebrow>
          <h2
            id="independence-title"
            className="mt-6"
            style={{
              fontFamily: F.display,
              fontWeight: 500,
              fontSize: "clamp(2.25rem, 1.5rem + 2.2vw, 3.6rem)",
              lineHeight: 1.08,
              letterSpacing: "-0.015em",
              color: C.onDark,
              textWrap: "balance",
            }}
          >
            Evalative has no stake in what you decide.{" "}
            <span style={{ color: C.gold }}>So the answer has no one else to please.</span>
          </h2>
          <p
            className="mt-8 max-w-[56ch]"
            style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: C.onDarkMuted, textWrap: "pretty" }}
          >
            We don&apos;t sell homes, loans or renovations, and we don&apos;t take commissions or referral fees. Agents, lenders
            and contractors do valuable work; Evalative is the second opinion you check before you call them.
          </p>
        </Reveal>

        <div
          className="p-6 sm:p-8 lg:col-span-5 lg:col-start-8"
          style={{ border: `1px solid ${C.navyHairline}`, borderRadius: 2 }}
        >
          {LEDGER.map((group, g) => {
            const headingId = `independence-ledger-${g}`;
            return (
              <div key={group.label} className={g > 0 ? "mt-8 pt-8" : ""} style={g > 0 ? { borderTop: `1px solid ${C.navyHairline}` } : undefined}>
                <h3
                  id={headingId}
                  className="uppercase"
                  style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.1em", color: C.onDarkMuted }}
                >
                  {group.label}
                </h3>
                <ul aria-labelledby={headingId} className="mt-3">
                  {group.rows.map((row, r) => {
                    // Rows draw in once, 50ms apart across both groups, capped at 240ms.
                    const delay = Math.min((g * LEDGER[0].rows.length + r) * 50, 240);
                    return (
                      <Reveal
                        as="li"
                        key={row}
                        delayMs={delay}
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
                      </Reveal>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
