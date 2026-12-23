"use client";

// components/marketing/decisions/DecisionBackdrop.tsx
//
// The photo behind the questions and the verdict. While the visitor chooses,
// the chapter stands on its plain dark ground and nothing is loaded here. When
// a sample starts, the chosen photo grows out of its place in the row until it
// fills the window, and "Back" returns it there; from the cover or a shared
// link it is simply there. A change of decision crossfades.
//
// The frame is as high as the window and sticky, like ChapterBackdrop's. Its
// edges move by clip-path and the picture in it by transform: CSS transitions,
// so either way can be turned around halfway (decisions.css).

import { getImageProps } from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { PHOTOS } from "../chapters/photos";
import { inStep } from "../motion/inStep";
import { decisionFor, type Goal } from "./decisions";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Where object-fit: cover draws a picture of this shape in a box. */
function drawn(box: DOMRect, ratio: number, position: string) {
  const [px, py] = position.split(" ").map((v) => parseFloat(v) / 100);
  const height = Math.max(box.height, box.width / ratio);
  const width = height * ratio;
  return { left: box.left + (box.width - width) * px, top: box.top + (box.height - height) * py, width, height };
}

/** Sets the closed state of the frame: the edges of the photo's place in the row, and the picture as it is drawn there. */
function measure(frame: HTMLElement, goal: Goal) {
  const row = frame.closest("section")?.querySelector<HTMLElement>(`[data-decision-row="${decisionFor(goal).id}"]`);
  const small = row?.querySelector("img");
  const large = frame.querySelector<HTMLImageElement>('[data-active="true"] img');
  if (!row || !small || !large) return;
  const { photo, uprightAt } = decisionFor(goal);
  const { width, height, mobile } = PHOTOS[photo];
  const box = frame.getBoundingClientRect();
  const place = row.getBoundingClientRect();
  const from = drawn(place, width / height, getComputedStyle(small).objectPosition);
  const position = getComputedStyle(large).objectPosition;
  let to = drawn(box, width / height, position);
  const upright = box.width / box.height <= 3 / 4;
  if (upright) {
    // The upright master is the middle of the same photo, cut over its full height.
    const cut = drawn(box, mobile.width / mobile.height, position);
    const whole = cut.height * (width / height);
    to = { ...cut, left: cut.left + cut.width / 2 - whole * uprightAt, width: whole };
  }
  let k = from.height / to.height;
  let x = from.left - box.left - k * (to.left - box.left);
  let y = from.top - box.top - k * (to.top - box.top);
  if (upright) {
    // At that scale the cut may be narrower than the photo's place in the row: it still has to fill it.
    const fill = Math.max(k, place.width / box.width, place.height / box.height);
    if (fill > k) {
      k = fill;
      x = place.left - box.left + (place.width - k * box.width) / 2;
      y = place.top - box.top + (place.height - k * box.height) / 2;
    }
  }
  const px = (n: number) => `${n.toFixed(1)}px`;
  frame.style.setProperty("--edges", [place.top - box.top, box.right - place.right, box.bottom - place.bottom, place.left - box.left].map(px).join(" "));
  frame.style.setProperty("--picture", `translate(${px(x)}, ${px(y)}) scale(${k.toFixed(4)})`);
  // What is already loaded stands in until the large file is there.
  large.closest<HTMLElement>(".ground__photo")?.style.setProperty("background-image", `url("${small.currentSrc}")`);
}

function Photo({ goal, active }: { goal: Goal; active: boolean }) {
  const { photo } = decisionFor(goal);
  const data = PHOTOS[photo];
  const ratio = data.width / data.height;
  const common = { alt: "", fill: true, quality: 60 } as const;
  const { props } = getImageProps({ ...common, src: data.src, sizes: `(min-aspect-ratio: ${Math.round(ratio * 100)}/100) 100vw, ${Math.ceil(ratio * 100)}vh` });
  const upright = getImageProps({ ...common, src: data.mobile.src, sizes: "max(100vw, 57vh)" }).props;
  return (
    <div data-active={active} className="ground__photo" style={{ "--fp-d": data.fpDesktop, "--fp-m": data.fpMobile } as CSSProperties}>
      <picture data-photo={photo}>
        <source media="(max-aspect-ratio: 3/4)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...props} onLoad={(e) => (e.currentTarget.dataset.loaded = "")} />
      </picture>
    </div>
  );
}

export interface DecisionBackdropProps {
  /** The started decision, or null while the four photos show. */
  goal: Goal | null;
  /** The visitor started it from its photo: it grows out of there. */
  grow: boolean;
}

export default function DecisionBackdrop({ goal, grow }: DecisionBackdropProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  // Only photos that were asked for are mounted; they stay for the way back and the next crossfade.
  const [asked, setAsked] = useState<Goal[]>([]);
  const [shown, setShown] = useState<Goal | null>(null);
  if (goal && !asked.includes(goal)) setAsked([...asked, goal]);
  if (goal && goal !== shown) setShown(goal);

  useBrowserLayoutEffect(() => {
    const root = rootRef.current;
    const frame = frameRef.current;
    if (!root || !frame) return;
    const moving = [frame, frame.querySelector<HTMLElement>(".ground__picture")!];
    if (goal) {
      if (root.dataset.on === undefined && getComputedStyle(frame).visibility === "hidden") {
        // Both: the picture has a transition of its own, and would set out from where the last one ended.
        moving.forEach((el) => (el.style.transition = "none"));
        if (grow) measure(frame, goal);
        else ["--edges", "--picture"].forEach((name) => frame.style.removeProperty(name));
        void frame.offsetWidth; // the closed state counts as the starting point
        moving.forEach((el) => (el.style.transition = ""));
      }
      root.dataset.on = "";
    } else if (shown && root.dataset.on !== undefined) {
      measure(frame, shown); // the window may have another size by now
      delete root.dataset.on;
    }
    inStep(moving.flatMap((el) => el.getAnimations?.() ?? []));
  }, [goal, grow, shown]);

  return (
    <div ref={rootRef} aria-hidden="true" className="chapter-backdrop ground" data-chapter-backdrop={goal ? decisionFor(goal).photo : ""}>
      <div ref={frameRef} className="chapter-backdrop__frame ground__frame">
        <div className="ground__picture">
          {asked.map((g) => (
            <Photo key={g} goal={g} active={g === shown} />
          ))}
        </div>
        <div className="ground__veil" />
      </div>
      <div className="ground__top" />
    </div>
  );
}
