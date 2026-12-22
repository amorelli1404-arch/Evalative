"use client";

// components/marketing/page/pricing/PlanLedger.tsx
//
// "Compare the plans": the schedule that goes with the three deeds. One long
// sheet names the lines; across it lie three strips, cut from the same stock
// as the deeds, each with its house at the head. What is planned stands below
// a line of punched holes, as on the deeds.
//
// It is a real table at every width. On a phone every name takes a line of its
// own above its three marks, so nothing scrolls sideways; the roles are written
// out because a table laid out as a grid loses them in some browsers. The names
// of the plans stay in view; a brass edge marks the line under the pointer.
//
// Prices are deliberately absent: they are shown once, on the deeds.

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type PointerEvent } from "react";
import { useSeen } from "../../cards/useSeen";

// true = part of the plan and explorable today in the sample dashboards;
// false = not part of the plan; "planned" = part of the plan once built;
// an object shows text, optionally marked planned.
type CompareValue = boolean | "planned" | { text: string; planned?: boolean };
type Row = { feature: string; free: CompareValue; pro: CompareValue; max: CompareValue };

const COMPARE_ROWS: Row[] = [
  {
    feature: "Evaluations (sample data during the prototype)",
    free: { text: "3 a month", planned: true },
    pro: { text: "Unlimited", planned: true },
    max: { text: "Unlimited", planned: true },
  },
  { feature: "Deep-dive dashboard (sample today)", free: false, pro: true, max: true },
  { feature: "Financial and ROI modeling", free: false, pro: true, max: true },
  { feature: "What-if scenario builder", free: false, pro: true, max: true },
  { feature: "Capital decision engine with confidence scoring", free: false, pro: false, max: true },
  { feature: "Properties tracked", free: false, pro: { text: "1", planned: true }, max: { text: "Up to 5", planned: true } },
  { feature: "Monthly refreshes", free: false, pro: "planned", max: "planned" },
  { feature: "Full Decision Journal history", free: false, pro: "planned", max: "planned" },
  { feature: "PDF report export", free: false, pro: "planned", max: "planned" },
  { feature: "Dynamic renovation ROI with material and labor costs", free: false, pro: false, max: "planned" },
  { feature: "Rate sensitivity tracking", free: false, pro: false, max: "planned" },
  { feature: "Nearby Match", free: false, pro: false, max: "planned" },
  { feature: "Quarterly deep-dive report", free: false, pro: false, max: "planned" },
  { feature: "Early access to new features", free: false, pro: false, max: "planned" },
];

const PLANS = [
  { id: "free", name: "Free", house: "cottage", ratio: 634 / 860 },
  { id: "pro", name: "Pro", house: "colonial", ratio: 670 / 860 },
  { id: "max", name: "Max", house: "victorian", ratio: 809 / 860 },
] as const;

function isPlanned(value: CompareValue): boolean {
  return value === "planned" || (typeof value === "object" && value.planned === true);
}

/** A row is "Planned" as a whole when nothing in it exists yet. */
function rowIsPlanned(row: Row): boolean {
  const cells = [row.free, row.pro, row.max].filter((v) => v !== false);
  return cells.length > 0 && cells.every(isPlanned);
}

const GROUPS = [
  { id: "today", title: "Open today, on sample data", rows: COMPARE_ROWS.filter((r) => !rowIsPlanned(r)) },
  { id: "planned", title: "Planned, not built yet", rows: COMPARE_ROWS.filter(rowIsPlanned) },
];

const TICK = "M3.5 10.6 8 15 16.8 5.2";

/** The marks of the deeds: a pressed tick, an empty ring, and a short line for nothing. */
function Mark({ kind, label }: { kind: "yes" | "planned" | "no"; label?: string }) {
  const named = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg viewBox="0 0 20 20" fill="none" className={`mark mark--${kind}`} {...named}>
      {kind === "yes" ? (
        <>
          <path d={TICK} transform="translate(.4 1.1)" className="mark__hi" />
          <path d={TICK} stroke="currentColor" />
        </>
      ) : kind === "planned" ? (
        <>
          <circle cx="10" cy="11" r="5.6" className="mark__hi" />
          <circle cx="10" cy="10" r="5.6" stroke="currentColor" />
        </>
      ) : (
        <path d="M6.5 10h7" stroke="currentColor" />
      )}
    </svg>
  );
}

