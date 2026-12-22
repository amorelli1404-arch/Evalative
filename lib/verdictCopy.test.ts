import { describe, expect, test } from "vitest";
import { OWN_CAP_REASON, VERDICT_CAP_CAUSES, VERDICT_CAP_NOTE, VERDICT_LINE, VERDICT_WORD, verdictCapSentence } from "./verdictCopy";
import { ASSESSMENT_CAP_REASON } from "./workspaceAnalytics";

describe("verdict wording", () => {
  test("shows Buy, Investigate and Pass for the three ratings", () => {
    expect(VERDICT_WORD).toEqual({ buy: "Buy", hold: "Investigate", avoid: "Pass" });
  });

  test("every rating has a one-line reading", () => {
    Object.values(VERDICT_LINE).forEach((line) => expect(line.length).toBeGreaterThan(20));
  });

  test("the cap note uses the displayed words", () => {
    expect(VERDICT_CAP_NOTE).toBe("a Buy is capped at Investigate");
  });
});

describe("why a Buy is capped", () => {
  test("says nothing when the verdict was not capped", () => {
    expect(verdictCapSentence({ isCapped: false, capReason: null })).toBeNull();
  });

  test("gives the thin-valuation reason in the displayed words", () => {
    expect(verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.low })).toBe(
      "Capped from Buy to Investigate. The valuation evidence is too thin to support a Buy.",
    );
  });

  test("gives the sample-data reason, without blaming the valuation", () => {
    const sentence = verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.sample });

    expect(sentence).toBe("Capped from Buy to Investigate. These figures are sample data, not a real property, so they cannot support a Buy.");
    expect(sentence).not.toContain("thin");
  });

  test("does not call the reader's own figures sample data", () => {
    const sentence = verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.sample }, true);

    expect(sentence).toBe(`Capped from Buy to Investigate. ${OWN_CAP_REASON}`);
    expect(sentence).not.toContain("sample data");
    expect(verdictCapSentence({ isCapped: false, capReason: null }, true)).toBeNull();
    expect(verdictCapSentence({ isCapped: true, capReason: ASSESSMENT_CAP_REASON.low }, true)).toContain("too thin");
  });

  test("the reasons use the displayed word for a buy", () => {
    [OWN_CAP_REASON, ...Object.values(ASSESSMENT_CAP_REASON)].forEach((reason) => expect(reason).toContain(VERDICT_WORD.buy));
  });

  test("the legend line names both causes", () => {
    expect(VERDICT_CAP_CAUSES).toBe("A Buy is capped at Investigate when the valuation evidence is thin, and whenever the figures are sample data.");
  });
});
