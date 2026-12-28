import { describe, expect, test } from "vitest";
import { TOOLTIP_GAP, TOOLTIP_MARGIN, TOOLTIP_MAX_WIDTH, placeTooltip, tooltipWidth } from "./tooltipPlacement";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1440, height: 900 };
const TIP_HEIGHT = 96;

describe("tooltipWidth", () => {
  test("is the full width on a wide screen and leaves a margin each side on a narrow one", () => {
    expect(tooltipWidth(1440)).toBe(TOOLTIP_MAX_WIDTH);
    expect(tooltipWidth(375)).toBe(TOOLTIP_MAX_WIDTH);
    expect(tooltipWidth(280)).toBe(280 - TOOLTIP_MARGIN * 2);
    expect(tooltipWidth(0)).toBe(0);
  });
});

describe("placeTooltip", () => {
  test("centers the tooltip under the word when there is room", () => {
    // Arrange
    const anchor = { left: 600, top: 200, width: 100, height: 16 };

    // Act
    const placed = placeTooltip(anchor, TIP_HEIGHT, DESKTOP);

    // Assert
    expect(placed.side).toBe("below");
    expect(placed.left).toBe(650 - TOOLTIP_MAX_WIDTH / 2);
    expect(placed.top).toBe(216 + TOOLTIP_GAP);
  });

  test("stays inside a 375px viewport for a word at either edge", () => {
    const edges = [{ left: 0, top: 100, width: 60, height: 16 }, { left: 320, top: 100, width: 55, height: 16 }, { left: 160, top: 100, width: 50, height: 16 }];

    edges.forEach((anchor) => {
      const placed = placeTooltip(anchor, TIP_HEIGHT, PHONE);

      expect(placed.left).toBeGreaterThanOrEqual(TOOLTIP_MARGIN);
      expect(placed.left + placed.width).toBeLessThanOrEqual(PHONE.width - TOOLTIP_MARGIN);
    });
  });

  test("flips above the word when there is no room below", () => {
    const anchor = { left: 100, top: 620, width: 60, height: 16 };

    const placed = placeTooltip(anchor, TIP_HEIGHT, PHONE);

    expect(placed.side).toBe("above");
    expect(placed.top + TIP_HEIGHT).toBe(620 - TOOLTIP_GAP);
  });

  test("counts a bar at the top or the bottom as no room", () => {
    const withBars = { ...PHONE, topBar: 56, bottomBar: 60 };

    expect(placeTooltip({ left: 100, top: 480, width: 60, height: 16 }, TIP_HEIGHT, PHONE).side).toBe("below");
    expect(placeTooltip({ left: 100, top: 480, width: 60, height: 16 }, TIP_HEIGHT, withBars).side).toBe("above");
    expect(placeTooltip({ left: 100, top: 400, width: 60, height: 16 }, 360, withBars).top).toBe(56 + TOOLTIP_MARGIN);
  });

  test("stays below when there is even less room above", () => {
    const anchor = { left: 100, top: 20, width: 60, height: 16 };

    const placed = placeTooltip(anchor, 400, { width: 375, height: 200 });

    expect(placed.side).toBe("below");
  });

  test("never places the tooltip above the top of the viewport", () => {
    const anchor = { left: 100, top: 150, width: 60, height: 16 };

    const placed = placeTooltip(anchor, 400, { width: 375, height: 220 });

    expect(placed.top).toBeGreaterThanOrEqual(TOOLTIP_MARGIN);
  });

  test("does not change the anchor it is given", () => {
    const anchor = Object.freeze({ left: 10, top: 10, width: 40, height: 16 });

    expect(() => placeTooltip(anchor, TIP_HEIGHT, PHONE)).not.toThrow();
  });
});
