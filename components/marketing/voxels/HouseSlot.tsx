// components/marketing/voxels/HouseSlot.tsx
//
// A place where a house of cubes stands. The storm finds it by its data
// attributes (storm.ts); the picture inside is what everyone else sees: with
// reduced motion, without JS or WebGL2, and in print. Decorative, so hidden
// from screen readers: whatever it stands for is written next to it.

import type { CSSProperties } from "react";
import type { ShapeName } from "./names";

export type Hour = "sunset" | "dusk" | "night" | "dawn";

export interface HouseSlotProps {
  house: ShapeName;
  hour: Hour;
  /** A further turn, in radians. */
  yaw?: number;
  /** On the first screen: it is built as the page opens. */
  early?: boolean;
  shadow?: number;
  className?: string;
  style?: CSSProperties;
}

export default function HouseSlot({ house, hour, yaw, early, shadow, className = "", style }: HouseSlotProps) {
  return (
    <div
      aria-hidden="true"
      className={`house-slot ${className}`}
      style={style}
      data-house-slot={house}
      data-house-light={hour}
      data-house-yaw={yaw}
      data-house-early={early ? "" : undefined}
      data-house-shadow={shadow}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/houses/${house}-${hour === "sunset" ? "dusk" : hour}.webp`} alt="" loading="lazy" decoding="async" />
    </div>
  );
}
