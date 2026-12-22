"use client";

// components/marketing/chapters/ChFaq.tsx
//
// Chapter 07 "FAQ" (build-spec §1, §6 WP-E): first light, the last chapter.
//
//   ChapterFrame #faq
//     Long Beach at first light behind the whole chapter, clear at the top;
//       the opener and the questions scroll over it. From 1024px the opener
//       stands in columns 1-4 and stays in view (sticky) beside the drawer.
//     HomeFaq body: "What works today, and what's next?" first
//       (#works-today, plus the old "roadmap" anchor as an alias), then the
//       trust questions.
//     Closing scene, the other half of the cover: Los Angeles again, now at
//       sunrise. The last invitation stands in the sky (the chapter's primary
//       action "Try the sample", #demo -> onTrySample, plus the founding-list
//       link with the same honesty rule as 06: "Join the founding list" only
//       when NEXT_PUBLIC_WAITLIST_ENDPOINT is set, otherwise "See the
//       founding list"). Under it the word of the cover comes up behind the
//       city, and the street the storm has built stands on the first line of
//       the footer, which goes on in the colour of the ground.
//
// chapters.ts marks this chapter's CTA ctaPlacement "end", so ChapterIntro
// leaves it out and it renders here, in the closing scene.

import { getImageProps } from "next/image";
import { useRef, type CSSProperties, type MouseEvent } from "react";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import { PHOTOS } from "./photos";
import { WORD } from "../cover/word";
import HomeFaq from "../HomeFaq";
import { gsap, useMotionPattern } from "../motion/gsap";
import { FOUNDING_LIST_CTA } from "../roadmapData";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";
import { buttonProps } from "../ui";
import HouseSlot from "../voxels/HouseSlot";
import { EXTENT, HOUSE_POSE, type HouseName } from "../voxels/names";
import "../dawn.css";

