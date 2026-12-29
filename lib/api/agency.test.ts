import { afterEach, expect, it, vi } from "vitest";
import { agencyApi } from "./agency";

vi.mock("./config", async (original) => ({ ...(await original<object>()), API_BASE_URL: "http://api.test" }));
afterEach(() => vi.unstubAllGlobals());

/** What is sent for so many choices; the answer does not matter here. */
async function sentFor(count: number): Promise<{ text: string; body: { people?: unknown[]; groups?: { person_id: string | null; keys: string[] }[] } }> {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status: 500 }));
  vi.stubGlobal("fetch", fetched);
  const choices = Array.from({ length: count }, (_, index) => ({ kind: "valuation" as const, key: `valuation-7d1c4a52-9f0e-4c1b-8a5e-${String(index).padStart(12, "0")}`, person_id: index % 2 === 0 ? null : "2b8f6a3e-1111-4c1b-8a5e-0123456789ab" }));
  await agencyApi(async () => "token").keepWorkApart("agency", choices).catch(() => undefined);
  const text = String(fetched.mock.calls[0][1]?.body);
  return { text, body: JSON.parse(text) };
}

it("sends the choices of the biggest agency by person, within what the host takes", async () => {
  const few = await sentFor(25_000);
  expect([few.body.people?.length, few.body.groups]).toEqual([25_000, undefined]);
  const all = await sentFor(65_000);
  expect(all.body.people).toBeUndefined();
  expect(all.body.groups?.map(({ person_id: person, keys }) => [person === null, keys.length])).toEqual([[true, 32_500], [false, 32_500]]);
  expect(Math.max(few.text.length, all.text.length)).toBeLessThan(4_500_000);
});
