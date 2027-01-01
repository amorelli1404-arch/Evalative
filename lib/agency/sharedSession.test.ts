import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "../api/client";
import type { AgencyApi, RecordState } from "../api/agency";
import { EMPTY_CLIENT, addClient, clientsKey, parseClients } from "../clients";
import { FOLLOW_UPS_KEY } from "../followUps";
import { parseMonthlyReports, removeHomeFromMonthlyReports } from "../monthlyReport/store";
import { homeSchema } from "../monthlyReport/types";
import { MONTHLY_REPORTS_KEY, enteredValueLogKey } from "../personalSlots";
import { SCENARIOS_STORAGE_KEY } from "../scenarioCompare";
import { arrivalOf, inBatches, readBrowserWork, receiptOf, removableKeys, removableScenarios, removeBrowserWork, withOwnHomes } from "./browserImport";
import { hasOtherAccount } from "./ownLists";
import { sampleAgency } from "../sampleAgency";
import { parseValuations } from "../valuations";
import { decisionsKey, listingsKey } from "../agencyRepository";
import { parseListings, type Listing } from "../listings";
import { decide, parseDecisions, type DecisionChange } from "../opportunityDecisions";
import { SharedSession } from "./sharedSession";

type Api = Pick<AgencyApi, "listRecords" | "saveRecords">;

/** The rules of routes/agency_records.py in memory: one version count, and a change must name the version it was made on. */
function fakeServer() {
  const records = new Map<string, RecordState>();
  let version = 0;
  let failure: Error | null = null;
  /** What one person can see: another number, and only the records `sees` answers true for. */
  let view = { name: "v1", sees: (_id: string): boolean => true };
  const api: Api = {
    listRecords: async (_agencyId, after, seen) => {
      if (failure) throw failure;
      if (seen !== view.name && (seen !== "" || after > 0)) return { records: [], next_after: 0, has_more: false, view: view.name, restart: true };
      const found = Array.from(records.values()).filter((record) => record.version > after && view.sees(`${record.kind}/${record.key}`)).sort((a, b) => a.version - b.version);
      return { records: found, next_after: Math.max(after, ...found.map((record) => record.version)), has_more: false, view: view.name, restart: false };
    },
    saveRecords: async (_agencyId, changes) => {
      if (failure) throw failure;
      return {
        results: changes.map(({ kind, key, data, base_version }) => {
          const id = `${kind}/${key}`;
          const now = records.get(id);
          const isLive = now !== undefined && now.data !== null;
          if (isLive ? now.version !== base_version : base_version !== null) return { version: null, current: now ?? null, refused: null };
          version += 1;
          records.set(id, { kind, key, version, created_at: now?.created_at ?? new Date(version).toISOString(), data });
          return { version, current: null, refused: null };
        }),
      };
    },
  };
  return { api, records, failWith: (error: Error | null) => { failure = error; }, showOnly: (name: string, sees: (id: string) => boolean) => { view = { name, sees }; } };
}

function fakeBrowser(values: Record<string, string> = {}) {
  const map = new Map(Object.entries(values));
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value), removeItem: (key: string) => void map.delete(key), map };
}

async function openFor(accountId: string, api: Api) {
  const browser = fakeBrowser();
  const heard: string[] = [];
  const session = new SharedSession({ accountId, agencyId: "a1", api, browser, onRemoteChange: (keys) => heard.push(...keys) });
  await session.open();
  const read = () => parseClients(session.getItem(clientsKey(accountId)));
  const write = (clients: ReturnType<typeof read>) => session.setItem(clientsKey(accountId), JSON.stringify(clients));
  return { session, browser, heard, read, write };
}

const added = (list: ReturnType<typeof parseClients>, name: string, id: string) => addClient(list, { ...EMPTY_CLIENT, name }, id, new Date("2026-12-27T10:00:00Z"));

