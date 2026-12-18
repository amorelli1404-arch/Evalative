import Link from "next/link";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { Eyebrow, StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PlanHighlights.tsx
 *
 * Spells out what the two paid plans are designed to include, further down
 * the /pricing page, below the PricingSection plan cards. Prices are not
 * repeated here; PricingSection shows them. Payments are not live, so
 * nothing here can be bought.
 *
 * Every row carries its status: "In sample dashboard" when it can be
 * explored today in /demo-dashboard-pro or /demo-dashboard-max (on sample
 * data), "Planned" for anything not built yet. Planned rows are written in
 * future tense and get an open ring, not a check.
 */

type Status = "sample" | "planned";

interface Feature {
  title: string;
  body: string;
  status: Status;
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

function StatusIcon({ status, onDark }: { status: Status; onDark: boolean }) {
  if (status === "planned") {
    // An open ring, not a check: planned rows are not included yet.
    return (
      <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 14 14" className="mt-[4px] shrink-0">
        <circle cx="7" cy="7" r="4.25" fill="none" stroke={onDark ? C.onDarkMuted : C.inkMuted} strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 14 14" className="mt-[4px] shrink-0">
      <path d="m2.5 7.2 2.8 2.8 6.2-6.4" fill="none" stroke={onDark ? C.gold : C.goldText} strokeWidth="1.6" />
    </svg>
  );
}

function FeatureList({ features, onDark }: { features: Feature[]; onDark: boolean }) {
  const titleColor = onDark ? C.onDark : C.ink;
  const bodyColor = onDark ? C.onDarkMuted : C.inkMuted;
  const ruleColor = onDark ? C.navyHairline : C.hairlineOnLight;
  const tagColor = onDark ? C.gold : C.goldText;
  return (
    <ul className="flex flex-col">
      {features.map((feature, i) => (
        <li
          key={feature.title}
          className="flex items-start gap-3 py-3"
          style={{ borderTop: i === 0 ? "none" : `1px solid ${ruleColor}` }}
        >
          <StatusIcon status={feature.status} onDark={onDark} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="text-[14px] font-semibold" style={{ fontFamily: F.sans, color: titleColor }}>
                {feature.title}
              </span>
              <span
                className="whitespace-nowrap uppercase"
                style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.06em", lineHeight: 1.3, color: tagColor }}
              >
                {STATUS_LABEL[feature.status]}
              </span>
            </div>
            <p className="text-[13px] mt-1" style={{ fontFamily: F.sans, color: bodyColor, lineHeight: 1.6 }}>
              {feature.body}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function PlanHighlights() {
  const proCta = buttonProps("outlineLight", "mt-6 w-full");
  const maxCta = buttonProps("gold", "mt-6 w-full");

  return (
    <section aria-labelledby="plan-highlights-title" className="w-full max-w-4xl mx-auto px-6 pt-4 pb-14">
      <div className="flex flex-col items-center text-center mb-9">
        <Eyebrow className="mb-3">What the paid plans are designed to include</Eyebrow>
        <h2
          id="plan-highlights-title"
          style={{ fontFamily: F.display, fontSize: "24px", fontWeight: 600, color: C.ink, lineHeight: 1.25 }}
        >
          The paid plans, in detail
        </h2>
        <span aria-hidden="true" className="block mt-4" style={{ width: "32px", height: "1px", backgroundColor: C.gold }} />
        <p className="text-[14px] mt-4 max-w-md leading-relaxed" style={{ fontFamily: F.sans, color: C.inkMuted }}>
          Free gives you an account today; evaluations run on the sample demo, and a limit of 3 a month is planned for when real market data launches. Pro and Max are designed to turn a
          one-time answer into something that keeps working as the market moves. Neither is on sale yet.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Pro */}
        <div
          className="rounded-sm p-6 sm:p-7 flex flex-col"
          style={{ border: `1px solid ${C.hairlineOnLight}`, background: `linear-gradient(180deg, ${C.ivory} 0%, ${C.white} 38%)` }}
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <Eyebrow>Pro</Eyebrow>
            <StatusTag tone="soon">Not on sale yet</StatusTag>
          </div>
          <h3 className="mb-2" style={{ fontFamily: F.display, fontSize: "20px", fontWeight: 600, color: C.ink, lineHeight: 1.3 }}>
            Everything you need for one property
          </h3>
          <p className="text-[14px] mb-4" style={{ fontFamily: F.sans, color: C.inkMuted, lineHeight: 1.65 }}>
            The full deep-dive dashboard, designed to refresh every month. You can explore a sample of it today.
          </p>

          <div className="flex-1">
            <FeatureList features={PRO_FEATURES} onDark={false} />
          </div>

          <Link href="/demo-dashboard-pro" className={proCta.className} style={proCta.style}>
            Explore the sample Pro dashboard
          </Link>
          <p className="text-[13px] mt-3 text-center" style={{ fontFamily: F.sans, color: C.inkMuted }}>
            Nothing is charged today. Terms will be published before anyone is charged.
          </p>
        </div>

        {/* Max */}
        <div
          className="mk-focus-dark relative rounded-sm p-6 sm:p-7 flex flex-col overflow-hidden"
          style={{
            border: "1px solid rgba(212,175,55,0.55)",
            background: [
              "radial-gradient(70% 45% at 100% 0%, rgba(212,175,55,0.16) 0%, rgba(212,175,55,0) 70%)",
              `linear-gradient(160deg, #242424 0%, ${C.navy} 100%)`,
            ].join(", "),
            boxShadow: "0 18px 44px rgba(26,26,26,0.18)",
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <Eyebrow onDark>Max</Eyebrow>
            <StatusTag tone="soon" onDark>
              Not on sale yet
            </StatusTag>
          </div>
          <h3 className="mb-2" style={{ fontFamily: F.display, fontSize: "20px", fontWeight: 600, color: C.onDark, lineHeight: 1.3 }}>
            For bigger projects and capital moves
          </h3>
          <p className="text-[14px] mb-4" style={{ fontFamily: F.sans, color: C.onDarkMuted, lineHeight: 1.65 }}>
            Everything in Pro, plus extra decision engines and room for more than one property.
          </p>

          <div className="flex-1">
            <FeatureList features={MAX_FEATURES} onDark />
          </div>

          <Link href="/demo-dashboard-max" className={maxCta.className} style={maxCta.style}>
            Explore the sample Max dashboard
          </Link>
          <p className="text-[13px] mt-3 text-center" style={{ fontFamily: F.sans, color: C.onDarkMuted }}>
            Nothing is charged today. Terms will be published before anyone is charged.
          </p>
        </div>
      </div>
    </section>
  );
}
