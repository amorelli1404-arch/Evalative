// components/marketing/photos.ts
//
// The photos of the public pages. The JPEG masters in public/photos/ are
// written by scripts/build-photos.mjs; next/image makes the smaller sizes.
//
// A photo is only an illustration: never the sample home, and never beside a
// sample price or answer as if it were. Credits: public/hero/CREDITS.md.

import { createElement, Fragment, type ReactNode } from "react";

export const PHOTOS = {
  /** Clay Banks, Unsplash, Eldred, NY. */
  farmhouse: { src: "/photos/farmhouse-evening-2400.jpg", alt: "A white two-story house with a lit front porch in the evening" },
  /** Jonathan Ikemura, Unsplash. */
  kitchen: { src: "/photos/kitchen-evening-2400.jpg", alt: "A kitchen with a long marble island and four chairs" },
} as const;

const link = (href: string, text: string) => createElement("a", { key: href, href }, text);

/** Martin Adams's Los Angeles is on the link preview and the 3D flight's page. */
export const PHOTO_CREDIT_LINE: ReactNode = createElement(
  Fragment,
  null,
  "Photos: Clay Banks, Jonathan Ikemura and Martin Adams on ",
  link("https://unsplash.com/license", "Unsplash"),
  ". Illustrative photos, not the sample home. Sources are listed in ",
  link("/hero/CREDITS.md", "credits"),
  ".",
);
