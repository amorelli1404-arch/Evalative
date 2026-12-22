"use client";

import Link from "next/link";
import { useRef } from "react";
import { SignUpButton } from "@clerk/nextjs";
import { NearbyMatchSpotlight } from "./NearbyMatchFeature";
import DrumNumber from "./numbers/DrumNumber";
import HouseSlot from "./voxels/HouseSlot";
import type { HouseName } from "./voxels/names";
import { useSeen } from "./cards/useSeen";
import { useStaggerRise } from "./motion/StaggerRise";
import { FOUNDING_LIST_CTA } from "./roadmapData";
import { StatusTag, buttonProps } from "./ui";
import "./pricing.css";

/**
 * components/marketing/PricingSection.tsx
 *
 * The plan overview, on the homepage (chapter 06) and on /pricing. Payments
 * are not live, so nothing here can be bought: Free is a Clerk sign-up, Pro
 * and Max show their sample dashboards. The heading above it, and the waitlist
 * below it, belong to the page.
 *
 * Three deeds on a street, each in its own stock (pricing.css): thin laid
 * paper for Free, heavy cotton for Pro, a night-blue sheet with a gilt edge
 * for Max. The upper end of each sheet lies flat, with the lot
 * drawn on it, and the plan's house stands on that lot; the bigger the plan,
 * the bigger the house.
 *
 * Any feature that needs live data or isn't built yet stands under "Planned",
 * below a line of punched holes, with an empty ring instead of a pressed tick
 * (design brief §6.1, fixes C29 to C31). The Free card says what an account
 * does today: sign-up works, evaluations run on the public sample demo, and
 * the monthly limit is not enforced yet. Plan prices never move (§3.4).
 *
 * Each sheet falls over its edge when it is first seen; the payments note and
 * the Nearby Match rider under the Max deed (build-spec D8) rise in.
 */

type Feature = { label: string; planned?: boolean };

type Plan = {
  id: "free" | "pro" | "max";
  name: string;
  price: string;
  blurb: string;
  features: Feature[];
  demo?: string;
};

