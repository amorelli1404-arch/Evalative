// components/marketing/tours/TwoTotals.tsx
//
// What the 3D walk was for, in two short bills side by side: the 3D home adds
// up its furniture, the dashboard adds up what the sample home costs a month.
// Both are sums a visitor can check. The left one follows the film that was
// shown (two cuts, two totals: chapters/tourData.ts); the right one comes from
// the dashboard's own formula (dashboard/views.ts). Nothing is typed in here.

import { StatusTag } from "../ui";
import { TOUR_COPY, formatUSD, tourBill, tourTotalSentence, type TourCut } from "../chapters/tourData";
import { MONTHLY_BILL, MONTHLY_COST } from "../dashboard/views";

type Line = readonly [label: string, value: string];

function Lines({ lines }: { lines: readonly Line[] }) {
  return (
    <dl className="bill__lines">
      {lines.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function TwoTotals({ cut }: { cut: TourCut }) {
  const { lines, total } = tourBill(cut);
  return (
    <div className="bills">
      <section aria-labelledby="bill-3d" className="bill" data-rise="">
        <h4 id="bill-3d" className="title title--sm">
          In the 3D home
        </h4>
        <Lines lines={lines.map(([label, value]) => [label, formatUSD(value)] as const)} />
        <p className="bill__label">{TOUR_COPY.totalCaption}</p>
        {/* The visible figure is aria-hidden; the sr-only sentence reads the same numbers once. */}
        <p className="figure bill__total" aria-hidden="true" data-tour-end-total="">
          {formatUSD(total)}
        </p>
        <p className="sr-only" data-tour-total-sentence="">
          {tourTotalSentence(cut)}
        </p>
        <StatusTag tone="demo" onDark>
          {TOUR_COPY.cornerLabel}
        </StatusTag>
      </section>

      <section aria-labelledby="bill-dashboard" className="bill" data-rise="">
        <h4 id="bill-dashboard" className="title title--sm">
          In your dashboard
        </h4>
        <Lines lines={MONTHLY_BILL} />
        <p className="bill__label">What the home costs a month</p>
        <p className="figure bill__total" data-dashboard-total="">
          {MONTHLY_COST}
        </p>
        <StatusTag tone="sample" onDark>
          Sample home
        </StatusTag>
      </section>
    </div>
  );
}
