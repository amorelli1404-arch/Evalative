import { describe, expect, test } from "vitest";
import {
  ASSUMPTIONS_STORAGE_KEY,
  applyLiveFigures,
  keepOwed,
  readLiveFigures,
  splitSharedAssumptions,
  writeLiveFigures,
  assumptionStorageKey,
  assumptionsForProperty,
  parseStoredAssumptions,
  readAssumptions,
  serialiseAssumptions,
  writeAssumptions,
  type AssumptionStore,
} from "./assumptionStorage";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

function memoryStore(initial: Record<string, string> = {}): AssumptionStore & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const blockedStore: AssumptionStore = {
  getItem: () => {
    throw new Error("storage blocked");
  },
  setItem: () => {
    throw new Error("storage blocked");
  },
};

const edited: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 3150, annualHoa: 960, annualAppreciationPercent: -2.5 };

describe("assumptionStorageKey", () => {
  test("keeps the original key for the sample property", () => {
    expect(ASSUMPTIONS_STORAGE_KEY).toBe("evalative.dashboard.assumptions.v1");
    expect(assumptionStorageKey(null)).toBe(ASSUMPTIONS_STORAGE_KEY);
    expect(assumptionStorageKey(undefined)).toBe(ASSUMPTIONS_STORAGE_KEY);
    expect(assumptionStorageKey("")).toBe(ASSUMPTIONS_STORAGE_KEY);
  });

  test("gives each connected property its own key", () => {
    const first = assumptionStorageKey("3f1c-aa");
    const second = assumptionStorageKey("3f1c-ab");

    expect(first).toBe("evalative.dashboard.assumptions.v1:3f1c-aa");
    expect(first).not.toBe(second);
    expect(first).not.toBe(ASSUMPTIONS_STORAGE_KEY);
  });

  test("escapes an id so it cannot collide with another key", () => {
    expect(assumptionStorageKey("a:b c")).toBe("evalative.dashboard.assumptions.v1:a%3Ab%20c");
  });
});

describe("parseStoredAssumptions", () => {
  test("is null when nothing usable is saved", () => {
    expect(parseStoredAssumptions(null)).toBeNull();
    expect(parseStoredAssumptions(undefined)).toBeNull();
    expect(parseStoredAssumptions("")).toBeNull();
    expect(parseStoredAssumptions("{not json")).toBeNull();
    expect(parseStoredAssumptions("null")).toBeNull();
    expect(parseStoredAssumptions("42")).toBeNull();
    expect(parseStoredAssumptions("[1,2]")).toBeNull();
  });

  test("round-trips a full set", () => {
    expect(parseStoredAssumptions(serialiseAssumptions(edited))).toEqual(edited);
  });

  test("fills fields the saved set lacks from the defaults", () => {
    const parsed = parseStoredAssumptions(JSON.stringify({ monthlyRent: 2000 }));

    expect(parsed).toEqual({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2000 });
  });

  test("ignores values that are not finite numbers", () => {
    const raw = '{"monthlyRent":"3000","homeValue":null,"annualHoa":true,"holdingYears":1e999,"loanTermYears":15}';

    const parsed = parseStoredAssumptions(raw);

    expect(parsed).toEqual({ ...DEFAULT_ASSUMPTIONS, loanTermYears: 15 });
  });

  test("ignores fields it does not know", () => {
    const parsed = parseStoredAssumptions(JSON.stringify({ monthlyRent: 2000, somethingElse: 5, __proto__: { homeValue: 1 } }));

    expect(parsed).toEqual({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2000 });
    expect(Object.keys(parsed ?? {})).toEqual(Object.keys(DEFAULT_ASSUMPTIONS));
  });

  test("raises a value below its field minimum to the minimum, and leaves the rest alone", () => {
    const limits = { livingAreaSqft: { min: 1 }, annualAppreciationPercent: { min: -20 }, monthlyRent: { min: 0 } };
    const raw = JSON.stringify({ livingAreaSqft: 0, annualAppreciationPercent: -35, monthlyRent: -10, annualHoa: -5 });

    const parsed = parseStoredAssumptions(raw, { limits });

    expect(parsed).toMatchObject({ livingAreaSqft: 1, annualAppreciationPercent: -20, monthlyRent: 0, annualHoa: -5 });
  });

  test("uses the defaults it is given", () => {
    const defaults = { ...DEFAULT_ASSUMPTIONS, homeValue: 1 };

    expect(parseStoredAssumptions("{}", { defaults })?.homeValue).toBe(1);
  });

  test("does not change the defaults object", () => {
    const before = { ...DEFAULT_ASSUMPTIONS };

    parseStoredAssumptions(JSON.stringify({ homeValue: 1, monthlyRent: 2 }));

    expect(DEFAULT_ASSUMPTIONS).toEqual(before);
  });
});

