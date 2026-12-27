"use client";

import Image from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { SAMPLE_VALUATION } from "../../../lib/marketingValuation";
import { useSeen } from "../cards/useSeen";
import ChapterIntro from "../chapters/ChapterIntro";
import { PHOTOS } from "../chapters/photos";
import Fold from "../closing/Fold";
import { useFolds } from "../closing/useFolds";
import { StatusTag } from "../ui";
import { ADJUSTED_ROWS, GAUGE, RESULT_ROWS, SALE_ROWS, type Row } from "./figures";
import { useFold, usePinned, useSceneStep } from "./usePinnedScene";

/**
 * components/marketing/method/MethodScene.tsx
 *
 * The opener of "Price a listing" and its three steps, each with what it gives
 * on a sheet of glass: the sales, the adjusted sales, the value range.
 *
 * One markup, three layouts (method.css). With room and motion the scene stands
 * still for one more screen: the steps on the left, one photo with one sheet
 * on the right, and the scroll brings the next step. Everywhere else (tablets,
 * low windows, reduced motion, no JS) the steps follow one another, each with
 * its own sheet beside it. On a phone the sheets of the first two steps are a
 * press away and the value range stays in sight: those two are in the page twice,
 * and the CSS shows one of them, so it is right before the scripts come, and
 * without them. The words are the same.
 */

const STEPS = [
  {
    title: "Enter the sales nearby.",
    body: "Type them in, or import a CSV file from your MLS export. You choose which ones count.",
  },
  {
    title: "Adjust for the differences.",
    body: "A new kitchen, an extra half bath, a smaller floor plan. Every adjustment has a reason your client can read.",
  },
  {
    title: "Set the price with your client.",
    body: "You see the value range, how strong the evidence is, and three list prices beside it.",
  },
];

function Rows({ rows }: { rows: readonly Row[] }) {
  return (
    <dl className="method-rows">
      {rows.map(({ label, value, note }) => (
        <div key={label}>
          <dt>
            {note === undefined ? (
              label
            ) : (
              <>
                <span className="method-rows__name">{label}</span> <span className="method-rows__note">{note}</span>
              </>
            )}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The range as a bar, with the three list prices as dots. The rows below say the same. */
function Gauge() {
  return (
    <div className="method-gauge" aria-hidden="true">
      <span style={GAUGE.range} />
      {GAUGE.prices.map(({ key, left }) => (
        <i key={key} style={{ left }} />
      ))}
    </div>
  );
}

const SHEETS: { title: string; content: ReactNode }[] = [
  { title: "Sold nearby", content: <Rows rows={SALE_ROWS} /> },
  { title: "Adjusted prices", content: <Rows rows={ADJUSTED_ROWS} /> },
  {
    title: "Estimated value range",
    content: (
      <>
        <p className="figure method-score">{SAMPLE_VALUATION.range}</p>
        <Gauge />
        <Rows rows={RESULT_ROWS} />
      </>
    ),
  },
];

const RESULT_STEP = STEPS.length - 1;

/** A house at dusk, with the scene's one sheet of glass on it. */
function HousePhoto() {
  return (
    <figure className="method-photo">
      <div className="method-photo__frame">
        <Image src={PHOTOS.farmhouse.mobile.src} alt="" fill quality={60} sizes="(min-width: 1440px) 560px, (min-width: 700px) 44vw, 100vw" />
        <div className="glass method-glass" aria-hidden="true" />
      </div>
      <figcaption>Illustrative photo</figcaption>
    </figure>
  );
}

/** What a step gives, on its sheet; the first one lies on the photo of the house. */
function Sample({ step }: { step: number }) {
  const { title, content } = SHEETS[step];
  return (
    <>
      {step === 0 ? <HousePhoto /> : null}
      <div className="method-sheet">
        <p className="method-sheet__title">{title}</p>
        {content}
        <StatusTag tone="sample" onDark className="method-sheet__tag">
          Sample data for {SAMPLE_VALUATION.address}
        </StatusTag>
      </div>
    </>
  );
}

export default function MethodScene() {
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const pinned = usePinned(scene);
  const { at, goTo, gold } = useSceneStep(track, scene, pinned);
  const fold = useFold(scene, at, pinned);
  useSeen(scene);
  useFolds(scene);

  return (
    <div ref={track} className="method-track">
      <div ref={scene} className="method-scene">
        <div className="wrap">
          <div className="method-stage">
            <ChapterIntro id="how-it-works" className="method-intro" />
            <div className="method-line" aria-hidden="true">
              <span ref={gold} />
            </div>
            <ol className="method-steps" aria-label="Three steps, from the sales to the list price">
              {STEPS.map(({ title, body }, i) => (
                <li key={title} data-when={i === at ? "now" : i < at ? "before" : "after"} style={{ "--fold": `${fold[i] ?? 0}px` } as CSSProperties}>
                  <div className="method-step">
                    <h3 className="method-step__title">
                      {pinned ? (
                        <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => goTo(i)}>
                          {title}
                        </button>
                      ) : (
                        title
                      )}
                    </h3>
                    <p className="method-step__text">{body}</p>
                  </div>
                  <div className="method-show" data-folded={i < RESULT_STEP ? "" : undefined}>
                    <Sample step={i} />
                  </div>
                  {i < RESULT_STEP ? (
                    <Fold label="See the sample numbers" className="method-fold">
                      <div className="method-show">
                        <Sample step={i} />
                      </div>
                    </Fold>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
