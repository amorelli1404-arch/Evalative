"use client";

import Image from "next/image";
import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { useSeen } from "../cards/useSeen";
import ChapterIntro from "../chapters/ChapterIntro";
import { PHOTOS } from "../chapters/photos";
import Fold from "../closing/Fold";
import { useFolds } from "../closing/useFolds";
import { StatusTag } from "../ui";
import { ANSWER, ANSWER_FIGURE, ANSWER_ROWS, ANSWER_SHARE, HOME_ROWS, SUM_RESULT, SUM_ROWS, type Row } from "./figures";
import { useFold, usePinned, useSceneStep } from "./usePinnedScene";

/**
 * components/marketing/method/MethodScene.tsx
 *
 * The opener of chapter 06 and its three steps, each with what it gives on a
 * sheet of glass: the home's details, the calculation, the answer.
 *
 * One markup, three layouts (method.css). With room and motion the scene stands
 * still for one more screen: the steps on the left, one photo with one sheet
 * on the right, and the scroll brings the next step. Everywhere else (tablets,
 * low windows, reduced motion, no JS) the steps follow one another, each with
 * its own sheet beside it. On a phone the sheets of the first two steps are a
 * press away and the answer stays in sight: those two are in the page twice,
 * and the CSS shows one of them, so it is right before the scripts come, and
 * without them. The words are the same.
 */

const STEPS = [
  {
    title: "Tell us about the home.",
    body: "The price, the loan, the rent and how long you plan to stay. Or start with our sample home.",
  },
  {
    title: "We do the math.",
    body: "Plain formulas, not guesses. You can see every line of the sum and check it yourself.",
  },
  {
    title: "You get a clear answer.",
    body: "Which choice leaves you better off, by how much, and what to do next. In the dashboard, change a number and the answer changes with it.",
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
    title: ANSWER,
    content: (
      <>
        <p className="figure method-score">{ANSWER_FIGURE}</p>
        <div className="method-gauge" aria-hidden="true">
          <span style={{ "--score": ANSWER_SHARE } as CSSProperties} />
        </div>
        <Rows rows={ANSWER_ROWS} />
      </>
    ),
  },
];

const ANSWER_STEP = STEPS.length - 1;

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

/** What a step gives, on its sheet; the first one lies on the photo of the house. */
function Sample({ step }: { step: number }) {
  const { title, content } = SHEETS[step];
  return (
    <>
      {step === 0 ? <HousePhoto /> : null}
      <div className="method-sheet">
        <p className="method-sheet__title">{title}</p>
        {content}
        <StatusTag tone="sample" onDark className="method-sheet__tag" />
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
            <ChapterIntro id="how-it-works" cta={null} className="method-intro" />
            <div className="method-line" aria-hidden="true">
              <span ref={gold} />
            </div>
            <ol className="method-steps" aria-label="Three steps, from your numbers to an answer">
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
                  <div className="method-show" data-folded={i < ANSWER_STEP ? "" : undefined}>
                    <Sample step={i} />
                  </div>
                  {i < ANSWER_STEP ? (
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