function Cell({ value }: { value: CompareValue }) {
  if (typeof value === "object") {
    return (
      <span className="schedule__value">
        {value.text}
        {value.planned ? <span className="sr-only"> (planned)</span> : null}
      </span>
    );
  }
  if (value === "planned") return <Mark kind="planned" label="Planned" />;
  return value ? <Mark kind="yes" label="Included" /> : <Mark kind="no" label="Not included" />;
}

export default function PlanLedger() {
  const sheetRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLSpanElement>(null);
  useSeen(sheetRef, 0.12); // a long sheet: as soon as the names of the plans are in view

  // The names of the plans need paper behind them once lines pass under them.
  useEffect(() => {
    const sheet = sheetRef.current;
    const top = topRef.current;
    if (!sheet || !top || !("IntersectionObserver" in window)) return;
    // Everything below the screen counts as in it, so a jump right past the top is noticed too.
    const watch = new IntersectionObserver(([e]) => void (sheet.dataset.stuck = String(!e.isIntersecting)), { rootMargin: "0px 0px 99999px" });
    watch.observe(top);
    return () => watch.disconnect();
  }, []);

  /** One read when the pointer comes to another line; the edge then slides there. */
  const follow = (e: PointerEvent<HTMLTableElement>) => {
    const edge = edgeRef.current;
    if (!edge || e.pointerType !== "mouse") return;
    const row = e.target instanceof Element ? e.target.closest<HTMLElement>("tr[data-line]") : null;
    if (!row) return;
    edge.style.transform = `translateY(${row.offsetTop + row.offsetHeight}px)`;
    edge.dataset.on = "";
  };

  return (
    <div id="compare" className="page-wrap compare-plans">
      <div className="sheet-head" data-quiet="">
        <h2 id="compare-title" tabIndex={-1} className="solid page-h2">
          Compare the plans
        </h2>
      </div>

      <div ref={sheetRef} className="paper schedule">
        <div aria-hidden="true" className="schedule__strips">
          {PLANS.map((p) => (
            <span key={p.id} className={`strip strip--${p.id}`}>
              <Image src={`/houses/${p.house}-night.webp`} alt="" width={150} height={Math.round(150 * p.ratio)} className="strip__house" />
            </span>
          ))}
        </div>

        <div ref={topRef} className="schedule__top">
          <ul className="legend" aria-label="What the marks mean">
            <li>
              <Mark kind="yes" /> Included
            </li>
            <li>
              <Mark kind="planned" /> Planned
            </li>
            <li>
              <Mark kind="no" /> Not included
            </li>
          </ul>
        </div>

        <div className="schedule__lines">
          <table role="table" onPointerOver={follow} onPointerLeave={() => delete edgeRef.current?.dataset.on}>
            <caption className="sr-only">
              What the Free, Pro and Max plans include. Pro and Max are not on sale yet; rows marked Planned are not built yet.
            </caption>
            <colgroup>
              <col className="schedule__names" />
              {PLANS.map((p) => (
                <col key={p.id} />
              ))}
            </colgroup>
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">
                  <span className="sr-only">Feature</span>
                </th>
                {PLANS.map((p) => (
                  <th key={p.id} scope="col" role="columnheader" className={`on-${p.id}`}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            {GROUPS.map((group) => (
              <tbody key={group.id} role="rowgroup" data-group={group.id}>
                <tr role="row" className="schedule__group">
                  <th scope="rowgroup" role="rowheader" colSpan={4}>
                    <span>{group.title}</span>
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.feature} role="row" data-line="">
                    <th scope="row" role="rowheader">{row.feature}</th>
                    {PLANS.map((p) => (
                      <td key={p.id} role="cell" className={`on-${p.id}`}>
                        <Cell value={row[p.id]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          <span ref={edgeRef} aria-hidden="true" className="schedule__edge" />
        </div>

        <p className="schedule__note">
          Pro and Max aren&apos;t on sale yet. Checked rows can be explored today, on sample data, in the{" "}
          <Link href="/demo-dashboard-pro">sample Pro dashboard</Link> and the <Link href="/demo-dashboard-max">sample Max dashboard</Link>. Rows
          marked Planned are not built yet.
        </p>
      </div>
    </div>
  );
}
