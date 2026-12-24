import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SITE } from "./design-tokens";

const css = readFileSync(resolve(__dirname, "../app/globals.css"), "utf8");

const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => channel(parseInt(hex.slice(at, at + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

describe("the look of the public pages", () => {
  it.each(Object.entries(SITE))("%s is the same in globals.css", (name, value) => {
    const variable = `--site-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    expect(css).toContain(`${variable}: ${value};`);
  });

  it("text is readable on both grounds", () => {
    for (const color of [SITE.text, SITE.muted, SITE.accent, SITE.success, SITE.warning, SITE.error])
      for (const ground of [SITE.ground, SITE.surface]) expect(contrast(color, ground), `${color} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });

  it("the edges of fields and the focus ring can be seen", () => {
    for (const color of [SITE.fieldLine, SITE.focus]) for (const ground of [SITE.ground, SITE.surface]) expect(contrast(color, ground)).toBeGreaterThanOrEqual(3);
  });
});
