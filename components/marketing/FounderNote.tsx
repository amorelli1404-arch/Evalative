import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow } from "./ui";

/**
 * components/marketing/FounderNote.tsx
 *
 * A short note from the founder, written for the team ("we"): why
 * Evalative exists, what is built, what comes next. Judges weigh the team first, so the page says
 * who is building it, without personal details (no age, school, city or
 * handles).
 *
 * DRAFT: written from the founder's project brief, not in the founder's own words.
 * Ric must read and approve (or rewrite) this text before the branch is
 * merged. Every product statement here must stay true: if something below
 * stops being accurate, change it here and in roadmapData.ts together.
 */
export const FOUNDER_NOTE = {
  name: "Ric",
  role: "Founder, for the Evalative team",
  lead: "We wanted a second opinion on the biggest calls a homeowner makes, from someone with nothing riding on the answer.",
  paragraphs: [
    "Renovate or wait, sell or rent it out, keep renting or buy: the people and tools around these decisions are usually paid when you act, and that is how their work is funded. Evalative takes no commissions or referral fees, so its only job is to get the math right and say how sure it is.",
    "So far we have built the four-part verdict, the sample demo on this page, the Pro and Max sample dashboards and a drone tours demo. Every figure you see is sample data, and each one is labelled that way. Next is live public US data, then an accuracy test on about 50 real sales, with the method described before it runs and the results published whatever they show.",
  ],
};

export default function FounderNote() {
  return (
    <section id="founder" aria-labelledby="founder-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <div className="mx-auto max-w-[760px]">
          <Reveal>
            <Eyebrow>A note from the founder</Eyebrow>
            <h2
              id="founder-title"
              className="mt-6"
              style={{
                fontFamily: F.display,
                fontWeight: 600,
                fontSize: "clamp(1.6rem, 1.2rem + 1.6vw, 2.4rem)",
                lineHeight: 1.22,
                letterSpacing: "-0.01em",
                color: C.ink,
                textWrap: "balance",
              }}
            >
              {FOUNDER_NOTE.lead}
            </h2>
          </Reveal>
          <Reveal delayMs={100}>
            <div className="mt-8 space-y-5" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.7, color: C.ink }}>
              {FOUNDER_NOTE.paragraphs.map((p) => (
                <p key={p.slice(0, 24)} style={{ textWrap: "pretty" }}>
                  {p}
                </p>
              ))}
            </div>
          </Reveal>
          <Reveal delayMs={160}>
            <div className="mt-10 flex items-center gap-4 pt-6" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
              <span aria-hidden="true" style={{ display: "inline-block", width: 32, height: 2, backgroundColor: C.gold }} />
              <p style={{ fontFamily: F.display, fontSize: "20px", fontWeight: 600, color: C.ink }}>
                {FOUNDER_NOTE.name}
                <span className="ml-3" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase", color: C.inkMuted }}>
                  {FOUNDER_NOTE.role}
                </span>
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
