import { describe, expect, test } from "vitest";
import { calculateKitchenEstimate } from "./estimate";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_KEYS, SCOPE_PRESETS, matchScope, suggestScope } from "./presets";

describe("scope presets", () => {
  test("each preset matches itself and any change makes it custom", () => {
    for (const key of SCOPE_KEYS) expect(matchScope(SCOPE_PRESETS[key].config)).toBe(key);
    const changed = { ...SCOPE_PRESETS.partial.config, worktop: "granite" as const };
    expect(matchScope(changed)).toBe("custom");
    const extraChanged = { ...SCOPE_PRESETS.cosmetic.config, extras: { ...SCOPE_PRESETS.cosmetic.config.extras, island: true } };
    expect(matchScope(extraChanged)).toBe("custom");
  });

  test("bigger scopes cost more for the same kitchen", () => {
    const measurements = { floorAreaSqFt: 150, cabinetRunFt: 25, lightFixtures: 6 };
    const totals = SCOPE_KEYS.map((key) => calculateKitchenEstimate(SCOPE_PRESETS[key].config, measurements, DEFAULT_ADJUSTMENTS).expected.total);
    expect(totals[0]).toBeGreaterThan(0);
    for (let i = 1; i < totals.length; i += 1) expect(totals[i]).toBeGreaterThan(totals[i - 1]);
  });
});

describe("suggestScope", () => {
  test("gives no scope until the main surfaces are rated", () => {
    expect(suggestScope(EMPTY_ASSESSMENT).scope).toBeNull();
    expect(suggestScope({ ...EMPTY_ASSESSMENT, cabinets: "good", worktops: "good" }).scope).toBeNull();
  });

  test("damaged cabinets mean complete; other wear means partial; all good means cosmetic", () => {
    const good = { cabinets: "good", worktops: "good", flooring: "good", walls: "good", plumbing: "good", electrical: "good" } as const;
    expect(suggestScope(good).scope).toBe("cosmetic");
    expect(suggestScope({ ...good, walls: "worn" }).scope).toBe("cosmetic");
    expect(suggestScope({ ...good, worktops: "worn", flooring: "worn" }).scope).toBe("partial");
    expect(suggestScope({ ...good, flooring: "damaged" })).toMatchObject({ scope: "partial" });
    expect(suggestScope({ ...good, flooring: "damaged" }).reason).toContain("flooring");
    expect(suggestScope({ ...good, worktops: "damaged" }).reason).toContain("countertops");
    expect(suggestScope({ ...good, cabinets: "damaged" }).scope).toBe("complete");
  });
});
