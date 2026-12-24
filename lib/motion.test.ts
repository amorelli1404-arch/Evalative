import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { COLORS, MOTION, SHADOW, TINT, TYPE, alpha } from "../components/dashboard/theme";
import {
  CHART_MS, COUNT_UP_MS, DRAW_MS, DURATION_MS, EASING, ENTRANCE_RISE_PX, ENTRANCE_TOTAL_MS, INTERACTION_MS, SETTLE_MS, SLIDE_MS, STAGGER_STEP_MS, countAt, easeOutCubic, prefersReducedMotion, scrollBehaviorFor, staggerDelayMs, transitionFor,
} from "./motion";

describe("easeOutCubic", () => {
  test("starts at 0, ends at 1 and is clamped outside that range", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(-3)).toBe(0);
    expect(easeOutCubic(7)).toBe(1);
  });

  test("moves fastest at the start", () => {
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(0.25)).toBeGreaterThan(0.25);
  });
});

describe("countAt", () => {
  test("starts at the old value and lands exactly on the new one", () => {
    expect(countAt(0, 425000, 0)).toBe(0);
    expect(countAt(0, 425000, 1)).toBe(425000);
    expect(countAt(0, 425000, 1.4)).toBe(425000);
  });

  test("never overshoots and never shows fractions of a whole-number target", () => {
    for (let step = 0; step <= 20; step += 1) {
      const shown = countAt(20243, 56421, step / 20);
      expect(Number.isInteger(shown)).toBe(true);
      expect(shown).toBeGreaterThanOrEqual(20243);
      expect(shown).toBeLessThanOrEqual(56421);
    }
  });

  test("counts down as well as up, and keeps one decimal for a decimal target", () => {
    expect(countAt(100, 0, 0.5)).toBe(13); // 100 - 100 x 0.875 = 12.5 -> 13
    expect(countAt(0, 6.8, 0.5)).toBe(6);  // 5.95 -> one decimal 6.0
    expect(countAt(0, 6.8, 1)).toBe(6.8);
  });

  test("shows the target straight away when either end is not a number", () => {
    expect(countAt(Number.NaN, 500, 0.3)).toBe(500);
    expect(countAt(0, Number.POSITIVE_INFINITY, 0.3)).toBe(Number.POSITIVE_INFINITY);
  });
});

const FEEDBACK_MIN_MS = 100;
const FEEDBACK_MAX_MS = 250;

describe("motion tokens", () => {
  test("every interface-feedback duration sits inside the 100-250ms band", () => {
    // Arrange
    const { press, hover, dropdown, tab, dialog, sidebar } = INTERACTION_MS;
    const durations = [press, hover, dropdown, tab, dialog, sidebar, DURATION_MS.fast, DURATION_MS.base, DURATION_MS.slow];

    // Assert
    durations.forEach((ms) => {
      expect(ms).toBeGreaterThanOrEqual(FEEDBACK_MIN_MS);
      expect(ms).toBeLessThanOrEqual(FEEDBACK_MAX_MS);
    });
    expect(DURATION_MS.fast).toBeLessThan(DURATION_MS.base);
    expect(DURATION_MS.base).toBeLessThan(DURATION_MS.slow);
  });

  test("a data animation is over within half a second, and a redraw is quicker than the first drawing", () => {
    [COUNT_UP_MS, CHART_MS, DRAW_MS, SETTLE_MS, SLIDE_MS].forEach((ms) => expect(ms).toBeLessThanOrEqual(500));
    expect(CHART_MS).toBeLessThan(DRAW_MS);
  });

  test("cards arrive by a small rise, and the last one has settled in time", () => {
    expect(ENTRANCE_RISE_PX).toBeLessThanOrEqual(8);
    expect(STAGGER_STEP_MS).toBe(40);
    expect(staggerDelayMs(20, STAGGER_STEP_MS, ENTRANCE_TOTAL_MS - SLIDE_MS) + SLIDE_MS).toBeLessThanOrEqual(ENTRANCE_TOTAL_MS);
  });

  test("the theme exposes the same numbers", () => {
    expect([MOTION.fastMs, MOTION.baseMs, MOTION.slowMs]).toEqual([DURATION_MS.fast, DURATION_MS.base, DURATION_MS.slow]);
    expect([MOTION.countUpMs, MOTION.drawMs, MOTION.chartMs, MOTION.settleMs, MOTION.slideMs]).toEqual([COUNT_UP_MS, DRAW_MS, CHART_MS, SETTLE_MS, SLIDE_MS]);
  });
});

