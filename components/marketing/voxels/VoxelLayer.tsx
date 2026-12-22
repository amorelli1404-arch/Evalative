"use client";

// components/marketing/voxels/VoxelLayer.tsx
//
// The canvas of the pixel storm, once per page, inside the box it moves in.
// It loads after the page has: nothing here is needed to read anything.
//
//   html.voxels-on    the cubes draw the houses
//   html.voxels-off   no WebGL2, too slow, or it could not load
// With neither (no JS, reduced motion) HouseSlot shows its still picture too.

import { useEffect, useRef } from "react";
import type { Storm } from "./storm";

export default function VoxelLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.parentElement?.parentElement;
    const html = document.documentElement;
    if (!canvas || !root || !html.classList.contains("motion-ok")) return;
    let storm: Storm | null = null;
    let gone = false;
    const fail = () => {
      html.classList.remove("voxels-on");
      html.classList.add("voxels-off");
    };
    const begin = () => {
      if (gone) return;
      import("./storm")
        .then(({ startStorm }) => {
          if (gone || !html.classList.contains("motion-ok")) return;
          storm = startStorm({ canvas, root, onReady: () => html.classList.add("voxels-on"), onFail: fail });
          if (!storm) fail();
        })
        // Not loaded, or it threw while starting (a shader the driver refuses): the still pictures.
        .catch(() => {
          if (!gone) fail();
        });
    };
    const later = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(begin, { timeout: 2000 });
      else window.setTimeout(begin, 400);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => {
      if (!reduce.matches) return;
      storm?.stop();
      storm = null;
      fail();
    };
    reduce.addEventListener?.("change", still);
    return () => {
      gone = true;
      window.removeEventListener("load", later);
      reduce.removeEventListener?.("change", still);
      storm?.stop();
      html.classList.remove("voxels-on", "voxels-off");
    };
  }, []);

  return (
    <div className="storm no-print" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
