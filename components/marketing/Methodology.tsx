"use client";

import Link from "next/link";
import { useRef } from "react";
import MethodScene from "./method/MethodScene";
import { useStaggerRise } from "./motion/StaggerRise";
import { HOW_IT_WORKS } from "./site-header/navItems";
import { buttonProps } from "./ui";
import "./method.css";

/**
 * components/marketing/Methodology.tsx
 *
 * Chapter "Our purpose": what the software is for. The wrapper
 * (chapters/ChMethod.tsx) supplies the section and the photo of the city.
 *
 *   MethodScene   the purpose and three questions with their answers
 *   The way on    one line: what a valuation is and isn't, and the button to
 *                 how it works, step by step (/about)
 */

export default function Methodology() {
  const more = useRef<HTMLDivElement>(null);
  useStaggerRise(more);
  const button = buttonProps("outlineDark");

  return (
    <div className="method">
      <MethodScene />
      <div ref={more} className="method-more">
        <div className="wrap">
          <div data-rise="" className="method-part">
            <p>
              <strong>Every valuation is a comparative market analysis.</strong> It is an estimate, only as good as the sales you put in. It isn&apos;t an
              appraisal.
            </p>
            <Link href={HOW_IT_WORKS.href} className={button.className} style={button.style}>
              <span>{HOW_IT_WORKS.label}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
