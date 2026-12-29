// lib/clerk-appearance.ts
//
// Clerk's forms and menus on the dark ground of the site: ivory type, and the
// site's ivory button with navy letters. Set once on ClerkProvider (app/layout.tsx), so the "Log in"
// window in the header looks like the sheet on /sign-in
// (components/marketing/page/about/ClerkForm.tsx).

export const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: "#fffaf0",
    colorTextOnPrimaryBackground: "#152466",
    colorText: "#fffaf0",
    colorTextSecondary: "#e6dccf",
    colorNeutral: "#fffaf0",
    colorDanger: "#ffb3a1",
    colorSuccess: "#a9d8b0",
    colorBackground: "#1b1216",
    colorInputBackground: "#261c20",
    colorInputText: "#fffaf0",
    borderRadius: "10px",
    fontFamily: "var(--font-montserrat)",
    fontFamilyButtons: "var(--font-montserrat)",
    fontSize: "16px",
  },
} as const;
