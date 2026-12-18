"use client";

import type { MouseEvent } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import WaitlistForm from "./WaitlistForm";
import { Eyebrow, Lede, SectionTitle } from "./ui";

// Photo credit: Jakub Żerdzicki on Unsplash (the first image the old
// carousel used). One static image: no rotation, no dots (WCAG 2.2.2).
const PHOTO_ID = "photo-1733244766159-f58f4184fd38";
const PHOTO_ALT = "Handing over the keys to a new home";
const photoUrl = (w: number) => `https://images.unsplash.com/${PHOTO_ID}?auto=format&fit=crop&w=${w}&q=75`;

/**
 * components/marketing/FoundingOffer.tsx
 *
 * The closing call to action: the waitlist for the paid plans, on a light
 * goldSoft band (design brief §2.12). Nothing is charged, and no price or
 * founding-member discount is promised (fix C22).
 *
 * Desktop: photo (4:5) left, copy and form right. Mobile: copy, form,
 * then the photo at 16:9.
 */
export default function FoundingOffer({ onSeePricing }: { onSeePricing?: () => void }) {
  const comparePlans = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onSeePricing) return; // plain #pricing anchor without the handler
    e.preventDefault();
    onSeePricing();
  };

  return (
    <section id="founding-list" aria-labelledby="founding-title" className="w-full" style={{ backgroundColor: C.goldSoft }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <Reveal className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <div className="order-last lg:order-first">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Unsplash image; no next/image remotePatterns configured */}
            <img
              src={photoUrl(1200)}
              srcSet={`${photoUrl(640)} 640w, ${photoUrl(960)} 960w, ${photoUrl(1200)} 1200w, ${photoUrl(1600)} 1600w`}
              sizes="(min-width: 1024px) 40vw, 100vw"
              alt={PHOTO_ALT}
              width={1200}
              height={1500}
              loading="lazy"
              decoding="async"
              className="block aspect-[16/9] h-auto w-full object-cover lg:aspect-[4/5]"
              style={{ borderRadius: 2, backgroundColor: C.hairlineOnLight }}
            />
          </div>

          <div className="max-w-[560px]">
            <Eyebrow>Founding list</Eyebrow>
            <SectionTitle id="founding-title" className="mt-5">
              Be first in line when Pro and Max open.
            </SectionTitle>
            <Lede className="mt-5 max-w-[56ch]">
              Pro and Max open after real market data and payments are in place. Once the waitlist opens, join it and we&apos;ll email you once, when they launch. Nothing is charged today.
            </Lede>
            <div className="mt-8">
              <WaitlistForm plan="general" />
            </div>
            <a
              href="#pricing"
              onClick={comparePlans}
              className="link-sweep mt-6 inline-flex min-h-[44px] items-center text-[15px]"
              style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
            >
              Compare the plans <span aria-hidden="true">&nbsp;↑</span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
