"use client";

import { useRef, type MouseEvent } from "react";
import WaitlistForm from "./WaitlistForm";
import { useSeen } from "./cards/useSeen";
import { useStaggerRise } from "./motion/StaggerRise";
import "./pricing.css";

/**
 * components/marketing/FoundingOffer.tsx
 *
 * The end of chapter 06 "Plans and pricing" (build-spec §1, §6 WP-E): the
 * waitlist for the paid plans, on a sealed manila envelope. It keeps the
 * inner id `founding-list` (the 06 opener's call to action and the 07 closing
 * band point here). Nothing is charged, and no price or founding-member
 * discount is promised (fix C22).
 *
 * The form is there only once NEXT_PUBLIC_WAITLIST_ENDPOINT is set
 * (WaitlistForm), so nothing here invites a join that can't be stored.
 *
 * Motion: the envelope rises in once, then the wax is pressed on. Reduced
 * motion, the failsafe or no JS: final.
 */

const WAX =
  "M97.1 46.4Q98.3 50 97.8 53.7Q97.3 57.5 95.4 60.8Q93.5 64.1 91.7 67.2Q89.8 70.3 88.3 73.5Q86.7 76.7 84.6 79.6Q82.6 82.6 79.6 84.6Q76.7 86.7 73.4 88.2Q70.2 89.6 67 91Q63.7 92.3 60.4 93.1Q57 94 53.5 93.7Q50 93.4 46.7 92.5Q43.4 91.6 40 91.3Q36.7 91 32.9 91.1Q29.1 91.1 25.3 90.1Q21.6 89.1 18.7 86.6Q15.8 84.2 13.7 81Q11.6 77.9 9.9 74.6Q8.2 71.3 7.3 67.7Q6.3 64.2 6.5 60.5Q6.7 56.9 7.3 53.4Q7.9 50 7.9 46.7Q8 43.3 7.8 39.8Q7.6 36.2 8.4 32.7Q9.3 29.2 11.4 26.4Q13.6 23.5 16.1 21.1Q18.6 18.6 21.1 16.1Q23.5 13.6 26.3 11.3Q29.1 9.1 32.5 7.7Q35.8 6.3 39.3 5.5Q42.8 4.7 46.4 3.8Q50 3 53.8 2.7Q57.5 2.4 61.1 3.7Q64.6 5.1 67.4 7.8Q70.1 10.5 72.4 13.2Q74.7 15.9 77.2 18.1Q79.8 20.2 82.3 22.5Q84.8 24.7 86.8 27.5Q88.8 30.2 90.5 33.3Q92.3 36.3 94.1 39.5Q96 42.7 97.1 46.4Z";
const HOUSE = "M50 31 70 47.5h-5V68H35V47.5h-5zM45.5 68V55.5h9V68";

/** Sealing wax with the house of the logo pressed into it. */
function Wax() {
  return (
    <div className="wax" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <defs>
          <radialGradient id="wax-body" cx="36%" cy="28%" r="78%">
            <stop offset="0" stopColor="#c8492f" />
            <stop offset="0.45" stopColor="#92261d" />
            <stop offset="1" stopColor="#5a1213" />
          </radialGradient>
          <linearGradient id="wax-dish" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#6d1816" />
            <stop offset="1" stopColor="#a5321f" />
          </linearGradient>
          <linearGradient id="wax-rim" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#4a0d0e" />
            <stop offset="1" stopColor="#ea8a62" />
          </linearGradient>
        </defs>
        <path d={WAX} fill="url(#wax-body)" />
        {/* Light runs along the upper edge of the pool. */}
        <path d="M14 38C19 21 34 10 52 9" fill="none" stroke="#ffb894" strokeOpacity="0.38" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="51" cy="49.5" r="32.5" fill="url(#wax-dish)" stroke="url(#wax-rim)" strokeWidth="1.8" />
        <g fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" transform="translate(1 -.5)">
          <path d={HOUSE} stroke="#430b0c" transform="translate(-.7 -.8)" />
          <path d={HOUSE} stroke="#ef9470" transform="translate(.5 .6)" />
          <path d={HOUSE} stroke="#a93824" />
        </g>
      </svg>
    </div>
  );
}

export default function FoundingOffer({ onSeePricing, className = "" }: { onSeePricing?: () => void; className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  useSeen(seenRef);

  const comparePlans = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onSeePricing) return; // plain #pricing anchor without the handler
    e.preventDefault();
    onSeePricing();
  };

  return (
    <div ref={rootRef} id="founding-list" role="region" aria-labelledby="founding-title" className={`relative z-[2] w-full ${className}`}>
      <div data-rise="">
        <div ref={seenRef} className="needs-seen">
          <div className="envelope" data-tilt="1.5" data-lit="">
            <div className="envelope__flap" aria-hidden="true" />
            <Wax />
            <div className="envelope__letter">
              <h3 id="founding-title" className="envelope__title">
                Be first in line when Pro and Max open.
              </h3>
              <p className="envelope__lede">
                Pro and Max open after real market data and payments are in place. Once the waitlist opens, join it and we&apos;ll email you once,
                when they launch. Nothing is charged today.
              </p>
              <div className="envelope__foot">
                <WaitlistForm plan="general" />
                <a href="#pricing" onClick={comparePlans} className="deed__link mt-3">
                  Compare the plans
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
