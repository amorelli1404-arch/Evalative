import { describe, expect, test } from "vitest";
import { COLORS } from "../components/dashboard/theme";

/** WCAG 2 relative luminance of a six-digit hex color. */
function luminance(hex: string): number {
  const channel = (start: number): number => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = [COLORS.canvas, COLORS.sidebar, COLORS.inset, COLORS.paper, COLORS.hover, COLORS.raised];
const TEXT_MINIMUM = 4.5;
const GRAPHIC_MINIMUM = 3;

describe("workspace palette contrast", () => {
  const textColours = { ink: COLORS.ink, inkMuted: COLORS.inkMuted, inkFaint: COLORS.inkFaint, accent: COLORS.accent, moss: COLORS.moss, ochre: COLORS.ochre, clay: COLORS.clay, slate: COLORS.slate };

  test.each(Object.entries(textColours))("%s is readable as text on every surface", (_name, color) => {
    SURFACES.forEach((surface) => expect(contrast(color, surface)).toBeGreaterThanOrEqual(TEXT_MINIMUM));
  });

  test("forest is a mark color: clear as a graphic, too dark for text", () => {
    SURFACES.forEach((surface) => expect(contrast(COLORS.forest, surface)).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM));
    expect(contrast(COLORS.forest, COLORS.raised)).toBeLessThan(TEXT_MINIMUM);
  });

  test("the primary action's label is readable on the accent fill", () => {
    expect(contrast(COLORS.canvas, COLORS.accent)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  test("text stays readable on the soft semantic fills", () => {
    const pairs: Array<[string, string]> = [
      [COLORS.ink, COLORS.accentSoft], [COLORS.inkMuted, COLORS.accentSoft], [COLORS.accent, COLORS.accentSoft],
      [COLORS.moss, COLORS.mossSoft], [COLORS.ochre, COLORS.ochreSoft], [COLORS.clay, COLORS.claySoft], [COLORS.slate, COLORS.slateSoft],
    ];
    pairs.forEach(([text, fill]) => expect(contrast(text, fill)).toBeGreaterThanOrEqual(TEXT_MINIMUM));
  });
});
