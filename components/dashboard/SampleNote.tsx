import Link from "next/link";
import { whenServiceIsOn } from "../../lib/api/config";
import { COLORS, TYPE } from "./theme";

const OTHER = { Pro: "Max", Max: "Pro" } as const;

/**
 * components/dashboard/SampleNote.tsx
 *
 * Keeps every screenshot honest: the first line of every sample dashboard
 * (SampleDashboard.tsx). It stays true when a visitor types in their own home.
 */
export default function SampleNote({ plan }: { plan: keyof typeof OTHER }) {
  return (
    <div className="ws-note ws-root no-print w-full" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="ws-frame-width w-full flex flex-wrap lg:flex-nowrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-2.5">
        <p role="note" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ink }}>
          <strong style={{ fontWeight: 600, color: COLORS.gold }}>Sample dashboard.</strong> The figures are for a sample home, not a real address. {whenServiceIsOn("To see your own home, look it up by its address.", "Type in your own and every answer updates.")}
        </p>
        {whenServiceIsOn(<Link href="/dashboard" className="ws-link shrink-0" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.gold }}>Look up my home</Link>, null)}
        <Link href={`/demo-dashboard-${OTHER[plan].toLowerCase()}?view=overview`} className="ws-link shrink-0" style={{ ...TYPE.body, color: COLORS.ink }}>
          See the {OTHER[plan]} sample
        </Link>
      </div>
    </div>
  );
}
