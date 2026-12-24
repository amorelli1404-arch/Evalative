import { describe, expect, it } from "vitest";
import { TAPES, renovationTape } from "./calcTape";
import { SAMPLES, SAMPLE_ORDER } from "./marketingSamples";

const printed = (figure: string) => Number(figure.replace(/[$,%]/g, ""));

describe("the printed tape", () => {
  it("ends on the figure the card shows", () => {
    for (const id of SAMPLE_ORDER) {
      const last = TAPES[id][TAPES[id].length - 1];
      expect(last.op).toBe("=");
      expect(last.figure).toBe(SAMPLES[id].number.replace("+", ""));
    }
  });

  it("adds up to the dollar, from the figures as printed", () => {
    for (const id of ["rent_vs_buy", "sell_vs_rent"] as const) {
      const lines = TAPES[id].slice(0, -1);
      const total = lines.reduce((sum, l) => sum + (l.op === "−" ? -1 : 1) * printed(l.figure), 0);
      expect({ id, total }).toEqual({ id, total: printed(TAPES[id][lines.length].figure) });
    }
  });

  it("renovation: cost × share × factor = value, ÷ cost = return", () => {
    for (const kind of ["minor_kitchen_remodel", "major_kitchen_remodel"] as const) {
      const [cost, share, local, value, by, result] = renovationTape(kind).map((l) => printed(l.figure));
      expect({ kind, value }).toEqual({ kind, value: Math.round(cost * share * local) });
      expect(by).toBe(cost);
      expect({ kind, result }).toEqual({ kind, result: Math.round((value / by) * 100) });
    }
  });
});
