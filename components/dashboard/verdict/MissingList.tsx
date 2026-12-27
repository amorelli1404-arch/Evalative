"use client";

/**
 * components/dashboard/verdict/MissingList.tsx
 *
 * Everything missing or unchecked behind the analysis, in one list, each
 * with why it matters and the action that fixes it. The other parts of the
 * page point here instead of carrying notices of their own.
 */

import { DEFAULT_ASSUMPTIONS } from "../../../lib/premiumTypes";
import type { MissingInformationItem, MissingInformationKey } from "../../../lib/verdictSensitivity";
import { useAssumptions } from "../AssumptionsContext";
import { Card, SecondaryButton } from "../cards";
import type { TabKey } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency } from "../ui";
import type { WorkspaceMetrics } from "../useWorkspaceMetrics";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export const MISSING_ANCHOR = "missing-information";

interface MissingItem {
  key: MissingInformationKey | "living_area";
  label: string;
  whyItMatters: string;
  /** What the button that fixes it says. */
  action: string;
  tab: TabKey;
}

const FIX_LABEL: Record<Exclude<MissingInformationKey, "no_property">, string> = {
  sync_pending: "See update status",
  sync_failed: "Open All properties",
  no_estimate: "Choose comparables",
  no_avm: "Check the valuation",
  no_avm_range: "Check the valuation",
  no_avm_confidence: "Check the valuation",
  few_comparables: "Choose comparables",
  asking_price_not_entered: "Enter the list price",
  no_rent: "Enter the rent",
  rent_unverified: "Check the rent",
  no_vacancy_allowance: "Add an allowance",
  no_management_cost: "Add a management cost",
  no_closing_costs: "Add closing costs",
  no_insurance_cost: "Add insurance",
  no_property_tax: "Add property tax",
};

/** The engine's list, with the starting figures and place details the page would otherwise note separately. */
export function useMissingItems({ evidence, missingInformation }: WorkspaceMetrics): MissingItem[] {
  const { assumptions } = useAssumptions();
  const { canConnect } = useWorkspace();
  const isOwn = useOpenProperty().ownRecord !== null;

  const toItem = (item: MissingInformationItem): MissingItem => {
    if (item.key === "no_property") {
      return {
        ...item,
        whyItMatters: `${item.whyItMatters} There is no value history, nearby listings or local figures without a real address.`,
        action: canConnect ? "Connect an address" : isOwn ? "Open All properties" : "Enter a property's figures",
      };
    }
    if (item.key === "rent_unverified" && evidence.isStartingRent) {
      return { ...item, label: "Rent is still the starting figure", whyItMatters: `The figures use ${formatCurrency(DEFAULT_ASSUMPTIONS.monthlyRent)} a month, not this property's rent.`, action: "Enter the rent" };
    }
    return { ...item, action: FIX_LABEL[item.key] };
  };

  const starting: MissingItem[] = [];
  if (evidence.isStartingPrice) {
    starting.push({ key: "asking_price_not_entered", label: "List price not entered", whyItMatters: `The figures use a starting price of ${formatCurrency(evidence.askingPrice)}, not this property's.`, action: FIX_LABEL.asking_price_not_entered, tab: "financial" });
  }
  if (evidence.isStartingArea && evidence.compRange !== null) {
    starting.push({ key: "living_area", label: "Living area not known", whyItMatters: `The comparables are scaled to a starting size of ${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.`, action: "Enter the living area", tab: "financial" });
  }
  const known = new Set(starting.map((item) => item.key));
  return [...starting, ...missingInformation.filter((item) => !known.has(item.key)).map(toItem)];
}

export default function MissingList({ metrics, onNavigate }: { metrics: WorkspaceMetrics; onNavigate: (tab: TabKey) => void }) {
  const items = useMissingItems(metrics);
  return (
    <div id={MISSING_ANCHOR} tabIndex={-1} className="ws-anchor" style={{ outline: "none" }}>
      <Card
        title="What is missing, and how to fix it"
        titleId="missing-title"
        headingLevel={2}
        description={items.length === 0 ? "Nothing the verdict needs is missing." : undefined}
      >
        {items.length > 0 && (
          <ul className="grid gap-x-10 lg:grid-cols-2">
            {items.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                <div className="min-w-0 flex-1 basis-60">
                  <p style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>{item.label}</p>
                  <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{item.whyItMatters}</p>
                </div>
                <SecondaryButton size="md" onClick={() => onNavigate(item.tab)} className="no-print shrink-0">{item.action}</SecondaryButton>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** One line on the other parts of the page: how much is missing, and the way to the list. */
export function MissingLink({ metrics, onShow }: { metrics: WorkspaceMetrics; onShow: () => void }) {
  const { evidence } = metrics;
  const count = useMissingItems(metrics).length;
  if (count === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3" style={{ ...TYPE.caption, color: evidence.isStartingPrice ? COLORS.ochre : COLORS.inkMuted }}>
      <span>
        {evidence.isStartingPrice && `These figures use a starting price of ${formatCurrency(evidence.askingPrice)}, not this property's. `}
        {count === 1 ? "1 thing is" : `${count} things are`} missing or unchecked.
      </span>
      <TextAction onClick={onShow} className="no-print">See what to fix</TextAction>
    </p>
  );
}
