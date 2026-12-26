"use client";

/**
 * components/dashboard/home/stage/StageBackdrop.tsx
 *
 * The photograph behind the home's name: the first row of the stage, fading
 * into the page on the side the name stands on (.ws-backdrop).
 */

import { useEffect, useState } from "react";
import { EXAMPLE_PHOTO } from "../../examplePhoto";

interface Layer {
  id: number;
  src: string;
}

/** The photo on show over the one before it, so a new one fades in over the old instead of over nothing. */
function useLayers(photoUrl: string | null, isRead: boolean): readonly Layer[] {
  const [layers, setLayers] = useState<readonly Layer[]>([]);
  useEffect(() => {
    // Until the browser has answered, whatever is there stays.
    if (!isRead) return;
    const src = photoUrl ?? EXAMPLE_PHOTO.src;
    setLayers((current) => {
      const top = current[current.length - 1];
      return top?.src === src ? current : [...current.slice(-1), { id: (top?.id ?? 0) + 1, src }];
    });
  }, [photoUrl, isRead]);
  return layers;
}

/** `photoUrl` is the user's own photo; without one an illustrative house stands in, and the page says so. */
export default function StageBackdrop({ photoUrl, isRead }: { photoUrl: string | null; isRead: boolean }) {
  const layers = useLayers(photoUrl, isRead);
  return (
    <div className="ws-backdrop no-print" aria-hidden="true">
      {layers.map((layer) => (
        // eslint-disable-next-line @next/next/no-img-element -- a file in this browser, or one local photo
        <img key={layer.id} src={layer.src} alt="" width={EXAMPLE_PHOTO.width} height={EXAMPLE_PHOTO.height} className="ws-backdrop-photo" />
      ))}
      <span className="ws-backdrop-scrim" />
    </div>
  );
}
