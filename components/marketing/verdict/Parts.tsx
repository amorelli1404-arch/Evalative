// components/marketing/verdict/Parts.tsx
//
// The product's output, typeset: Verdict, Number behind it, Reason, Next step
// and Confidence, on hairlines (cards/cards.css .parts). One, two or three
// columns, by the width of the sheet it stands on.
//
// It takes several cards and shows one of them. All of them stand in the same
// cells, so the hairlines never move: only the words and figures crossfade.

import type { CSSProperties, ReactNode } from "react";
import Figure from "../numbers/Figure";
import type { SampleCardContent } from "../SampleEvaluations";
import "../cards/cards.css";

export interface PartsProps {
  cards: readonly SampleCardContent[];
  /** Index of the card that shows. */
  active?: number;
  /** The figure counts up once, when it is first seen (the card that shows at the start). */
  play?: boolean;
  /** Under the verdict: which home it is about. */
  place?: string;
  /** Under the score. */
  note?: string;
}

export default function Parts({ cards, active = 0, play = false, place, note }: PartsProps) {
  const score = cards[active]?.confidence ?? null;
  const cut = (place?.lastIndexOf(", ") ?? 0) + 2; // "kept for 7 years" stays on one line
  const each = (show: (card: SampleCardContent, i: number) => ReactNode) =>
    cards.map((card, i) => (
      <dd key={i} data-on={i === active ? "" : undefined}>
        {show(card, i)}
      </dd>
    ));

  return (
    <div className="parts">
      <dl className="parts__grid">
        <div className="part part--verdict">
          <dt>Verdict</dt>
          {each((c) => (
            <>
              <p className="part__verdict">{c.verdict}</p>
              {place ? (
                <p className="part__under">
                  {place.slice(0, cut)}
                  <span className="whitespace-nowrap">{place.slice(cut)}</span>
                </p>
              ) : null}
            </>
          ))}
        </div>
        <div className="part part--number">
          <dt>Number behind it</dt>
          {each((c, i) => (
            <>
              <p className="part__number">
                <Figure value={c.number} label={c.confidence === null ? c.numberCaption : undefined} play={play && i === 0} />
              </p>
              <p className="part__caption" aria-hidden={c.confidence === null || undefined}>
                {c.numberCaption}
              </p>
            </>
          ))}
        </div>
        <div className="part part--reason">
          <dt>Reason</dt>
          {each((c) => (
            <p className="part__text">{c.reason}</p>
          ))}
        </div>
        <div className="part part--next">
          <dt>Next step</dt>
          {each((c) => (
            <p className="part__text">{c.next}</p>
          ))}
        </div>
        <div className="part part--confidence">
          <dt>Confidence</dt>
          {each((c) => (c.confidence === null ? <p className="part__text">{c.confidenceNote}</p> : <p className="part__score">{c.confidence}%</p>))}
          {score === null ? null : <dd aria-hidden="true" className="part__line" style={{ "--share": score / 100 } as CSSProperties} />}
          {note ? <dd className="part__under">{note}</dd> : null}
        </div>
      </dl>
    </div>
  );
}
