"use client";

import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { useProperties } from "../../lib/api/hooks";
import PropertyOnboardingForm from "./PropertyOnboardingForm";
import PremiumDashboard, { type DashboardTier } from "./PremiumDashboard";

type Props = {
  tier: DashboardTier;
};

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-md mx-auto px-6 py-24 text-center">
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{children}</p>
    </div>
  );
}

/**
 * Decides, for the signed-in user, whether to show the real property-
 * creation form or the real dashboard -- replaces the old behavior where
 * app/demo-dashboard-pro and -max rendered PremiumDashboard directly with
 * zero property context at all.
 */
export default function PropertyDashboardGate({ tier }: Props) {
  const { properties, isLoading, error, refresh } = useProperties();

  if (isLoading) {
    return <CenteredMessage>Loading your properties...</CenteredMessage>;
  }
  if (error) {
    return <CenteredMessage>Could not load your properties. Please refresh the page.</CenteredMessage>;
  }
  if (!properties || properties.length === 0) {
    return <PropertyOnboardingForm onCreated={() => refresh()} />;
  }

  return <PremiumDashboard tier={tier} propertyId={properties[0].id} />;
}
