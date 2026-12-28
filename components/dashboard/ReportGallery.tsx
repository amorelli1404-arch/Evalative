"use client";

/**
 * components/dashboard/ReportGallery.tsx
 *
 * The photos printed with a property's report: add, caption and remove. The
 * files stay in this browser (workspace/usePropertyGallery.ts).
 */

import { useRef, useState } from "react";
import { MAX_GALLERY_PHOTOS } from "../../lib/photoStore";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, SourceNote } from "./ui";
import { Icon } from "./workspace/icons";
import type { PropertyGallery, ShownGalleryPhoto } from "./workspace/usePropertyGallery";

const CAPTION_MAX_LENGTH = 140;
const ACTION = { fontFamily: FONT_FAMILY.body, color: COLORS.ink } as const;

interface GalleryItemProps {
  photo: ShownGalleryPhoto;
  number: number;
  onCaption: (caption: string) => void;
  onRemove: () => void;
}

function GalleryItem({ photo, number, onCaption, onRemove }: GalleryItemProps) {
  // Stored when the field is left: every save rewrites the photos too.
  const [caption, setCaption] = useState(photo.caption);
  return (
    <li className="flex gap-3 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser */}
      <img src={photo.url} alt={photo.caption || `Photo ${number}`} width={96} height={72} className="shrink-0 object-cover" style={{ width: 96, height: 72, borderRadius: "var(--ws-radius)" }} />
      <div className="min-w-0 flex-1">
        <label className="block">
          <span className="block mb-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Caption for photo {number} (optional)</span>
          <input
            type="text"
            value={caption}
            maxLength={CAPTION_MAX_LENGTH}
            onChange={(event) => setCaption(event.target.value)}
            onBlur={() => caption !== photo.caption && onCaption(caption)}
            className="ws-input w-full px-3 h-11 text-sm border"
            style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
          />
        </label>
        <button type="button" onClick={onRemove} className="ws-link min-h-[40px] text-[14px]" style={ACTION}>
          Remove<span className="sr-only"> photo {number}</span>
        </button>
      </div>
    </li>
  );
}

export default function ReportGallery({ gallery }: { gallery: PropertyGallery }) {
  const { photos, isReady } = gallery;
  const inputRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const isFull = photos.length >= MAX_GALLERY_PHOTOS;

  const handleFiles = async (files: File[]) => {
    setIsAdding(true);
    setStatus("");
    setProblem(null);
    const result = await gallery.add(files);
    setIsAdding(false);
    setProblem(result.problem);
    if (result.added > 0) setStatus(result.added === 1 ? "1 photo added." : `${result.added} photos added.`);
  };

  const run = async (task: Promise<string | null>, done: string): Promise<boolean> => {
    setStatus("");
    const refusal = await task;
    setProblem(refusal);
    if (refusal === null) setStatus(done);
    return refusal === null;
  };

  const handleRemove = async (id: string, number: number) => {
    // The button that was pressed goes with the photo, so the keyboard's place moves to the one that stays.
    if (await run(gallery.remove(id), `Photo ${number} removed.`)) addRef.current?.focus();
  };

  return (
    <div>
      {photos.length > 0 && (
        <ul className="mb-3" aria-label="Photos in the report" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {photos.map((photo, index) => (
            <GalleryItem
              key={photo.id}
              photo={photo}
              number={index + 1}
              onCaption={(caption) => void run(gallery.setCaption(photo.id, caption), `Caption for photo ${index + 1} saved.`)}
              onRemove={() => void handleRemove(photo.id, index + 1)}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          ref={addRef}
          type="button"
          // Not `disabled`: it takes the focus after a removal and while photos are being saved.
          aria-disabled={isAdding || isFull || !isReady}
          onClick={() => { if (!isAdding && !isFull && isReady) inputRef.current?.click(); }}
          className="ws-link inline-flex items-center gap-1.5 min-h-[40px] text-sm"
          style={{ ...ACTION, color: isAdding || isFull || !isReady ? COLORS.inkFaint : COLORS.ink }}
        >
          <Icon name="camera" size={15} />
          {isAdding ? "Saving photos…" : "Add photos"}
        </button>
        <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{photos.length} of {MAX_GALLERY_PHOTOS}{isFull ? ". Remove one to add another." : ""}</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) void handleFiles(files);
        }}
      />
      <p role="status" className={status ? "mt-1" : "sr-only"} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{status}</p>
      {problem && <p role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
      <div className="mt-2">
        <SourceNote>Kept in this browser and never uploaded. JPEG, PNG or WebP, up to 20 MB each. They print after the last part of the report.</SourceNote>
      </div>
    </div>
  );
}
