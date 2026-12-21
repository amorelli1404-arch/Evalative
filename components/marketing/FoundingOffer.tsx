"use client";

import { useRef, type MouseEvent } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import WaitlistForm from "./WaitlistForm";
import { Eyebrow, Lede } from "./ui";
import RuleDraw from "./motion/RuleDraw";
import { useStaggerRise } from "./motion/StaggerRise";

/**
 * components/marketing/FoundingOffer.tsx
 *
 * The closing panel of chapter 07 "Plans and pricing" (build-spec §1, §6
 * WP-E): the waitlist for the paid plans on a goldSoft panel inside the
 * ivory chapter. It keeps the inner id `founding-list` (the 07 opener's
 * call to action and the 08 closing band point here). Nothing is charged,
 * and no price or founding-member discount is promised (fix C22).
 *
 * The old keys photo is gone: the chapter's lake-room photo replaces it.
 * The form stays closed until NEXT_PUBLIC_WAITLIST_ENDPOINT is set
 * (WaitlistForm), so nothing here invites a join that can't be stored.
 *
 * Motion: the gold top rule draws once (RuleDraw); the copy and the form
 * rise in (StaggerRise). Reduced motion, the failsafe or no JS: final.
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
    <div
      ref={rootRef}
      id="founding-list"
      role="region"
      aria-labelledby="founding-title"
      className={`relative w-full ${className}`}
      style={{ backgroundColor: C.goldSoft, borderRadius: 2 }}
    >
      <RuleDraw className="absolute inset-x-0 top-0 h-[2px]" color={C.gold} />
      <div className="grid gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:px-14 lg:py-16">
        <div className="lg:col-span-6">
          <div data-rise="">
            <Eyebrow>Founding list</Eyebrow>
            <h3
              id="founding-title"
              className="mt-4"
              style={{
                fontFamily: F.display,
                fontWeight: 600,
                fontSize: "clamp(1.625rem, 1.3rem + 1.2vw, 2.25rem)",
                lineHeight: 1.15,
                letterSpacing: "-0.01em",
                color: C.ink,
                textWrap: "balance",
              }}
            >
              Be first in line when Pro and Max open.
            </h3>
          </div>
          <div data-rise="">
            <Lede className="mt-5 max-w-[56ch]">
              Pro and Max open after real market data and payments are in place. Once the waitlist opens, join it and we&apos;ll
              email you once, when they launch. Nothing is charged today.
            </Lede>
          </div>
        </div>

        <div data-rise="" className="lg:col-span-6 lg:self-end">
          <WaitlistForm plan="general" />
          <a
            href="#pricing"
            onClick={comparePlans}
            className="link-sweep mt-6 inline-flex min-h-[44px] items-center text-[15px]"
            style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
          >
            Compare the plans <span aria-hidden="true">&nbsp;↑</span>
          </a>
        </div>
      </div>
    </div>
  );
}
