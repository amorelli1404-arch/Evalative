import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_DRAFT, sendForm } from "./inquiryForm";

vi.mock("./api/config", () => ({ API_BASE_URL: "http://service.test" }));

afterEach(() => vi.unstubAllGlobals());

const MESSAGE = { draft: { ...EMPTY_DRAFT, name: "Ann Example", phone: "212 555 0100" }, website: "", started: "signed", pageUrl: null };

describe("the contact form of an agency", () => {
  it("tells a form without room for messages from one that only failed", async () => {
    const results = [];
    for (const [status, body] of [[201, { received: true }], [503, { detail: "No room." }], [500, {}], [429, {}], [422, {}], [404, {}]] as const) {
      vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))));
      results.push(await sendForm("form-1", MESSAGE));
    }
    expect(results).toEqual(["received", "unavailable", "failed", "busy", "refused", "closed"]);
  });
});
