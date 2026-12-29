"use client";

// components/marketing/flight/FlightStage.tsx
//
// The way into the 3D flight. A window-high picture that is one link: a house
// at dusk with the words "Start the flight" on it. While the page scrolls, one
// walks up to its front door, the door opens, and behind it lies the first
// picture of the flight, measured and priced. A press starts the flight at any
// moment, and it begins with that same picture (/flight#start).
//
// Layers, from the back: the room, the house (its door is the fixed point),
// the door, the porch with a hole where the door was, the lines and prices,
// the words. The porch is a close-up of the same photo and takes over from it
// on the way (scripts/build-flight-door.py). Only transforms and opacity
// change, and only while the stage is in the window.
//
// A plain link: it works before the scripts arrive and without them. Without
// motion (reduced motion, no JS, on paper) it is the house and the words, one
// window high (flight.css).
//
// Photo: Naomi August, Unsplash. A representative photo, not the sample home.

import { getImageProps } from "next/image";
import { useRef } from "react";
import { PHOTOS } from "../chapters/photos";
import { ScrollTrigger, useMotionPattern } from "../motion/gsap";
import { StatusTag } from "../ui";
import { STAGE_PIECES } from "./stageLines";
import "./flight.css";

const { src, mobile } = PHOTOS.facade;
const common = { alt: "", fill: true, quality: 60 } as const;
// Wider than the window: one walks towards it.
const wide = getImageProps({ ...common, src, sizes: "max(130vw, 200vh)" }).props;
const tall = getImageProps({ ...common, src: mobile.src, sizes: "max(130vw, 74vh)" }).props;

// ---- The house photo, in the pixels of its original (3400 x 2550) ----
/** What each master shows of it, and where the master stands in the window (object-position in flight.css). */
const WIDE = { x: 0, y: 0, w: 3400, h: 2193, at: [0.49, 0.563] };
const TALL = { x: 948.8, y: 0, w: 1434.4, h: 2550, at: [0.501, 0.486] };
/** The porch picture: its corner in the original; it has four pixels for one. */
const PORCH = { x: 1430, y: 1110, w: 1920, h: 1280 };
/** In the porch picture: the middle of the door, and how far one sees through it to each side, below the lamp. */
const DOOR = { x: 926, y: 560, side: 112, up: 192, down: 262 };
/** How far the hole in the porch reaches from there, the lamp included. */
const HOLE = { side: 126, up: 290, down: 274 };
/** The porch picture is laid out at two thirds of its size (flight.css). */
const LAID_OUT = 2 / 3;

