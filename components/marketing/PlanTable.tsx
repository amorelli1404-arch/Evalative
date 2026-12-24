// components/marketing/PlanTable.tsx
//
// "Compare every feature": what each plan includes, in words as well as marks.
// Every feature listed can be tried today, in the sample comparisons or a
// sample dashboard. On a phone the three columns stay beside the feature.

import { PLANS, type Plan } from "./plans/data";

type Row = { feature: string } & Record<Plan["id"], boolean>;

const row = (feature: string, free: boolean, pro: boolean): Row => ({ feature, free, pro, max: true });

const ROWS: readonly Row[] = [
  row("A clear answer for our sample home", true, true),
  row("The reason, and the math behind it", true, true),
  row("Full dashboard for a home", false, true),
  row("Your own numbers, for up to 12 homes", false, true),
  row("Monthly costs and rental return", false, true),
  row("Similar homes (example prices)", false, true),
  row("What-if calculator", false, true),
  row("Neighborhood facts (example figures)", false, true),
  row("A check of what you can afford", false, true),
  row("Kitchen cost planner, with a summary for contractors", false, true),
  row("A report to print or save as a PDF", false, true),
  row("Four big decisions, including refinancing", false, false),
  row("Renovation costs, brought up to date", false, false),
  row("What if mortgage rates change?", false, false),
];

function Mark({ isIncluded }: { isIncluded: boolean }) {
  return (
    <>
      <span className="sr-only">{isIncluded ? "Included" : "Not included"}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={isIncluded ? "m4 10.5 4 4 8-9" : "M6 10h8"} />
      </svg>
    </>
  );
}

export default function PlanTable() {
  return (
    <table className="plan-table">
      <caption className="sr-only">What the Free, Pro and Max plans include</caption>
      <thead>
        <tr>
          <th scope="col">Feature</th>
          {PLANS.map(({ id, name, price, demo }) => (
            <th key={id} scope="col">
              {name}
              <span>
                {price}
                {demo ? " a month" : ""}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((item) => (
          <tr key={item.feature}>
            <th scope="row">{item.feature}</th>
            {PLANS.map(({ id }) => (
              <td key={id} data-included={item[id]}>
                <Mark isIncluded={item[id]} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
