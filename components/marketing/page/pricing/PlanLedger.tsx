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
import DashboardLink from "../../DashboardLink";
import LineReveal from "../../motion/LineReveal";
import { PLANS, type Plan } from "../../plans/data";

// true = part of the plan, and anyone can try it today in the demo or a sample dashboard;
// false = not part of the plan; "planned" = part of the plan, but nobody can use it yet;
// an object shows text, optionally marked planned.
type CompareValue = boolean | "planned" | { text: string; planned?: boolean };
type Row = { feature: string } & Record<Plan["id"], CompareValue>;

const planned = (text: string): CompareValue => ({ text, planned: true });

const GROUPS: { id: string; title: string; rows: Row[] }[] = [
  {
    id: "today",
    title: "Anyone can try these today in the samples",
    rows: [
      { feature: "Quick demo on a sample home", free: true, pro: true, max: true },
      { feature: "A clear verdict and the reason for it", free: true, pro: true, max: true },
      { feature: "The math behind the number", free: true, pro: true, max: true },
      { feature: "Full dashboard for a home", free: false, pro: true, max: true },
      { feature: "Monthly costs and rental return", free: false, pro: true, max: true },
      { feature: "Prices of similar homes nearby", free: false, pro: true, max: true },
      { feature: "What-if calculator", free: false, pro: true, max: true },
      { feature: "Neighborhood facts", free: false, pro: true, max: true },
      { feature: "Can you afford it? check", free: false, pro: true, max: true },
      { feature: "Kitchen cost planner and contractor brief", free: false, pro: true, max: true },
      { feature: "A report to print or save as a PDF", free: false, pro: true, max: true },
      { feature: "Compare homes you type in", free: false, pro: true, max: true },
      { feature: "Four big decisions, including refinancing", free: false, pro: false, max: true },
      { feature: "What a renovation costs at today's prices", free: false, pro: false, max: true },
      { feature: "What if mortgage rates change?", free: false, pro: false, max: true },
    ],
  },
  {
    id: "planned",
    title: "Planned, not ready to use yet",
    rows: [
      {
        feature: "Verdicts based on real market data",
        free: planned("3 a month"),
        pro: planned("Unlimited"),
        max: planned("Unlimited"),
      },
      { feature: "Real homes looked up by address", free: false, pro: planned("1"), max: planned("Up to 5") },
      { feature: "Monthly updates of your figures", free: false, pro: "planned", max: "planned" },
      { feature: "Decision journal: a dated record of each verdict", free: false, pro: "planned", max: "planned" },
      { feature: "Nearby Match: your verdict next to similar homes", free: false, pro: false, max: "planned" },
      { feature: "A longer report every quarter", free: false, pro: false, max: "planned" },
      { feature: "Early access to new features", free: false, pro: false, max: "planned" },
    ],
  },
];

function Value({ value }: { value: CompareValue }) {
  if (value === "planned") return <span className="plan-table__soon">Planned</span>;
  if (typeof value === "object") {
    return (
      <>
        {value.text}
        {value.planned ? <span className="plan-table__soon">, planned</span> : null}
      </>
    );
  }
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
            A check mark means the feature is part of that plan. You can try all of those today, without an account, in the{" "}
            <Link href="/#demo">quick demo</Link>, the <DashboardLink href="/demo-dashboard-pro?view=overview">sample Pro dashboard</DashboardLink> and the{" "}
            <DashboardLink href="/demo-dashboard-max?view=overview">sample Max dashboard</DashboardLink>. Market figures there are samples. Rows marked
            Planned can&apos;t be used yet.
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
            <caption className="sr-only">
              What the Free, Pro and Max plans include. Pro and Max are not on sale yet; rows marked Planned can&apos;t be used yet.
            </caption>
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
            {GROUPS.map((group) => (
              <tbody key={group.id}>
                <tr>
                  <th scope="rowgroup" colSpan={4}>
                    {group.title}
                  </th>
                </tr>
                {group.rows.map((row) => (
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
            ))}
          </table>
        </div>
      </div>
    </section>
  );
}
