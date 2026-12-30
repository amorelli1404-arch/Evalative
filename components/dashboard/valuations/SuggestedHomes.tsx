"use client";

/**
 * components/dashboard/valuations/SuggestedHomes.tsx
 *
 * Homes that may serve as comparables, each with why it matched
 * (lib/comparableSuggestions.ts). Nothing is ticked beforehand: the agent
 * chooses. What was looked up is read from the saved lookup, so opening this
 * costs none.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MATCH_RULE, lookupSourceText, suggestComparables, type SuggestedHome } from "../../../lib/comparableSuggestions";
import { usePropertyMarketData } from "../../../lib/api/hooks";
import { LIMITS } from "../../../lib/valuationRange";
import { MAX_VALUATION_COMPARABLES, type NewComparable, type Valuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, formatCurrency } from "../ui";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NO_LISTINGS: readonly never[] = [];

interface GroupProps {
  title: string;
  note: string;
  homes: readonly SuggestedHome[];
  chosen: readonly string[];
  onToggle: (key: string) => void;
  /** A button for the whole group. */
  action?: ReactNode;
}

function Group({ title, note, homes, chosen, onToggle, action }: GroupProps) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h4>
      <p className="max-w-3xl" style={MUTED}>{note}</p>
      {action && <div>{action}</div>}
      <ul>
        {homes.map(({ key, home, why, missing }) => (
          <li key={key} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <label className="flex min-h-[44px] items-start gap-3 py-3" style={BODY}>
              <input type="checkbox" checked={chosen.includes(key)} onChange={() => onToggle(key)} className="mt-0.5 shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
              <span className="min-w-0 flex-1 break-words">
                <span className="flex flex-wrap justify-between gap-x-4" style={{ fontWeight: 600 }}>
                  <span className="min-w-0">{home.address}</span>
                  <span className="tabular-nums">{home.kind === "sold" ? "Sold for" : "Asking"} {formatCurrency(home.price)}</span>
                </span>
                <span className="block">{why}.{missing.length > 0 && ` Not compared: ${missing.join(", ")}.`}</span>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{home.soldOn !== null && `Sold ${dayText(home.soldOn)}. `}Source: {home.source || "not named"}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SuggestedHomesProps extends Pick<PanelProps, "onNavigate"> {
  valuation: Valuation;
  today: string;
  ticked: readonly string[];
  onTick: (keys: readonly string[]) => void;
  /** Returns what went wrong, or null. */
  onAdd: (homes: readonly NewComparable[]) => string | null;
  onClose: () => void;
}

export default function SuggestedHomes({ valuation, today, ticked, onTick, onAdd, onClose, onNavigate }: SuggestedHomesProps) {
  const { marketRecords } = useAgency();
  const { recordOf } = useAgencyProperties();
  const [problem, setProblem] = useState<string | null>(null);
  const introRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => introRef.current?.focus(), []);
  const record = recordOf(valuation.propertyId);
  const isSynced = record?.status === "synced";
  const { marketData, isLoading, error } = usePropertyMarketData(isSynced ? record.id : undefined, isSynced);
  const { sales, matchCount, listings, forSale, forSaleCount, forSaleNote, noSales, olderSales } = useMemo(
    () => suggestComparables({ valuation, marketRecords, lookedUp: marketData?.comparables ?? NO_LISTINGS, lookupSource: lookupSourceText(marketData?.current_avm_as_of), today }),
    [valuation, marketRecords, marketData, today],
  );
  const closest = sales.slice(0, LIMITS.sales.strong).map(({ key }) => key);
  const chosen = [...sales, ...forSale, ...listings].filter(({ key }) => ticked.includes(key));
  const room = MAX_VALUATION_COMPARABLES - valuation.comparables.length;
  const toggle = (key: string) => { setProblem(null); onTick(ticked.includes(key) ? ticked.filter((other) => other !== key) : [...ticked, key]); };
  const chooseClosest = () => { setProblem(null); onTick([...ticked, ...closest.filter((key) => !ticked.includes(key))]); };
  const add = () => {
    const wrong = chosen.length === 0 ? "Choose at least one home."
      : chosen.length > room ? `There is room for ${room} more ${room === 1 ? "home" : "homes"} in this valuation.`
        : onAdd(chosen.map(({ home }) => home));
    setProblem(wrong);
    if (wrong === null) onClose();
  };
  const hasAny = sales.length + forSale.length + listings.length > 0;
  return (
    <div className="flex flex-col gap-6" data-unsaved={chosen.length > 0 ? "" : undefined}>
      <p ref={introRef} tabIndex={-1} className="max-w-3xl" style={{ ...BODY, outline: "none" }}>{MATCH_RULE} You choose which ones to add. The condition of a home is not in the data, so check it yourself.</p>
      {sales.length > 0 && (
        <Group
          title="Sold nearby" homes={sales} chosen={ticked} onToggle={toggle}
          note={`From your imported records, the closest to the property first.${matchCount > sales.length ? ` These are the first ${sales.length} of ${matchCount}.` : ""}`}
          action={closest.length > 1 ? <SecondaryButton size="md" onClick={chooseClosest}>{closest.length < LIMITS.sales.strong ? `Choose all ${closest.length}` : `Choose the closest ${closest.length}`}</SecondaryButton> : undefined}
        />
      )}
      {noSales !== null && (
        <div className="flex flex-col items-start gap-3">
          <p style={BODY}>{noSales}</p>
          <SecondaryButton size="md" onClick={() => onNavigate("market_records")}>Open your market records</SecondaryButton>
        </div>
      )}
      {olderSales !== null && <p className="max-w-3xl" style={BODY}>{olderSales}</p>}
      {forSale.length > 0 && <Group title="For sale nearby" note={`From your imported records, the closest to the property first.${forSaleCount > forSale.length ? ` These are the first ${forSale.length} of ${forSaleCount}.` : ""} These are asking prices, not sales, and never count in the value range. Check that a home is still for sale before you add it.`} homes={forSale} chosen={ticked} onToggle={toggle} />}
      {forSaleNote !== null && <p className="max-w-3xl" style={BODY}>{forSaleNote}</p>}
      {listings.length > 0 && <Group title="Listed nearby" note="From the property lookup. These are asking prices, not sales, and never count in the value range. Check that a home is still for sale before you add it." homes={listings} chosen={ticked} onToggle={toggle} />}
      {isSynced && isLoading && <p role="status" style={MUTED}>Loading the homes listed nearby.</p>}
      {isSynced && error !== undefined && marketData === undefined && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>The homes listed nearby could not be loaded. Try again later.</p>}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {hasAny && <PrimaryButton onClick={add}>{chosen.length === 0 ? "Add the homes you choose" : `Add ${chosen.length} ${chosen.length === 1 ? "home" : "homes"}`}</PrimaryButton>}
        <SecondaryButton size="md" onClick={onClose}>{hasAny ? "Cancel" : "Back to the list"}</SecondaryButton>
      </div>
    </div>
  );
}
