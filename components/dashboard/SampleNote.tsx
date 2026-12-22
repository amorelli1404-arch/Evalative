import Link from "next/link";
import { COLORS, TYPE } from "./theme";

const OTHER = { Pro: "Max", Max: "Pro" } as const;

/**
 * components/dashboard/SampleNote.tsx
 *
 * Keeps every screenshot honest: the first line of both public sample
 * dashboards (/demo-dashboard-pro and /demo-dashboard-max).
 */
export default function SampleNote({ plan }: { plan: keyof typeof OTHER }) {
  return (
    <div className="ws-root no-print w-full" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="ws-frame-width mx-auto w-full flex items-center justify-between gap-x-6 px-4 py-2.5">
        <p role="note" style={{ ...TYPE.caption, color: COLORS.ink }}>
          <strong style={{ fontWeight: 600, color: COLORS.gold }}>Sample dashboard.</strong> The home and all its figures are sample data.
        </p>
        <Link href={`/demo-dashboard-${OTHER[plan].toLowerCase()}`} className="ws-link shrink-0" style={{ ...TYPE.caption, color: COLORS.ink }}>
          <span className="sr-only sm:not-sr-only">See the </span>
          {OTHER[plan]} sample
        </Link>
      </div>
    </div>
  );
}
