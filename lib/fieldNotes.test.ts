import { describe, expect, it } from "vitest";
import type { AssumptionKey } from "./assumptionStorage";
import { FIELD_NOTES, NOTE_MAX_LENGTH, REFINANCE_NOTES, RENOVATION_NOTES } from "./fieldNotes";
import { FIELD_TERMS } from "./fieldTerms";

describe("the line under an input", () => {
  it("fits on one line, unless the question mark beside the name shows it instead", () => {
    const shown = Object.entries(FIELD_NOTES).filter(([key]) => !((key as AssumptionKey) in FIELD_TERMS));
    // The renovation's project menu and the refinance's checkbox are not number fields: their notes have the full width.
    const own = [...Object.entries(RENOVATION_NOTES), ...Object.entries(REFINANCE_NOTES)].filter(([key]) => key !== "project" && key !== "rollCostsIntoLoan");
    for (const [key, note] of [...shown, ...own]) expect(note.length, `${key}: ${note}`).toBeLessThanOrEqual(NOTE_MAX_LENGTH);
  });

  it("still says what a renovation budget leaves out", () => {
    expect(FIELD_NOTES.renovationBudget).toContain("no added resale value");
  });
});
