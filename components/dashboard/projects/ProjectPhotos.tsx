"use client";

/**
 * components/dashboard/projects/ProjectPhotos.tsx
 *
 * One before and one after photo of a project, the user's own, kept in this
 * browser (lib/photoStore.ts) and shown beside each other. They are a
 * record of the work and are never used for a figure.
 */

import { useId, useRef, useState, type ChangeEvent } from "react";
import { projectPhotoId } from "../../../lib/renovationProjects";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { usePropertyPhoto } from "../workspace/usePropertyPhoto";
import { Note, RemoveAction } from "./fields";
import { deleteProjectPhotos } from "./useRenovationProjects";

const ACCEPT = "image/jpeg,image/png,image/webp";
type Side = "before" | "after";
const SIDE: Record<Side, { label: string; prompt: string }> = {
  before: { label: "Before", prompt: "Choose a photo from before the work" },
  after: { label: "After", prompt: "Choose a photo of the finished work" },
};

interface PhotoSlotProps {
  propertyId: string;
  projectId: string;
  projectName: string;
  side: Side;
  hasProject: (projectId: string) => boolean;
}

function PhotoSlot({ propertyId, projectId, projectName, side, hasProject }: PhotoSlotProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { url, save, remove } = usePropertyPhoto(projectPhotoId(propertyId, projectId, side));
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { label, prompt } = SIDE[side];

  // The field stays enabled while a photo is saved, so the keyboard keeps its place.
  const run = async (task: () => Promise<string | null>, done: string) => {
    if (isBusy) return;
    setIsBusy(true);
    setStatus("");
    const refused = await task();
    // The project can be deleted while a large photo is still being made ready.
    if (!hasProject(projectId)) await deleteProjectPhotos(propertyId, projectId);
    setIsBusy(false);
    setProblem(refused);
    setStatus(refused === null ? done : "");
  };
  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void run(() => save(file), `${label} photo kept in this browser.`);
  };
  const onRemove = () => {
    inputRef.current?.focus();
    void run(remove, `${label} photo removed.`);
  };

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <span style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</span>
      <label
        htmlFor={inputId}
        className={`ws-card relative flex items-center justify-center overflow-hidden cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 min-[430px]:aspect-[4/3] ${url ? "aspect-[4/3]" : "aspect-[3/1]"}`}
        style={{ borderRadius: "var(--ws-radius)", border: `1px ${url ? "solid" : "dashed"} ${COLORS.lineStrong}`, backgroundColor: COLORS.canvas, outlineColor: COLORS.accent }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable remote image
          <img key={url} src={url} alt={`${projectName}, ${side} the work`} className="ws-fade absolute inset-0 w-full h-full object-cover" />
        ) : (
          <span className="px-4 text-center" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{isBusy ? "Saving…" : prompt}</span>
        )}
        <input ref={inputRef} id={inputId} type="file" accept={ACCEPT} aria-label={`${url ? "Replace" : "Choose"} the ${side} photo`} onChange={onPick} className="sr-only" />
      </label>
      {url && (
        <div className="flex flex-col">
          <Note>Select the photo to replace it.</Note>
          <RemoveAction what={`the ${side} photo`} onRemove={onRemove} />
        </div>
      )}
      {problem && <p role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
      <p role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{status}</p>
    </div>
  );
}

export default function ProjectPhotos(slot: Omit<PhotoSlotProps, "side">) {
  return (
    <Card className="no-print" title="Before and after" titleId="project-photos" description="Your own photos, kept in this browser and never uploaded. They are a record of the work, not evidence of what the home would sell for.">
      <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-4 items-start">
        <PhotoSlot {...slot} side="before" />
        <PhotoSlot {...slot} side="after" />
      </div>
    </Card>
  );
}
