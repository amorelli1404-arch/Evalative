"use client";

/**
 * components/dashboard/DownloadCsv.tsx
 *
 * "Download CSV" beside a page's main action: what the page holds as one
 * spreadsheet file, the same table as in the full export (Settings, "Download
 * your data"). Where an agency keeps work apart, it says whose work is in it.
 * A sample does not offer it.
 */

import type { PageTable } from "../../lib/agency/exportData";
import { FILE_HOLDS } from "../../lib/agency/workScope";
import { useAccountService } from "../../lib/api/accountService";
import { isApiConfigured } from "../../lib/api/config";
import { useAgency } from "./agency/AgencyProvider";
import { useWorkScope } from "./agency/useWorkScope";
import { SecondaryButton } from "./cards";
import { usePageExport } from "./personal/useDataExport";

interface DownloadCsvProps {
  page: PageTable;
  /** False hides the button: there is nothing to download. */
  hasRows: boolean;
  /** What happened, for the page's status line. */
  onSaid: (text: string, isError: boolean) => void;
}

function DownloadButton({ page, onSaid }: Omit<DownloadCsvProps, "hasRows">) {
  const { save, isBusy } = usePageExport(page);
  const scope = useWorkScope();
  const download = async () => {
    const outcome = await save();
    if (outcome === null) return;
    if (outcome.name === null) onSaid(outcome.problem, true);
    else onSaid(`Your download is ready: ${outcome.name}.${scope === null ? "" : ` ${FILE_HOLDS[scope]}`}`, false);
  };
  return <SecondaryButton size="md" className="no-print" isBusy={isBusy} onClick={() => void download()}>{isBusy ? "Preparing your download…" : "Download CSV"}</SecondaryButton>;
}

export default function DownloadCsv({ page, hasRows, onSaid }: DownloadCsvProps) {
  const { isSample } = useAgency();
  const { isOn } = useAccountService();
  // The public samples cannot read what is on an account, so a file from there could have parts missing.
  if (!hasRows || isSample || (isApiConfigured() && !isOn)) return null;
  return <DownloadButton page={page} onSaid={onSaid} />;
}
