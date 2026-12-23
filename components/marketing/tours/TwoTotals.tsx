"use client";

// components/marketing/tours/TwoTotals.tsx
//
// What the 3D walk was for, in two short bills side by side: the 3D home adds
// up its furniture, the dashboard adds up what the sample home costs a month.
// Both are sums a visitor can check. The left one follows the film that was
// shown (two cuts, two totals: chapters/tourData.ts); the right one comes from
// the dashboard's own formula (dashboard/views.ts). Nothing is typed in here.
//
// On a phone the lines of a bill are a press away and its total stays in sight.
// Both layouts are in the page and the CSS shows one of them (tours.css), so it
// is right before the scripts come, and without them.

import { useRef } from "react";
import Fold from "../closing/Fold";
import { useFolds } from "../closing/useFolds";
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

function FoldedLines({ label, lines }: { label: string; lines: readonly Line[] }) {
  return (
    <Fold label={label} className="bill__fold">
      <Lines lines={lines} />
    </Fold>
  );
}

export default function TwoTotals({ cut }: { cut: TourCut }) {
  const root = useRef<HTMLDivElement>(null);
  useFolds(root);
  const { lines, total } = tourBill(cut);
  const pieces = lines.map(([label, value]) => [label, formatUSD(value)] as const);
  return (
    <div ref={root} className="bills">
      <section aria-labelledby="bill-3d" className="bill" data-rise="">
        <h4 id="bill-3d" className="title title--sm">
          In the 3D home
        </h4>
        <Lines lines={pieces} />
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
        <FoldedLines label="See the prices" lines={pieces} />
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
        <FoldedLines label="See the monthly costs" lines={MONTHLY_BILL} />
      </section>
    </div>
  );
}