describe("the agency's shared records", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  test("a colleague sees what was added, and changes to different details of one client are both kept", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    const ben = await openFor("ben", server.api);
    expect(ben.read().map((client) => client.name)).toEqual(["Rivera"]);

    ann.write(ann.read().map((client) => ({ ...client, phone: "555-010-0199" })));
    ben.write(ben.read().map((client) => ({ ...client, email: "r@example.com" })));
    await ann.session.sync();
    await ben.session.sync();
    await ann.session.sync();

    expect(ann.read()[0]).toMatchObject({ phone: "555-010-0199", email: "r@example.com" });
    expect(ben.read()).toEqual(ann.read());
    expect(ann.heard).toContain(clientsKey("ann"));
    expect(ann.browser.map.size).toBe(0);
  });

  test("two people deciding about one opportunity at the same moment lose neither decision", async () => {
    const server = fakeServer();
    const [ann, ben] = [await openFor("ann", server.api), await openFor("ben", server.api)];
    const read = ({ session }: typeof ann, id: string) => parseDecisions(session.getItem(decisionsKey(id)));
    const choose = (who: typeof ann, id: string, change: DecisionChange) => who.session.setItem(decisionsKey(id), JSON.stringify(decide(read(who, id), { id: "price:l1", title: "" }, change, "2026-12-27")));
    choose(ann, "ann", { isSaved: true });
    choose(ben, "ben", { assignee: { id: "b", name: "Ben" } });
    await ann.session.sync();
    await ben.session.sync();
    expect(read(ben, "ben")).toMatchObject([{ isSaved: true, assignee: { name: "Ben" } }]);

    await ann.session.sync();
    choose(ann, "ann", { isSaved: false, assignee: null });
    choose(ben, "ben", { dismissedKey: "evidence" });
    await ann.session.sync();
    await ben.session.sync();
    expect(read(ben, "ben")).toMatchObject([{ isSaved: false, dismissedKey: "evidence" }]);
  });

  test("a change made without a connection is counted, kept, and sent once it is back", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    server.failWith(new Error("offline"));
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 1 });
    expect(ann.session.getStatus().problem).not.toBeNull();

    server.failWith(null);
    await vi.advanceTimersByTimeAsync(3_100);
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 0, problem: null });
    expect(server.records.size).toBe(1);
  });

  test("what somebody did is sent before the prices the dashboard notes by itself, however many there are", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    const sent = vi.spyOn(server.api, "saveRecords");
    for (let home = 0; home < 450; home += 1) ann.session.setItem(enteredValueLogKey(`local-${home}`), "[]");
    ann.write(added(ann.read(), "Rivera", "one"));
    expect(ann.session.getStatus().unsaved).toBe(451);
    await ann.session.sync();
    expect(sent.mock.calls.map(([, changes]) => changes.length)).toEqual([200, 200, 51]);
    expect(sent.mock.calls[0][1][0]).toMatchObject({ kind: "client", key: "one" });
    expect([ann.session.getStatus().unsaved, server.records.size]).toEqual([0, 451]);
  });

  test("a client a colleague removed can be put back, and everybody sees them again", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    const ben = await openFor("ben", server.api);
    const [rivera] = ben.read();
    ben.write([]);
    await ben.session.sync();
    await ann.session.sync();
    expect(ann.read()).toEqual([]);

    ann.write([...ann.read(), rivera]);
    await ann.session.sync();
    await ben.session.sync();
    expect(ben.read()).toEqual([rivera]);
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 0, refused: null, clash: null });
  });

  test("two people changing one valuation's comparables keep both additions, and one that was removed stays removed", async () => {
    const server = fakeServer();
    const key = (account: string) => `evalative.valuations.v1:${account}`;
    const [valuation] = sampleAgency("2026-12-27").valuations;
    const [first] = valuation.comparables;
    const ann = await openFor("ann", server.api);
    ann.session.setItem(key("ann"), JSON.stringify([valuation]));
    await ann.session.sync();
    const ben = await openFor("ben", server.api);
    const read = ({ session }: typeof ann, account: string) => parseValuations(session.getItem(key(account)))[0].comparables;
    const write = (who: typeof ann, account: string, comparables: typeof valuation.comparables) => who.session.setItem(key(account), JSON.stringify([{ ...valuation, comparables }]));
    write(ann, "ann", [...read(ann, "ann").slice(1), { ...first, id: "from-ann", address: "1 First Demo Court" }]);
    write(ben, "ben", [...read(ben, "ben"), { ...first, id: "from-ben", address: "2 Second Demo Court" }]);
    await ann.session.sync();
    await ben.session.sync();
    await ann.session.sync();

    const ids = read(ann, "ann").map(({ id }) => id);
    expect([...ids].sort()).toEqual([...valuation.comparables.slice(1).map(({ id }) => id), "from-ann", "from-ben"].sort());
    expect(read(ben, "ben").map(({ id }) => id)).toEqual(ids);
    expect(ben.session.getStatus().clash).toBeNull();

    // The same home from the same file is kept once.
    const same = { ...first, address: "3 Third Demo Court" };
    write(ann, "ann", [...read(ann, "ann"), { ...same, id: "ann-same" }]);
    write(ben, "ben", [...read(ben, "ben"), { ...same, id: "ben-same" }]);
    await ann.session.sync();
    await ben.session.sync();
    expect(read(ben, "ben").filter(({ address }) => address === same.address).map(({ id }) => id)).toEqual(["ann-same"]);
    expect(ben.session.getStatus().clash).toBeNull();

    // She turned it to another home, which lets go of them all, while he added one for the old home.
    await ann.session.sync();
    write(ann, "ann", []);
    write(ben, "ben", [...read(ben, "ben"), { ...first, id: "too-late", address: "4 Fourth Demo Court" }]);
    await ann.session.sync();
    await ben.session.sync();
    expect(ben.session.getStatus().clash).not.toBeNull();
  });

  test("a listing one person sold and another ended without a sale keeps one outcome as a whole, and the person is told", async () => {
    const server = fakeServer();
    const start = { ...sampleAgency("2026-12-27").listings[0], stage: "under_contract", contractOn: "2026-12-01", closesOn: null } as Listing;
    const [ann, ben] = [await openFor("ann", server.api), await openFor("ben", server.api)];
    const write = ({ session }: typeof ann, id: string, change: Partial<Listing>) => session.setItem(listingsKey(id), JSON.stringify([{ ...start, ...change }]));
    write(ann, "ann", {});
    await ann.session.sync();
    await ben.session.sync();

    write(ann, "ann", { stage: "closed", contractOn: null, endedAs: "cancelled", endedOn: "2026-12-20", nextTask: "Call the owner" });
    write(ben, "ben", { stage: "closed", closesOn: "2026-12-22", soldPrice: 440_000 });
    await ann.session.sync();
    await ben.session.sync();
    const [settled] = parseListings(ben.session.getItem(listingsKey("ben")));
    expect(settled).toMatchObject({ stage: "closed", contractOn: "2026-12-01", closesOn: "2026-12-22", soldPrice: 440_000, nextTask: "Call the owner" });
    expect(settled).not.toHaveProperty("endedAs");
    expect(ben.session.getStatus().clash).not.toBeNull();
  });

  test("a page nobody can see asks for nothing by itself, and still sends what was changed", async () => {
    const server = fakeServer();
    const listRecords = vi.fn(server.api.listRecords);
    let isHidden = true;
    const session = new SharedSession({ accountId: "ann", agencyId: "a1", api: { ...server.api, listRecords }, browser: fakeBrowser(), onRemoteChange: () => undefined, isHidden: () => isHidden });
    await session.open();
    await vi.advanceTimersByTimeAsync(300_000);
    expect(listRecords).toHaveBeenCalledTimes(1);

    session.setItem(clientsKey("ann"), JSON.stringify(added([], "Rivera", "one")));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(server.records.size).toBe(1);

    isHidden = false;
    await session.sync();
    const asked = listRecords.mock.calls.length;
    await vi.advanceTimersByTimeAsync(46_000);
    expect(listRecords.mock.calls.length).toBe(asked + 1);
  });

  test("somebody who was removed keeps nothing of the agency's", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    server.failWith(new ApiError(403, "Not a member."));
    await ann.session.sync();
    expect(ann.session.getStatus().isEnded).toBe(true);
    expect(ann.read()).toEqual([]);
    expect(ann.browser.map.size).toBe(0);
  });

  test("when the person can see something else, a new session has only that, and unsent changes to it", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(added(added(ann.read(), "Rivera", "one"), "Okafor", "two"), "Moreau", "four"));
    await ann.session.sync();
    ann.write(added(ann.read().filter((client) => client.id !== "four"), "Lind", "three").map((client) => (client.id === "three" ? client : { ...client, phone: "555-010-0199" })));

    server.showOnly("v2", (id) => id !== "client/two");
    await ann.session.sync();
    expect(ann.session.getStatus().isOutdated).toBe(true);
    expect(server.records.get("client/three")).toBeUndefined();

    const after = await openFor("ann", server.api);
    expect(after.read().map((client) => client.name)).toEqual(["Rivera", "Moreau"]);
    after.session.takeOver(ann.session);
    ann.session.close();
    expect(after.read().map(({ name, phone }) => [name, phone])).toEqual([["Rivera", "555-010-0199"], ["Lind", ""]]);
    expect(after.session.getStatus()).toMatchObject({ unsaved: 3, isOutdated: false, clash: expect.stringContaining("with a colleague now") });
    await after.session.sync();
    expect(after.session.getStatus()).toMatchObject({ unsaved: 0, problem: null });
    expect(server.records.get("client/four")?.data).toBeNull();
    expect(server.records.get("client/two")?.data).toMatchObject({ name: "Okafor", phone: "" });
  });

  test("a home's months are its own record, and nobody removes from a month what they cannot see", async () => {
    const server = fakeServer();
    const home = (id: string, title: string) => homeSchema.parse({ id, title, address: `${title}, Austin`, status: "synced" });
    const report = (month: string, ...homes: object[]) => ({ accountId: "a1", month, updatedAt: `${month}-28T00:00:00.000Z`, homes });
    const [one, two, three] = [home("one", "1 Oak St"), home("two", "2 Oak St"), home("three", "3 Oak St")];
    const old = { kind: "report" as const, key: `${MONTHLY_REPORTS_KEY}~2026-11`, version: 1, created_at: "2026-11-28T00:00:00Z", data: report("2026-11", one, two) };
    server.records.set(`report/${old.key}`, old);
    const read = ({ session }: Awaited<ReturnType<typeof openFor>>) => parseMonthlyReports(session.getItem(MONTHLY_REPORTS_KEY)).map(({ month, homes }) => [month, homes.map(({ id }) => id)]);
    const write = ({ session }: Awaited<ReturnType<typeof openFor>>, reports: object[]) => session.setItem(MONTHLY_REPORTS_KEY, JSON.stringify(reports));

    const ann = await openFor("ann", server.api);
    write(ann, [report("2026-11", one, two), report("2026-12", one, two)]);
    await ann.session.sync();
    // Only what is new was written, a record for each home, and the older month is as it was.
    expect(Array.from(server.records.keys())).toEqual([`report/${old.key}`, "report/evalative.monthlyHomes.v1~one", "report/evalative.monthlyHomes.v1~two"]);
    expect(server.records.get(`report/${old.key}`)?.version).toBe(1);

    // Ben sees his home only. His month has no word of the others, and saving it leaves them alone.
    server.showOnly("ben's", (id) => id === "report/evalative.monthlyHomes.v1~two");
    const ben = await openFor("ben", server.api);
    expect(read(ben)).toEqual([["2026-12", ["two"]]]);
    write(ben, [report("2026-12", three)]);
    await ben.session.sync();
    server.showOnly("v1", () => true);
    const all = await openFor("ann", server.api);
    expect(read(all)).toEqual([["2026-11", ["one", "two"]], ["2026-12", ["one", "three"]]]);
    // A home that is deleted leaves every month, the older ones too.
    removeHomeFromMonthlyReports(all.session, "one");
    await all.session.sync();
    expect(read(all)).toEqual([["2026-11", ["two"]], ["2026-12", ["three"]]]);
    expect(server.records.get("report/evalative.monthlyHomes.v1~one")?.data).toBeNull();
  });

  test("work that goes to a colleague is told of, also when nothing in it changed", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    const heard = vi.fn();
    ann.session.subscribe(heard);
    const client = { kind: "client" as const, key: "one" };
    expect(ann.session.personOf(client)).toBeUndefined();
    const held = server.records.get("client/one");
    const again = { records: [{ ...held!, assigned_to: "ben" }], next_after: 9, has_more: false, view: "v1", restart: false };
    vi.spyOn(server.api, "listRecords").mockResolvedValueOnce(again);
    await ann.session.sync();
    expect(ann.session.personOf(client)).toBe("ben");
    expect(heard).toHaveBeenCalled();
    expect(ann.session.getPeopleVersion()).toBe(1);
    ann.write(added(ann.read(), "Ortiz", "two"));
    // The new one is not saved yet, so nobody is known for it.
    expect(ann.session.peopleOf()).toEqual({ "client~one": "ben" });
  });

  test("a record under a name that cannot be read is left out, and the others are still there", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.session.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify({ "property:home-1": [{ id: "s1" }] }));
    await ann.session.sync();
    const [good] = Array.from(server.records.keys());
    const start = good.slice(good.indexOf("/") + 1, good.indexOf("~"));
    const [kind] = good.split("/");
    // One that is no address at all, and one that would stand in for the good one.
    for (const key of [`${start}~%E0%A4%A`, `${start}~property:home-1`]) {
      server.records.set(`${kind}/${key}`, { kind: kind as RecordState["kind"], key, version: 90 + server.records.size, created_at: "2027-01-01T00:00:00Z", data: { value: "broken" } });
    }
    const ben = await openFor("ben", server.api);
    expect(JSON.parse(ben.session.getItem(SCENARIOS_STORAGE_KEY) ?? "")).toEqual({ "property:home-1": [{ id: "s1" }] });
  });

  test("a refusal for now is said in the service's words, and nothing is lost or taken for removed", async () => {
    const server = fakeServer();
    const ann = await openFor("ann", server.api);
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    for (const [status, unsaved] of [[429, 1], [409, 2]] as const) {
      const sentence = `Too much at once (${status}). Try again in a minute.`;
      server.failWith(new ApiError(status, sentence));
      ann.write(added(ann.read(), `Ortiz ${status}`, `new-${status}`));
      await ann.session.sync();
      expect(ann.session.getStatus()).toMatchObject({ unsaved, problem: sentence, isBehind: true, isEnded: false });
      expect(ann.read()).toHaveLength(unsaved + 1);
    }
    server.failWith(null);
    await ann.session.sync();
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 0, problem: null, isBehind: false });
    expect(server.records.size).toBe(3);
  });

  test("when too much was read, changes are still saved, also over a colleague's, and then the reading problem is told", async () => {
    const server = fakeServer();
    const [ann, ben] = [await openFor("ann", server.api), await openFor("ben", server.api)];
    ann.write(added(ann.read(), "Rivera", "one"));
    await ann.session.sync();
    await ben.session.sync();
    ben.write(ben.read().map((client) => ({ ...client, phone: "555-010-0199" })));
    await ben.session.sync();

    const sentence = "Your agency has loaded as much as it can in one day. Try again tomorrow.";
    const reading = vi.spyOn(server.api, "listRecords").mockRejectedValue(new ApiError(429, sentence));
    const saving = vi.spyOn(server.api, "saveRecords");
    ann.write(added(ann.read().map((client) => ({ ...client, email: "r@example.com" })), "Ortiz", "two"));
    await ann.session.sync();
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 0, problem: sentence, isBehind: true, refused: null, isEnded: false });
    expect(server.records.get("client/one")?.data).toMatchObject({ email: "r@example.com", phone: "555-010-0199" });
    expect(ann.read()).toHaveLength(2);

    // Any other failure still comes before sending.
    saving.mockClear();
    reading.mockRejectedValue(new ApiError(500, "down"));
    ann.write(added(ann.read(), "Chen", "three"));
    await ann.session.sync();
    expect([saving.mock.calls.length, ann.session.getStatus().unsaved]).toEqual([0, 1]);
    reading.mockRestore();
    await ann.session.sync();
    expect(ann.session.getStatus()).toMatchObject({ unsaved: 0, problem: null, isBehind: false });
  });

  test("only the person's own work is taken from the browser, which keeps its copy", () => {
    const own = JSON.stringify(added([], "Rivera", "one"));
    const other = JSON.stringify(added([], "Somebody else's", "two"));
    const browser = fakeBrowser({ [clientsKey("ann")]: own, [clientsKey("ben")]: other });
    const work = readBrowserWork(browser, { accountId: "ann", agencyId: "a1", lookedUpIds: [], isBrowserShared: false, chosenIds: new Set() });
    expect(work.records.map(({ kind, data }) => [kind, data.name])).toEqual([["client", "Rivera"]]);
    expect(browser.getItem(clientsKey("ann"))).toBe(own);

    // Saved scenarios share one value: only those that arrived are taken out of it.
    browser.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify({ sample: [{ id: "s0" }], "property:h1": [{ id: "s1" }], "property:h2": [{ id: "s2" }], "property:bens": [{ id: "s3" }] }));
    const { records } = readBrowserWork(browser, { accountId: "ann", agencyId: "a1", lookedUpIds: ["h1", "h2"], isBrowserShared: false, chosenIds: new Set() });
    const arrivals = records.map(({ scenariosOf }) => (scenariosOf === "h2" ? "apart" as const : "arrived" as const));
    expect(removeBrowserWork(browser, removableKeys(records, arrivals), removableScenarios(records, arrivals))).toBe(true);
    expect(Object.keys(JSON.parse(browser.getItem(SCENARIOS_STORAGE_KEY) ?? ""))).toEqual(["sample", "property:h2", "property:bens"]);
    expect([browser.getItem(clientsKey("ann")), browser.getItem(clientsKey("ben"))]).toEqual([null, other]);
    expect(inBatches(Array.from({ length: 450 }, () => work.records[0])).map((batch) => batch.length)).toEqual([200, 200, 50]);
  });

  test("the only copy of something is never counted as brought in", () => {
    const month = (homeId: string) => JSON.stringify([{ accountId: "ann", month: "2026-11", updatedAt: "2026-11-30T00:00:00Z", homes: [{ id: homeId }] }]);
    const task = JSON.stringify([{ id: "t1", text: "Call the seller", dueOn: null, propertyId: null, isDone: false }]);
    const notesKey = "evalative.report.notes.v1:home-1";
    const browser = fakeBrowser({ [MONTHLY_REPORTS_KEY]: month("home-1"), [notesKey]: "My notes", [FOLLOW_UPS_KEY]: task, [clientsKey("ben")]: "[]" });
    const isBrowserShared = hasOtherAccount(browser, Array.from(browser.map.keys()), "ann");
    const work = readBrowserWork(browser, { accountId: "ann", agencyId: "a1", lookedUpIds: ["home-1"], isBrowserShared, chosenIds: new Set() });
    // Another account used this browser, so the task may be theirs: it is asked about, not taken.
    expect(work.unsure.map(({ label }) => label)).toEqual(["Call the seller"]);
    expect(work.records.map(({ key }) => key)).toEqual([`${MONTHLY_REPORTS_KEY}~2026-11`, notesKey]);

    // The agency has a report of that month and notes on that home already, both a colleague's.
    const [report, notes] = work.records;
    const theirs = { ...report.data, homes: [{ id: "home-2" }] };
    const held = [theirs, { text: "A colleague's notes" }];
    const arrivals = work.records.map((record, index) => arrivalOf(record, held[index], new Set()));
    expect(arrivals).toEqual(["waiting", "apart"]);
    expect(removableKeys(work.records, arrivals)).toEqual([]);

    const merged = withOwnHomes(report, theirs);
    expect(merged.homes).toEqual([{ id: "home-2" }, { id: "home-1" }]);
    expect(arrivalOf(report, merged, new Set())).toBe("arrived");
    // A month the agency emptied after it was brought in is not offered again.
    expect([arrivalOf(report, undefined, new Set()), arrivalOf(report, undefined, new Set([receiptOf(report)]))]).toEqual(["waiting", "arrived"]);
    // Once in, a colleague may change it without it counting as missing.
    expect(arrivalOf(notes, { text: "changed since" }, new Set([receiptOf(notes)]))).toBe("arrived");
  });

  test("what reading an older valuation fills in does not replace what a colleague wrote", async () => {
    const server = fakeServer();
    const key = (account: string) => `evalative.valuations.v1:${account}`;
    const { nextSteps: _nextSteps, ...older } = sampleAgency("2026-12-27").valuations[0];
    const ann = await openFor("ann", server.api);
    ann.session.setItem(key("ann"), JSON.stringify([older]));
    await ann.session.sync();
    const ben = await openFor("ben", server.api);
    const change = ({ session }: typeof ann, account: string, by: object) => session.setItem(key(account), JSON.stringify(parseValuations(session.getItem(key(account))).map((valuation) => ({ ...valuation, ...by }))));
    change(ben, "ben", { nextSteps: ["Call the lawyer."] });
    change(ann, "ann", { step: "prices" });
    await ben.session.sync();
    await ann.session.sync();
    expect(parseValuations(ann.session.getItem(key("ann")))[0]).toMatchObject({ nextSteps: ["Call the lawyer."], step: "prices" });
    expect(ann.session.getStatus().clash).toBeNull();
  });

  test("two people's notes and two saved reports are both kept, and a page that failed is asked for again", async () => {
    const server = fakeServer();
    const [notesKey, reportKey] = ["evalative.report.notes.v1:home-1", "evalative.propertyReport.v1:home-1"];
    const ann = await openFor("ann", server.api);
    const ben = await openFor("ben", server.api);
    ann.session.setItem(notesKey, "Roof is new.");
    ann.session.setItem(reportKey, JSON.stringify([{ version: 1, by: "ann" }]));
    ben.session.setItem(notesKey, "Seller moves in May.");
    ben.session.setItem(reportKey, JSON.stringify([{ version: 1, by: "ben" }]));
    await ann.session.sync();
    server.failWith(new Error("offline"));
    await ben.session.sync();
    server.failWith(null);
    await ben.session.sync();
    await ann.session.sync();

    expect(ann.session.getItem(notesKey)).toBe("Seller moves in May.\n\nRoof is new.");
    expect(JSON.parse(ann.session.getItem(reportKey) ?? "")).toEqual(expect.arrayContaining([{ version: 1, by: "ann" }, { version: 2, by: "ben" }]));
    expect(ben.session.getStatus().clash).not.toBeNull();
    expect(ben.session.getStatus().unsaved).toBe(0);
  });
});
