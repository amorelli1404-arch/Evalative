// lib/clerk-appearance.ts
//
// Clerk's forms and menus in the ink and paper of the site. Set once on
// ClerkProvider (app/layout.tsx), so the "Log in" window in the header looks
// like the sheet on /sign-in.

export const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: "#1a1a1a",
    colorTextOnPrimaryBackground: "#ffffff",
    colorText: "#1a1a1a",
    colorTextSecondary: "#4a4038",
    colorNeutral: "#3a2a14",
    colorDanger: "#9a2b16",
    colorBackground: "#fbf5e9",
    colorInputBackground: "#fffdf8",
    colorInputText: "#1a1a1a",
    borderRadius: "6px",
    fontFamily: "var(--font-montserrat)",
    fontFamilyButtons: "var(--font-montserrat)",
    fontSize: "15px",
  },
} as const;
