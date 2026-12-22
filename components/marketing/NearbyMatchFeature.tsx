"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import { StatusTag } from "./ui";
import "./pricing.css";

/**
 * components/marketing/NearbyMatchFeature.tsx
 *
 * "Nearby Match", a planned Max feature, below the plans of chapter 06. No
 * listings source is connected, so it is words only, in the future tense, with
 * its state beside its name: no map, no figures, no listings.
 */
export default function NearbyMatchFeature({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useStaggerRise(ref);
  return (
    <article ref={ref} id="nearby-match" aria-labelledby="nearby-title" className={className}>
      <div data-rise="" className="nearby">
        <div>
          <h3 id="nearby-title" className="title title--sm">
            Nearby Match
          </h3>
          <StatusTag tone="soon" onDark>
            Planned for the Max plan
          </StatusTag>
        </div>
        <div>
          <p className="nearby__why">A sell, rent or buy decision shouldn&apos;t be made in a vacuum.</p>
          <p className="lede">
            Nearby Match will set your verdict next to comparable homes around you, once a listings source is connected.
          </p>
        </div>
      </div>
    </article>
  );
}
