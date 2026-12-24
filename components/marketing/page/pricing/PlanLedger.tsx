// components/marketing/page/pricing/PlanLedger.tsx
//
// "Compare every feature": one plain table. The names and prices of the plans
// stay in view under the site's header while one reads down the lines.
//
// Phones have room for one plan at a time. Three radio buttons choose it, and
// CSS alone does the rest (pricing-page.css, :has), so it works without
// JavaScript; a browser that can't do that shows the three columns.
//
// Every value is in the HTML in words. Where three columns stand side by side,
// "Included" and "Not included" are drawn as a check mark and a short line.

import Link from "next/link";
import { isApiConfigured, whenServiceIsOn } from "../../../../lib/api/config";
import LineReveal from "../../motion/LineReveal";
import { PLANS, type Plan } from "../../plans/data";

/** Is the feature part of the plan? Every feature listed can be tried today, in the sample answers or a sample dashboard. */
type Row = { feature: string } & Record<Plan["id"], boolean>;

const ROWS: Row[] = [
  { feature: "A clear answer for our sample home", free: true, pro: true, max: true },
  ...(isApiConfigured() ? [{ feature: "One home looked up by its address", free: true, pro: true, max: true }] : []),
  { feature: "The reason, and the math behind it", free: true, pro: true, max: true },
  { feature: "Full dashboard for a home", free: false, pro: true, max: true },
  { feature: "Your own numbers, for up to 12 homes", free: false, pro: true, max: true },
  { feature: "Monthly costs and rental income", free: false, pro: true, max: true },
  { feature: whenServiceIsOn("Similar homes nearby", "Similar homes (example prices)"), free: false, pro: true, max: true },
  { feature: "Try out different numbers", free: false, pro: true, max: true },
  { feature: whenServiceIsOn("Neighborhood facts", "Neighborhood facts (example figures)"), free: false, pro: true, max: true },
  { feature: "A check of what you can afford", free: false, pro: true, max: true },
  { feature: "Kitchen cost planner, with a summary for contractors", free: false, pro: true, max: true },
  { feature: "A report to print or save as a PDF", free: false, pro: true, max: true },
  { feature: "Four big decisions, including refinancing", free: false, pro: false, max: true },
  { feature: "Renovation costs, brought up to date", free: false, pro: false, max: true },
  { feature: "What if mortgage rates change?", free: false, pro: false, max: true },
];

function Value({ value }: { value: boolean }) {
  return (
    <span className={value ? "plan-table__yes" : "plan-table__no"}>
      <span>{value ? "Included" : "Not included"}</span>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d={value ? "M1.5 10.6 6.3 15.4 15.5 5" : "M1 10h10"} />
      </svg>
    </span>
  );
}

export default function PlanLedger() {
  return (
    <section id="compare" data-hour="late" data-theme="ink" aria-labelledby="compare-title" className="chapter mk-focus-dark pricing-compare">
      <div className="wrap">
        <div className="pricing-head">
          <h2 id="compare-title" tabIndex={-1} className="title">
            <LineReveal text="Compare every feature" />
          </h2>
          <p className="lede">
            A check mark means it&apos;s part of the plan. Need just one answer? Ask for a <Link href="/property-report">one-time report</Link>. Work with
            clients? See <Link href="/contact-sales">Real Estate Professionals</Link>.
            {isApiConfigured() ? " Until paid plans open, a free account opens the full dashboard for the one home it looks up." : null}
          </p>
        </div>

        <div className="plan-table">
          <fieldset className="plan-table__pick">
            <legend className="sr-only">Show one plan</legend>
            {PLANS.map((p) => (
              <label key={p.id} htmlFor={`compare-${p.id}`}>
                <input id={`compare-${p.id}`} type="radio" name="compare-plan" value={p.id} defaultChecked={p.id === "pro"} className="sr-only" />
                <span>
                  {p.name} <span>{p.price}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <table>
            <caption className="sr-only">What the Free, Pro and Max plans include.</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Feature</span>
                </th>
                {PLANS.map((p) => (
                  <th key={p.id} scope="col" data-plan={p.id}>
                    {p.name}{" "}
                    <span>
                      {p.price}
                      {p.demo ? " a month" : null}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.feature}>
                  <th scope="row">{row.feature}</th>
                  {PLANS.map((p) => (
                    <td key={p.id} data-plan={p.id}>
                      <Value value={row[p.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
