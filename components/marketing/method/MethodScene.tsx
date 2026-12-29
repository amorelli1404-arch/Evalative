"use client";

import Image from "next/image";
import { useRef, type CSSProperties } from "react";
import { useSeen } from "../cards/useSeen";
import ChapterIntro from "../chapters/ChapterIntro";
import { PHOTOS } from "../chapters/photos";
import { useFold, usePinned, useSceneStep } from "./usePinnedScene";

/**
 * components/marketing/method/MethodScene.tsx
 *
 * The opener of "Our purpose": the purpose in one sentence, then three
 * questions an agency hears, each with Evalative's answer on a sheet of glass.
 * Two of them come from the client, the last from the agency's owner. No
 * figures here, and only what the dashboard does today.
 *
 * One markup, two layouts (method.css). With room and motion the scene stands
 * still for one more screen: the questions on the left, one photo with one
 * sheet on the right, and the scroll brings the next one. Everywhere else
 * (phones, tablets, low windows, reduced motion, no JS) the questions follow
 * one another, each with its own sheet.
 */

const QUESTIONS: readonly { question: string; asked: string; answer: string; how: readonly string[] }[] = [
  {
    question: "Why this price?",
    asked: "Your client asks it at the first meeting. Your agent shows the proof.",
    answer: "Proof behind every price",
    how: ["Homes that sold nearby", "A written reason for every adjustment", "How strong the evidence is"],
  },
  {
    question: "What if we ask for more?",
    asked: "Your client and your agent compare three list prices, side by side.",
    answer: "A clear choice for your client",
    how: ["Where each price stands beside the value range", "What your client keeps at each price", "A presentation with your agency\u2019s name and logo"],
  },
  {
    question: "Who is looking after this client?",
    asked: "You ask it as the owner. The answer is already there.",
    answer: "One view of your whole agency",
    how: ["Who looks after each client and listing", "What is due today", "Website leads that go to the next agent if nobody answers in time"],
  },
];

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
            <ChapterIntro id="our-purpose" className="method-intro" />
            <div className="method-line" aria-hidden="true">
              <span ref={gold} />
            </div>
            <ol className="method-steps" aria-label="Three questions an agency hears, and what Evalative answers">
              {QUESTIONS.map(({ question, asked, answer, how }, i) => (
                <li key={question} data-when={i === at ? "now" : i < at ? "before" : "after"} style={{ "--fold": `${fold[i] ?? 0}px` } as CSSProperties}>
                  <div className="method-step">
                    <h3 className="method-step__title">
                      {pinned ? (
                        <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => goTo(i)}>
                          {question}
                        </button>
                      ) : (
                        question
                      )}
                    </h3>
                    <p className="method-step__text">{asked}</p>
                  </div>
                  <div className="method-show">
                    {/* The first sheet lies on the photo of the house. */}
                    {i === 0 ? <HousePhoto /> : null}
                    <div className="method-sheet">
                      <p className="method-sheet__title">{answer}</p>
                      <ul role="list" className="method-rows">
                        {how.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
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
