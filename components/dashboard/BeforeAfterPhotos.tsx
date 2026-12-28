"use client";

/**
 * components/dashboard/BeforeAfterPhotos.tsx
 *
 * Compare two of the user's own photos of a room, before and after, with a
 * slider. For a property the user has saved, each photo is kept in this browser
 * (lib/photoStore.ts); on the sample property both last only while the view
 * is open. Nothing is uploaded or analyzed, and nothing is generated.
 *
 * The second picture may be finished work, an inspiration image or a
 * concept. The user says which, and that is written on the picture.
 */

import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import type { AfterPhotoKind } from "../../lib/kitchenRenovation/planStorage";
import { photoFileProblem, roomPhotoKey, type RoomPhotoSide } from "../../lib/photoStore";
import { Card } from "./cards";
import { COLORS, SHADOW, TYPE, alpha } from "./theme";
import { TextAction } from "./ui";
import { ChoiceGroup, type Choice } from "./kitchen/controls";
import { usePropertyPhoto, type PropertyPhoto } from "./workspace/usePropertyPhoto";

const ACCEPT = "image/jpeg,image/png,image/webp";
const STEP = 2;
const SIDES: readonly RoomPhotoSide[] = ["before", "after"];
const SIDE_LABEL: Record<RoomPhotoSide, string> = { before: "Before", after: "After" };
const KIND_LABEL: Record<AfterPhotoKind, string> = {
  finished: "Finished work",
  inspiration: "Inspiration, not this property",
  concept: "Concept, not a prediction",
};
const KIND_CHOICES: readonly Choice<AfterPhotoKind>[] = [
  { value: "finished", label: "Finished work" }, { value: "inspiration", label: "Inspiration" }, { value: "concept", label: "Concept" },
];

/** A photo for this visit only, with the same controls as one that is kept. */
function useSessionPhoto(): PropertyPhoto {
  const [url, setUrl] = useState<string | null>(null);
  const latest = useRef<string | null>(null);
  const show = useCallback((next: string | null) => {
    if (latest.current) URL.revokeObjectURL(latest.current);
    latest.current = next;
    setUrl(next);
  }, []);
  // Free the picture when the view closes.
  useEffect(() => () => {
    if (latest.current) URL.revokeObjectURL(latest.current);
    latest.current = null;
  }, []);
  const save = useCallback(async (file: File) => {
    const problem = photoFileProblem(file);
    if (problem === null) show(URL.createObjectURL(file));
    return problem;
  }, [show]);
  const remove = useCallback(async () => {
    show(null);
    return null;
  }, [show]);
  return { url, save, remove };
}

interface PhotoSlotProps {
  side: RoomPhotoSide;
  url: string | null;
  isBusy: boolean;
  /** Beside the comparison instead of across the card. */
  isCompact: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}

function PhotoSlot({ side, url, isBusy, isCompact, onPick, onClear }: PhotoSlotProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const label = SIDE_LABEL[side];
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onPick(file);
    event.target.value = "";
  };
  const clear = () => {
    // The button goes with the photo: move the keyboard to the field that adds another.
    inputRef.current?.focus();
    onClear();
  };
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <span style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</span>
      <label
        htmlFor={inputId}
        className="ws-card relative flex items-center justify-center overflow-hidden cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2"
        style={{ aspectRatio: isCompact ? "4 / 3" : "16 / 6", minHeight: 132, border: `1px ${url ? "solid" : "dashed"} ${url ? COLORS.hairline : COLORS.lineStrong}`, borderRadius: "var(--ws-radius)", backgroundColor: COLORS.inset, outlineColor: COLORS.accent }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable remote image
          <img key={url} src={url} alt={`${label} photo`} className="ws-fade absolute inset-0 w-full h-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 px-4 text-center" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-9 8" />
            </svg>
            {isBusy ? "Saving…" : side === "before" ? "Choose a photo of the room as it is" : "Choose the second photo"}
          </span>
        )}
        <input ref={inputRef} id={inputId} type="file" accept={ACCEPT} aria-label={`${url ? "Replace" : "Choose"} the ${side} photo`} onChange={onChange} className="sr-only" />
      </label>
      {url && (
        <span className="flex items-center justify-between gap-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          <span>Select the photo to replace it</span>
          <TextAction onClick={clear} disabled={isBusy}>Remove<span className="sr-only"> the {side} photo</span></TextAction>
        </span>
      )}
    </div>
  );
}

const TAG_STYLE = { ...TYPE.fieldLabel, color: COLORS.ink, backgroundColor: alpha(COLORS.canvas, 0.82), borderRadius: 6 } as const;