describe("serialiseAssumptions", () => {
  test("writes the known fields only", () => {
    const withExtra = { ...edited, stray: 1 } as PropertyAssumptions;

    const written = JSON.parse(serialiseAssumptions(withExtra)) as Record<string, unknown>;

    expect(Object.keys(written)).toEqual(Object.keys(DEFAULT_ASSUMPTIONS));
    expect(written.monthlyRent).toBe(3150);
  });

  test("stays readable by the original loader's shape: a flat object of numbers", () => {
    const written = JSON.parse(serialiseAssumptions(DEFAULT_ASSUMPTIONS)) as Record<string, unknown>;

    expect(written).toEqual(DEFAULT_ASSUMPTIONS);
  });
});

describe("reading and writing per property", () => {
  test("a set saved for one property is not read for another", () => {
    const store = memoryStore();

    writeAssumptions(store, "prop-a", edited);

    expect(readAssumptions(store, "prop-a")).toEqual(edited);
    expect(readAssumptions(store, "prop-b")).toBeNull();
    expect(readAssumptions(store, null)).toBeNull();
  });

  test("a property with nothing saved starts from the defaults, not from the sample's saved numbers", () => {
    const store = memoryStore({ [ASSUMPTIONS_STORAGE_KEY]: serialiseAssumptions(edited) });

    expect(assumptionsForProperty(store, "prop-new")).toEqual(DEFAULT_ASSUMPTIONS);
  });

  test("numbers saved under the original key before per-property storage are the sample property's", () => {
    const store = memoryStore({ [ASSUMPTIONS_STORAGE_KEY]: '{"monthlyRent":2750}' });

    expect(assumptionsForProperty(store, null).monthlyRent).toBe(2750);
  });

  test("saving the sample property writes the original key, and a property's set leaves it untouched", () => {
    const store = memoryStore();

    writeAssumptions(store, null, edited);
    writeAssumptions(store, "prop-a", { ...DEFAULT_ASSUMPTIONS, monthlyRent: 1 });

    expect(Object.keys(store.data).sort()).toEqual([ASSUMPTIONS_STORAGE_KEY, `${ASSUMPTIONS_STORAGE_KEY}:prop-a`]);
    expect(readAssumptions(store, null)?.monthlyRent).toBe(3150);
  });

  test("switching away and back returns what was typed for each property", () => {
    const store = memoryStore();
    const forA = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 1900 };
    const forB = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 4200 };

    writeAssumptions(store, "prop-a", forA);
    writeAssumptions(store, "prop-b", forB);

    expect(assumptionsForProperty(store, "prop-a")).toEqual(forA);
    expect(assumptionsForProperty(store, "prop-b")).toEqual(forB);
  });

  test("the defaults handed back are a copy, so editing them cannot change the shared defaults", () => {
    const fresh = assumptionsForProperty(memoryStore(), "prop-a");

    expect(fresh).toEqual(DEFAULT_ASSUMPTIONS);
    expect(fresh).not.toBe(DEFAULT_ASSUMPTIONS);
  });

  test("applies field limits when reading", () => {
    const store = memoryStore({ [`${ASSUMPTIONS_STORAGE_KEY}:prop-a`]: '{"loanTermYears":0}' });

    expect(readAssumptions(store, "prop-a", { limits: { loanTermYears: { min: 1 } } })?.loanTermYears).toBe(1);
  });
});

describe("when storage is blocked", () => {
  test("reading gives nothing saved rather than throwing", () => {
    expect(readAssumptions(blockedStore, "prop-a")).toBeNull();
    expect(assumptionsForProperty(blockedStore, "prop-a")).toEqual(DEFAULT_ASSUMPTIONS);
  });

  test("writing reports the failure rather than throwing", () => {
    expect(writeAssumptions(blockedStore, "prop-a", edited)).toBe(false);
    expect(writeAssumptions(memoryStore(), "prop-a", edited)).toBe(true);
  });
});

