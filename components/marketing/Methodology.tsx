"use client";

import { useRef } from "react";
import { SEE_SAMPLE } from "../../lib/plan";
import DashboardLink from "./DashboardLink";
import MethodScene from "./method/MethodScene";
import { useStaggerRise } from "./motion/StaggerRise";
import { buttonProps } from "./ui";
import "./method.css";

/**
 * components/marketing/Methodology.tsx
 *
 * Chapter "Price a listing": how a price is built. The wrapper
 * (chapters/ChMethod.tsx) supplies the section and the photo of the city.
 *
 *   MethodScene   the opener and the three steps
 *   The way on    one line: what the result is and isn't, and the button to
 *                 the sample dashboard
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
              <strong>What you get is a comparative market analysis.</strong> It is an estimate, only as good as the sales you put in. It isn&apos;t an
              appraisal.
            </p>
            <DashboardLink href={SEE_SAMPLE.href} className={button.className} style={button.style}>
              <span>{SEE_SAMPLE.label}</span>
            </DashboardLink>
          </div>
        </div>
      </div>
    </div>
  );
}
