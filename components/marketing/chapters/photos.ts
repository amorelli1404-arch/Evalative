// components/marketing/chapters/photos.ts
//
// Self-hosted chapter photos (build-spec §5.1, §6.1). The JPEG masters in
// public/photos/ are written by scripts/build-photos.mjs (crop, grade and the
// shared "house" finish are baked in); next/image makes every smaller size and
// the AVIF/WebP files. width/height are the masters' real pixel sizes.
//
// Focal points are CSS object-position values. fpDesktop applies from 1024px
// (split 4:3 box, the ~0.85:1 sticky panel, the 3.5:1 band, full-bleed 16:9);
// fpMobile below 1024px (16:9 split photo, 4:5 rows, 1.15:1 band, 9:16).
// All were checked on the masters at 16:9, 9:16, 4:3, 0.85:1 and 4:5.
//
// Every photo is a representative (illustrative) photo: never the sample
// home, never captioned with a sample address, price or verdict. Credits:
// public/hero/CREDITS.md.

import { createElement, Fragment, type ReactNode } from "react";

export type PhotoKey =
  | "kitchen"
  | "farmhouse"
  | "living"
  | "bathroom"
  | "facade"
  | "aerial"
  | "independence"
  | "lakeRoom"
  | "sunsetBand";

export interface ChapterPhotoAsset {
  src: string;
  width: number;
  height: number;
  /** object-position from 1024px up */
  fpDesktop: string;
  /** object-position below 1024px */
  fpMobile: string;
  /** Visible chip text on the photo. */
  caption: string;
  /** Art-directed portrait master (06 only), for `(max-aspect-ratio: 3/4)`. */
  mobile?: { src: string; width: number; height: number };
}

const CAPTION = "Illustrative photo";

export const PHOTOS: Record<PhotoKey, ChapterPhotoAsset> = {
  // B. Cat Han, Unsplash. 02 "Renovate or wait".
  kitchen: { src: "/photos/kitchen-2400.jpg", width: 2400, height: 1600, fpDesktop: "42% 45%", fpMobile: "40% 50%", caption: CAPTION },
  // C. GoodLifeConstruction, Unsplash. 02 "Sell or rent". Right 11% cropped (RV); doormat lettering softened.
  farmhouse: { src: "/photos/farmhouse-2400.jpg", width: 2400, height: 1798, fpDesktop: "45% 50%", fpMobile: "58% 55%", caption: CAPTION },
  // D. Clay Banks, Unsplash, Callicoon, NY. 02 "Keep renting or buy".
  living: { src: "/photos/living-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 50%", fpMobile: "50% 55%", caption: CAPTION },
  // H1. GoodLifeConstruction, Unsplash. 03 "Try the sample".
  bathroom: { src: "/photos/bathroom-2400.jpg", width: 2400, height: 1600, fpDesktop: "50% 50%", fpMobile: "55% 55%", caption: CAPTION },
  // C-ru. Eric Ardito, Unsplash, Lake Nona, Orlando, FL. 04 "Get your verdict". Left 14% cropped ("Tyvek" wrap), warm grade.
  facade: { src: "/photos/facade-2400.jpg", width: 2400, height: 2232, fpDesktop: "50% 55%", fpMobile: "50% 55%", caption: CAPTION },
  // H2-ru. Avi Waxman, Unsplash, Glendale, AZ. 05 "How it works". 2:1; 2600px wide (from the 3737px original, AVIF budget).
  aerial: { src: "/photos/aerial-2400.jpg", width: 2600, height: 1302, fpDesktop: "50% 50%", fpMobile: "50% 50%", caption: CAPTION },
  // F. Alex Andrews, Pexels. 06 "Independent by design", full-bleed with its own warm grade.
  independence: {
    src: "/photos/independence-2400.jpg",
    width: 2400,
    height: 1565,
    fpDesktop: "60% 60%",
    // Used on the portrait master (9:16 crop centred on x 62% of the original)
    // and, on landscape phones, on the landscape master.
    fpMobile: "56% 55%",
    caption: CAPTION,
    mobile: { src: "/photos/independence-mobile-1200x2134.jpg", width: 1200, height: 2134 },
  },
  // G. Clay Banks, Unsplash, Roscoe, NY. 07 "Plans and pricing". Zoom crop x 0-69%, y 9-92% (canvas and rail gone).
  lakeRoom: { src: "/photos/lake-room-2400.jpg", width: 2169, height: 1882, fpDesktop: "40% 58%", fpMobile: "48% 60%", caption: CAPTION },
  // A-ru. Justin Wolff, Unsplash. 08 FAQ band. Desktop band is ~3.5:1, so y 28% keeps the sunset sky and the roofline.
  sunsetBand: { src: "/photos/sunset-band-2400.jpg", width: 2400, height: 1597, fpDesktop: "55% 28%", fpMobile: "55% 55%", caption: CAPTION },
};

/** Photographers named in the footer credit line (hero included). */
export const PHOTO_CREDIT_NAMES = [
  "Michael Brown",
  "Cat Han",
  "GoodLifeConstruction",
  "Clay Banks",
  "Eric Ardito",
  "Avi Waxman",
  "Justin Wolff",
  "Alex Andrews",
] as const;

const UNSPLASH_LICENSE = "https://unsplash.com/license";
const PEXELS_LICENSE = "https://www.pexels.com/license/";
const CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/";
const CREDITS_FILE = "/hero/CREDITS.md";

const link = (href: string, text: string) => createElement("a", { key: href, href, className: "underline underline-offset-2" }, text);

/** Plain-text version of the footer credit line (tests, meta, logs). */
export const PHOTO_CREDIT_TEXT =
  "Photos: Michael Brown, Cat Han, GoodLifeConstruction, Clay Banks, Eric Ardito, Avi Waxman and Justin Wolff on Unsplash; " +
  "Alex Andrews on Pexels. Representative photos, not the sample home; market photos are listed in credits. " +
  'Drone-tour film rendered from "Residence | A Place That Never Existed" by Gezin Studio, CC BY 4.0. ' +
  "Other 3D scenes in the tours demo are credited on that page.";

/**
 * Footer credit line (build-spec §5.5). Rendered by Footer.tsx at 12px in
 * onDarkMuted; links are underlined and inherit the text colour.
 */
export const PHOTO_CREDIT_LINE: ReactNode = createElement(
  Fragment,
  null,
  "Photos: Michael Brown, Cat Han, GoodLifeConstruction, Clay Banks, Eric Ardito, Avi Waxman and Justin Wolff on ",
  link(UNSPLASH_LICENSE, "Unsplash"),
  "; Alex Andrews on ",
  link(PEXELS_LICENSE, "Pexels"),
  ". Representative photos, not the sample home; market photos are listed in ",
  link(CREDITS_FILE, "credits"),
  '. Drone-tour film rendered from "Residence | A Place That Never Existed" by Gezin Studio, ',
  link(CC_BY_4, "CC BY 4.0"),
  ". Other 3D scenes in the tours demo are credited on that page.",
);
