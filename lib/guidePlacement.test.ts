import { describe, expect, test } from "vitest";
import { GUIDE_GAP, GUIDE_MARGIN, guideScrollBy, placeGuide, ringAround, type Box, type FreeArea, type GuidePlacement } from "./guidePlacement";

const TIP = { width: 312, height: 180 };
const DESKTOP: FreeArea = { left: 0, top: 88, right: 1440, bottom: 900 };
const PHONE: FreeArea = { left: 0, top: 56, right: 390, bottom: 786 };
const SMALL_PHONE: FreeArea = { left: 0, top: 56, right: 320, bottom: 510 };
const PHONE_TIP = { width: 366, height: 200 };

const boxOf = (placement: GuidePlacement, tip: { width: number; height: number }): Box => ({ left: placement.left, top: placement.top, ...tip });
const overlaps = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const isInside = (box: Box, area: FreeArea) => box.left >= area.left && box.top >= area.top && box.left + box.width <= area.right && box.top + box.height <= area.bottom;

describe("placeGuide", () => {
  test("stands to the right of a sidebar, pointing at it", () => {
    const placed = placeGuide({ left: 25, top: 200, width: 214, height: 480 }, TIP, DESKTOP);
    expect(placed.side).toBe("right");
    expect(placed.left).toBe(239 + GUIDE_GAP);
    expect(placed.arrow).not.toBeNull();
  });

  test("stands under the far end of a wide card, so the answer below it stays readable", () => {
    const placed = placeGuide({ left: 264, top: 104, width: 1164, height: 445 }, TIP, DESKTOP);
    expect(placed.side).toBe("below");
    expect(placed.top).toBe(549 + GUIDE_GAP);
    expect(placed.left).toBe(1428 - TIP.width);
  });

  test("stands above a bar at the bottom of a phone", () => {
    const placed = placeGuide({ left: 0, top: 786, width: 390, height: 58 }, PHONE_TIP, PHONE);
    expect(placed.side).toBe("above");
    expect(placed.top + PHONE_TIP.height).toBe(786 - GUIDE_GAP);
  });

  test("goes left of a control at the right edge when nothing else fits", () => {
    const placed = placeGuide({ left: 1112, top: 100, width: 316, height: 780 }, TIP, DESKTOP);
    expect(placed.side).toBe("left");
    expect(overlaps(boxOf(placed, TIP), { left: 1112, top: 100, width: 316, height: 780 })).toBe(false);
  });

  test("is in the corner without a control, and above the bar on a phone", () => {
    expect(placeGuide(null, TIP, DESKTOP)).toEqual({ left: 1440 - GUIDE_MARGIN - TIP.width, top: 900 - GUIDE_MARGIN - TIP.height, side: "docked", arrow: null });
    expect(placeGuide(null, PHONE_TIP, PHONE)).toMatchObject({ left: 12, top: 786 - GUIDE_MARGIN - PHONE_TIP.height, side: "docked" });
  });

  test("docks when a control fills the screen", () => {
    expect(placeGuide({ left: 16, top: 70, width: 358, height: 1100 }, PHONE_TIP, PHONE).side).toBe("docked");
  });

  test("does not point at a control that has been scrolled out of sight", () => {
    const placed = placeGuide({ left: 264, top: -700, width: 1164, height: 300 }, TIP, DESKTOP);
    expect(isInside(boxOf(placed, TIP), DESKTOP)).toBe(true);
    expect(placed.arrow).toBeNull();
  });

  test("never leaves the screen, and covers its control only when no side has room", () => {
    const screens = [{ area: DESKTOP, tip: TIP }, { area: PHONE, tip: PHONE_TIP }, { area: SMALL_PHONE, tip: { width: 296, height: 220 } }];
    for (const { area, tip } of screens) {
      for (let top = -400; top < area.bottom + 400; top += 53) {
        for (const [width, height] of [[80, 40], [area.right - 32, 60], [area.right - 32, 420], [area.right * 0.3, 700]]) {
          for (const left of [16, area.right - 16 - width]) {
            const target = { left, top, width, height };
            const placed = placeGuide(target, tip, area);
            expect(isInside(boxOf(placed, tip), area), JSON.stringify({ target, placed })).toBe(true);
            if (placed.side !== "docked") expect(overlaps(boxOf(placed, tip), target), JSON.stringify({ target, placed })).toBe(false);
          }
        }
      }
    }
  });
});

describe("guideScrollBy", () => {
  test("leaves the page alone when both are in view", () => {
    expect(guideScrollBy({ left: 1110, top: 208, width: 318, height: 40 }, TIP, DESKTOP)).toBe(0);
  });

  test("brings a control to the top when its tooltip would not fit where it is", () => {
    const target = { left: 264, top: 400, width: 1164, height: 445 };
    const by = guideScrollBy(target, TIP, DESKTOP);
    expect(by).toBeGreaterThan(0);
    expect(placeGuide({ ...target, top: target.top - by }, TIP, DESKTOP).side).toBe("below");
  });

  test("scrolls no further than it takes to stand below a control low on the screen", () => {
    const target = { left: 289, top: 690, width: 1114, height: 44 };
    const by = guideScrollBy(target, TIP, DESKTOP);
    expect(placeGuide({ ...target, top: target.top - by }, TIP, DESKTOP).side).toBe("below");
    expect(placeGuide({ ...target, top: target.top - by + 1 }, TIP, DESKTOP).side).not.toBe("below");
  });

  test("scrolls up for a control above the screen", () => {
    expect(guideScrollBy({ left: 16, top: -900, width: 358, height: 44 }, PHONE_TIP, PHONE)).toBeLessThan(0);
  });

  test("starts a control taller than the screen at its top", () => {
    const by = guideScrollBy({ left: 16, top: 500, width: 358, height: 1100 }, PHONE_TIP, PHONE);
    expect(500 - by).toBeGreaterThanOrEqual(PHONE.top);
    expect(500 - by).toBeLessThan(PHONE.top + 40);
  });
});

describe("ringAround", () => {
  test("stands a little off the control and inside the screen", () => {
    expect(ringAround({ left: 100, top: 100, width: 50, height: 40 }, 390)).toEqual({ left: 94, top: 94, width: 62, height: 52 });
    const ring = ringAround({ left: 0, top: 786, width: 390, height: 58 }, 390);
    expect(ring.left).toBeGreaterThanOrEqual(0);
    expect(ring.left + ring.width).toBeLessThanOrEqual(390);
  });
});
