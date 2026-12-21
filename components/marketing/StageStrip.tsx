import { Fragment } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { STAGE_FACTS } from "./roadmapData";

/**
 * components/marketing/StageStrip.tsx
 *
 * Company stage, read from roadmapData.ts (STAGE_FACTS, which carries
 * NEXT_MILESTONE and ROADMAP_UPDATED), so nothing here is typed twice. No
 * counts, no revenue, no team details. No motion.
 *
 * variant="cover" (v2 homepage, build-spec §1.3): the status ledger at the
 * foot of the hero, replacing the old 11px pill. It is not a section and
 * has no h2: a labelled group around a <dl> plus "Not financial advice"
 * and the "What works today" link. Sentence-case Montserrat 13px; keys
 * onDarkMuted, values onDark. It sits on a solid 72% ink
 * strip with a hairline top rule, because onDarkMuted needs a near-black
 * background for 4.5:1 and the bare photo can't guarantee that. The next
 * milestone and the update date are in the footer status line.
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
    { k: "Photo", v: "Illustrative" },
  ].filter((item) => item.v !== "");
}

const LEDGER_TEXT = {
  fontFamily: F.sans,
  fontSize: "13px",
  fontWeight: 500,
  lineHeight: 1.6,
} as const;

/** Separator: decorative, so screen readers hear one fact after another. */
function Dot() {
  return (
    <span aria-hidden="true" className="px-2" style={{ color: C.onDarkMuted }}>
      ·
    </span>
  );
}

function CoverLedger() {
  const items = coverLedgerItems();
  // Inline flow (not flex). From 640px a key/value pair never breaks, so the
  // ledger wraps between facts (two lines on desktop); below 640px values may
  // wrap so the short ledger stays at about four lines, and a no-break space
  // keeps each key with its value's first word. Each dd carries the trailing
  // separator, which keeps the <dl> content model valid (only dt/dd groups).
  return (
    <div
      role="group"
      aria-label="Company stage"
      className="mk-focus-dark w-full px-4 py-2.5 sm:px-5"
      style={{
        ...LEDGER_TEXT,
        backgroundColor: "rgba(14,14,14,0.72)",
        borderTop: "1px solid rgba(247,245,239,0.14)",
        borderRadius: 2,
      }}
    >
      <dl className="inline">
        {items.map((item, i) => (
          <Fragment key={item.k}>
            <div className="inline sm:inline-block sm:whitespace-nowrap">
              <dt className="inline" style={{ color: C.onDarkMuted }}>
                {item.k}
                {"\u00A0"}
              </dt>
              <dd className="inline" style={{ color: C.onDark }}>
                {item.v}
                <span className={i === items.length - 1 ? "sm:hidden lg:inline" : ""}>
                  <Dot />
                </span>
              </dd>
            </div>{" "}
          </Fragment>
        ))}
      </dl>
      {/* On its own line from 640 to 1023px, like the link below. */}
      <span className="sm:block lg:inline-block lg:whitespace-nowrap" style={{ color: C.onDark }}>
        Not financial advice
        <span className="hidden lg:inline">
          <Dot />
        </span>
      </span>{" "}
      {/* Its own line below 1024px: in the flow it changed lines when the web font arrived. */}
      <a
        href="#works-today"
        className="flex min-h-[24px] w-fit items-center gap-1 whitespace-nowrap underline lg:inline-flex underline-offset-4"
        style={{ color: C.onDark, textDecorationColor: C.gold, textDecorationThickness: "1px" }}
      >
        What works today
        <span aria-hidden="true">→</span>
      </a>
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
