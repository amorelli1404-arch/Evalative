import { STAGE_FACTS } from "./roadmapData";

/**
 * components/marketing/StageStrip.tsx
 *
 * Company stage, read from roadmapData.ts (STAGE_FACTS), so nothing here is
 * typed twice. No counts, no revenue, no team details. No motion.
 *
 * The status line directly under the homepage cover's first screen (styles:
 * cover/cover.css). It is not a section and has no h2: a labelled group around
 * a <dl>, "Not financial advice" and the "What works today" link. The next
 * milestone and the update date are in the footer.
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
    { k: "Payments", v: fact("Payments", "Not open yet") },
    { k: "Photo", v: "Los Angeles, not the sample home" },
  ].filter((item) => item.v !== "");
}

export default function StageStrip() {
  return (
    <div role="group" aria-label="What to know today" className="cover-status" data-quiet="">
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
