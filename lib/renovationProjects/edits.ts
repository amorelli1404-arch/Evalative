/**
 * lib/renovationProjects/edits.ts
 *
 * Changes to a list of projects. Each returns a new list and leaves the one
 * it was given alone; a change that would pass a limit returns it as it is.
 */

import { PROJECT_LIMITS, type LineItem, type ProjectStep, type Quote, type RenovationProject } from "./types";

export type ProjectChange = Partial<Omit<RenovationProject, "id" | "createdAt" | "updatedAt">>;

/** What a new project begins with. Only a name is needed. */
export interface ProjectStart extends ProjectChange {
  name: string;
}

export interface Stamp {
  id: string;
  now: Date;
}

export function createProject(start: ProjectStart, { id, now }: Stamp): RenovationProject {
  const madeAt = now.toISOString();
  return {
    room: "other",
    type: null,
    status: "planning",
    style: "",
    materials: "",
    budget: null,
    items: [],
    quotes: [],
    steps: [],
    notes: "",
    ownUplift: null,
    origin: null,
    ...start,
    name: start.name.trim().slice(0, PROJECT_LIMITS.name) || "Untitled project",
    id,
    createdAt: madeAt,
    updatedAt: madeAt,
  };
}

export const canAddProject = (projects: readonly RenovationProject[]): boolean => projects.length < PROJECT_LIMITS.projects;

export function addProject(projects: readonly RenovationProject[], project: RenovationProject): RenovationProject[] {
  return canAddProject(projects) ? [...projects, project] : [...projects];
}

export function changeProject(projects: readonly RenovationProject[], id: string, change: ProjectChange, now: Date): RenovationProject[] {
  return projects.map((project) => (project.id === id ? { ...project, ...change, updatedAt: now.toISOString() } : project));
}

export const removeProject = (projects: readonly RenovationProject[], id: string): RenovationProject[] => projects.filter((project) => project.id !== id);

export const emptyItem = (id: string): LineItem => ({ id, label: "", estimated: null, actual: null });
export const emptyQuote = (id: string): Quote => ({ id, contractor: "", amount: null, quotedOn: null, validUntil: null, includes: "", excludes: "" });
export const emptyStep = (id: string): ProjectStep => ({ id, label: "", start: null, end: null, isDone: false });

/** The list with one entry changed. */
export function patchEntry<T extends { id: string }>(entries: readonly T[], id: string, change: Partial<Omit<T, "id">>): T[] {
  return entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry));
}

export const withoutEntry = <T extends { id: string }>(entries: readonly T[], id: string): T[] => entries.filter((entry) => entry.id !== id);

export const isKitchenProject = (project: Pick<RenovationProject, "room" | "type">): boolean =>
  project.room === "kitchen" || project.type === "kitchen_minor" || project.type === "kitchen_major";
