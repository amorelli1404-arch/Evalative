import { afterEach, expect, test, vi } from "vitest";

vi.mock("./config", () => ({ API_BASE_URL: "http://service.test" }));
import { askWholeAfter, readTimedLeads, type Lead } from "./leads";

const answer = (fields: object) => ({ leads: [], unanswered_count: 2, is_on: true, now: "2027-01-01T12:00:00Z", ...fields });
afterEach(() => vi.unstubAllGlobals());

test("a list that has not changed stays the same object, and after the person's own change it is asked for whole", async () => {
  let body = answer({});
  const asked: (string | null)[] = [];
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    asked.push(new URL(url).searchParams.get("known_version"));
    return Promise.resolve(new Response(JSON.stringify(body)));
  }));
  const read = (shown?: Awaited<ReturnType<typeof readTimedLeads>>) => readTimedLeads(async () => "token", "a1", "open", shown);

  // A service from before there were versions.
  const old = await read();
  expect(await read(old)).not.toBe(old);

  body = answer({ version: "v 1", is_same: false });
  const first = await read(old);
  body = answer({ version: "v 1", is_same: true, unanswered_count: 0 });
  expect(await read(first)).toBe(first);
  askWholeAfter(first);
  body = answer({ version: "v2", is_same: false });
  expect(await read(first)).toMatchObject({ version: "v2", unanswered_count: 2 });
  // How long a lead has waited is shown too, and that is not left to grow old.
  const waiting = { ...first, leads: [{ waiting_seconds: 60 } as Lead] };
  await read({ ...waiting, clockAheadMs: waiting.clockAheadMs + 16 * 60_000 });
  await read(waiting);
  expect(asked).toEqual([null, null, null, "v 1", null, null, "v 1"]);
});
