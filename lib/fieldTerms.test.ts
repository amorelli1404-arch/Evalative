import { describe, expect, it } from "vitest";
import { ALL_DECISION_FIGURES } from "./decisionFigures";
import { FIELD_TERMS } from "./fieldTerms";
import { glossaryEntry } from "./glossary";
import { MODEL_INPUT_COPY } from "./modelInputs";

const ENTRIES = Object.values(FIELD_TERMS);

describe("the help beside an input", () => {
  it("asks for the word its explanation is about", () => {
    for (const { term, question } of ENTRIES) {
      expect(question).toMatch(/^What (is|are) .+\?$/);
      expect(question.toLowerCase()).toContain(glossaryEntry(term).label.toLowerCase());
    }
  });

  it("is named once each, so no two marks on a page sound the same", () => {
    expect(new Set(ENTRIES.map(({ question }) => question)).size).toBe(ENTRIES.length);
  });

  it("gives an example with every explanation", () => {
    for (const { term } of ENTRIES) expect(glossaryEntry(term).example, term).toBeTruthy();
  });

  it("covers fields that both forms ask for", () => {
    const asked = [...ALL_DECISION_FIGURES.essential, ...ALL_DECISION_FIGURES.advanced];
    for (const key of Object.keys(FIELD_TERMS)) {
      expect(asked).toContain(key);
      expect(MODEL_INPUT_COPY).toHaveProperty(key);
    }
  });
});
