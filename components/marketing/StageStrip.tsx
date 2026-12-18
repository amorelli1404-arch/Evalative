import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { STAGE_FACTS } from "./roadmapData";

/**
 * components/marketing/StageStrip.tsx
 *
 * Company-stage strip under the tours showcase (design brief §2.3): what
 * stage, what market, what model, what's next, in one glance. Facts only,
 * all read from roadmapData.ts (STAGE_FACTS, which carries NEXT_MILESTONE
 * and ROADMAP_UPDATED), so nothing here is typed twice. No counts, no
 * revenue, no team details.
 *
 * Ivory, the same band as the tours teaser above it, separated from it by
 * a 1px ink rule (brief §2.3); the white verdict section below provides the
 * contrast at its bottom edge. No motion.
 */
export default function StageStrip() {
  return (
    <section
      id="stage"
      aria-labelledby="stage-title"
      className="w-full"
      style={{ backgroundColor: C.ivory, borderTop: `1px solid ${C.ink}` }}
    >
      <div className="mx-auto w-full max-w-[1200px] px-5 py-10 sm:px-8 lg:px-12">
        <h2 id="stage-title" className="sr-only">
          Company stage
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-0">
          {STAGE_FACTS.map((fact, i) => (
            <div
              key={fact.k}
              className={`min-w-0 lg:px-5 ${i === 0 ? "lg:pl-0" : "lg:border-l"} ${i === STAGE_FACTS.length - 1 ? "lg:pr-0" : ""}`}
              style={{ borderColor: C.hairlineOnLight }}
            >
              <dt className="uppercase" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", lineHeight: 1.3, color: C.inkMuted }}>
                {fact.k}
              </dt>
              <dd className="mt-2" style={{ fontFamily: F.sans, fontSize: "16px", fontWeight: 500, lineHeight: 1.4, color: C.ink, textWrap: "pretty" }}>
                {fact.v}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex justify-end">
          <a
            href="#roadmap"
            className="inline-flex min-h-[44px] items-center gap-1.5 underline underline-offset-4"
            style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink, textDecorationColor: C.gold, textDecorationThickness: "2px" }}
          >
            What works today
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}
