"use client";

/**
 * components/dashboard/profit/ProfitView.tsx
 *
 * Agent profit: what each agent brings the agency, for its owners only. The
 * service refuses everybody else (lib/api/profit.ts), so for an agent nothing
 * is even asked. What is entered here is in no other part of the workspace.
 */

import { useRef, useState } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { ApiError } from "../../../lib/api/client";
import { useProfit } from "../../../lib/api/hooks";
import { ESTIMATE_NOTE, type ProfitRecords } from "../../../lib/profit/types";
import { useAgency } from "../agency/AgencyProvider";
import { Notice, SecondaryButton } from "../cards";
import { useLeadAccount, type LeadAccount } from "../leads/useLeadDesk";
import type { PanelProps } from "../PremiumDashboard";
import SlidingTabs from "../SlidingTabs";
import { DemoNotice, ErrorState, LoadingState, UnavailableState } from "../states";
import { COLORS, TYPE } from "../theme";
import { SectionHeader } from "../ui";
import CostsPart from "./CostsPart";
import DealForm, { type DealStart } from "./DealForm";
import OwnersOnly from "./OwnersOnly";
import { NOT_SAVED } from "./parts";
import ProfitBoard, { FIRST_CHOICE, type BoardChoice } from "./ProfitBoard";
import ProfitImport from "./ProfitImport";
import TermsPart from "./TermsPart";
import { useProfitDesk } from "./useProfitDesk";

const NOT_FOUND = 404;
const FORBIDDEN = 403;
const PARTS = [{ key: "agents", label: "Profit" }, { key: "terms", label: "Splits" }, { key: "costs", label: "Agent costs" }] as const;
type PartKey = (typeof PARTS)[number]["key"];

function Header() {
  return (
    <div>
      <SectionHeader level="view" className="" title="Agent profit" description="What your agency keeps from each agent's closed deals. Only owners see this page." />
      <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{ESTIMATE_NOTE}</p>
    </div>
  );
}

interface DeskProps {
  account: LeadAccount;
  records: ProfitRecords;
  send: ReturnType<typeof useProfit>["save"];
  reread: () => Promise<ProfitRecords | undefined>;
}

function Desk({ account, records, send, reread }: DeskProps) {
  const desk = useProfitDesk(records, account.team, send, reread);
  const [part, setPart] = useState<PartKey>("agents");
  const [choice, setChoice] = useState<BoardChoice>(FIRST_CHOICE);
  const [open, setOpen] = useState<DealStart | "import" | null>(null);
  const [said, setSaid] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const focusStatus = () => window.requestAnimationFrame(() => statusRef.current?.focus());
  const say = (text: string) => {
    setSaid(text);
    focusStatus();
  };
  const show = (next: DealStart | "import") => {
    setSaid("");
    setOpen(next);
  };
  const close = (text = NOT_SAVED) => {
    setOpen(null);
    say(text);
  };
  const openDeal = (dealId: string) => {
    const deal = records.deals.find(({ id }) => id === dealId);
    if (deal) show({ deal });
  };
  const status = <p ref={statusRef} role="status" tabIndex={-1} className={said === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink, outline: "none" }}>{said}</p>;

  if (open !== null) {
    return (
      <>
        {status}
        {open === "import"
          ? <ProfitImport desk={desk} onAdded={close} onClose={() => close()} />
          : <DealForm start={open} desk={desk} onSaved={close} onCancel={() => close()} />}
      </>
    );
  }
  return (
    <>
      <SlidingTabs label="Part of this page" options={PARTS} active={part} onChange={(next) => { setSaid(""); setPart(next); }} className="max-w-lg" />
      {status}
      {part === "agents" && <ProfitBoard desk={desk} choice={choice} onChoose={setChoice} onEnter={(from) => show({ from })} onOpenDeal={openDeal} onImport={() => show("import")} say={say} />}
      {part === "terms" && <TermsPart desk={desk} say={say} />}
      {part === "costs" && <CostsPart desk={desk} say={say} />}
    </>
  );
}

export default function ProfitView({ onNavigate }: PanelProps) {
  const account = useLeadAccount();
  const { isSample } = useAgency();
  const { records, error, refresh, save } = useProfit(account.isOwner ? account.agencyId : null);
  const status = error instanceof ApiError ? error.status : null;
  return (
    <div className="flex flex-col gap-5">
      <Header />
      {isSample && <DemoNotice>These agents, deals and costs are made up. Changes to them last for this visit.</DemoNotice>}
      {!account.isOwner && (
        <OwnersOnly
          page="Agent profit" hasAgency={account.agencyId !== null} waitingFor="deals" onNavigate={onNavigate}
          shows="It shows commissions, splits and costs." inOwn="In your own dashboard, an owner enters closed deals here and sees what each agent brings the agency."
        />
      )}
      {account.isOwner && status !== FORBIDDEN && records && (
        <>
          {error !== undefined && <Notice tone="warning" title="These figures may be out of date" actions={<SecondaryButton size="md" onClick={() => void refresh()}>Try again</SecondaryButton>}>{describeSyncError(error)}</Notice>}
          <Desk account={account} records={records} send={save} reread={() => refresh()} />
        </>
      )}
      {account.isOwner && !records && error === undefined && <LoadingState label="Loading your deals" />}
      {account.isOwner && error !== undefined && (!records || status === FORBIDDEN) && (status === NOT_FOUND
        ? <UnavailableState what="Agent profit">Your agency&apos;s workspace has no profit page to show.</UnavailableState>
        : <ErrorState message="The deals could not be loaded." onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>)}
    </div>
  );
}
