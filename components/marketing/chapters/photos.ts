// components/marketing/chapters/photos.ts
//
// Self-hosted chapter photos (build-spec §5.1, §6.1). The JPEG masters in
// public/photos/ are written by scripts/build-photos.mjs (crop, grade and the
// shared "house" finish are baked in); next/image makes every smaller size and
// the AVIF/WebP files. width/height are the masters' real pixel sizes.
//
// Every photo is a full-height backdrop behind its chapter (ChapterBackdrop).
// Focal points are CSS object-position values: fpDesktop applies from 1024px,
// fpMobile below it (where the 9:16 master leaves almost nothing to shift).
//
// Every photo is a representative (illustrative) photo: never the sample
// home, never captioned with a sample address, price or verdict. Credits:
// public/hero/CREDITS.md.

import { createElement, Fragment, type ReactNode } from "react";

export type PhotoKey = "kitchen" | "farmhouse" | "living" | "facade" | "city" | "independence" | "lakeHouse" | "dawn" | "sunrise";

export interface ChapterPhotoAsset {
  src: string;
  width: number;
  height: number;
  /** object-position from 1024px up */
  fpDesktop: string;
  /** object-position below 1024px */
  fpMobile: string;
  /** Portrait master (9:16) for `(max-aspect-ratio: 3/4)`. */
  mobile: { src: string; width: number; height: number };
}

const portrait = (name: string) => ({ src: `/photos/${name}-mobile-1080x1920.jpg`, width: 1080, height: 1920 });

// One evening, hour by hour.
export const PHOTOS: Record<PhotoKey, ChapterPhotoAsset> = {
  // Jonathan Ikemura, Unsplash. 02 "Renovate or wait".
  kitchen: { src: "/photos/kitchen-evening-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 40%", fpMobile: "50% 50%", mobile: portrait("kitchen-evening") },
  // Clay Banks, Unsplash, Eldred, NY. 02 "Sell or rent". The house number is retouched out.
  farmhouse: { src: "/photos/farmhouse-evening-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 42%", fpMobile: "50% 50%", mobile: portrait("farmhouse-evening") },
  // Roberto Nickson, Unsplash, Malibu, CA. 02 "Keep renting or buy".
  living: { src: "/photos/dining-malibu-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 40%", fpMobile: "50% 50%", mobile: portrait("dining-malibu") },
  // Naomi August, Unsplash. 03 "Get your verdict".
  facade: { src: "/photos/shingle-dusk-2400.jpg", width: 2400, height: 1548, fpDesktop: "50% 42%", fpMobile: "50% 50%", mobile: portrait("shingle-dusk") },
  // Kevin Wu, Unsplash, Los Angeles. 04 "How it works".
  city: { src: "/photos/la-night-2400.jpg", width: 2400, height: 1248, fpDesktop: "30% 60%", fpMobile: "50% 50%", mobile: portrait("la-night") },
  // Alex Andrews, Pexels. 05 "Independent by design", with its own night grade.
  independence: {
    src: "/photos/independence-2400.jpg",
    width: 2400,
    height: 1565,
    // Centred: BackdropWord's sky outline assumes it. The portrait master is a 9:16 crop centred on x 62%.
    fpDesktop: "50% 50%",
    fpMobile: "50% 50%",
    mobile: { src: "/photos/independence-mobile-1200x2134.jpg", width: 1200, height: 2134 },
  },
  // Clay Banks, Unsplash, Owasco Lake, NY. 06 "Plans and pricing".
  lakeHouse: { src: "/photos/lake-house-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 70%", fpMobile: "50% 60%", mobile: portrait("lake-house") },
  // Logan Voss, Unsplash, Long Beach, CA, at first light. 07 "Questions".
  dawn: { src: "/photos/long-beach-dawn-2400.jpg", width: 2400, height: 1620, fpDesktop: "50% 40%", fpMobile: "50% 50%", mobile: portrait("long-beach-dawn") },
  // Martin Adams, Unsplash, Los Angeles at sunrise. The footer.
  sunrise: {
    src: "/photos/la-sunrise-3000.jpg",
    width: 3000,
    height: 1129,
    fpDesktop: "50% 50%",
    fpMobile: "50% 50%",
    mobile: { src: "/photos/la-sunrise-mobile-1080x1280.jpg", width: 1080, height: 1280 },
  },
};

/** Photographers named in the footer credit line (the homepage, and one photo on /pricing; every photo is in CREDITS.md). */
export const PHOTO_CREDIT_NAMES = [
  "Soly Moses",
  "Michael Brown",
  "Jonathan Ikemura",
  "Clay Banks",
  "Roberto Nickson",
  "Naomi August",
  "Kevin Wu",
  "Logan Voss",
  "Martin Adams",
  "Alex Andrews",
] as const;

const UNSPLASH_LICENSE = "https://unsplash.com/license";
const PEXELS_LICENSE = "https://www.pexels.com/license/";
const CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/";
const CREDITS_FILE = "/hero/CREDITS.md";

const link = (href: string, text: string) => createElement("a", { key: href, href, className: "underline underline-offset-2" }, text);

/** Plain-text version of the footer credit line (tests, meta, logs). */
export const PHOTO_CREDIT_TEXT =
  "Photos: Michael Brown, Jonathan Ikemura, Clay Banks, Roberto Nickson, Naomi August, Kevin Wu, Logan Voss and Martin Adams on Unsplash; " +
  "Soly Moses and Alex Andrews on Pexels. Representative photos, not the sample home; sources are listed in credits. " +
  'Drone-tour film rendered from "Residence | A Place That Never Existed" by Gezin Studio, CC BY 4.0. ' +
  "Other 3D scenes in the tours demo are credited on that page.";

/**
 * Footer credit line (build-spec §5.5). Rendered by Footer.tsx at 12px in
 * onDarkMuted; links are underlined and inherit the text colour.
 */
export const PHOTO_CREDIT_LINE: ReactNode = createElement(
  Fragment,
  null,
  "Photos: Michael Brown, Jonathan Ikemura, Clay Banks, Roberto Nickson, Naomi August, Kevin Wu, Logan Voss and Martin Adams on ",
  link(UNSPLASH_LICENSE, "Unsplash"),
  "; Soly Moses and Alex Andrews on ",
  link(PEXELS_LICENSE, "Pexels"),
  ". Representative photos, not the sample home; sources are listed in ",
  link(CREDITS_FILE, "credits"),
  '. Drone-tour film rendered from "Residence | A Place That Never Existed" by Gezin Studio, ',
  link(CC_BY_4, "CC BY 4.0"),
  ". Other 3D scenes in the tours demo are credited on that page.",
);
