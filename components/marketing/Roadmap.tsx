import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY } from "./roadmapData";
import NearbyMatchSpotlight from "./NearbyMatchFeature";

/**
 * components/marketing/Roadmap.tsx
 *
 * Works today / Coming next (design brief §2.10), on ivory. Honest status:
 * what a visitor can use right now, and what is being built, in build
 * order. Every item comes from roadmapData.ts, which the stage strip and
 * the FAQ also read, so the "next milestone" shown elsewhere is always
 * item 01 here (C28). Nothing moves to WORKS_TODAY until it works.
 *
 * The company-stage facts live in StageStrip.tsx, higher on the page, so
 * they are not repeated here. Nearby Match closes the section as a
 * "Coming next" spotlight card (NearbyMatchFeature.tsx).
 */

const COLUMN_TITLE = { fontFamily: F.sans, fontSize: "18px", fontWeight: 600, color: C.ink } as const;
const ROW_TITLE = { fontFamily: F.sans, fontSize: "16px", fontWeight: 600, lineHeight: 1.4, color: C.ink } as const;
const ROW_BODY = { fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted } as const;

export default function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-12">
          <div className="max-w-[760px]">
            <Eyebrow>Built in the open</Eyebrow>
            <SectionTitle id="roadmap-title" className="mt-5">
              What works today, <span style={{ color: C.inkMuted }}>and what we&apos;re building next.</span>
            </SectionTitle>
            <Lede className="mt-5 max-w-[56ch]">
              Evalative is a working prototype. Here is exactly where it stands, so you never have to guess whether a number is
              real.
            </Lede>
          </div>
          <p
            className="shrink-0 md:pb-2"
            style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: C.inkMuted }}
          >
            Updated {ROADMAP_UPDATED}
          </p>
        </Reveal>

        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <h3 style={COLUMN_TITLE}>Works today</h3>
              <StatusTag tone="live" />
            </div>
            <ul>
              {WORKS_TODAY.map((t) => (
                <li key={t.title} className="py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <p style={ROW_TITLE}>{t.title}</p>
                  <p className="mt-1" style={ROW_BODY}>
                    {t.body}
                  </p>
                  {t.href ? (
                    // Plain <a> on purpose: /tours is a static page outside the Next.js router.
                    <a
                      href={t.href}
                      className="mt-1 inline-flex min-h-[44px] items-center gap-2 underline underline-offset-4"
                      style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.goldText }}
                    >
                      {t.linkLabel ?? "See it"}
                      <span aria-hidden="true">→</span>
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delayMs={100}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <h3 style={COLUMN_TITLE}>Coming next, in order</h3>
              <StatusTag tone="soon" />
            </div>
            <ol>
              {COMING_NEXT.map((t, i) => (
                <li key={t.title} className="grid grid-cols-[32px_1fr] gap-3 py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <span
                    aria-hidden="true"
                    style={{ fontFamily: F.mono, fontSize: "13px", fontWeight: 500, color: C.goldText, paddingTop: 2, fontVariantNumeric: "tabular-nums" }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p style={ROW_TITLE}>{t.title}</p>
                    <p className="mt-1" style={ROW_BODY}>
                      {t.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>

        <Reveal className="mt-16 sm:mt-20">
          <NearbyMatchSpotlight />
        </Reveal>
      </div>
    </section>
  );
}