describe("live figures", () => {
  const live = { homeValue: 510000, interestRatePercent: 6.1 };

  test("the first update puts every live figure in and leaves the rest", () => {
    const next = applyLiveFigures(edited, live, null);

    expect(next).toEqual({ ...edited, ...live });
  });

  test("an asking price typed while the property was still loading is kept", () => {
    const next = applyLiveFigures({ ...DEFAULT_ASSUMPTIONS, homeValue: 399000 }, { homeValue: 520000, interestRatePercent: 5.9 }, null);

    expect(next.homeValue).toBe(399000);
    expect(next.interestRatePercent).toBe(5.9);
  });

  test("a saved figure above its field's limit is pulled back to it", () => {
    const raw = JSON.stringify({ downPaymentPercent: 85000, holdingYears: 5000 });
    const parsed = parseStoredAssumptions(raw, { limits: { downPaymentPercent: { min: 0, max: 100 }, holdingYears: { min: 1, max: 40 } } });

    expect(parsed?.downPaymentPercent).toBe(100);
    expect(parsed?.holdingYears).toBe(40);
  });

  test("a figure the user changed survives the next update; one left alone follows the data", () => {
    const current = { ...DEFAULT_ASSUMPTIONS, homeValue: 495000, interestRatePercent: 6.1 };

    const next = applyLiveFigures(current, { homeValue: 520000, interestRatePercent: 5.9 }, live);

    expect(next.homeValue).toBe(495000);
    expect(next.interestRatePercent).toBe(5.9);
  });

  test("are remembered per property, and bad stored values are ignored", () => {
    const store = memoryStore();
    writeLiveFigures(store, "prop-a", live);

    expect(readLiveFigures(store, "prop-a")).toEqual(live);
    expect(readLiveFigures(store, "prop-b")).toBeNull();
    expect(readLiveFigures(memoryStore({ "evalative.dashboard.liveFigures.v1:x": '{"homeValue":"lots"}' }), "x")).toEqual({});
    expect(readLiveFigures(blockedStore, "prop-a")).toBeNull();
    expect(writeLiveFigures(blockedStore, "prop-a", live)).toBe(false);
  });
});

describe("splitting the old shared set", () => {
  const shared = { ...DEFAULT_ASSUMPTIONS, homeValue: 510000, monthlyRent: 3100 };
  const store = () => memoryStore({ [ASSUMPTIONS_STORAGE_KEY]: serialiseAssumptions(shared) });

  test("the property keeps what was on screen and the sample gets its own figures back", () => {
    const split = splitSharedAssumptions(store(), "prop-a", '{"homeValue":440000}');

    expect(split?.property).toEqual(shared);
    expect(split?.sample).toEqual({ ...shared, homeValue: 440000 });
  });

  test("without remembered sample figures the sample goes back to the defaults", () => {
    expect(splitSharedAssumptions(store(), "prop-a", null)?.sample.homeValue).toBe(DEFAULT_ASSUMPTIONS.homeValue);
  });

  test("does nothing once the property has its own set, or when nothing was saved", () => {
    const done = store();
    writeAssumptions(done, "prop-a", edited);

    expect(splitSharedAssumptions(done, "prop-a", null)).toBeNull();
    expect(splitSharedAssumptions(memoryStore(), "prop-a", null)).toBeNull();
  });
});

describe("keepOwed", () => {
  const before = { ...DEFAULT_ASSUMPTIONS, homeValue: 500_000, downPaymentPercent: 50 };
  const owedIn = (figures: PropertyAssumptions) => figures.homeValue * (1 - figures.downPaymentPercent / 100);

  test("a new estimate leaves what is owed where it is", () => {
    expect(owedIn(keepOwed(before, { ...before, homeValue: 550_000 }, 250_000))).toBeCloseTo(250_000);
    expect(keepOwed(before, { ...before, homeValue: 200_000 }, 250_000).downPaymentPercent).toBe(0);
  });

  test("leaves a share alone that is not that balance, and a home without one", () => {
    const after = { ...before, homeValue: 550_000 };
    expect(keepOwed(before, after, 100_000)).toBe(after);
    expect(keepOwed(before, after, null)).toBe(after);
    expect(keepOwed(before, before, 250_000)).toBe(before);
  });
});
