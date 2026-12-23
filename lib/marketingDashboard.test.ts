import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dashboardHref, decisionHref, pictureHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS, MONTHLY_COST, PICTURE_SIZES, pictureSrc } from "../components/marketing/dashboard/views";
import PICTURES from "../components/marketing/dashboard/pictures.json";
import { SAMPLES } from "./marketingSamples";

// The homepage's dashboard sample: a visitor can add it up.

const dollars = (text: string) => Number(text.replace(/[$,]/g, ""));

describe("the sample dashboard on the homepage", () => {
  it("names the engine's own figures beside the pictures", () => {
    const text = Object.fromEntries(DASHBOARD_VIEWS.map((view) => [view.id, view.text]));
    expect(text.capital_decision).toContain(SAMPLES.rent_vs_buy.number.replace("+", ""));
    expect(text.financial).toContain(MONTHLY_COST);
  });

  it("explains the largest figure of the costs picture: what is left after the rent", () => {
    const amounts = DASHBOARD_VIEWS.find((view) => view.id === "financial")!.text.match(/\$[\d,]+/g) ?? [];
    const [cost, rent, left] = amounts.map(dollars);
    expect(amounts).toHaveLength(3);
    expect(Math.abs(rent - cost)).toBe(left);
  });

  it("names only figures that can be read in the pictures", () => {
    for (const view of DASHBOARD_VIEWS) {
      for (const figure of view.text.match(/\$[\d,]+/g) ?? []) expect(PICTURES[view.id], `${figure} on ${view.id}`).toContain(figure);
    }
  });

  it("has a picture of every page in every size", () => {
    for (const view of DASHBOARD_VIEWS) {
      for (const size of PICTURE_SIZES) {
        expect(existsSync(join(process.cwd(), "public", pictureSrc(view.id, size.name))), `${view.id} ${size.name}`).toBe(true);
      }
    }
  });

  it("opens the page a picture shows", () => {
    expect(pictureHref("capital_decision")).toBe("/demo-dashboard-max?view=capital_decision&decision=all");
    expect(pictureHref("renovation")).toBe("/demo-dashboard-max?view=renovation");
  });

  it("opens the sample dashboard on the page asked for, and on the question otherwise", () => {
    expect(dashboardHref()).toBe("/demo-dashboard-max?view=capital_decision");
    expect(dashboardHref("financial")).toBe("/demo-dashboard-max?view=financial");
    expect(decisionHref("refinance")).toBe("/demo-dashboard-max?view=capital_decision&decision=refinance");
  });
});
