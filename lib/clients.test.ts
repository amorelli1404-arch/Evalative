import { describe, expect, test } from "vitest";
import {
  EMPTY_CLIENT,
  MAX_CLIENTS,
  addClient,
  assignProperty,
  clientErrors,
  clientOfProperty,
  clientRows,
  clientTotals,
  clientsKey,
  dialNumber,
  mailLink,
  nameInReports,
  parseClients,
  removeClient,
  searchClients,
  updateClient,
  withClientNames,
  withEdits,
  type Client,
} from "./clients";
import type { PropertyRecord } from "./propertyRecords";

const NOW = new Date("2026-12-24T12:00:00Z");
const TODAY = "2026-12-24";
const client = (over: Partial<Client> & { id: string }): Client => ({ ...EMPTY_CLIENT, name: over.id, propertyIds: [], addedAt: NOW.toISOString(), ...over });
const home = (id: string, value: number | null, group: string | null = null): PropertyRecord => ({ id, title: `${id} Main St`, locality: "Austin, TX", value, client: group }) as unknown as PropertyRecord;

describe("adding and changing a client", () => {
  test("saves only what the form changed, over what another tab saved meanwhile", () => {
    const opened = client({ id: "a", phone: "", nextStep: "Call" });
    const current = { ...opened, nextStep: "Send the report", stage: "working" as const };
    expect(withEdits(opened, { ...opened, phone: "555 010 0199" }, current)).toEqual({ ...current, phone: "555 010 0199" });
  });

  test("remembers a client whose name stays off reports", () => {
    const hidden = nameInReports([client({ id: "a" }), client({ id: "b" })], "a", false);
    expect(parseClients(JSON.stringify(hidden)).map((entry) => entry.isUnnamed)).toEqual([true, undefined]);
    expect(nameInReports(hidden, "a", true)).toEqual([client({ id: "a" }), client({ id: "b" })]);
  });

  test("tidies what was typed and starts without homes", () => {
    const [added] = addClient([], { ...EMPTY_CLIENT, name: "  Dana   Ruiz ", phone: " 555 010 0199 " }, "c1", NOW);

    expect(added).toMatchObject({ id: "c1", name: "Dana Ruiz", phone: "555 010 0199", stage: "new", goal: "unsure", propertyIds: [], addedAt: NOW.toISOString() });
  });

  test("names each field that cannot be saved, and saves nothing", () => {
    const list = [client({ id: "a", name: "Dana Ruiz" })];
    const bad = { ...EMPTY_CLIENT, name: "dana ruiz", email: "nope", phone: "12" };

    expect(Object.keys(clientErrors(list, bad, null)).sort()).toEqual(["email", "name", "phone"]);
    expect(clientErrors(list, EMPTY_CLIENT, null).name).toMatch(/Enter/);
    expect(addClient(list, bad, "b", NOW)).toEqual(list);
  });

  test("lets a client keep their own name when they are changed", () => {
    const list = [client({ id: "a", name: "Dana Ruiz", propertyIds: ["h1"] })];

    expect(clientErrors(list, { ...EMPTY_CLIENT, name: "Dana Ruiz" }, "a")).toEqual({});
    expect(updateClient(list, "a", { ...EMPTY_CLIENT, name: "Dana Ruiz", stage: "working" })[0]).toMatchObject({ stage: "working", propertyIds: ["h1"] });
    expect(updateClient(list, "a", EMPTY_CLIENT)).toEqual(list);
  });

  test("drops the day of a next step that says nothing", () => {
    expect(addClient([], { ...EMPTY_CLIENT, name: "A", nextStepOn: TODAY }, "a", NOW)[0].nextStepOn).toBeNull();
    expect(addClient([], { ...EMPTY_CLIENT, name: "A", nextStep: "Call", nextStepOn: "soon" }, "a", NOW)[0].nextStepOn).toBeNull();
  });

  test("stops at the most a list can hold", () => {
    const full = Array.from({ length: MAX_CLIENTS }, (_, index) => client({ id: `c${index}` }));

    expect(clientErrors(full, { ...EMPTY_CLIENT, name: "One more" }, null).list).toBeDefined();
    expect(clientErrors(full, { ...EMPTY_CLIENT, name: "c0" }, "c0")).toEqual({});
  });

  test("removes only the client asked for", () => {
    expect(removeClient([client({ id: "a" }), client({ id: "b" })], "a").map((entry) => entry.id)).toEqual(["b"]);
  });
});