/** The open sky of la-sunrise-3000.jpg and of its upright master, traced along the towers, in shares of the photo. */
const SKY = {
  wide: "M0 0H1V.4774L.732 .4774L.732 .4491L.723 .4464L.7207 .4491L.7207 .4774L.7193 .4774L.7193 .4491L.714 .4455L.708 .45L.708 .4774L.7057 .4774L.7057 .4145L.7033 .4083L.6933 .4074L.692 .4384L.6897 .4358L.6893 .4252L.6883 .4358L.6867 .4252L.685 .434L.6843 .4119L.6793 .4048L.6787 .3933L.6767 .3888L.6767 .3924L.674 .3924L.673 .4101L.6727 .4712L.6687 .4721L.668 .4774L.6647 .4756L.6643 .4579L.6607 .4579L.66 .4393L.6503 .4384L.65 .4473L.6477 .4482L.6477 .4774L.64 .4765L.6397 .4464L.633 .4446L.6293 .4455L.6293 .4774L.6253 .4774L.625 .4606L.621 .4597L.621 .4429L.619 .4411L.6187 .4314L.6123 .4278L.6123 .4128L.607 .4119L.6013 .4136L.6013 .4641L.5993 .4668L.5993 .4491L.591 .4491L.59 .4774L.5897 .4508L.5823 .4508L.5823 .4367L.58 .4349L.58 .4198L.577 .4207L.5763 .3942L.5707 .3924L.5667 .3959L.5663 .4004L.5657 .4774L.5587 .4774L.5587 .4216L.557 .4181L.548 .4181L.546 .4216L.545 .4774L.5423 .4774L.5423 .4535L.5387 .45L.5387 .4181L.5353 .4172L.5353 .411L.5343 .4172L.534 .3711L.5313 .3694L.5303 .3552L.526 .3525L.526 .326L.5253 .3676L.5233 .372L.5223 .4544L.5187 .4606L.5187 .4774L.5167 .4774L.516 .3986L.5143 .388L.507 .388L.505 .3986L.5043 .4774L.4987 .4774L.4983 .4641L.498 .4774L.496 .4774L.4957 .4721L.4957 .4774L.4943 .4774L.494 .3676L.488 .3649L.4813 .372L.4813 .3924L.475 .3933L.4747 .4473L.474 .4429L.474 .4473L.4713 .4491L.47 .4774L.4687 .4774L.4687 .3924L.4657 .3915L.4553 .3924L.4543 .4216L.444 .4225L.4437 .4774L.4387 .4774L.4387 .4588L.4347 .4588L.434 .4048L.4303 .4012L.4283 .3375L.426 .3348L.4207 .3384L.4193 .3835L.4137 .3826L.413 .3906L.4097 .3924L.4097 .4305L.4007 .4305L.4 .4198L.3973 .4225L.3967 .4774L.3923 .4774L.3923 .3924L.383 .3906L.3827 .3809L.3803 .38L.3783 .3702L.3523 .3711L.3523 .4774L.3497 .4774L.3493 .4517L.3423 .4455L.3393 .4517L.3393 .4632L.3353 .4606L.3353 .4774L.3347 .4641L.3347 .4774L.3297 .4774L.3297 .4606L.3277 .4721L.3273 .4632L.3227 .4615L.3227 .4438L.3183 .4411L.3147 .4438L.3143 .4703L.3117 .4703L.3117 .4774L.3067 .4774L.306 .4739L.3053 .4774L.2903 .4774L.2873 .473L.2857 .4774L.2853 .4686L.2663 .4677L.2653 .4535L.2557 .4508L.2413 .4544L.241 .4774L.2403 .4677L.239 .4677L.2387 .4774L.208 .4774L.2077 .4429L.2053 .4296L.2037 .457L.1903 .457L.189 .4774L.1857 .4774L.1857 .4712L.1813 .4694L.179 .4703L.179 .4774L.1777 .4774L.1777 .4712L.1733 .4694L.1717 .4703L.1713 .4774L.1703 .4455L.1627 .4438L.154 .4464L.1517 .4774L.11 .4774L.1093 .4686L.1093 .4774L.0243 .4774L.024 .4384L.0217 .4349L.0123 .4376L.012 .4748L.0033 .473L.0007 .4774L0 .4739Z",
  upright: "M0 0H1V.4695L.9907 .4711L.9907 .4156L.9852 .4141L.9843 .4094L.9722 .407L.95 .4086L.9463 .4148L.9463 .4398L.9435 .4398L.9398 .4359L.9389 .4258L.937 .4359L.9324 .4344L.9306 .4258L.9278 .4258L.9278 .4344L.9231 .4336L.9231 .4125L.9074 .4055L.9056 .3937L.8991 .3898L.8981 .393L.8898 .3922L.8861 .4219L.8861 .4711L.8722 .4711L.8722 .4758L.862 .4758L.862 .4594L.8491 .4578L.8463 .4391L.8157 .4391L.8148 .4477L.8083 .4477L.8083 .4945L.8056 .4945L.8056 .4875L.8009 .4867L.7991 .4945L.7981 .4875L.7935 .4922L.7935 .482L.7843 .4734L.7824 .4461L.75 .4461L.75 .4945L.7352 .4945L.7352 .4602L.7241 .4594L.7241 .443L.7176 .4422L.7167 .432L.6963 .4289L.6963 .4133L.6741 .4125L.662 .4133L.662 .4852L.6556 .4852L.6556 .45L.6352 .4484L.6343 .4844L.6333 .4508L.6315 .4852L.6315 .45L.6287 .45L.6269 .4859L.6241 .4523L.6019 .4516L.6019 .4367L.5954 .4359L.5944 .4203L.5843 .4195L.5824 .3945L.5657 .3922L.5528 .3961L.5519 .4008L.5491 .493L.5454 .4945L.5454 .4781L.5361 .4773L.5324 .4672L.5278 .4672L.5278 .4227L.5231 .4219L.5222 .4188L.4935 .4188L.487 .4227L.487 .4648L.4824 .4648L.4815 .493L.4806 .4656L.4796 .4883L.4759 .4891L.4759 .4547L.4713 .4508L.4639 .4508L.4639 .418L.4546 .418L.4546 .4109L.4519 .4109L.45 .4172L.4491 .3711L.4417 .3703L.438 .3555L.4241 .3531L.4231 .3266L.4222 .3688L.4157 .3727L.4148 .4406L.412 .4562L.4074 .4602L.4 .4609L.4 .4945L.3954 .4945L.3935 .3992L.387 .3883L.3648 .3883L.3583 .3992L.3556 .4945L.35 .4945L.35 .4891L.3389 .4891L.3324 .4852L.3287 .4859L.3278 .493L.3241 .4938L.3241 .3719L.3231 .3672L.3083 .3672L.3065 .3648L.2907 .3672L.2898 .3711L.2843 .3711L.2833 .393L.2639 .3937L.262 .4938L.2574 .4938L.2574 .4859L.2565 .4914L.2556 .4859L.2528 .4875L.2519 .4703L.2519 .4859L.2472 .4867L.2472 .4898L.2454 .4875L.2444 .4938L.2444 .3937L.2389 .3922L.2019 .393L.1991 .4219L.1657 .4227L.1648 .4938L.162 .4875L.1602 .4938L.1491 .4922L.1491 .4594L.1426 .4602L.1407 .4672L.1407 .4594L.138 .4617L.137 .4594L.1352 .4055L.125 .4047L.1231 .4016L.1231 .3844L.1204 .3719L.1176 .3719L.1167 .3383L.0972 .3359L.0926 .3391L.0926 .3719L.0889 .3727L.088 .3836L.0685 .3836L.0685 .3906L.0583 .393L.0574 .432L.0287 .4313L.0269 .4203L.0194 .4227L.0167 .4945L.0028 .4945L.0028 .3922L0 .3914Z",
} as const;

