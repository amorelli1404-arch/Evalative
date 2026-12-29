"use client";

// components/marketing/closing/LastPage.tsx
//
// The end of the homepage. The cover is Los Angeles at first light; the day
// ends at night, before one house with its lights on. One photograph
// (scripts/build-night.py) carries all of it: the invitation stands in its
// sky, the site's footer on the still water in front of the house, which runs
// out into one dark colour where the footer is longer than the photo. Nothing
// has a ground of its own (closing/last-page.css).
//
// One thing moves, once: the lights come on when the house comes into view. A
// see-through shadow lies over the windows and lifts; while motion is off, or
// without JS, it is never there.

import { getImageProps } from "next/image";
import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { BOOK_DEMO, PLAN_CUSTOM_LINE, PLAN_LINE, SEE_SAMPLE } from "../../../lib/plan";
import { useSeen } from "../cards/useSeen";
import DashboardLink from "../DashboardLink";
import Footer from "../Footer";
import { isModifiedClick, scrollToChapter } from "../ProgressRail";
import { buttonProps } from "../ui";
import "./last-page.css";

function House() {
  const lights = useRef<HTMLDivElement>(null);
  useSeen(lights, 0.9);
  const common = { alt: "", quality: 72, sizes: "100vw" } as const;
  const { props } = getImageProps({ ...common, src: "/photos/marsh-house-2580.jpg", width: 2580, height: 3022 });
  const { props: upright } = getImageProps({ ...common, src: "/photos/marsh-house-upright-1080.jpg", width: 1080, height: 3022 });
  return (
    <div aria-hidden="true" className="house">
      <picture data-photo="night">
        <source media="(max-aspect-ratio: 3/4)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...props} />
      </picture>
      <div ref={lights} className="house__dark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/photos/marsh-house-dark.webp" alt="" width={485} height={205} loading="lazy" decoding="async" />
      </div>
    </div>
  );
}

export default function LastPage() {
  const primary = buttonProps("main");
  const second = buttonProps("outlineDark");

  /** The footer's links to a place on this page take the focus there, as the header's do. In the capture phase: next/link must not have gone there yet. */
  const follow = (event: MouseEvent<HTMLDivElement>) => {
    const href = (event.target as Element).closest('a[href^="/#"]')?.getAttribute("href");
    if (href && !isModifiedClick(event) && scrollToChapter(href.slice(2))) event.preventDefault();
  };

  return (
    <div data-page-end="" className="last" onClickCapture={follow}>
      <section aria-labelledby="closing-title" data-hour="late" className="last__ask mk-focus-dark">
        <House />
        <div className="wrap">
          <h2 id="closing-title" className="title">
            Take a clear price to your next listing appointment.
          </h2>
          <div className="last__way">
            <Link href={BOOK_DEMO.href} className={primary.className} style={primary.style}>
              <span>{BOOK_DEMO.label}</span>
            </Link>
            <DashboardLink href={SEE_SAMPLE.href} className={second.className} style={second.style}>
              <span>{SEE_SAMPLE.label}</span>
            </DashboardLink>
            <div className="last__small">
              <p>
                {PLAN_LINE}. {PLAN_CUSTOM_LINE}.
              </p>
              <p className="last__place">Photo: Essex, Massachusetts</p>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
