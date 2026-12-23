import { describe, expect, it } from "vitest";
import { HEAT_STOPS, LABEL_CAP, heatColour } from "../components/marketing/flight/heat";

// The start button of the 3D flight writes light letters on a heat map. However hot a visitor
// makes it, the letters must stay readable (WCAG AA for large text, 3:1).

const LETTERS = [255, 250, 240] as const; // evening.css --light
const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: readonly number[]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
const contrast = (a: readonly number[], b: readonly number[]) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe("the heat map in the start button", () => {
  it("runs from cold to hot, brighter at every step", () => {
    expect(HEAT_STOPS[0][0]).toBe(0);
    expect(HEAT_STOPS[HEAT_STOPS.length - 1][0]).toBe(1);
    for (let i = 1; i < HEAT_STOPS.length; i++) {
      expect(HEAT_STOPS[i][0]).toBeGreaterThan(HEAT_STOPS[i - 1][0]);
      expect(luminance(HEAT_STOPS[i][1])).toBeGreaterThan(luminance(HEAT_STOPS[i - 1][1]));
    }
  });

  it("keeps the letters readable at every temperature the middle can reach", () => {
    for (let at = 0; at <= LABEL_CAP; at += 0.01) expect(contrast(LETTERS, heatColour(at)), `at ${at.toFixed(2)}`).toBeGreaterThan(3.5);
  });

  it("stays inside the scale", () => {
    expect(heatColour(-1)).toEqual(HEAT_STOPS[0][1]);
    expect(heatColour(2)).toEqual(HEAT_STOPS[HEAT_STOPS.length - 1][1]);
  });
});