/** The letters' sides in the first sun: in shade, half lit, lit. */
const ROSE = ["#7c3a44", "#c8604f", "#ffbd85"] as const;

/** The street from left to right: how far each house is turned, how far back it stands (cubes), and which stand on the rise when the screen is upright. */
const STREET: { house: HouseName; yaw: number; back?: number; rise?: boolean }[] = [
  { house: "craftsman", yaw: 0.16, back: 2 },
  { house: "brownstone", yaw: 0.1, back: 5, rise: true },
  { house: "ranch", yaw: 0.04 },
  { house: "victorian", yaw: -0.02, back: 4, rise: true },
  { house: "farmhouse", yaw: -0.1 },
  { house: "midcentury", yaw: -0.16, back: 3, rise: true },
];

/** Width and height of a house as it is seen, in cubes: with this every cube on the street is the same size. */
function seen(house: HouseName, yaw: number): [number, number] {
  const [w, h, d] = EXTENT[house];
  const [turn, pitch] = HOUSE_POSE;
  const cos = Math.abs(Math.cos(turn + yaw));
  const sin = Math.abs(Math.sin(turn + yaw));
  return [Math.round(w * cos + d * sin), Math.round(h * Math.cos(pitch) + (w * sin + d * cos) * Math.sin(pitch))];
}