describe("transitionFor", () => {
  test("builds one clause per property at the chosen speed", () => {
    expect(transitionFor(["opacity", "transform"], "fast")).toBe("opacity 140ms ease, transform 140ms ease");
  });

  test("defaults to the base speed and accepts another easing", () => {
    expect(transitionFor(["color"])).toBe("color 180ms ease");
    expect(transitionFor(["transform"], "slow", EASING.editorial)).toBe("transform 220ms cubic-bezier(0.16, 1, 0.3, 1)");
  });

  test("is empty for no properties", () => {
    expect(transitionFor([])).toBe("");
  });
});

describe("staggerDelayMs", () => {
  test("grows by the step and stops at the cap", () => {
    expect(staggerDelayMs(0, 60)).toBe(0);
    expect(staggerDelayMs(2, 60)).toBe(120);
    expect(staggerDelayMs(9, 60)).toBe(DURATION_MS.base);
    expect(staggerDelayMs(9, 60, 300)).toBe(300);
  });

  test("never returns a negative or non-numeric delay", () => {
    expect(staggerDelayMs(-3, 60)).toBe(0);
    expect(staggerDelayMs(Number.NaN, 60)).toBe(0);
    expect(staggerDelayMs(2, 60, -10)).toBe(0);
  });
});

describe("scrollBehaviorFor / prefersReducedMotion", () => {
  test("scripted scrolls jump for readers who asked for reduced motion", () => {
    expect(scrollBehaviorFor(true)).toBe("auto");
    expect(scrollBehaviorFor(false)).toBe("smooth");
  });

  test("reports no preference where there is no window", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe("alpha", () => {
  test("turns a palette hex into an rgba() at the given opacity", () => {
    expect(alpha("#D9786C", 0.22)).toBe("rgba(217, 120, 108, 0.22)");
    expect(alpha("#14161a", 0.85)).toBe("rgba(20, 22, 26, 0.85)");
  });

  test("clamps the opacity to 0..1", () => {
    expect(alpha("#000000", 4)).toBe("rgba(0, 0, 0, 1)");
    expect(alpha("#000000", -1)).toBe("rgba(0, 0, 0, 0)");
  });

  test("returns anything that is not a six-digit hex unchanged", () => {
    expect(alpha("#fff", 0.5)).toBe("#fff");
    expect(alpha("var(--ws-ink)", 0.5)).toBe("var(--ws-ink)");
  });

  test("the named tints and shadows are derived from palette colors", () => {
    expect(TINT.accentBand).toBe(alpha(COLORS.accent, 0.16));
    expect(TINT.canvasScrim).toBe(alpha(COLORS.canvas, 0.85));
    expect(SHADOW.popover).toBe("0 8px 24px rgba(0, 0, 0, 0.35)");
  });
});

/** The size range of a role in pixels: both ends of a clamp(), or the one fixed size. */
function sizeRange(fontSize: string): [number, number] {
  const rems = (fontSize.match(/[\d.]+rem/g) ?? []).map((rem) => parseFloat(rem) * 16);
  return [rems[0], rems[rems.length - 1]];
}

describe("type scale", () => {
  test("every role is the size the scale sets, on a phone and on a desktop", () => {
    expect(sizeRange(TYPE.pageTitle.fontSize)).toEqual([26, 36]);
    expect(sizeRange(TYPE.viewTitle.fontSize)).toEqual([24, 30]);
    expect(sizeRange(TYPE.sectionTitle.fontSize)).toEqual([19, 22]);
    expect(sizeRange(TYPE.subTitle.fontSize)).toEqual([17, 17]);
    expect(sizeRange(TYPE.heroFigure.fontSize)).toEqual([30, 38]);
    expect(sizeRange(TYPE.figureLarge.fontSize)).toEqual([26, 26]);
    expect(sizeRange(TYPE.stat.fontSize)).toEqual([22, 22]);
  });

  test("display roles step down in size from view title to sub-title", () => {
    expect(parseFloat(TYPE.figureLarge.fontSize)).toBeGreaterThan(parseFloat(TYPE.stat.fontSize));
    expect(TYPE.viewTitle.fontWeight).toBe(TYPE.subTitle.fontWeight);
  });

  test("figures are tabular", () => {
    expect(TYPE.figure.fontVariantNumeric).toContain("tabular-nums");
    expect(TYPE.stat.fontVariantNumeric).toContain("tabular-nums");
  });
});

describe("app/globals.css mirrors the tokens", () => {
  const css = readFileSync(resolve(process.cwd(), "app/globals.css"), "utf8");
  const cssVariable = (name: string): string | null => {
    const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
    return match ? match[1].trim() : null;
  };

  test("workspace color variables equal the theme palette", () => {
    // Arrange
    const pairs: Array<[string, string]> = [
      ["ws-canvas", COLORS.canvas], ["ws-sidebar", COLORS.sidebar], ["ws-inset", COLORS.inset], ["ws-accent-strong", COLORS.accentStrong], ["ws-accent-soft", COLORS.accentSoft], ["ws-paper", COLORS.paper], ["ws-hover", COLORS.hover], ["ws-raised", COLORS.raised],
      ["ws-line", COLORS.hairline], ["ws-line-strong", COLORS.lineStrong], ["ws-ink", COLORS.ink], ["ws-ink-muted", COLORS.inkMuted],
      ["ws-ink-faint", COLORS.inkFaint], ["ws-accent", COLORS.accent], ["ws-ochre", COLORS.ochre], ["ws-gold", COLORS.gold], ["ws-gold-light", COLORS.goldLight],
    ];

    // Assert
    pairs.forEach(([name, hex]) => expect(cssVariable(name)).toBe(hex));
  });

  test("duration variables equal the motion tokens", () => {
    expect(cssVariable("ws-fast")).toBe(`${DURATION_MS.fast}ms`);
    expect(cssVariable("ws-base")).toBe(`${DURATION_MS.base}ms`);
    expect(cssVariable("ws-slow")).toBe(`${DURATION_MS.slow}ms`);
    expect(cssVariable("ws-press")).toBe(`${INTERACTION_MS.press}ms`);
    expect(cssVariable("ws-menu")).toBe(`${INTERACTION_MS.dropdown}ms`);
    expect(cssVariable("ws-dialog")).toBe(`${INTERACTION_MS.dialog}ms`);
    expect(cssVariable("ws-step")).toBe(`${STAGGER_STEP_MS}ms`);
    expect(cssVariable("ws-chart")).toBe(`${CHART_MS}ms`);
    expect(cssVariable("ws-draw")).toBe(`${DRAW_MS}ms`);
    expect(cssVariable("ws-settle")).toBe(`${SETTLE_MS}ms`);
    expect(cssVariable("ws-slide")).toBe(`${SLIDE_MS}ms`);
  });

  test("sticky offsets read one header-height variable", () => {
    expect(cssVariable("ws-header-h")).toBe("var(--ws-bar-h)");
    expect(css).toContain("top: calc(var(--ws-header-h) + 11px)");
    expect(css).toContain("scroll-margin-top: calc(var(--ws-header-h) + 16px)");
  });

  test("no workspace rule hardcodes a duration outside the tokens", () => {
    // Arrange: everything from the workspace block onwards, comments removed.
    const workspace = css.slice(css.indexOf("Property workspace")).replace(/\/\*[\s\S]*?\*\//g, "");
    const withoutTokens = workspace.replace(/--ws-[a-z-]+:\s*\d+ms;/g, "");

    // Assert
    expect(withoutTokens).not.toMatch(/\d+ms/);
  });
});
