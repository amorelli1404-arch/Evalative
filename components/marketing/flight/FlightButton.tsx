"use client";

// components/marketing/flight/FlightButton.tsx
//
// The large button that starts the 3D flight: a photograph from edge to edge,
// a driveway that leads to a lit front door, and the words on it. All of it is
// one link. Under a mouse the picture moves towards the door; on a touch screen
// it does so while the page scrolls. The words lean towards the pointer
// (data-magnet, light/layer.ts); the picture's edges stay where they are.
//
// The door is the fixed point of every size and crop: --door in flight.css is
// its place in the photo, as object-position and as transform-origin.
//
// A plain link: it works before the scripts arrive and without them. With
// reduced motion the picture stands still.
//
// Photo: Naomi August, Unsplash. A representative photo, not the demo home.

import { getImageProps } from "next/image";
import { useRef } from "react";
import { PHOTOS } from "../chapters/photos";
import { finePointer } from "../light/hand";
import { gsap, useMotionPattern } from "../motion/gsap";
import "./flight.css";

const { src, mobile } = PHOTOS.facade;
const common = { alt: "", fill: true, quality: 60 } as const;
// Wider than the window: under the pointer it is drawn at half again its size.
const wide = getImageProps({ ...common, src, sizes: "max(130vw, 120vh)" }).props;
const tall = getImageProps({ ...common, src: mobile.src, sizes: "100vw" }).props;

export default function FlightButton({ href, label }: { href: string; label: string }) {
  const button = useRef<HTMLAnchorElement>(null);

  useMotionPattern(button, () => {
    const picture = button.current?.querySelector("img");
    if (!picture || finePointer()) return; // a mouse has the hover in flight.css
    gsap.fromTo(
      picture,
      { scale: 1 },
      {
        scale: 1.35,
        ease: "none",
        scrollTrigger: {
          trigger: button.current,
          start: "top 80%",
          end: "bottom 20%",
          scrub: true,
          // A layer only while it changes its size.
          onToggle: ({ isActive }) => {
            picture.style.willChange = isActive ? "transform" : "";
          },
        },
      },
    );
    return () => {
      picture.style.willChange = "";
    };
  });

  return (
    // Plain <a>: the flight is a static page of its own (hard navigation).
    <a ref={button} href={href} className="flight-button">
      <picture data-photo="facade" aria-hidden="true">
        {/* No srcSet when image optimisation is off. */}
        <source media="(max-aspect-ratio: 3/4)" srcSet={tall.srcSet ?? tall.src} sizes={tall.sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...wide} />
      </picture>
      <span data-magnet="22" data-reach="260" className="flight-button__label">
        {label}
      </span>
    </a>
  );
}
