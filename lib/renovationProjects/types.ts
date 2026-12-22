/**
 * lib/renovationProjects/types.ts
 *
 * What a renovation project is made of. Everything is typed in by the user
 * or copied from their own saved estimate or plan, and anything they have
 * not entered is null, never zero.
 */

import type { ProjectType } from "../premiumTypes";

export const PROJECT_STATUS = {
  planning: "Planning",
  quotes: "Getting quotes",
  in_progress: "In progress",
  done: "Done",
} as const;
export type ProjectStatus = keyof typeof PROJECT_STATUS;
export const PROJECT_STATUS_KEYS = Object.keys(PROJECT_STATUS) as ProjectStatus[];

export const ROOMS = {
  kitchen: "Kitchen",
  bathroom: "Bathroom",
  bedroom: "Bedroom",
  living: "Living room",
  dining: "Dining room",
  basement: "Basement",
  attic: "Attic",
  laundry: "Laundry room",
  garage: "Garage",
  exterior: "Exterior",
  yard: "Yard",
  whole_home: "Whole home",
  other: "Other",
} as const;
export type RoomKey = keyof typeof ROOMS;
export const ROOM_KEYS = Object.keys(ROOMS) as RoomKey[];

export interface LineItem {
  id: string;
  label: string;
  estimated: number | null;
  actual: number | null;
}

export interface Quote {
  id: string;
  contractor: string;
  amount: number | null;
  /** Calendar days, YYYY-MM-DD. */
  quotedOn: string | null;
  validUntil: string | null;
  includes: string;
  excludes: string;
}

export interface ProjectStep {
  id: string;
  label: string;
  start: string | null;
  end: string | null;
  isDone: boolean;
}

/** Where a project's starting figures were copied from. */
export interface ProjectOrigin {
  text: string;
  copiedOn: string;
}

export interface RenovationProject {
  id: string;
  name: string;
  room: RoomKey;
  /** The published project type the user says this matches; null when none does. */
  type: ProjectType | null;
  status: ProjectStatus;
  style: string;
  materials: string;
  /** The most the user wants to spend. */
  budget: number | null;
  items: LineItem[];
  quotes: Quote[];
  steps: ProjectStep[];
  notes: string;
  /** The user's own view of what the work adds to the sale price. */
  ownUplift: number | null;
  origin: ProjectOrigin | null;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

export const PROJECT_LIMITS = {
  projects: 12,
  items: 40,
  quotes: 8,
  steps: 30,
  amount: 100_000_000,
  name: 60,
  label: 80,
  shortNote: 300,
  scopeNote: 500,
  notes: 3000,
  origin: 400,
  minYear: 1990,
  maxYear: 2100,
} as const;
