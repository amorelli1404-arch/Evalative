import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dashboardHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS, PICTURE_SIZES, pictureSrc } from "../components/marketing/dashboard/views";
import PICTURES from "../components/marketing/dashboard/pictures.json";
import { SAMPLE_VALUATION } from "./marketingValuation";

// The pages of the sample dashboard on the homepage: the words agree with the pictures.

/** The figures read in each wide picture (scripts/build-dashboard-pictures.mjs). */
const inPicture: Record<string, readonly string[]> = PICTURES;

describe("the sample dashboard on the homepage", () => {
  it("names the sample valuation's own figures", () => {
    const { text } = DASHBOARD_VIEWS.find(({ id }) => id === "valuations")!;
    expect(text.match(/\$[\d,]*\d/g)).toEqual([SAMPLE_VALUATION.low, SAMPLE_VALUATION.high, SAMPLE_VALUATION.midpoint]);
  });

  it("names only figures that can be read in the pictures", () => {
    for (const { id, text } of DASHBOARD_VIEWS) {
      expect(inPicture[id], id).toBeDefined();
      // The list of today is the one page without an amount.
      if (id !== "home") expect(inPicture[id], id).not.toHaveLength(0);
      for (const figure of text.match(/\$[\d,]*\d/g) ?? []) expect(inPicture[id], `${figure} on ${id}`).toContain(figure);
    }
  });

  it("has a picture of every page in every size", () => {
    for (const { id } of DASHBOARD_VIEWS) {
      for (const { name } of PICTURE_SIZES) expect(existsSync(join(process.cwd(), "public", pictureSrc(id, name))), `${id} ${name}`).toBe(true);
    }
  });

  it("opens the page a picture shows, and the first page otherwise", () => {
    expect(DASHBOARD_VIEWS.map(({ id }) => dashboardHref(id))).toEqual([
      "/sample-dashboard?view=home",
      "/sample-dashboard?view=valuations",
      "/sample-dashboard?view=opportunities",
      "/sample-dashboard?view=listings",
      "/sample-dashboard?view=presentation",
    ]);
    expect(dashboardHref()).toBe("/sample-dashboard");
  });
});