/** Los Angeles at sunrise, with the sun and the word behind the city. Decoration: the name is in the footer in text. */
function SunriseSky() {
  const rootRef = useRef<HTMLDivElement>(null);
  const photo = PHOTOS.sunrise;
  const common = { alt: "", fill: true, quality: 60 } as const;
  // dawn.css: 1.754 times the word's width, which is 94vw or 150svh.
  const { props } = getImageProps({ ...common, src: photo.src, sizes: "(min-aspect-ratio: 8/5) 264vh, 165vw" });
  const { props: upright } = getImageProps({ ...common, src: photo.mobile.src, sizes: "106vw" });

  // One slow movement tied to the scroll, over before the street reaches the middle of the screen.
  useMotionPattern(rootRef, () => {
    const root = rootRef.current;
    const word = root?.querySelector(".dawn__word");
    const sun = root?.querySelector(".dawn__sun");
    if (!root || !word || !sun) return;
    gsap
      .timeline({ defaults: { duration: 1 }, scrollTrigger: { trigger: root.parentElement, start: "bottom 112%", end: "clamp(bottom 78%)", scrub: 0.5 } })
      .fromTo(sun, { yPercent: 100 }, { yPercent: 0, ease: "power1.out" }, 0)
      .fromTo(word, { yPercent: 106 }, { yPercent: 0, ease: "power2.out" }, 0);
  });

  return (
    <div ref={rootRef} aria-hidden="true" data-clear-photo="" className="dawn__sky">
      <svg width="0" height="0" className="absolute">
        <clipPath id="dawn-sky" clipPathUnits="objectBoundingBox">
          <path d={SKY.wide} />
        </clipPath>
        <clipPath id="dawn-sky-upright" clipPathUnits="objectBoundingBox">
          <path d={SKY.upright} />
        </clipPath>
      </svg>
      <picture data-photo="sunrise">
        <source media="(max-aspect-ratio: 3/4)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...props} />
      </picture>
      <div className="dawn__behind">
        <div className="dawn__sun" />
        <div className="dawn__word">
          <svg viewBox={`${WORD.x} ${WORD.y} ${WORD.width} ${WORD.height}`}>
            {WORD.letters.map((front, i) => (
              <g key={i}>
                {WORD.sides[i].map((d, tone) => (
                  <path key={tone} d={d} fill={ROSE[tone]} />
                ))}
                <path d={front} fill="#fffaf1" stroke="#ffe0b8" strokeWidth={9} strokeLinejoin="round" paintOrder="stroke" />
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function ChFaq({ onTrySample }: { onTrySample: () => void }) {
  const cta = getChapter("faq").cta;
  const primary = buttonProps("gold", "dawn__key");

  const handlePrimary = (event: MouseEvent<HTMLAnchorElement>) => {
    if (cta?.href?.startsWith("#")) event.preventDefault();
    onTrySample();
  };

  return (
    <ChapterFrame id="faq" backdrop={<ChapterBackdrop photos={["dawn"]} />}>
      <div className="photo-open photo-open--top">
        <div data-clear-photo="" aria-hidden="true" className="absolute inset-x-0 top-0 h-[50svh]" />
        <div className="relative mx-auto w-full max-w-[1200px] px-5 pb-24 pt-[50svh] sm:px-8 md:pb-32 lg:px-12 lg:pt-[58svh] xl:pb-40">
          <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-12">
            <div className="lg:col-span-4">
              <div className="relative lg:sticky lg:top-[104px]">
                <ChapterIntro id="faq" />
                <HouseSlot house="cottage" hour="dawn" className="faq-house" />
              </div>
            </div>
            <HomeFaq className="min-w-0 lg:col-span-8" />
          </div>
        </div>
      </div>

      <div className="dawn">
        <SunriseSky />
        <div role="region" aria-labelledby="faq-closing-title" data-quiet="" data-slide="" className="dawn__ask mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12">
          <h3 id="faq-closing-title" className="solid">
            See a verdict on the sample home.
          </h3>
          <div className="mt-7 flex flex-col gap-7 lg:mt-9 lg:flex-row lg:items-center lg:gap-14">
            <p className="max-w-[44ch] text-[17px] leading-[1.6] lg:text-[18px]" style={{ fontFamily: F.sans, color: C.ink, textWrap: "pretty" }}>
              Answer one or two plain questions and read the four-part card. No account needed, and nothing is charged.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              {cta ? (
                <a href={cta.href ?? "#demo"} onClick={handlePrimary} className={primary.className} style={primary.style}>
                  {cta.label}
                </a>
              ) : null}
              <a href="#founding-list" className="link-sweep inline-flex min-h-[44px] items-center text-[16px]" style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}>
                {FOUNDING_LIST_CTA}
              </a>
            </div>
          </div>
        </div>
        <div className="dawn__street">
          {STREET.map(({ house, yaw, back = 0, rise }) => {
            const [w, h] = seen(house, yaw);
            return <HouseSlot key={house} house={house} hour="dawn" yaw={yaw} className={rise ? "dawn__rise" : ""} style={{ "--w": w, "--h": h, "--d": back } as CSSProperties} />;
          })}
        </div>
      </div>
    </ChapterFrame>
  );
}
