import Link from "next/link";
import { COLORS, TYPE } from "./theme";

const OTHER = { Pro: "Max", Max: "Pro" } as const;

/**
 * components/dashboard/SampleNote.tsx
 *
 * Keeps every screenshot honest: the first line of both public sample
 * dashboards (/demo-dashboard-pro and /demo-dashboard-max). It stays true
 * when a visitor types in their own home, says why the verdict can differ
 * from the homepage's buy-or-rent answer, and what cannot be used yet.
 */
export default function SampleNote({ plan }: { plan: keyof typeof OTHER }) {
  return (
    <div className="ws-note ws-root no-print w-full" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="ws-frame-width w-full flex flex-wrap lg:flex-nowrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-2.5">
        <p role="note" style={{ ...TYPE.caption, color: COLORS.ink }}>
          <strong style={{ fontWeight: 600, color: COLORS.gold }}>Sample dashboard.</strong> It starts from a sample home, judged as a rental investment. Real addresses, live data,
          alerts and the decision journal don&apos;t work yet.
        </p>
        <Link href={`/demo-dashboard-${OTHER[plan].toLowerCase()}?view=overview`} className="ws-link shrink-0" style={{ ...TYPE.caption, color: COLORS.ink }}>
          See the {OTHER[plan]} sample
        </Link>
      </div>
    </div>
  );
}
