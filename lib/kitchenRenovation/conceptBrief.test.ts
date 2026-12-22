import { describe, expect, test } from "vitest";
import { COLOR_KEYS, LOOK_KEYS, buildConceptBrief } from "./conceptBrief";
import { SCOPE_PRESETS } from "./presets";

const CONFIG = SCOPE_PRESETS.complete.config;

describe("buildConceptBrief", () => {
  test("names the choices, the look and the colors", () => {
    const brief = buildConceptBrief({ config: CONFIG, look: "farmhouse", colors: "green", description: "Brighter lighting" });
    expect(brief).toContain("semi-custom cabinets");
    expect(brief).toContain("quartz countertops");
    expect(brief).toMatch(/farmhouse/i);
    expect(brief).toMatch(/green/i);
    expect(brief).toContain("Brighter lighting");
  });

  test("keeps the room's geometry and says it is a concept", () => {
    const brief = buildConceptBrief({ config: CONFIG, look: "", colors: "", description: "" });
    expect(brief).toContain("Keep the walls, windows, doors and ceiling height");
    expect(brief).toContain("Keep the sink, range and appliances where they are");
    expect(brief).toMatch(/concept, not a prediction/i);
  });

  test("allows a new layout inside the same walls", () => {
    const brief = buildConceptBrief({ config: { ...CONFIG, layoutChange: true }, look: "", colors: "", description: "" });
    expect(brief).toContain("inside the same walls");
    expect(brief).not.toContain("where they are");
  });

  test("works with empty text and unknown choices, leaving no empty line labels", () => {
    const brief = buildConceptBrief({ config: CONFIG, look: "", colors: "nonsense", description: "   " });
    expect(brief).not.toMatch(/Style:|Colors:|In my words:|undefined|nonsense/);
  });

  test("holds no price or value for any choice", () => {
    for (const { config } of Object.values(SCOPE_PRESETS)) {
      for (const look of LOOK_KEYS) {
        for (const colors of COLOR_KEYS) expect(buildConceptBrief({ config, look, colors, description: "" })).not.toMatch(/\$|\bcost|\bprice|\bvalue|\bUSD/i);
      }
    }
  });

  test("takes dollar amounts out of the user's own words", () => {
    const brief = buildConceptBrief({ config: CONFIG, look: "", colors: "", description: "Keep it under $45,000 or $45k, new range" });
    expect(brief).not.toMatch(/\$|45/);
    expect(brief).toContain("new range");
  });

  test("keeps the words around a removed amount apart", () => {
    const brief = buildConceptBrief({ config: CONFIG, look: "", colors: "", description: "Counters for $9,999 please, floor for $2k, then paint" });
    expect(brief).toContain("Counters for (amount left out) please, floor for (amount left out), then paint");
  });

  test("says what stays when nothing is chosen", () => {
    const extras = Object.fromEntries(Object.keys(CONFIG.extras).map((key) => [key, false])) as typeof CONFIG.extras;
    const brief = buildConceptBrief({ config: { ...CONFIG, cabinets: "retain", worktop: "retain", flooring: "retain", extras }, look: "", colors: "", description: "" });
    expect(brief).toContain("the existing cabinets, unchanged");
  });
});
