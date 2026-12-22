/**
 * lib/numberDraft.ts
 *
 * The rules behind a number field that can be cleared and retyped. The
 * field keeps the text being typed (the "draft") apart from the number the
 * model holds, and only hands the model a value once the draft is a real
 * number inside the field's limits. So clearing a price field leaves the
 * last good price in the calculations instead of pushing 0 through them.
 */

export interface NumberDraftLimits {
  min: number;
  /** Leave out for no upper limit. */
  max?: number;
}

/** The number a draft spells, or null when it is not (yet) one: "", "-", ".", "1e", "12abc". */
export function readNumberDraft(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function isWithinLimits(value: number, limits: NumberDraftLimits): boolean {
  return value >= limits.min && (limits.max === undefined || value <= limits.max);
}

/**
 * The value to commit while the field is being typed in: the draft's number
 * when it is inside the limits, otherwise null (commit nothing, keep the
 * last good value). A half-typed "5" on its way to "50" is not committed
 * when the minimum is 10.
 */
export function parseNumberDraft(text: string, limits: NumberDraftLimits): number | null {
  const parsed = readNumberDraft(text);
  return parsed !== null && isWithinLimits(parsed, limits) ? parsed : null;
}

/**
 * The value the field settles on when it loses focus: the draft's number
 * pulled inside the limits, or `committed` when the draft is not a number.
 */
export function settleNumberDraft(text: string, limits: NumberDraftLimits, committed: number): number {
  const parsed = readNumberDraft(text);
  if (parsed === null) return committed;
  const raised = Math.max(limits.min, parsed);
  return limits.max === undefined ? raised : Math.min(limits.max, raised);
}

/** The text a field shows for a committed value; empty for anything that is not a number. */
export function formatNumberDraft(value: number): string {
  return Number.isFinite(value) ? String(value) : "";
}

/**
 * Whether the draft already spells `value`, so the text being typed ("1.",
 * "1.0", "01") is left alone instead of being rewritten to "1" mid-keystroke.
 */
export function isDraftOf(text: string, value: number): boolean {
  return readNumberDraft(text) === value;
}

/**
 * The draft to show after the committed value changed. Text that already
 * spells the new value is kept; anything else is replaced by it, so an
 * outside change (a slider, a reset) always shows.
 */
export function syncNumberDraft(text: string, value: number): string {
  return isDraftOf(text, value) ? text : formatNumberDraft(value);
}
