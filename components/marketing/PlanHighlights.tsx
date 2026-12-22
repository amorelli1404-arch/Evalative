"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { useSeen } from "./cards/useSeen";
import { StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PlanHighlights.tsx
 *
 * What the two paid plans are designed to include, on /pricing below the
 * comparison (page/pricing-page.css). Prices are not repeated here;
 * PricingSection shows them. Payments are not live, so nothing here can be
 * bought.
 *
 * Each plan is a house cut open, still being built. Its lower floors have
 * walls and their lights on: the rooms one can already walk into, in
 * /demo-dashboard-pro or /demo-dashboard-max on sample data ("In sample
 * dashboard"). Above them there is only the timber frame, with the night
 * showing through: what is not built yet ("Planned"), written in the future
 * tense.
 */

type Status = "sample" | "planned";

interface Feature {
  title: string;
  body: string;
  status: Status;
  /** What stands on the floor of a wide room (public/houses). Decoration. */
  furniture?: readonly { src: string; width: number; height: number }[];
}

const PRO_FEATURES: Feature[] = [
  {
    title: "Financial and ROI modeling",
    body: "Return by project type, plus a financing calculator for the monthly cost.",
    status: "sample",
  },
  {
    title: "Market analysis and what-if builder",
    body: "Choose which comparable sales count, then test rate changes, holding periods and vacancy.",
    status: "sample",
  },
  {
    title: "Neighborhood analytics",
    body: "Local drivers and market momentum around the home.",
    status: "sample",
    furniture: [
      { src: "/houses/craftsman-dawn.webp", width: 860, height: 562 },
      { src: "/houses/cottage-dawn.webp", width: 860, height: 634 },
    ],
  },
  {
    title: "Unlimited evaluations",
    body: "Designed to let you run as many scenarios as you like on one property: renovate, sell, rent or buy.",
    status: "planned",
  },
  {
    title: "Monthly refreshes",
    body: "Will update prices, rents and mortgage rates each month, so the verdict can move with the market.",
    status: "planned",
  },
  {
    title: "Full Decision Journal",
    body: "Will log every verdict month by month, so you can see whether it still holds before you act.",
    status: "planned",
  },
  {
    title: "PDF report export",
    body: "Will produce a formal report you can share with co-buyers or lenders.",
    status: "planned",
  },
];

const MAX_FEATURES: Feature[] = [
  {
    title: "Capital decision engine",
    body: "Confidence-scored rent-vs-buy and sell-vs-rent recommendations from one set of assumptions.",
    status: "sample",
    furniture: [{ src: "/houses/scales-dusk.webp", width: 860, height: 420 }],
  },
  {
    title: "Up to five properties",
    body: "Will add a portfolio view to compare decisions across all of them side by side.",
    status: "planned",
  },
  {
    title: "Dynamic renovation ROI engine",
    body: "Will adjust recoup rates for current material and labor cost movement, not a static average.",
    status: "planned",
  },
  {
    title: "Rate sensitivity tracking",
    body: "Will show how much your local market moves for every 1% change in mortgage rates.",
    status: "planned",
  },
  {
    title: "Nearby Match",
    body: "Will set your verdict next to comparable homes around you, once a listings source is connected.",
    status: "planned",
  },
  {
    title: "Quarterly deep-dive report and early access",
    body: "Designed to add a fuller written report each quarter, and new features before general release.",
    status: "planned",
  },
];

const STATUS_LABEL: Record<Status, string> = {
  sample: "In sample dashboard",
  planned: "Planned",
};

const WINGS = [
  {
    id: "pro",
    name: "Pro",
    title: "Everything you need for one property",
    body: "The full deep-dive dashboard, designed to refresh every month. You can explore a sample of it today.",
    features: PRO_FEATURES,
  },
  {
    id: "max",
    name: "Max",
    title: "For bigger projects and capital moves",
    body: "Everything in Pro, plus extra decision engines and room for more than one property.",
    features: MAX_FEATURES,
  },
] as const;

/** The floors of one kind. The slab under or over them carries the status, so it is their heading. */
function Floors({ wing, status }: { wing: (typeof WINGS)[number]; status: Status }) {
  const id = `${wing.id}-${status}`;
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.45); // the lights go on where one can see it
  return (
    <div ref={ref} className={`floors floors--${status}`}>
      <h4 id={id} className="floors__slab">
        {STATUS_LABEL[status]}
      </h4>
      <ul aria-labelledby={id} className="floors__rooms">
        {wing.features
          .filter((f) => f.status === status)
          .map((f) => (
            <li key={f.title} className="chamber">
              <b>{f.title}</b>
              <span>{f.body}</span>
              {f.furniture ? (
                <i aria-hidden="true" className="chamber__floor">
                  {f.furniture.map((o) => (
                    <Image key={o.src} {...o} alt="" sizes="220px" />
                  ))}
                </i>
              ) : null}
            </li>
          ))}
      </ul>
    </div>
  );
}

/** The roof is still rafters too: a truss in front, the next one behind it. */
const ROOFS = {
  pro: {
    box: "0 0 540 150",
    far: "M62 146 270 34 478 146M270 34V146M166 90V146M374 90V146",
    ties: "M8 146 62 146M532 146 478 146M270 8V34",
    near: "M4 148 270 8 536 148M270 8V148M137 78V148M403 78V148M137 148 270 78 403 148",
  },
  max: {
    box: "0 0 540 190",
    far: "M206 186 356 52 506 186M356 52V186M281 119V186M431 119V186",
    ties: "M160 186H206M536 186H506M356 26V52",
    near: "M160 188 356 26 536 188M356 26V188M258 107V188M446 107V188M258 188 356 107 446 188M4 188V96M156 188V96M4 96H156M-4 98 80 4 164 98M80 4V96M4 188 156 96M4 96 156 188",
  },
} as const;

function Roof({ id }: { id: keyof typeof ROOFS }) {
  const r = ROOFS[id];
  return (
    <svg viewBox={r.box} preserveAspectRatio="none" fill="none" aria-hidden="true" className={`cutaway__roof cutaway__roof--${id}`}>
      <path d={r.far} className="stick stick--far" />
      <path d={r.ties} className="stick stick--tie" />
      <path d={r.near} className="stick stick--shade" />
      <path d={r.near} className="stick" />
    </svg>
  );
}

export default function PlanHighlights() {
  return (
    <section aria-labelledby="plan-highlights-title" className="page-wrap highlights">
      <div className="sheet-head sheet-head--two" data-quiet="">
        <div>
          <h2 id="plan-highlights-title" className="solid page-h2">
            The paid plans, in detail
          </h2>
          <p className="highlights__what">What the paid plans are designed to include.</p>
        </div>
        <p className="page-lede">
          Free gives you an account today; evaluations run on the sample demo, and a limit of 3 a month is planned for when real market data
          launches. Pro and Max are designed to turn a one-time answer into something that keeps working as the market moves. Neither is on
          sale yet.
        </p>
      </div>

      <div className="wings">
        {WINGS.map((wing) => {
          const cta = buttonProps("outlineDark");
          return (
            <article key={wing.id} aria-labelledby={`wing-${wing.id}`} className={`wing wing--${wing.id}`} data-quiet="">
              <div className="wing__head">
                <p className="wing__name">
                  <span className="solid">{wing.name}</span>
                  <StatusTag tone="soon" onDark>
                    Not on sale yet
                  </StatusTag>
                </p>
                <h3 id={`wing-${wing.id}`}>{wing.title}</h3>
                <p>{wing.body}</p>
              </div>
              <div className="cutaway">
                <Roof id={wing.id} />
                <Floors wing={wing} status="planned" />
                <Floors wing={wing} status="sample" />
                <span aria-hidden="true" className="cutaway__base" />
              </div>
              <div className="wing__foot">
                <Link href={`/demo-dashboard-${wing.id}`} className={cta.className} style={cta.style}>
                  Explore the sample {wing.name} dashboard
                </Link>
                <p>Nothing is charged today. Terms will be published before anyone is charged.</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
