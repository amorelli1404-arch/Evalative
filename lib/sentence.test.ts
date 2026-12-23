import { describe, expect, it } from "vitest";
import { endSentence } from "./sentence";

describe("endSentence", () => {
  it("adds a full stop when there is none", () => expect(endSentence("Source: FHFA")).toBe("Source: FHFA."));
  it("does not double an existing full stop", () => expect(endSentence("Sample data. ")).toBe("Sample data."));
});
