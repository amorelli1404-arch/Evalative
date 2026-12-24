// lib/clerk-appearance.ts
//
// Clerk's forms and menus in the look of the public pages. Set once on
// ClerkProvider (app/layout.tsx), so the "Log in" window in the header matches
// /sign-in (components/marketing/site.css .auth).

import { SITE } from "./design-tokens";

export const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: SITE.accent,
    colorTextOnPrimaryBackground: SITE.surface,
    colorText: SITE.text,
    colorTextSecondary: SITE.muted,
    colorNeutral: SITE.text,
    colorDanger: SITE.error,
    colorSuccess: SITE.success,
    colorBackground: SITE.surface,
    colorInputBackground: SITE.surface,
    colorInputText: SITE.text,
    borderRadius: SITE.radius,
    fontFamily: "var(--font-inter)",
    fontFamilyButtons: "var(--font-inter)",
    fontSize: "16px",
  },
} as const;
