/**
 * lib/addedHome.ts
 *
 * What becomes of the workspace once a home has been looked up by address.
 * A lookup can take up to a minute, and the same address gives back the same home.
 */

export type AfterAdding = "open" | "reload" | "leave";

/**
 * The new home opens by itself, unless it is open already (then only its
 * answers are read again) or the reader went on to another home meanwhile.
 */
export function afterAdding(addedId: string, openWhenAsked: string | null, openNow: string | null): AfterAdding {
  if (openNow === addedId) return "reload";
  return openNow === openWhenAsked ? "open" : "leave";
}

const HOME_KEY_PREFIX = "properties:";
const HOME_ITSELF = "properties:detail";

/**
 * Picks the answers about one home out of everything that was requested: its
 * value, rent, listings and history. They change together when it is updated.
 * The home itself is left out, because it is read again on its own.
 */
export function isAnswerAbout(propertyId: string): (key: unknown) => boolean {
  return (key) => Array.isArray(key) && typeof key[0] === "string" && key[0].startsWith(HOME_KEY_PREFIX) && key[0] !== HOME_ITSELF && key[1] === propertyId;
}
