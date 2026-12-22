"use client";

import { useRef, type MouseEvent } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import WaitlistForm from "./WaitlistForm";
import "./pricing.css";

/**
 * components/marketing/FoundingOffer.tsx
 *
 * The end of the pricing chapter: the waitlist for the paid plans. It keeps the
 * inner id `founding-list` (the links in the sheet above, in the header's menu
 * and in the page's closing scene point here). Nothing is charged, and no price
 * or founding-member discount is promised.
 *
 * The form is there only once NEXT_PUBLIC_WAITLIST_ENDPOINT is set
 * (WaitlistForm), so nothing here invites a join that can't be stored.
 *
 * It has no ground of its own: it stands on whatever dark page it is put on.
 */
export default function FoundingOffer({ onSeePricing, className = "" }: { onSeePricing?: () => void; className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  const comparePlans = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onSeePricing) return; // plain #pricing anchor without the handler
    e.preventDefault();
    onSeePricing();
  };

  return (
    <div ref={rootRef} id="founding-list" role="region" aria-labelledby="founding-title" className={className}>
      <div data-rise="" className="founding">
        <h3 id="founding-title" className="title founding__title">
          Be first in line <span>when Pro and Max open.</span>
        </h3>
        <div>
          <p className="lede">
            Pro and Max open after real market data and payments are in place. People on the waitlist
            will get one email, when they launch. Nothing is charged today.
          </p>
          <WaitlistForm plan="general" />
          <a href="#pricing" onClick={comparePlans} className="text-link">
            Compare the plans
          </a>
        </div>
      </div>
    </div>
  );
}
