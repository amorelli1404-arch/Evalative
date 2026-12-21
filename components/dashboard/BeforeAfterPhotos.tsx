"use client";

/**
 * components/dashboard/BeforeAfterPhotos.tsx
 *
 * Compare two of the user's own photos of a room, before and after, with a
 * slider. Photos stay in this browser tab as object URLs: nothing is
 * uploaded, stored or analysed, and nothing is generated. When the tab
 * closes they are gone.
 */

import { useEffect, useId, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import { COLORS, TYPE } from "./theme";
import { Eyebrow, SectionHeader, TextAction } from "./ui";

type Side = "before" | "after";
interface Photo {
  url: string;
  name: string;
}

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_BYTES = 25 * 1024 * 1024;
const STEP = 2;

function PhotoSlot({ side, photo, onPick, onClear }: { side: Side; photo: Photo | null; onPick: (file: File) => void; onClear: () => void }) {
  const inputId = useId();
  const label = side === "before" ? "Before" : "After";
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onPick(file);
    event.target.value = "";
  };
  return (
    <div className="flex flex-col gap-2">
      <span style={{ ...TYPE.fieldLabel, color: COLORS.inkFaint }}>{label}</span>
      <label
        htmlFor={inputId}
        className="ws-card relative flex items-center justify-center overflow-hidden cursor-pointer"
        style={{ aspectRatio: "4 / 3", border: `1px dashed ${photo ? COLORS.hairline : COLORS.lineStrong}`, borderRadius: 4, backgroundColor: COLORS.canvas }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable remote image
          <img src={photo.url} alt={`${label}: ${photo.name}`} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 px-4 text-center" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-9 8" />
            </svg>
            Choose a {side} photo
          </span>
        )}
        <input id={inputId} type="file" accept={ACCEPT} onChange={onChange} className="sr-only" />
      </label>
      {photo && (
        <span className="flex items-center justify-between gap-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          <span className="truncate">{photo.name}</span>
          <TextAction onClick={onClear}>Remove</TextAction>
        </span>
      )}
    </div>
  );
}

/** The two photos stacked; dragging (or the arrow keys) moves the divide. */
function Comparison({ before, after }: { before: Photo; after: Photo }) {
  const [split, setSplit] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const moveTo = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setSplit(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    isDragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = event.key === "ArrowLeft" ? split - STEP : event.key === "ArrowRight" ? split + STEP : event.key === "Home" ? 0 : event.key === "End" ? 100 : null;
    if (next === null) return;
    event.preventDefault();
    setSplit(Math.min(100, Math.max(0, next)));
  };

  return (
    <div
      ref={frameRef}
      className="relative w-full overflow-hidden select-none touch-none"
      style={{ aspectRatio: "16 / 10", borderRadius: 4, border: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.canvas, cursor: "ew-resize" }}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => { if (isDragging.current) moveTo(event.clientX); }}
      onPointerUp={() => { isDragging.current = false; }}
      onPointerCancel={() => { isDragging.current = false; }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
      <img src={after.url} alt={`After: ${after.name}`} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
        <img src={before.url} alt={`Before: ${before.name}`} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      </div>
      <span className="absolute top-3 left-3 px-2 py-1" style={{ ...TYPE.fieldLabel, fontSize: "10px", color: COLORS.ink, backgroundColor: "rgba(10,14,20,0.75)", borderRadius: 2 }}>Before</span>
      <span className="absolute top-3 right-3 px-2 py-1" style={{ ...TYPE.fieldLabel, fontSize: "10px", color: COLORS.ink, backgroundColor: "rgba(10,14,20,0.75)", borderRadius: 2 }}>After</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Divide between the before and after photos"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        aria-valuetext={`${Math.round(split)}% before`}
        onKeyDown={onKeyDown}
        className="absolute top-0 bottom-0 flex items-center justify-center"
        style={{ left: `${split}%`, width: 0 }}
      >
        <span aria-hidden="true" className="absolute top-0 bottom-0" style={{ width: 2, marginLeft: -1, backgroundColor: COLORS.ink, boxShadow: "0 0 0 1px rgba(10,14,20,0.4)" }} />
        <span aria-hidden="true" className="relative flex shrink-0 items-center justify-center" style={{ flex: "none", width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.ink, color: COLORS.canvas, boxShadow: "0 4px 14px rgba(0,0,0,0.45)" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg>
        </span>
      </div>
    </div>
  );
}

export default function BeforeAfterPhotos() {
  const [photos, setPhotos] = useState<Record<Side, Photo | null>>({ before: null, after: null });
  const [error, setError] = useState<string | null>(null);
  const live = useRef(photos);
  live.current = photos;

  // Free the object URLs when the view closes.
  useEffect(() => () => {
    for (const photo of Object.values(live.current)) if (photo) URL.revokeObjectURL(photo.url);
  }, []);

  const set = (side: Side, photo: Photo | null) =>
    setPhotos((current) => {
      if (current[side]) URL.revokeObjectURL(current[side]!.url);
      return { ...current, [side]: photo };
    });

  const pick = (side: Side) => (file: File) => {
    if (!file.type.startsWith("image/")) return setError(`${file.name} is not a photo.`);
    if (file.size > MAX_BYTES) return setError(`${file.name} is over 25 MB.`);
    setError(null);
    set(side, { url: URL.createObjectURL(file), name: file.name });
  };

  const both = photos.before && photos.after;

  return (
    <section aria-label="Before and after photos" className="no-print">
      <SectionHeader
        eyebrow="Your photos"
        title="Before and after, side by side"
        description="Add a photo of the room as it is and one of the finished work, or a similar room you like, and slide between them."
      />
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
          <PhotoSlot side="before" photo={photos.before} onPick={pick("before")} onClear={() => set("before", null)} />
          <PhotoSlot side="after" photo={photos.after} onPick={pick("after")} onClear={() => set("after", null)} />
        </div>
        <div className="lg:col-span-8">
          {both ? (
            <Comparison before={photos.before!} after={photos.after!} />
          ) : (
            <div className="flex flex-col items-center justify-center text-center px-6" style={{ aspectRatio: "16 / 10", border: `1px solid ${COLORS.hairline}`, borderRadius: 4, backgroundColor: COLORS.paper }}>
              <Eyebrow>Comparison</Eyebrow>
              <p className="max-w-sm" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
                {photos.before || photos.after ? "Add the other photo to compare them." : "Add both photos to compare them here."}
              </p>
            </div>
          )}
          {error && <p role="alert" className="mt-2" style={{ ...TYPE.caption, color: COLORS.clay }}>{error}</p>}
          <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>
            Your photos stay in this browser tab. Nothing is uploaded, kept or analysed, and no image is generated; closing the tab clears them.
          </p>
        </div>
      </div>
    </section>
  );
}
