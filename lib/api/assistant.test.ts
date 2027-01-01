import { afterEach, describe, expect, it, vi } from "vitest";
import { describeAiRefusal, readQuestion, rewriteMessage } from "./assistant";

vi.mock("./config", async (original) => ({ ...(await original<object>()), API_BASE_URL: "http://api.test" }));

afterEach(() => vi.unstubAllGlobals());

const session = () => Promise.resolve("token");

/** What the agent reads after the service answered a question and a rewrite like this. */
async function toldAfter(status: number, detail: string) {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ detail }), { status }))));
  return [
    await readQuestion(session, "a1", "Who needs a call?").then(() => "answered", (error: unknown) => describeAiRefusal(error, "question")),
    await rewriteMessage(session, "a1", "Hi Dana", "shorter").then(() => "answered", (error: unknown) => describeAiRefusal(error, "rewrite")),
  ];
}

describe("describeAiRefusal", () => {
  it("passes on why the AI is used up, says when it is not available, and leaves other errors alone", async () => {
    const usedUp = "Your agency has used its writing help for today. Try again tomorrow.";
    expect(await toldAfter(429, usedUp)).toEqual([usedUp, usedUp]);
    for (const status of [502, 503]) {
      const [question, rewrite] = await toldAfter(status, "Writing help is not available right now.");
      expect(question).toMatch(/^Your question could not be read right now\./);
      expect(rewrite).toMatch(/^It could not be rewritten right now\. Your text is unchanged\./);
    }
    for (const asked of ["question", "rewrite"] as const) expect(describeAiRefusal(new TypeError("Failed to fetch"), asked)).toMatch(/Check your connection/);
    expect(await toldAfter(403, "You are not in this agency.")).toEqual([null, null]);
  });
});
