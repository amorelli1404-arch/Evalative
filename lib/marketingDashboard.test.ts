import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dashboardHref, decisionHref, pictureHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS, MONTHLY_BILL, MONTHLY_COST, PICTURE_SIZES, pictureSrc } from "../components/marketing/dashboard/views";
import PICTURES from "../components/marketing/dashboard/pictures.json";
import { BILL_ITEMS, TOTALS, TOUR_ITEM_VALUES, tourBill, tourSummary } from "../components/marketing/chapters/tourData";
import { SAMPLES } from "./marketingSamples";

// The homepage's dashboard sample and the two totals beside each other: a visitor can add them up.

const dollars = (text: string) => Number(text.replace(/[$,]/g, ""));

describe("the sample dashboard on the homepage", () => {
  it("shows a monthly bill whose printed lines add up to the printed total", () => {
    const sum = MONTHLY_BILL.reduce((total, [, value]) => total + dollars(value), 0);
    expect(sum).toBe(dollars(MONTHLY_COST));
  });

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

describe("the 3D home's bill", () => {
  for (const cut of ["landscape", "portrait"] as const) {
    it(`names only pieces this film shows, at the prices on their tags (${cut})`, () => {
      const steps = TOTALS[cut];
      const { lines } = tourBill(cut);
      BILL_ITEMS.forEach(([label, item], i) => {
        const at = steps.findIndex((s) => s.item === item);
        expect(at, label).toBeGreaterThanOrEqual(0);
        expect(steps[at].total - (steps[at - 1]?.total ?? 0), label).toBe(TOUR_ITEM_VALUES[item]);
        expect(lines[i]).toEqual([label, TOUR_ITEM_VALUES[item]]);
      });
    });

    it(`adds up to the film's total and counts every piece (${cut})`, () => {
      const { lines, total } = tourBill(cut);
      const summary = tourSummary(cut);
      expect(total).toBe(summary.total);
      expect(lines.reduce((sum, [, value]) => sum + value, 0)).toBe(summary.total);
      const rest = lines[lines.length - 1];
      expect(rest[1]).toBeGreaterThan(0);
      expect(Number(rest[0].split(" ")[0]) + lines.length - 1).toBe(summary.count);
    });
  }
});
