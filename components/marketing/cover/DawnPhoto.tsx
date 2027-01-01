"use client";

import { getImageProps } from "next/image";
import type { CSSProperties } from "react";
import { PLACEHOLDER, PLACEHOLDER_UPRIGHT } from "./photo";
import "./dawn-photo.css";

/**
 * components/marketing/cover/DawnPhoto.tsx
 *
 * Los Angeles at first light, with open sky above the city for large letters
 * (scripts/build-dawn.py). The sky runs out into the colour of the page, so
 * the picture has no upper edge. The homepage's cover and the title of /faq;
 * dawn-photo.css places it. Decoration: alt "".
 *
 * A client component so that the long lists of addresses are in the page once,
 * not a second time in its data.
 *
 * Photo: Martin Adams on Unsplash (public/hero/CREDITS.md).
 */
export default function DawnPhoto({ first = false }: { first?: boolean }) {
  // Next.js 15 no longer fetches a `priority` photo first by itself (e2e/images.spec.ts).
  const common = { alt: "", quality: 72, priority: first, fetchPriority: first ? "high" : undefined } as const;
  const { props } = getImageProps({ ...common, src: "/photos/la-dawn-3000.jpg", width: 3000, height: 2089, sizes: "(min-aspect-ratio: 5/4) 102vw, 125vh" });
  const { props: upright } = getImageProps({
    ...common,
    src: "/photos/la-dawn-upright-1200.jpg",
    width: 1200,
    height: 2089,
    sizes: "(min-aspect-ratio: 56/100) 112vw, 62vh",
  });
  return (
    <picture className="dawn-photo" data-photo="sunrise" style={{ "--soon": `url(${PLACEHOLDER})`, "--soon-upright": `url(${PLACEHOLDER_UPRIGHT})` } as CSSProperties}>
      <source media="(max-aspect-ratio: 3/4)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
      {/* On the cover it is painted in the frame it is ready in: the words stand on the city's dark foot. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...props} decoding={first ? "sync" : props.decoding} />
    </picture>
  );
}
