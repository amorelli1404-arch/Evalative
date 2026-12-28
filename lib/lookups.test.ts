import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import LookupLine from "../components/dashboard/LookupLine";
import RateCredit from "../components/dashboard/RateCredit";
import { loadById } from "./lookups";

const textOf = (html: string) => html.replace(/<[^>]*>/g, "");

it("names what could not be loaded apart from what was found without a figure", async () => {
  const load = (id: string) => (id === "limited" ? Promise.reject(new Error("429")) : Promise.resolve({ days: id === "none" ? null : 31 }));
  expect(await loadById(["found", "limited", "none"], load)).toEqual({ found: { found: { days: 31 }, none: { days: null } }, failed: ["limited"] });
});

it("dates looked-up figures by the day of the lookup, says when it is not known, and never dates a sample", () => {
  const line = (props: { asOf: string | null; isDemo?: boolean }) => textOf(renderToString(createElement(LookupLine, { source: "RentCast", limitation: "Asking prices", ...props })));
  expect(line({ asOf: "2026-12-10" })).toBe("Source: RentCast · as of Dec 10, 2026. Asking prices. The date is the day we looked this up.");
  expect(line({ asOf: null })).toBe("Source: RentCast · date not reported. Asking prices.");
  expect(line({ asOf: "2026-12-10", isDemo: true })).toBe("Sample dataNot from RentCast. Asking prices.");
});

it("credits Freddie Mac with the week and a link", () => {
  const html = renderToString(createElement(RateCredit, { asOf: "2026-12-24" }));
  expect(textOf(html)).toContain("Source: Freddie Mac Primary Mortgage Market Survey · as of Dec 24, 2026.");
  expect(html).toContain('href="https://www.freddiemac.com/pmms"');
});
