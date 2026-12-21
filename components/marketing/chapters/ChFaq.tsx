"use client";

// components/marketing/chapters/ChFaq.tsx
//
// Chapter 07 "FAQ" (build-spec §1, §6 WP-E). White, the last chapter.
//
//   ChapterFrame #faq
//     sunset photo behind the whole chapter, clear at the top; the opener
//       and the questions scroll over it. From 1024px the opener sits in
//       columns 1-4 and stays in view (sticky) beside the questions.
//     HomeFaq body: "What works today, and what's next?" first
//       (#works-today, plus the old "roadmap" anchor as an alias), then the
//       trust questions.
//     Closing CTA band (Opendoor pattern, chapters.md §1): the chapter's
//       primary action "Try the sample" (#demo -> onTrySample) plus the
//       founding-list link with the same honesty rule as 06: "Join the
//       founding list" only when NEXT_PUBLIC_WAITLIST_ENDPOINT is set,
//       otherwise "See the founding list".
//
// chapters.ts marks this chapter's CTA ctaPlacement "end", so ChapterIntro
// leaves it out and it renders here, in the closing band.

import type { MouseEvent } from "react";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import HomeFaq from "../HomeFaq";
import { FOUNDING_LIST_CTA } from "../roadmapData";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";
import { buttonProps } from "../ui";

export default function ChFaq({ onTrySample }: { onTrySample: () => void }) {
  const cta = getChapter("faq").cta;
  const primary = buttonProps("ink");

  const handlePrimary = (event: MouseEvent<HTMLAnchorElement>) => {
    if (cta?.href?.startsWith("#")) event.preventDefault();
    onTrySample();
  };

  return (
    <ChapterFrame id="faq" backdrop={<ChapterBackdrop photos={["sunsetBand"]} />}>
      <div className="photo-open photo-open--top">
        <div data-clear-photo="" aria-hidden="true" className="absolute inset-x-0 top-0 h-[50svh]" />
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-[72px] pt-[50svh] relative sm:px-8 md:pb-24 lg:px-12 lg:pt-[58svh] xl:pb-32">
          <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-12">
            <div className="lg:col-span-4">
              <ChapterIntro id="faq" className="lg:sticky lg:top-[104px]" />
            </div>
            <HomeFaq className="lg:col-span-7 lg:col-start-6" />
          </div>

          {/* Closing CTA band. */}
          <div
            role="region"
            aria-labelledby="faq-closing-title"
            className="mt-16 grid gap-8 px-6 py-10 sm:px-10 md:mt-20 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-14 lg:py-14"
            style={{ backgroundColor: C.ivory, borderTop: `1px solid ${C.hairlineOnLight}`, borderBottom: `1px solid ${C.hairlineOnLight}` }}
          >
            <div className="lg:col-span-7">
              <h3
                id="faq-closing-title"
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
                See a verdict on the sample home.
              </h3>
              <p className="mt-4 max-w-[56ch]" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: C.inkMuted, textWrap: "pretty" }}>
                Answer one or two plain questions and read the four-part card. No account needed, and nothing is charged.
              </p>
            </div>
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center lg:col-span-5 lg:justify-end">
              {cta ? (
                <a href={cta.href ?? "#demo"} onClick={handlePrimary} className={primary.className} style={primary.style}>
                  {cta.label}
                </a>
              ) : null}
              <a
                href="#founding-list"
                className="link-sweep inline-flex min-h-[44px] items-center text-[15px]"
                style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
              >
                {FOUNDING_LIST_CTA} <span aria-hidden="true">&nbsp;↑</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </ChapterFrame>
  );
}
