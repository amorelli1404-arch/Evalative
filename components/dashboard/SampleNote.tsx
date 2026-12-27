import Link from "next/link";
import { whenServiceIsOn } from "../../lib/api/config";
import { COLORS, TYPE } from "./theme";

/**
 * components/dashboard/SampleNote.tsx
 *
 * Keeps every screenshot honest: the first line of the sample dashboard
 * (SampleDashboard.tsx). It stays true when a visitor types in figures or
 * clients of their own.
 */
export default function SampleNote() {
  return (
    <div className="ws-note ws-root no-print w-full" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="ws-frame-width w-full flex flex-wrap lg:flex-nowrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-2.5">
        <p role="note" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ink }}>
          <strong style={{ fontWeight: 600, color: COLORS.gold }}>Sample dashboard.</strong> It opens on a made-up agency with sample clients, listings and figures, all marked as sample data. Type in your own figures and every answer updates.
        </p>
        {whenServiceIsOn(<Link href="/dashboard" className="ws-link shrink-0" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.gold }}>Look up a property</Link>, null)}
      </div>
    </div>
  );
}
