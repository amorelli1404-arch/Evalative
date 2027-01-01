import { CMA_SURVEY_URL, WITHIN_AN_HOUR } from "../../../lib/cmaSurvey";

/**
 * components/marketing/cover/CoverFigure.tsx
 *
 * The cover's one figure: how few agents answer a seller within an hour, and
 * where that comes from. No sheet: it stands on the dark foot of the photo,
 * like the words beside it. The chapter "For your agency" has the rest of the
 * survey (independence/TimeBack.tsx).
 */
export default function CoverFigure() {
  return (
    <div className="cover-card" data-quiet="">
      <p>
        <span className="cover-card__figure">{WITHIN_AN_HOUR}</span>{" "}
        <span className="cover-card__text">of agents typically give a seller a first price within an hour. <span>Be one of them.</span></span>
      </p>
      <a href={CMA_SURVEY_URL} target="_blank" rel="noopener noreferrer" className="cover-card__source">
        RPR survey of 244 Realtors, 2026<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