/** The walk takes this much of the way; then the pieces are measured. */
const WALK = 0.8;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export default function FlightStage({ href, label }: { href: string; label: string }) {
  const track = useRef<HTMLDivElement>(null);

  useMotionPattern(track, () => {
    const root = track.current;
    const pick = (name: string) => root?.querySelector<HTMLElement>(`[data-stage="${name}"]`) ?? null;
    const stage = root?.querySelector<HTMLElement>(".flight-stage");
    const [room, house, porch, door, lines] = ["room", "house", "porch", "door", "lines"].map(pick);
    if (!root || !stage || !room || !house || !porch || !door || !lines) return;
    // On a slow connection the walk ends in front of the house until these are here.
    const pictures = [room, ...Array.from(porch.querySelectorAll("img"))] as HTMLImageElement[];
    const pieces = Array.from(lines.querySelectorAll<SVGElement>("g"));

    let width = 0;
    let height = 0;
    let across = 1; // CSS pixels for one pixel of the original photo
    let from = [0, 0]; // where the door is at first
    let far = 1; // how much larger everything is when one stands in the door
    const measure = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      const photo = width / height <= 3 / 4 ? TALL : WIDE;
      across = Math.max(width / photo.w, height / photo.h);
      from = [
        (width - photo.w * across) * photo.at[0] + (PORCH.x + DOOR.x / 4 - photo.x) * across,
        (height - photo.h * across) * photo.at[1] + (PORCH.y + DOOR.y / 4 - photo.y) * across,
      ];
      far = (Math.max(width / 2 / DOOR.side, height / 2 / DOOR.up, height / 2 / DOOR.down) * 4) / across;
    };

    const show = (progress: number) => {
      const way = clamp(progress / WALK);
      const step = mix(way, smooth(way), 0.5);
      const zoom = far ** step;
      const x = mix(from[0], width / 2, smooth(step));
      const y = mix(from[1], height / 2, smooth(step));
      const near = (across * zoom) / 4; // CSS pixels for one pixel of the porch picture
      const isInside = way >= 1;

      // From where the porch fills the window the house behind it is not needed, and the door can open.
      const full = Math.max(width / 2 / (PORCH.w - DOOR.x), height / 2 / DOOR.y, height / 2 / (PORCH.h - DOOR.y)) * 1.06;
      const opening = clamp(Math.log(near / full) / Math.log(2.6));
      const isLoaded = pictures.every((picture) => picture.complete && picture.naturalWidth > 0);
      const closeUp = isLoaded ? smooth((zoom - 1.5) / 1.9) : 0;

      house.style.transform = `translate3d(${x - from[0] * zoom}px, ${y - from[1] * zoom}px, 0) scale(${zoom})`;
      house.style.visibility = near >= full && closeUp === 1 ? "hidden" : "visible";
      porch.style.transform = `translate3d(${x - DOOR.x * near}px, ${y - DOOR.y * near}px, 0) scale(${near / LAID_OUT})`;
      porch.style.opacity = String(closeUp);
      porch.style.visibility = isInside || closeUp === 0 ? "hidden" : "visible";
      door.style.transform = `rotateY(${(smooth(opening) * 84).toFixed(2)}deg)`;
      room.style.visibility = near >= full && closeUp === 1 ? "visible" : "hidden";
      // The room stands behind the door and always fills what one sees of it.
      const tall = Math.max(Math.min(HOLE.up * near, y), Math.min(HOLE.down * near, height - y)) / (height / 2);
      const broad = Math.max(Math.min(HOLE.side * near, x), Math.min(HOLE.side * near, width - x)) / (width / 2);
      const size = isInside ? 1 : Math.max(tall, broad, mix(0.72, 1, clamp(Math.log(near / full) / Math.log((across * far) / 4 / full))));
      room.style.transform = `translate3d(${x - width / 2}px, ${y - height / 2}px, 0) scale(${size})`;

      const measured = clamp((progress - WALK + 0.04) / 0.14) * (pieces.length + 1);
      lines.style.visibility = isLoaded && measured > 0 ? "visible" : "hidden";
      pieces.forEach((piece, i) => {
        const k = clamp((measured - i) / 2);
        piece.style.strokeDashoffset = String(1 - smooth(k));
        const price = piece.lastElementChild as SVGElement;
        price.style.opacity = String(smooth((k - 0.6) / 0.4));
      });
    };

    const moving = [house, porch, room];
    const trigger = ScrollTrigger.create({
      trigger: root,
      start: "top top",
      end: "bottom bottom",
      onRefresh: (self) => {
        measure();
        show(self.progress);
      },
      onUpdate: (self) => show(self.progress),
    });
    // Layers of their own only while the stage is in the window.
    const layers = ScrollTrigger.create({
      trigger: root,
      start: "top bottom",
      end: "bottom top",
      onToggle: ({ isActive }) => moving.forEach((el) => (el.style.willChange = isActive ? "transform" : "")),
    });
    const redraw = () => show(trigger.progress);
    pictures.forEach((picture) => picture.addEventListener("load", redraw));
    measure();
    redraw();

    return () => {
      pictures.forEach((picture) => picture.removeEventListener("load", redraw));
      trigger.kill();
      layers.kill();
      [...moving, door, lines].forEach((el) => el.removeAttribute("style"));
      pieces.forEach((piece) => piece.removeAttribute("style"));
    };
  });

  return (
    <div ref={track} className="flight-track">
      {/* Plain <a>: the flight is a static page of its own (hard navigation). data-clear-photo: the rail stands on a photo here. */}
      <a href={href} className="flight-stage" data-clear-photo="">
        <span aria-hidden="true" className="flight-stage__pictures">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-stage="room" className="flight-stage__room" src="/flight/stage/room-1920.jpg" width={1920} height={1080} alt="" loading="lazy" decoding="async" />
          <picture data-stage="house" data-photo="facade" className="flight-stage__house">
            {/* No srcSet when image optimisation is off. */}
            <source media="(max-aspect-ratio: 3/4)" srcSet={tall.srcSet ?? tall.src} sizes={tall.sizes} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...wide} />
          </picture>
          <span data-stage="porch" className="flight-stage__porch">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-stage="door" className="flight-stage__door" src="/flight/stage/door.webp" width={252} height={564} alt="" loading="lazy" decoding="async" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/flight/stage/porch.webp" width={1920} height={1280} alt="" loading="lazy" decoding="async" />
          </span>
          <svg data-stage="lines" className="flight-stage__lines" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">
            {STAGE_PIECES.map(({ price, x, y, front, back }) => (
              <g key={price}>
                <path pathLength={1} d={back} className="is-behind" />
                <path pathLength={1} d={front} />
                <g>
                  <rect x={x - 36} y={y - 15} width={72} height={30} rx={15} />
                  <text x={x} y={y + 5.5}>
                    {price}
                  </text>
                </g>
              </g>
            ))}
          </svg>
        </span>
        <span data-magnet="22" data-reach="260" className="flight-stage__label">
          {label}
        </span>
        <StatusTag tone="sample" onDark className="flight-stage__note">
          Sample home, sample prices
        </StatusTag>
      </a>
    </div>
  );
}
