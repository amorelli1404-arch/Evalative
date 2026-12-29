"use client";

/**
 * components/dashboard/valuations/VersionChanges.tsx
 *
 * What changed from one approved version to the next, and since the last one
 * (lib/valuationChanges.ts). For the agent only: it is not in the
 * presentation.
 */

import { useMemo } from "react";
import { changesBetween, versionSteps, type ContentChange, type VersionStep } from "../../../lib/valuationChanges";
import type { Valuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, Disclosure, type DataTableColumn } from "../ui";

const COLUMNS: DataTableColumn<ContentChange>[] = [
  { key: "what", label: "What", isRowHeader: true, minWidth: 170, cell: ({ what }) => <span className="block min-w-0 break-words" style={{ ...TYPE.body, fontWeight: 600 }}>{what}</span> },
  { key: "before", label: "Before", minWidth: 180, cell: ({ before }) => <span className="block min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{before}</span> },
  { key: "after", label: "After", minWidth: 180, cell: ({ after }) => <span className="block min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{after}</span> },
];

const titleOf = ({ on, since }: VersionStep): string => (on === null ? `Since you approved it on ${dayText(since)}` : `Approved ${dayText(on)}, compared with the version approved ${dayText(since)}`);

export default function VersionChanges({ valuation }: { valuation: Valuation }) {
  const { clients } = useAgency();
  const gone = useCanBeElsewhere() ? "A client not on your list" : "A client no longer on your list";
  const steps = useMemo(() => {
    const nameOf = (id: string | null): string => (id === null ? "None" : clients.find((client) => client.id === id)?.name ?? gone);
    return versionSteps(valuation).map((step) => ({ step, changes: changesBetween(step.before, step.after, nameOf) }));
  }, [valuation, clients, gone]);
  if (steps.length === 0) return null;
  return (
    <Card title="What changed" titleId="version-changes-title" description="Only you and your agency see this.">
      {steps.map(({ step, changes }, index) => (
        <Disclosure key={step.id} isOpenAtFirst={index === 0} summary={`${titleOf(step)}: ${changes.length} ${changes.length === 1 ? "change" : "changes"}`}>
          {changes.length === 0
            ? <p style={{ ...TYPE.body, color: COLORS.ink }}>Everything is as it was in that version.</p>
            : <div className="min-w-0 overflow-x-auto"><DataTable caption={titleOf(step)} mobile="stack" columns={COLUMNS} rows={changes} rowKey={({ id }) => id} /></div>}
        </Disclosure>
      ))}
    </Card>
  );
}
