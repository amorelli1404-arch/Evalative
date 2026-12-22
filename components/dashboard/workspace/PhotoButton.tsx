"use client";

import { useEffect, useId, useRef, useState } from "react";
import { COLORS, TYPE, alpha } from "../theme";
import { Icon } from "./icons";
import type { PropertyPhoto } from "./usePropertyPhoto";

/** Adds, replaces or removes the user's photo of a property. The file stays in this browser. */
export default function PhotoButton({ photo, title }: { photo: PropertyPhoto; title: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const problemId = useId();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isRemoved, setIsRemoved] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const hasPhoto = photo.url !== null;

  // While busy the buttons only ignore clicks: disabling one would drop the keyboard's place.
  // The Remove button goes with the photo, so the keyboard moves to the one that stays.
  useEffect(() => {
    if (isRemoved && !isBusy) addRef.current?.focus();
  }, [isRemoved, isBusy]);

  const run = async (task: () => Promise<string | null>, isRemoval = false) => {
    setIsBusy(true);
    setIsRemoved(false);
    const wrong = await task();
    setProblem(wrong);
    setIsRemoved(isRemoval && wrong === null);
    setIsBusy(false);
  };

  const chip = { ...TYPE.caption, color: COLORS.ink, backgroundColor: alpha(COLORS.canvas, 0.78), borderRadius: "var(--ws-radius)" };
  return (
    <div className="no-print flex flex-col items-end gap-1.5">
      <div className="flex gap-1.5">
        {hasPhoto && (
          <button type="button" aria-disabled={isBusy} onClick={() => { if (!isBusy) void run(photo.remove, true); }} className="ws-photo-button px-2.5 h-10" style={chip}>
            Remove<span className="sr-only"> the photo of {title}</span>
          </button>
        )}
        <button ref={addRef} type="button" aria-disabled={isBusy} aria-describedby={problem ? problemId : undefined} title="Kept in this browser, never uploaded" onClick={() => { if (!isBusy) inputRef.current?.click(); }} className="ws-photo-button inline-flex items-center gap-1.5 px-2.5 h-10" style={chip}>
          <Icon name="camera" size={15} />
          {isBusy ? "Saving…" : hasPhoto ? "Replace" : "Add photo"}
          <span className="sr-only"> of {title}</span>
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void run(() => photo.save(file));
        }}
      />
      <p role="status" className="sr-only">{isRemoved ? "Photo removed." : ""}</p>
      {problem && <p id={problemId} role="alert" className="px-2.5 py-1.5 max-w-[240px]" style={{ ...chip, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}
