"use client";

import { useRef, type MouseEvent } from "react";
import { getChapter } from "./chapters/chapters";
import MethodScene from "./method/MethodScene";
import { useStaggerRise } from "./motion/StaggerRise";
import { buttonProps } from "./ui";
import "./method.css";

/**
 * components/marketing/Methodology.tsx
 *
 * Chapter 06 "How it works": how an answer is made. The wrapper
 * (chapters/ChMethod.tsx) supplies the section and the photo of the city.
 *
 *   MethodScene   the opener and the three steps
 *   The way on    to the sample home (#demo), with what an answer is and isn't
 */

export default function Methodology({ onTrySample }: { onTrySample: () => void }) {
  const more = useRef<HTMLDivElement>(null);
  useStaggerRise(more);
  const { cta } = getChapter("how-it-works");
  const gold = buttonProps("gold");

  // Without JS it is a plain #demo link.
  const go = (e: MouseEvent) => {
    e.preventDefault();
    onTrySample();
  };

  return (
    <div className="method">
      <MethodScene />
      <div ref={more} className="method-more">
        <div className="wrap">
          <div data-rise="" className="method-part">
            <div className="method-part__head">
              <h3 className="title title--sm">No guesswork, and no sales pitch.</h3>
              <p>An answer is an estimate, as good as the numbers you put in. It isn&apos;t an appraisal or financial advice.</p>
            </div>
            {cta ? (
              <div className="method-end">
                <a href={cta.href} className={gold.className} style={gold.style} onClick={go}>
                  <span>{cta.label}</span>
                </a>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