const PLANS: Record<Plan["id"], Plan> = {
  free: {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "See how Evalative thinks before you pay anything.",
    features: [
      { label: "The public sample demo, on a sample home" },
      { label: "3 evaluations a month once real market data launches", planned: true },
      { label: "The four-part verdict" },
      { label: "Confidence score on every answer" },
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    blurb: "The full financial picture behind each decision.",
    features: [
      { label: "Financial and ROI modeling" },
      { label: "Comparative market analysis" },
      { label: "What-if scenario builder" },
      { label: "Neighborhood analytics" },
      { label: "PDF report export", planned: true },
    ],
    demo: "/demo-dashboard-pro",
  },
  max: {
    id: "max",
    name: "Max",
    price: "$19.99",
    blurb: "For owners weighing bigger projects and capital moves.",
    features: [
      { label: "Everything in Pro" },
      { label: "Dynamic renovation ROI with material and labor costs", planned: true },
      { label: "Capital decision engine with confidence scoring" },
      { label: "Micro-market sensitivity and rate tracking", planned: true },
      { label: "Nearby Match", planned: true },
    ],
    demo: "/demo-dashboard-max",
  },
};

/* ---- The lot ---------------------------------------------------------- */

/** What stands on each lot. The outer houses turn towards the middle of the street. */
const HOUSES: Record<Plan["id"], { house: HouseName; yaw?: number }> = {
  free: { house: "cottage" },
  pro: { house: "colonial" },
  max: { house: "victorian", yaw: 1.04 },
};

/** The flat end of each sheet: at the fold, at the far end, its lines, and the light from the windows. */
const LOTS: Record<Plan["id"], { near: string; far: string; line: string; glow: number }> = {
  free: { near: "#e9dcc0", far: "#8d7a5f", line: "#6b5638", glow: 0.42 },
  pro: { near: "#fbeed2", far: "#a68a62", line: "#7a5519", glow: 0.62 },
  max: { near: "#3a2a3c", far: "#17111c", line: "#d9b45a", glow: 0.34 },
};

const ACROSS = Array.from({ length: 13 }, (_, i) => 28 + i * 28.67);

/** The survey plan of a lot: its boundary with the corner pins, the measure along the street, the path to the door. */
function LotPlan({ id }: { id: Plan["id"] }) {
  const { near, far, line, glow } = LOTS[id];
  return (
    <svg viewBox="0 0 400 480" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`lot-${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={near} />
          <stop offset="1" stopColor={far} />
        </linearGradient>
        <radialGradient id={`lot-${id}-glow`} cx="50%" cy="60%" r="52%">
          <stop offset="0" stopColor="#ffb75e" stopOpacity={glow} />
          <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="480" fill={`url(#lot-${id})`} />
      <rect width="400" height="480" fill={`url(#lot-${id}-glow)`} />
      {/* Lines across are drawn thicker: the sheet is seen from low above. */}
      <g fill="none" stroke={line} opacity="0.8">
        <path d="M28 446H372M28 34H372" strokeWidth="3.6" strokeDasharray="22 6 6 6" />
        <path d="M28 446V34M372 446V34" strokeWidth="1.5" strokeDasharray="44 10 12 10" />
        <path d={ACROSS.map((x, i) => `M${x.toFixed(1)} 462v${i % 3 ? -8 : -16}`).join("")} strokeWidth="1.2" />
        <path d="M186 446V240M214 446V240" strokeWidth="1.2" />
      </g>
      <g fill={near} stroke={line} strokeWidth="1.6">
        {[28, 372].map((x) =>
          [34, 446].map((y) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="4.4" ry="12" />),
        )}
      </g>
    </svg>
  );
}

/* ---- The sheet --------------------------------------------------------- */

const TICK = "M3.5 10.6 8 15 16.8 5.2";

/** Included: a tick pressed into the sheet. Planned: an empty ring, nothing struck there yet. */
function Mark({ planned }: { planned?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none">
      {planned ? (
        <>
          <circle cx="10" cy="11" r="5.6" strokeWidth="1.6" className="press-hi" />
          <circle cx="10" cy="10" r="5.6" strokeWidth="1.6" stroke="currentColor" />
        </>
      ) : (
        <>
          <path d={TICK} transform="translate(.4 1.1)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="press-hi" />
          <path d={TICK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" />
        </>
      )}
    </svg>
  );
}

function Rows({ features }: { features: Feature[] }) {
  return (
    <>
      {features.map((f) => (
        <li key={f.label} className="deed__row">
          <Mark planned={f.planned} />
          <span>{f.label}</span>
        </li>
      ))}
    </>
  );
}

function Actions({ plan }: { plan: Plan }) {
  if (plan.id === "free") {
    return (
      <div className="deed__act">
        <SignUpButton mode="modal">
          <button type="button" {...buttonProps("ink")}>
            Create a free account
          </button>
        </SignUpButton>
        <p className="deed__note">
          No card needed. Sign-up works today; evaluations still run on the public sample demo, and plan limits aren&apos;t enforced yet.
        </p>
      </div>
    );
  }
  const dark = plan.id === "max";
  return (
    <div className="deed__act">
      {plan.demo ? (
        <Link href={plan.demo} {...buttonProps(dark ? "outlineDark" : "ink")}>
          Explore the sample {plan.name} dashboard
        </Link>
      ) : null}
      {/* The list has one place on each page, not one per card. */}
      <p className="deed__updates">
        Launch updates:
        <a href="#founding-list" className="deed__link">
          {FOUNDING_LIST_CTA}
        </a>
      </p>
    </div>
  );
}

function Deed({ plan }: { plan: Plan }) {
  const dark = plan.id === "max";
  const have = plan.features.filter((f) => !f.planned);
  const planned = plan.features.filter((f) => f.planned);
  const tag = plan.id === "free" ? <StatusTag tone="sample" /> : <StatusTag tone="soon" onDark={dark}>Not on sale yet</StatusTag>;
  return (
    <div
      className={`deed deed--${plan.id} ${dark ? "mk-focus-dark" : ""}`}
      data-tilt={plan.id === "pro" ? "2.5" : "2"}
      data-lit=""
    >
      <div className="deed__main">
        <div className="deed__head">
          <h3 className="deed__name">{plan.name}</h3>
          {plan.id === "free" ? tag : null}
        </div>
        <p className="deed__blurb">{plan.blurb}</p>
        <div className="deed__price">
          <DrumNumber value={plan.price} play={false} />
          {plan.id === "free" ? null : (
            <p className="deed__terms">
              <span>a month</span>
              {tag}
            </p>
          )}
        </div>
      </div>
      <div className="deed__list">
        <ul className="deed__have" aria-label={`${plan.name} features`}>
          <Rows features={have} />
        </ul>
        <div className="deed__stub">
          <p className="deed__label">Planned</p>
          <ul aria-label={`${plan.name} features, planned`}>
            <Rows features={planned} />
          </ul>
        </div>
      </div>
      <Actions plan={plan} />
    </div>
  );
}

/** One place on the street. The sheet falls over its edge when the plot is first seen. */
function Plot({ plan }: { plan: Plan }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.3);
  return (
    <div ref={ref} className={`plot plot--${plan.id}`} data-folds="">
      <div className="plot__site" aria-hidden="true">
        <div className="plot__lot">
          <LotPlan id={plan.id} />
        </div>
        <HouseSlot hour="night" shadow={0.7} {...HOUSES[plan.id]} />
      </div>
      <div className="plot__front">
        <div className="plot__turn">
          <Deed plan={plan} />
        </div>
      </div>
    </div>
  );
}

export default function PricingSection() {
  const ref = useRef<HTMLDivElement>(null);
  useStaggerRise(ref);
  return (
    <div ref={ref} className="street">
      <div className="street__side">
        <Plot plan={PLANS.free} />
        {/* On the dark beside the prices; the storm blows around it. */}
        <p className="street__terms" data-rise="" data-quiet="">
          <strong>Payments are not live.</strong> Terms will be published before anyone is charged, and nothing is charged without a clear
          checkout step.
        </p>
      </div>
      <Plot plan={PLANS.pro} />
      <div className="street__side street__side--max">
        <Plot plan={PLANS.max} />
        {/* D8: Nearby Match, a rider to the Max deed. */}
        <div className="rider-wrap" data-rise="">
          <NearbyMatchSpotlight compact />
        </div>
      </div>
    </div>
  );
}
