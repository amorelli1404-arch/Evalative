"use client";

/**
 * components/dashboard/projects/useRenovationProjects.ts
 *
 * One home's renovation projects, read after mount and saved with every
 * change (lib/renovationProjects). Mount it under a key of the home's id:
 * it then only ever knows that home, so a change can never be written into
 * another one opened since.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { withMemoryFallback } from "../../../lib/ownDraft";
import { renovationProjectsKey } from "../../../lib/personalSlots";
import { deletePhoto } from "../../../lib/photoStore";
import { projectPhotoId, readProjects, writeProjects, type RenovationProject, type StoredProjects } from "../../../lib/renovationProjects";
import { factStore } from "../usePropertyFacts";

/** What the browser refuses to keep is held here until the page closes. */
const projectStore = withMemoryFallback(factStore);

/** False when what is shown is only held until the page closes. */
function isKept(propertyId: string): boolean {
  try {
    const key = renovationProjectsKey(propertyId);
    return factStore.getItem(key) === projectStore.getItem(key);
  } catch {
    return false;
  }
}

/** Saves, and says whether the browser itself now holds it. */
function save(propertyId: string, projects: readonly RenovationProject[]): boolean {
  writeProjects(projectStore, propertyId, projects);
  return isKept(propertyId);
}

/** Removes both photos of a project. False when the browser refused. */
export async function deleteProjectPhotos(propertyId: string, projectId: string): Promise<boolean> {
  try {
    await Promise.all([deletePhoto(projectPhotoId(propertyId, projectId, "before")), deletePhoto(projectPhotoId(propertyId, projectId, "after"))]);
    return true;
  } catch {
    return false;
  }
}

let fallbackCount = 0;

/** An id for a project or one of its entries. */
export function newId(): string {
  // randomUUID exists only on secure pages.
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  fallbackCount += 1;
  return `${Date.now().toString(36)}-${fallbackCount}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface RenovationProjectsState {
  projects: RenovationProject[];
  isLoaded: boolean;
  problem: StoredProjects["problem"];
  /** Whether the last change was kept: null before the first one. */
  saveState: "saved" | "refused" | null;
  update: (change: (current: RenovationProject[]) => RenovationProject[]) => void;
  /** Whether a project is still here, for work that finishes later. */
  hasProject: (projectId: string) => boolean;
}

const NO_PROJECTS: RenovationProject[] = [];

export function useRenovationProjects(propertyId: string): RenovationProjectsState {
  const [stored, setStored] = useState<StoredProjects | null>(null);
  const [saveState, setSaveState] = useState<RenovationProjectsState["saveState"]>(null);
  const latest = useRef<RenovationProject[] | null>(null);

  useEffect(() => {
    const load = () => {
      const read = readProjects(projectStore, propertyId);
      latest.current = read.projects;
      setStored(read);
      setSaveState(read.problem === null && !isKept(propertyId) ? "refused" : null);
    };
    // Another tab changed this home's projects, or cleared everything.
    const onStorage = (event: StorageEvent) => {
      if (event.key === renovationProjectsKey(propertyId) || event.key === null) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [propertyId]);

  const update = useCallback((change: (current: RenovationProject[]) => RenovationProject[]) => {
    if (latest.current === null) return;
    const next = change(latest.current);
    latest.current = next;
    setStored((current) => ({ projects: next, problem: current?.problem ?? null }));
    setSaveState(save(propertyId, next) ? "saved" : "refused");
  }, [propertyId]);

  const hasProject = useCallback((projectId: string) => latest.current?.some((project) => project.id === projectId) ?? false, []);

  return { projects: stored?.projects ?? NO_PROJECTS, isLoaded: stored !== null, problem: stored?.problem ?? null, saveState, update, hasProject };
}
