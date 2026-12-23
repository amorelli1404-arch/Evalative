"use client";

import Image from "next/image";
import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { useSeen } from "../cards/useSeen";
import ChapterIntro from "../chapters/ChapterIntro";
import { PHOTOS } from "../chapters/photos";
import { StatusTag } from "../ui";
import { CONFIDENCE, HOME_ROWS, SCORE_ROWS, SUM_RESULT, SUM_ROWS, type Row } from "./figures";
import { useFold, usePinned, useSceneStep } from "./usePinnedScene";

/**
 * components/marketing/method/MethodScene.tsx
 *
 * The opener of chapter 04 and the three steps that are built, each with what
 * it gives on a sheet of glass: the home's details, the calculation, the score.
 *
 * One markup, two layouts (method.css). With room and motion the scene stands
 * still for two more screens: the steps on the left, one photo with one sheet
 * on the right, and the scroll brings the next step. Everywhere else (phones,
 * low windows, reduced motion, no JS) the steps follow one another, each with
 * its own sheet. The words are the same.
 *
 * The tense of every sentence is deliberate: what is not live says so.
 */

const STEPS = [
  {
    title: "You describe the home and your plans.",
    body: "In the live version, the address will only locate the home and its local data. The demo doesn\u2019t look addresses up.",
  },
  {
    title: "Formulas compute every figure.",
    body: "Each decision has its own formulas, covered by automated tests. Their accuracy against real sales hasn\u2019t been tested yet; that test comes after live data.",
  },
  {
    title: "A confidence score is attached.",
    body: "Confidence is designed to reflect how much recent local data supports the number. Below a minimum, the card will say \u201cnot enough data\u201d instead. In the demo, the score is a sample.",
  },
];

function Rows({ rows, children }: { rows: Row[]; children?: ReactNode }) {
  return (
    <dl className="method-rows">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>
            {label.split(", ").map((part, i, all) => (
              <Fragment key={part}>
                <span>{i < all.length - 1 ? `${part},` : part}</span>{" "}
              </Fragment>
            ))}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
      {children}
    </dl>
  );
}

const SHEETS: { title: string; content: ReactNode }[] = [
  { title: "Sample home", content: <Rows rows={HOME_ROWS} /> },
  {
    title: "Keep renting, or buy?",
    content: (
      <Rows rows={SUM_ROWS}>
        <div className="method-rows__result">
          <dt>{SUM_RESULT[0]}</dt>
          <dd>{SUM_RESULT[1]}</dd>
        </div>
      </Rows>
    ),
  },
  {
    title: "Confidence",
    content: (
      <>
        <p className="figure method-score">{CONFIDENCE}%</p>
        <div className="method-gauge" aria-hidden="true">
          <span style={{ "--score": CONFIDENCE / 100 } as CSSProperties} />
        </div>
        <Rows rows={SCORE_ROWS} />
      </>
    ),
  },
];

/** The house of an owner, with the scene's one sheet of glass on it. */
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

export default function MethodScene() {
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const pinned = usePinned(scene);
  const { at, goTo, gold } = useSceneStep(track, scene, pinned);
  const fold = useFold(scene, at, pinned);
  useSeen(scene);

  return (
    <div ref={track} className="method-track">
      <div ref={scene} className="method-scene">
        <div className="wrap">
          <div className="method-stage">
            <ChapterIntro id="how-it-works" cta={null} className="method-intro" />
            <div className="method-line" aria-hidden="true">
              <span ref={gold} />
            </div>
            <ol className="method-steps" aria-label="Steps 1 to 3 of 5, from your answers to a verdict">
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
                  <div className="method-show">
                    {i === 0 ? <HousePhoto /> : null}
                    <div className="method-sheet">
                      <p className="method-sheet__title">{SHEETS[i].title}</p>
                      {SHEETS[i].content}
                      <StatusTag tone="sample" onDark className="method-sheet__tag" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