/** The two photos stacked; dragging (or the arrow keys) moves the divide. */
function Comparison({ before, after, kind }: { before: string; after: string; kind: AfterPhotoKind }) {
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
      className="ws-fade relative w-full overflow-hidden select-none touch-none"
      style={{ aspectRatio: "16 / 10", borderRadius: "var(--ws-radius)", border: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.canvas, cursor: "ew-resize" }}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => { if (isDragging.current) moveTo(event.clientX); }}
      onPointerUp={() => { isDragging.current = false; }}
      onPointerCancel={() => { isDragging.current = false; }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
      <img src={after} alt={`After: ${KIND_LABEL[kind].toLowerCase()}`} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
        <img src={before} alt="Before: the room as it is" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      </div>
      <span className="absolute top-3 left-3 px-2 py-1" style={TAG_STYLE}>Before</span>
      <span className="absolute top-3 right-3 px-2 py-1 max-w-[60%] text-right" style={TAG_STYLE}>{KIND_LABEL[kind]}</span>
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
        <span aria-hidden="true" className="absolute top-0 bottom-0" style={{ width: 2, marginLeft: -1, backgroundColor: COLORS.ink, boxShadow: `0 0 0 1px ${alpha(COLORS.canvas, 0.4)}` }} />
        <span aria-hidden="true" className="relative flex shrink-0 items-center justify-center" style={{ flex: "none", width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.ink, color: COLORS.canvas, boxShadow: SHADOW.popover }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg>
        </span>
      </div>
    </div>
  );
}

interface BeforeAfterPhotosProps {
  /** The open property, synced or kept in this browser; null is the sample, whose photos are not kept. */
  propertyId: string | null;
  /** What the second photo shows; undefined until the user says. */
  kind: AfterPhotoKind | undefined;
  onKind: (kind: AfterPhotoKind | undefined) => void;
  /** Why the kind could not be kept, if the caller could not keep it. */
  kindProblem?: string | null;
}

function PhotoComparison({ photos, isKept, kind, onKind, kindProblem }: Omit<BeforeAfterPhotosProps, "propertyId"> & { photos: Record<RoomPhotoSide, PropertyPhoto>; isKept: boolean }) {
  const [busySide, setBusySide] = useState<RoomPhotoSide | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const run = async (side: RoomPhotoSide, task: () => Promise<string | null>, done: string) => {
    setBusySide(side);
    setStatus("");
    // Another picture may show something else, so the user is asked again.
    if (side === "after" && kind !== undefined) onKind(undefined);
    const refused = await task();
    if (refused !== null && side === "after" && kind !== undefined) onKind(kind);
    setBusySide(null);
    setProblem(refused);
    setStatus(refused === null ? done : "");
  };

  const { before, after } = { before: photos.before.url, after: photos.after.url };
  const prompt = !before && !after
    ? "Add both photos to compare them here."
    : !before || !after
      ? "Add the other photo to compare them."
      : "Say what the second photo shows to compare them.";

  const hasBoth = before !== null && after !== null;
  // Until there is a comparison to show, its place beside the photos would be empty.
  const isComparing = hasBoth && kind !== undefined;

  return (
    <Card
      className="no-print"
      titleId="before-after-title"
      title="Before and after, side by side"
      description="Add a photo of the room as it is, and one of the finished work, an inspiration image or a concept. Then slide between them."
    >
      <div className={isComparing ? "grid lg:grid-cols-12 gap-4 items-start" : ""}>
        <div className={`grid grid-cols-2 gap-4 ${isComparing ? "lg:col-span-3 lg:grid-cols-1" : hasBoth ? "max-w-3xl" : ""}`}>
          {SIDES.map((side) => (
            <PhotoSlot
              key={side}
              side={side}
              url={photos[side].url}
              isBusy={busySide !== null}
              isCompact={hasBoth}
              onPick={(file) => void run(side, () => photos[side].save(file), `${SIDE_LABEL[side]} photo added.`)}
              onClear={() => void run(side, photos[side].remove, `${SIDE_LABEL[side]} photo removed.`)}
            />
          ))}
        </div>
        <div className={isComparing ? "lg:col-span-9 lg:pt-6" : "mt-4"}>
          {after && (
            <div className="mb-3">
              <span className="block mb-2" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>What the second photo shows</span>
              <ChoiceGroup label="What the second photo shows" value={kind ?? null} choices={KIND_CHOICES} onChange={onKind} />
            </div>
          )}
          {isComparing ? (
            <Comparison before={before} after={after} kind={kind} />
          ) : (
            <p style={{ ...TYPE.caption, color: COLORS.ink }}>{prompt}</p>
          )}
          {(problem ?? kindProblem) && <p role="alert" className="mt-2" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem ?? kindProblem}</p>}
          <p role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{status && <span className="block mt-2">{status}</span>}</p>
          <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            {isKept
              ? "Kept in this browser for this property. Nothing is uploaded or analyzed, and no image is generated."
              : "On the sample property, photos last only while this view is open. Open a saved property to keep them. Nothing is uploaded or analyzed, and no image is generated."}
          </p>
        </div>
      </div>
    </Card>
  );
}

function KeptPhotos({ propertyId, ...rest }: BeforeAfterPhotosProps & { propertyId: string }) {
  const before = usePropertyPhoto(roomPhotoKey(propertyId, "before"));
  const after = usePropertyPhoto(roomPhotoKey(propertyId, "after"));
  return <PhotoComparison {...rest} photos={{ before, after }} isKept />;
}

function SessionPhotos(props: Omit<BeforeAfterPhotosProps, "propertyId">) {
  const before = useSessionPhoto();
  const after = useSessionPhoto();
  return <PhotoComparison {...props} photos={{ before, after }} isKept={false} />;
}

export default function BeforeAfterPhotos({ propertyId, ...rest }: BeforeAfterPhotosProps) {
  // The sample never reaches the photo store.
  return propertyId === null ? <SessionPhotos {...rest} /> : <KeptPhotos key={propertyId} propertyId={propertyId} {...rest} />;
}
