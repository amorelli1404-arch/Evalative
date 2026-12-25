/**
 * lib/profile.ts
 *
 * Who the workspace belongs to and what they want from it: their full name,
 * where they are, what they own, their objectives and which home comes
 * first. Everything is optional and typed in by the user. Kept in this
 * browser, one record per account.
 *
 * Stored data is external data: every field is checked on the way in and an
 * unusable one falls back to empty.
 */

import { PROPERTY_TYPE_OPTIONS } from "./propertyFacts";
import { DEFAULT_LAYOUT, type HomeLayout, type HomeWidgetKey, type WorkspaceRole } from "./workspacePrefs";

export const OBJECTIVES = {
  value: { label: "Understand my property's value", short: "Know my value" },
  improve: { label: "Improve my property", short: "Improve my home" },
  buy: { label: "Buy a property", short: "Buy" },
  sell: { label: "Sell a property", short: "Sell" },
  rent: { label: "Generate rental income", short: "Earn rent" },
  manage: { label: "Manage multiple properties", short: "Manage several" },
} as const;
export type Objective = keyof typeof OBJECTIVES;
export const OBJECTIVE_KEYS = Object.keys(OBJECTIVES) as Objective[];

export const OWNERSHIP = {
  own: "I own a property",
  looking: "I am looking to buy",
  both: "I own and I am looking",
} as const;
export type Ownership = keyof typeof OWNERSHIP;

export type PropertyTypeOption = (typeof PROPERTY_TYPE_OPTIONS)[number];

/** The home comes first: an address already shows what the workspace does. */
export const ONBOARDING_STEPS = ["property", "finances", "name", "objective", "workspace", "overview"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export const FIRST_STEP: OnboardingStep = ONBOARDING_STEPS[0];
export type OnboardingStatus = "new" | "started" | "done" | "dismissed";

export interface WorkspaceProfile {
  /** Null until the user types one; the name on the account is used meanwhile. */
  preferredName: string | null;
  location: string | null;
  ownership: Ownership | null;
  propertyType: PropertyTypeOption | null;
  /** In the order chosen; the first leads the dashboard. */
  objectives: Objective[];
  /** The home shown first. May name one since removed. */
  primaryPropertyId: string | null;
  onboarding: { status: OnboardingStatus; step: OnboardingStep };
}

export const EMPTY_PROFILE: WorkspaceProfile = {
  preferredName: null,
  location: null,
  ownership: null,
  propertyType: null,
  objectives: [],
  primaryPropertyId: null,
  onboarding: { status: "new", step: FIRST_STEP },
};

export const MAX_PREFERRED_NAME = 80;
export const MAX_PROFILE_LOCATION = 80;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(value: unknown, options: readonly T[]): T | null => (typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : null);

/** Single spaces, trimmed and cut to length; null when nothing is left. */
export function tidyText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/\s+/g, " ").trim().slice(0, max).trim() || null;
}

export function parseProfile(raw: string | null): WorkspaceProfile {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? "null");
  } catch {
    return EMPTY_PROFILE;
  }
  if (!isRecord(stored)) return EMPTY_PROFILE;
  const onboarding = isRecord(stored.onboarding) ? stored.onboarding : {};
  const objectives = Array.isArray(stored.objectives) ? stored.objectives.map((item) => oneOf(item, OBJECTIVE_KEYS)).filter((item): item is Objective => item !== null) : [];
  return {
    preferredName: tidyText(stored.preferredName, MAX_PREFERRED_NAME),
    location: tidyText(stored.location, MAX_PROFILE_LOCATION),
    ownership: oneOf(stored.ownership, Object.keys(OWNERSHIP) as Ownership[]),
    propertyType: oneOf(stored.propertyType, PROPERTY_TYPE_OPTIONS),
    objectives: objectives.filter((item, index) => objectives.indexOf(item) === index),
    primaryPropertyId: tidyText(stored.primaryPropertyId, 200),
    onboarding: {
      status: oneOf<OnboardingStatus>(onboarding.status, ["new", "started", "done", "dismissed"]) ?? "new",
      step: oneOf(onboarding.step, ONBOARDING_STEPS) ?? FIRST_STEP,
    },
  };
}

/** First and last name, as far as one can tell from outside. */
export const isFullName = (name: string | null): boolean => name !== null && name.includes(" ");

/**
 * The person's full name. A full name they typed comes first, then the full
 * name on the account, then whichever single name is known. Null when there
 * is none: the page then does without.
 */
export function displayName(profile: WorkspaceProfile, accountName: string | null | undefined): string | null {
  const account = tidyText(accountName, MAX_PREFERRED_NAME);
  if (isFullName(profile.preferredName)) return profile.preferredName;
  return isFullName(account) ? account : profile.preferredName ?? account;
}

/** "Good morning" from 5 to 12, "Good afternoon" to 18, "Good evening" otherwise. */
export function greeting(hour: number): string {
  const part = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening";
  return `Good ${part}`;
}

export function workspaceTitle(name: string | null): string {
  return name ? `${name}\u2019s Property Intelligence` : "Your Property Intelligence";
}

/** The sections each objective puts first. */
const LEADING: Record<Objective, readonly HomeWidgetKey[]> = {
  value: ["properties", "updates", "market"],
  improve: ["renovation", "properties", "updates"],
  buy: ["properties", "opportunities", "decisions", "market"],
  sell: ["properties", "market", "decisions", "updates"],
  rent: ["properties", "opportunities", "decisions", "portfolio"],
  manage: ["portfolio", "properties", "attention", "opportunities"],
};

/** The role's default layout with what the objectives need moved to the front and shown. */
export function layoutForObjectives(objectives: readonly Objective[], role: WorkspaceRole): HomeLayout {
  const base = DEFAULT_LAYOUT[role];
  const wanted = objectives.flatMap((objective) => LEADING[objective]);
  const first = wanted.filter((key, index) => wanted.indexOf(key) === index);
  if (first.length === 0) return base;
  return { order: [...first, ...base.order.filter((key) => !first.includes(key))], hidden: base.hidden.filter((key) => !first.includes(key)) };
}

/** The chosen home first, every other in the order given. */
export function primaryFirst<T extends { id: string }>(records: readonly T[], primaryId: string | null): T[] {
  const primary = records.find((record) => record.id === primaryId);
  return primary ? [primary, ...records.filter((record) => record !== primary)] : [...records];
}
