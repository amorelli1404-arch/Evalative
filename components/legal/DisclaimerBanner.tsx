"use client";

import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";

interface DisclaimerBannerProps {
  variant: "compact" | "full";
  /** Set inside the dark property workspace so the text keeps its contrast. */
  onDark?: boolean;
}

/** The workspace's own variables (app/globals.css), so the banner follows its palette and typeface. */
const ON_DARK_MUTED = "var(--ws-ink-muted)";
const ON_DARK_LINE = "var(--ws-line)";

const COMPACT_TEXT = "Estimate only, not an appraisal. Not financial or investment advice.";

const FULL_TEXT =
  "This is an automated estimate, not an appraisal. It has not been developed by a licensed " +
  "appraiser and does not comply with USPAP. Figures shown are modeled from public records and " +
  "market data using an automated valuation model and may differ from actual market value. " +
  "This platform is not a registered investment advisor, licensed appraiser, or real estate " +
  "broker, and nothing shown here constitutes personalized financial, investment, or legal advice. " +
  "Consult a licensed real estate professional, appraiser, or financial advisor before making " +
  "a property decision.";

export default function DisclaimerBanner({ variant, onDark = false }: DisclaimerBannerProps) {
  const muted = onDark ? ON_DARK_MUTED : COLORS.inkMuted;
  const line = onDark ? ON_DARK_LINE : COLORS.hairline;
  const fontFamily = onDark ? "inherit" : FONT_FAMILY.body;
  if (variant === "compact") {
    return (
      <p className={`${onDark ? "text-[13px]" : "text-[11px]"} leading-snug`} style={{ color: muted, fontFamily }}>
        {COMPACT_TEXT}
      </p>
    );
  }
  return (
    <div className="text-[12px] leading-relaxed p-3 rounded-sm border" style={{ color: muted, borderColor: line, fontFamily }}>
      {FULL_TEXT}
    </div>
  );
}
