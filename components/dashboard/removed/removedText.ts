/**
 * components/dashboard/removed/removedText.ts
 *
 * What is said before and after a client, listing or valuation is removed,
 * the same on every page. It promises 30 days only where a copy is kept.
 */

import { KEEP_DAYS } from "../../../lib/removedRecords";
import type { Removal } from "../agency/AgencyProvider";

/** In the question that comes first. */
export const beforeRemoval = (isSample: boolean): string => (isSample ? "This is sample data. It is back when you reload the page." : `You can bring this back for ${KEEP_DAYS} days.`);

/** Asked again with this, when the browser is too full to keep a copy. */
export const NO_ROOM_TEXT = "This browser has no room for a copy, so this cannot be undone.";

/** In the line that says it is done. `what` begins the sentence, as "The listing", and `pronoun` stands for it after that. */
export function afterRemoval(what: string, removal: Exclude<Removal, "refused" | "noRoom">, pronoun: "it" | "them" = "it"): string {
  if (removal === "sample") return `${what} was removed.`;
  if (removal === "gone") return `${what} was removed. This browser could not keep a copy, so this cannot be undone.`;
  if (removal === "unsaved") return `${what} was removed. This had not been saved to your agency yet, so it cannot be brought back.`;
  return `${what} was removed. You can bring ${pronoun} back for ${KEEP_DAYS} days under Recently deleted.`;
}
