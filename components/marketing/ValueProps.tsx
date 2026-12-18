"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow } from "./ui";

/**
 * components/marketing/ValueProps.tsx
 *
 * Dark statement section: independence. Stated as facts about how
 * Evalative is paid, without criticising agents or lenders.
 */
const ITEMS = [
  { title: "No commissions", body: "Nothing is earned when you sell, buy, rent out or renovate, so no verdict leans toward a transaction." },
  { title: "No referral fees", body: "Evalative does not take fees from agents, lenders or contractors for sending you their way." },
  { title: "Your address stays private", body: "Looking up a property never puts you on a call list. Your details are not sold." },
  { title: "One simple price", body: "Free to try. Paid plans will be a flat monthly fee, the same for everyone." },
];

export default function ValueProps() {
  return (
    <section id="independence" aria-labelledby="independence-title" className="mk-focus-dark w-full" style={{ backgroundColor: C.navy }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <Reveal>
          <Eyebrow onDark>Independent by design</Eyebrow>
          <h2
            id="independence-title"
            className="mt-6 max-w-[980px]"
            style={{ fontFamily: F.display, fontWeight: 500, fontSize: "clamp(2.2rem, 1.2rem + 3.6vw, 4.4rem)", lineHeight: 1.06, letterSpacing: "-0.015em", color: C.onDark, textWrap: "balance" }}
          >
            Your subscription is the only way we get paid. <span style={{ color: C.gold }}>So the answer has no one else to please.</span>
          </h2>
        </Reveal>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ borderTop: `1px solid ${C.navyHairline}` }}>
          {ITEMS.map((item, i) => (
            <Reveal key={item.title} delayMs={i * 80} className="py-8 sm:pr-8 lg:pl-8 lg:first:pl-0" style={{ borderBottom: `1px solid ${C.navyHairline}` }}>
              <h3 style={{ fontFamily: F.sans, fontWeight: 600, fontSize: "16px", color: C.onDark }}>{item.title}</h3>
              <p className="mt-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.65, color: C.onDarkMuted }}>
                {item.body}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
