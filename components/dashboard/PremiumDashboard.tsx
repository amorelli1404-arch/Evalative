"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { useProperty, usePropertyMarketData } from "../../lib/api/hooks";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import FinancialROIModeling from "./FinancialROIModeling";
import ComparativeMarketAnalysis from "./ComparativeMarketAnalysis";
import ScenarioBuilder from "./ScenarioBuilder";
import ReportExport from "./ReportExport";
import NeighborhoodAnalytics from "./NeighborhoodAnalytics";
import DynamicRenovationEngine from "./DynamicRenovationEngine";
import CapitalDecisionEngine from "./CapitalDecisionEngine";
import MicroMarketSensitivity from "./MicroMarketSensitivity";
import RefinanceEngine from "./RefinanceEngine";
import DecisionHistory from "./DecisionHistory";

export type DashboardTier = "pro" | "max";

type Props = {
  tier: DashboardTier;
  propertyId: string;
};

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-5xl mx-auto px-6 py-24 text-center">
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{children}</p>
    </div>
  );
}

export default function PremiumDashboard({ tier, propertyId }: Props) {
  const { property, isLoading: isPropertyLoading } = useProperty(propertyId);
  const isSynced = property?.data_sync_status === "synced";
  const { marketData, isLoading: isMarketDataLoading } = usePropertyMarketData(propertyId, isSynced);

  // The 3 tabs that need real backend data (previously hardcoded SAMPLE_*
  // constants, wired to the real market-data endpoint per the decision to
  // connect the dashboard to the real backend rather than leave fabricated
  // numbers in a paid product surface) only render once marketData exists.
  const cmaTab = marketData && {
    key: "cma", label: "Market Analysis",
    render: () => <ComparativeMarketAnalysis comparables={marketData.comparables} subjectSqft={property?.living_area_sqft ?? null} />,
  };
  const neighborhoodTab = marketData && {
    key: "neighborhood", label: "Neighborhood", render: () => <NeighborhoodAnalytics marketVelocity={marketData.market_velocity} />,
  };
  const microMarketTab = marketData && {
    key: "micro_market", label: "Rate Sensitivity", render: () => <MicroMarketSensitivity mortgageRate={marketData.mortgage_rate} />,
  };

  const proTabs = [
    { key: "financial", label: "Financial & ROI", render: () => <FinancialROIModeling propertyId={propertyId} estimatedValue={marketData?.current_avm_value ?? null} /> },
    cmaTab,
    {
      key: "refinance", label: "Refinance", render: () => (
        <RefinanceEngine
          propertyId={propertyId}
          estimatedMortgageBalance={property?.estimated_mortgage_balance ?? null}
          estimatedMortgageRate={property?.estimated_mortgage_rate ?? null}
        />
      ),
    },
    {
      key: "scenario", label: "What-If Builder",
      render: () => <ScenarioBuilder currentMortgageRatePercent={marketData?.mortgage_rate.current_rate_percent ?? null} />,
    },
    { key: "history", label: "Decision History", render: () => <DecisionHistory propertyId={propertyId} /> },
    neighborhoodTab,
    { key: "export", label: "Export & Import", render: () => <ReportExport propertyId={propertyId} /> },
  ].filter((t): t is NonNullable<typeof t> => t !== undefined && t !== null);

  const maxOnlyTabs = [
    { key: "dynamic_renovation", label: "Renovation Engine", render: () => <DynamicRenovationEngine propertyId={propertyId} /> },
    { key: "capital_decision", label: "Capital Decision", render: () => <CapitalDecisionEngine propertyId={propertyId} estimatedValue={marketData?.current_avm_value ?? null} /> },
    microMarketTab,
  ].filter((t): t is NonNullable<typeof t> => t !== undefined && t !== null);

  const tabs = tier === "max" ? [...proTabs, ...maxOnlyTabs] : proTabs;

  const [activeTab, setActiveTab] = useState<string>(tabs[0].key);
  const activeTabDef = tabs.find((t) => t.key === activeTab) ?? tabs[0];

  if (isPropertyLoading || !property) {
    return <CenteredMessage>Loading your property...</CenteredMessage>;
  }
  if (property.data_sync_status === "pending") {
    return (
      <CenteredMessage>
        Pulling real valuation and market data for {property.address_line1}, {property.city}, {property.state}
        {" "}-- this usually takes under a minute.
      </CenteredMessage>
    );
  }
  if (property.data_sync_status === "failed") {
    return <CenteredMessage>We couldn't sync data for this property. Please try again later.</CenteredMessage>;
  }
  if (isMarketDataLoading || marketData === undefined) {
    return <CenteredMessage>Loading market data...</CenteredMessage>;
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 mb-2">
        <span
          className="text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm"
          style={{
            backgroundColor: tier === "max" ? COLORS.goldSoft : COLORS.mossSoft,
            color: COLORS.ink,
            fontFamily: FONT_FAMILY.body,
            letterSpacing: "0.06em",
          }}
        >
          {tier === "max" ? "Max plan" : "Pro plan"}
        </span>
      </div>
      <h1 className="text-3xl mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Deep-dive dashboard
      </h1>
      <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {property.address_line1}, {property.city}, {property.state} {property.zip_code}
      </p>

      {/* Persistent across every tab below, since every tab in this dashboard
          renders either a quick client-side estimate or a real backend verdict. */}
      <div className="mb-8">
        <DisclaimerBanner variant="compact" />
      </div>

      <div className="flex flex-wrap gap-1 mb-8 border-b" style={{ borderColor: COLORS.hairline }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="px-4 py-3 text-sm"
            style={{
              fontFamily: FONT_FAMILY.body,
              color: activeTab === tab.key ? COLORS.ink : COLORS.inkMuted,
              borderBottom: activeTab === tab.key ? `2px solid ${COLORS.gold}` : "2px solid transparent",
              fontWeight: activeTab === tab.key ? 600 : 400,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTabDef.render()}

      {tier === "pro" && (
        <div className="mt-12 rounded-sm p-5 border" style={{ borderColor: COLORS.gold, backgroundColor: COLORS.goldSoft }}>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <strong>Max</strong> unlocks 3 additional engines: real-time renovation cost adjustment, automated
            capital decisions with confidence scoring, and hyper-local rate sensitivity tracking.
          </p>
        </div>
      )}
    </div>
  );
}