describe("a client's homes", () => {
  const list = [client({ id: "a", propertyIds: ["h1"] }), client({ id: "b", propertyIds: ["h2"] })];

  test("moves a home from one client to another, never to both", () => {
    const moved = assignProperty(list, "h1", "b");

    expect(moved.map((entry) => entry.propertyIds)).toEqual([[], ["h2", "h1"]]);
    expect(list[0].propertyIds).toEqual(["h1"]);
    expect(assignProperty(moved, "h1", "b")[1].propertyIds).toEqual(["h2", "h1"]);
  });

  test("takes a home away without giving it to anyone", () => {
    expect(assignProperty(list, "h1", null).map((entry) => entry.propertyIds)).toEqual([[], ["h2"]]);
  });

  test("finds whose home it is; the sample is nobody's", () => {
    expect(clientOfProperty(list, "h2")?.id).toBe("b");
    expect(clientOfProperty(list, "h9")).toBeNull();
    expect(clientOfProperty(list, null)).toBeNull();
  });

  test("puts the client's name on the record and leaves the account's own group on the rest", () => {
    const named = withClientNames([home("h1", 1, "Old group"), home("h3", 1, "Rivera")], list);

    expect(named.map((record) => record.client)).toEqual(["a", "Rivera"]);
  });
});

describe("clientRows and clientTotals", () => {
  const list = [
    client({ id: "zoe", stage: "closed", nextStep: "Call", nextStepOn: "2026-12-01", propertyIds: ["h4"] }),
    client({ id: "ben" }),
    client({ id: "amy", propertyIds: ["h1", "h2", "gone"] }),
    client({ id: "cal", nextStep: "Send report", nextStepOn: "2026-12-20", propertyIds: ["h3"] }),
    client({ id: "dee", nextStep: "Visit", nextStepOn: "2027-01-05" }),
  ];
  const rows = clientRows(list, [home("h1", 300000), home("h2", null), home("h3", 200000), home("h4", 900000)], TODAY);

  test("puts what is due first, then names, and closed clients last", () => {
    expect(rows.map((row) => row.client.id)).toEqual(["cal", "dee", "amy", "ben", "zoe"]);
    expect(rows[0].due?.tone).toBe("overdue");
    expect(rows[4].due?.tone).toBe("later");
  });

  test("adds up only known values and leaves out a home that is gone", () => {
    expect(rows[2]).toMatchObject({ totalValue: 300000, valuedCount: 1 });
    expect(rows[2].homes).toHaveLength(2);
    expect(rows[3].totalValue).toBeNull();
  });

  test("counts open clients only", () => {
    expect(clientTotals(rows)).toEqual({ openCount: 4, homeCount: 3, totalValue: 500000, valuedCount: 2, dueCount: 1 });
    expect(clientTotals([]).totalValue).toBeNull();
  });

  test("searches names, contact details and homes", () => {
    expect(searchClients(rows, "H3 main").map((row) => row.client.id)).toEqual(["cal"]);
    expect(searchClients(rows, "AMY").map((row) => row.client.id)).toEqual(["amy"]);
    expect(searchClients(rows, "  ")).toHaveLength(5);
  });
});

describe("contact links", () => {
  test("dials the number without its punctuation or extension", () => {
    expect(dialNumber("+1 (555) 010-0199 ext. 4")).toBe("+15550100199");
    expect(dialNumber("555.010.0199")).toBe("5550100199");
    expect(dialNumber("ext 5550100199")).toBeNull();
  });

  test("an address cannot fill in the rest of the message", () => {
    expect(mailLink("dana@example.com")).toBe("mailto:dana@example.com");
    expect(mailLink("a@b.c?bcc=x@y.z")).not.toMatch(/[?&]/);
  });
});

describe("the stored list", () => {
  test("comes back as it was saved", () => {
    const list = [client({ id: "a", email: "a@example.com", goal: "sell", nextStep: "Call", nextStepOn: TODAY, propertyIds: ["h1"] })];

    expect(parseClients(JSON.stringify(list))).toEqual(list);
  });

  test("drops damaged and repeated entries and keeps the rest", () => {
    const raw = JSON.stringify([null, { id: "x" }, { name: "No id" }, client({ id: "a", propertyIds: ["h1"] }), client({ id: "a" }), { id: "b", name: "B", stage: "toString", goal: 4, email: "x", propertyIds: ["h1", 7, "h2"], addedAt: "never" }]);
    const parsed = parseClients(raw);

    expect(parsed.map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(parsed[1]).toMatchObject({ stage: "new", goal: "unsure", email: "", propertyIds: ["h2"] });
  });

  test("reads nothing from anything else", () => {
    [null, "", "{", "{}", "7"].forEach((raw) => expect(parseClients(raw)).toEqual([]));
  });

  test("is separate for each account", () => {
    expect(new Set([clientsKey(null), clientsKey("user_1"), clientsKey("user_2")]).size).toBe(3);
  });
});
