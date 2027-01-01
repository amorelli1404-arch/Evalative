import { afterEach, expect, test, vi } from "vitest";
import { sampleAgency } from "./sampleAgency";
import { presentedValuation } from "./presentedValuation";
import { buildClientCopy } from "./valuationPresentation";

vi.mock("./api/config", () => ({ API_BASE_URL: "http://service.test" }));
import { openPresentationLink } from "./presentationLink";

const { valuations, clients } = sampleAgency("2026-12-27");
const { content } = presentedValuation(valuations[0]);
const NOTHING = { inventoryLevel: null, mortgageRate: null, statePrices: null, report: null };
const copy = buildClientCopy({ content, status: { kind: "approved", on: "2026-12-27" }, client: clients[0], branding: null, marketRecords: [], lookedUp: NOTHING, lookupSource: null, today: "2026-12-27", generatedOn: new Date("2026-12-27T12:00:00Z"), isSample: false });
const agency = { agency_name: "Oak Homes", logo: "https://elsewhere.test/x.png", brand_color: null };

const answering = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))));
afterEach(() => vi.unstubAllGlobals());

test("a copy the dashboard makes opens as it was, and an address that could run something is not linked", async () => {
  answering(200, { document: { ...copy, website: "javascript:alert(1)" }, agency, expires_at: "2027-01-27T12:00:00Z" });
  const result = await openPresentationLink("token");
  expect(result).toMatchObject({ status: "open", shared: { document: { ...JSON.parse(JSON.stringify(copy)), website: null }, agency: { logo: null } } });
});

test("a link that is gone is told apart from one that could not be loaded", async () => {
  answering(404, { detail: "gone" });
  expect(await openPresentationLink("token")).toEqual({ status: "gone" });
  answering(200, { document: { address: "x" } });
  expect(await openPresentationLink("token")).toEqual({ status: "failed" });
  answering(429, { detail: "This link was opened too often today. Try again tomorrow." });
  expect(await openPresentationLink("token")).toEqual({ status: "refused", reason: "This link was opened too often today. Try again tomorrow." });
});
