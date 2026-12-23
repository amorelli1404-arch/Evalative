import { describe, expect, test } from "vitest";
import { DEFINITION_MAX_LENGTH, ENTRY_MAX_LENGTH, GLOSSARY, GLOSSARY_TERMS, glossaryEntry } from "./glossary";

const REQUIRED_TERMS = ["grossYield", "netYield", "capRate", "dscr", "cashOnCash", "equity", "ltv", "avm", "vacancyAllowance", "dataConfidence", "riskGrade", "appreciation", "holdingPeriod", "closingCosts", "sellingCosts", "breakEven"];
/** The words a first-time reader meets beside the inputs and the answer. */
const WITH_EXAMPLE = ["appreciation", "holdingPeriod", "vacancyAllowance", "closingCosts", "sellingCosts", "breakEven"] as const;

describe("GLOSSARY", () => {
  test("covers every term the workspace explains", () => {
    expect([...GLOSSARY_TERMS].sort()).toEqual([...REQUIRED_TERMS].sort());
  });

  test("gives every term a label and a non-empty definition under the length cap", () => {
    GLOSSARY_TERMS.forEach((term) => {
      // Act
      const { label, definition } = glossaryEntry(term);

      // Assert
      expect(label.trim().length, term).toBeGreaterThan(0);
      expect(definition.trim().length, term).toBeGreaterThan(0);
      expect(definition.length, term).toBeLessThanOrEqual(DEFINITION_MAX_LENGTH);
    });
  });

  test("writes every definition as one or two full sentences", () => {
    GLOSSARY_TERMS.forEach((term) => {
      const { definition } = GLOSSARY[term];
      // "1.0" and "1.20" contain a full stop that does not end a sentence.
      const sentences = definition.replace(/\d\.\d/g, "0").split(/[.!?](?:\s|$)/).filter((part) => part.trim() !== "");

      expect(definition, term).toMatch(/[.!?]$/);
      expect(definition, term).toBe(definition.trim());
      expect(sentences.length, term).toBeGreaterThanOrEqual(1);
      expect(sentences.length, term).toBeLessThanOrEqual(2);
    });
  });

  test("gives the words beside the inputs a short example", () => {
    WITH_EXAMPLE.forEach((term) => {
      const { definition, example } = glossaryEntry(term);

      expect(example, term).toMatch(/\.$/);
      expect(`${definition} ${example}`.length, term).toBeLessThanOrEqual(ENTRY_MAX_LENGTH);
    });
  });

  test("uses a different label for every term", () => {
    const labels = GLOSSARY_TERMS.map((term) => GLOSSARY[term].label.toLowerCase());

    expect(new Set(labels).size).toBe(labels.length);
  });
});
