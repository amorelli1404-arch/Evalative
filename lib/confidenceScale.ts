/**
 * lib/confidenceScale.ts
 *
 * One reading of a confidence score. The backend stores AVM and rent
 * estimate confidence as a fraction from 0 to 1 (models/evaluation_schema.py
 * constrains current_avm_confidence to ge=0, le=1). Parts of the UI printed
 * that fraction as if it were already a percentage. These helpers give
 * both forms from one place so the two can no longer disagree.
 *
 * Used by the live path (useValuationEvidence) and by the demo builders.
 */

const FRACTION_MAX = 1;
const PERCENT_MAX = 100;

/**
 * Normalises a confidence value to a 0-1 fraction. A value above 1 can only
 * be a percentage (the backend never sends one, but an older payload or a
 * different provider scale might), so it is divided by 100 instead of being
 * shown as "8200%". Null, NaN and infinite values stay null.
 */
export function toConfidenceFraction(raw: number | null | undefined): number | null {
  if (raw === null || raw === undefined || !Number.isFinite(raw)) return null;
  if (raw <= 0) return 0;
  const fraction = raw > FRACTION_MAX ? raw / PERCENT_MAX : raw;
  return Math.min(FRACTION_MAX, fraction);
}

/** The same confidence as a whole-number percentage (0-100), ready to print. */
export function toConfidencePercent(raw: number | null | undefined): number | null {
  const fraction = toConfidenceFraction(raw);
  return fraction === null ? null : Math.round(fraction * PERCENT_MAX);
}
