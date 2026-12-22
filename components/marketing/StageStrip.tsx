import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { STAGE_FACTS } from "./roadmapData";

/**
 * components/marketing/StageStrip.tsx
 *
 * Company stage, read from roadmapData.ts (STAGE_FACTS, which carries
 * NEXT_MILESTONE and ROADMAP_UPDATED), so nothing here is typed twice. No
 * counts, no revenue, no team details. No motion.
 *
 * variant="cover": the status line directly under the homepage cover's first
 * screen (styles: cover/cover.css). It is not a section and has no h2: a
 * labelled group around a <dl>, "Not financial advice" and the "What works
 * today" link. The next milestone and the update date are in the footer.
 *
 * variant="band" (default): the old ivory band. It is no longer rendered
 * on the homepage but is kept compiling.
 */

/** Look a value up in STAGE_FACTS by its key, so the ledger never re-types a fact. */
function fact(key: string, fallback: string): string {
  return STAGE_FACTS.find((f) => f.k.toLowerCase() === key.toLowerCase())?.v ?? fallback;
}

type LedgerItem = { k: string; v: string };

/** Cover ledger rows, in reading order. DATA and PHOTO are page facts, not company facts. */
export function coverLedgerItems(): LedgerItem[] {
  return [
    { k: "Stage", v: fact("Stage", "Working prototype") },
    { k: "Data", v: "Sample home" },
    { k: "Payments", v: fact("Payments", "Not live yet") },
    { k: "Photo", v: "Los Angeles, not the sample home" },
  ].filter((item) => item.v !== "");
}

function CoverLedger() {
  return (
    <div role="group" aria-label="Company stage" className="cover-status" data-quiet="">
      <dl>
        {coverLedgerItems().map((item) => (
          <div key={item.k}>
            <dt>{item.k}</dt>
            <dd>{item.v}</dd>
          </div>
        ))}
      </dl>
      <span>Not financial advice</span>
      <a href="#works-today">What works today</a>
    </div>
  );
}

export default function StageStrip({ variant = "band" }: { variant?: "band" | "cover" }) {
  if (variant === "cover") return <CoverLedger />;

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
          {STAGE_FACTS.map((f, i) => (
            <div
              key={f.k}
              className={`min-w-0 lg:px-5 ${i === 0 ? "lg:pl-0" : "lg:border-l"} ${i === STAGE_FACTS.length - 1 ? "lg:pr-0" : ""}`}
              style={{ borderColor: C.hairlineOnLight }}
            >
              <dt className="uppercase" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", lineHeight: 1.3, color: C.inkMuted }}>
                {f.k}
              </dt>
              <dd className="mt-2" style={{ fontFamily: F.sans, fontSize: "16px", fontWeight: 500, lineHeight: 1.4, color: C.ink, textWrap: "pretty" }}>
                {f.v}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex justify-end">
          <a
            href="#works-today"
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
