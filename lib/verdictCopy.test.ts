import { describe, expect, test } from "vitest";
import { OWN_CAP_REASON, VERDICT_CAP_CAUSES, VERDICT_CAP_NOTE, VERDICT_LINE, VERDICT_WORD, startingRentSentence, verdictCapSentence } from "./verdictCopy";
import { ASSESSMENT_CAP_REASON } from "./workspaceAnalytics";

describe("verdict wording", () => {
  test("shows Buy, Investigate and Pass for the three ratings", () => {
    expect(VERDICT_WORD).toEqual({ buy: "Buy", hold: "Investigate", avoid: "Pass" });
  });

  test("every rating has a one-line reading", () => {
    Object.values(VERDICT_LINE).forEach((line) => expect(line.length).toBeGreaterThan(20));
  });

  test("the cap note uses the displayed words", () => {
    expect(VERDICT_CAP_NOTE).toBe("a Buy is shown as Investigate");
  });
});

describe("why a Buy is capped", () => {
  test("says nothing when the verdict was not capped", () => {
    expect(verdictCapSentence({ isCapped: false, capReason: null })).toBeNull();
  });

  test("gives the thin-valuation reason in the displayed words", () => {
    expect(verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.low })).toBe(
      "Shown as Investigate, not Buy. There is too little evidence for the property's value to say Buy.",
    );
  });

  test("gives the sample-data reason, without blaming the valuation", () => {
    const sentence = verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.sample });

    expect(sentence).toBe("Shown as Investigate, not Buy. These are example figures, not a real property, so we can't say Buy.");
    expect(sentence).not.toContain("too little");
  });

  test("does not call the reader's own figures sample data", () => {
    const sentence = verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.sample }, true);

    expect(sentence).toBe(`Shown as Investigate, not Buy. ${OWN_CAP_REASON}`);
    expect(sentence).not.toContain("example figures");
    expect(verdictCapSentence({ isCapped: false, capReason: null }, true)).toBeNull();
    expect(verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.low }, true)).toContain("too little");
  });

  test("the reasons use the displayed word for a buy", () => {
    [OWN_CAP_REASON, ...Object.values(ASSESSMENT_CAP_REASON)].forEach((reason) => expect(reason).toContain(VERDICT_WORD.buy));
  });

  test("says that a verdict rests on a rent nobody gave", () => {
    expect(startingRentSentence(2400)).toBe("This uses a starting rent of $2,400 a month, not this property's own. Enter the real rent before relying on it.");
  });

  test("the legend line names both causes", () => {
    expect(VERDICT_CAP_CAUSES).toBe("A Buy is shown as Investigate when there is too little evidence for the property's value, and whenever the figures are examples.");
  });
});
