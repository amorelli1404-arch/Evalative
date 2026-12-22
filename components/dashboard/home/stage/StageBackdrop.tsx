"use client";

/**
 * components/dashboard/home/stage/StageBackdrop.tsx
 *
 * The photograph behind the whole first screen, under the sidebar and the
 * top bar too. It is drawn into a slot of the frame (STAGE_SLOT_ID in
 * PremiumDashboard), because the view it belongs to is only a column of it.
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export const STAGE_SLOT_ID = "workspace-stage-slot";
const SCROLLED_PAST = 8;
const STAND_IN = { src: "/workspace/lake-house.webp", width: 2200, height: 1100 } as const;

interface Layer {
  id: number;
  src: string;
  isOwn: boolean;
}

/** The photo on show over the one before it, so a new one fades in over the old instead of over nothing. */
function useLayers(photoUrl: string | null, isRead: boolean): readonly Layer[] {
  const [layers, setLayers] = useState<readonly Layer[]>([]);
  useEffect(() => {
    // Until the browser has answered, whatever is there stays.
    if (!isRead) return;
    const src = photoUrl ?? STAND_IN.src;
    setLayers((current) => {
      const top = current[current.length - 1];
      return top?.src === src ? current : [...current.slice(-1), { id: (top?.id ?? 0) + 1, src, isOwn: photoUrl !== null }];
    });
  }, [photoUrl, isRead]);
  return layers;
}

/** `photoUrl` is the user's own photo; without one an illustrative house stands in, and the page says so. */
export default function StageBackdrop({ photoUrl, isRead }: { photoUrl: string | null; isRead: boolean }) {
  const layers = useLayers(photoUrl, isRead);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(STAGE_SLOT_ID)), []);
  // At the top the bar floats on the photo; once the page moves it carries the canvas, so nothing shows around it.
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const read = () => setIsScrolled(window.scrollY > SCROLLED_PAST);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  if (!slot) return null;
  return createPortal(
    <div className="ws-backdrop" data-scrolled={isScrolled} data-own={layers[layers.length - 1]?.isOwn ?? false} aria-hidden="true">
      {layers.map((layer) => (
        // eslint-disable-next-line @next/next/no-img-element -- a file in this browser, or one local photo
        <img key={layer.id} src={layer.src} alt="" width={STAND_IN.width} height={STAND_IN.height} className="ws-backdrop-photo" />
      ))}
      <span className="ws-backdrop-scrim" />
    </div>,
    slot,
  );
}
