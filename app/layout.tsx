import type { Metadata } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import PressKeeper from "../components/PressKeeper";
import Assistant from "../components/assistant/Assistant";
import { CLERK_APPEARANCE } from "../lib/clerk-appearance";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_TITLE, SITE_URL } from "../lib/site";
import "./globals.css";

// Every typeface is in the repository (public/fonts, latin, SIL OFL), so a
// build never waits for Google: next/font/google 14 fails whenever Google answers with a font address
// that has no file ending, which happens now and then.
//
// Inter: everything on the public pages. The only one preloaded.
const inter = localFont({
  src: "../public/fonts/inter/Inter-latin.woff2",
  weight: "400 700",
  variable: "--font-inter",
  display: "swap",
});

// The property workspace's other typefaces (components/dashboard/theme.ts). Not preloaded,
// so the public pages never fetch them.
const cormorant = localFont({
  src: "../public/fonts/cormorant/CormorantGaramond-latin.woff2",
  weight: "500 600",
  variable: "--font-cormorant",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  preload: false,
});
const montserrat = localFont({
  src: "../public/fonts/montserrat/Montserrat-latin.woff2",
  weight: "400 700",
  variable: "--font-montserrat",
  display: "swap",
  preload: false,
});
const plexMono = localFont({
  src: [
    { path: "../public/fonts/plex-mono/IBMPlexMono-400-latin.woff2", weight: "400" },
    { path: "../public/fonts/plex-mono/IBMPlexMono-500-latin.woff2", weight: "500" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
});
const archivo = localFont({
  src: "../public/fonts/archivo/Archivo-Variable.woff2",
  weight: "400 800",
  variable: "--font-archivo",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_SOCIAL_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${montserrat.variable} ${inter.variable} ${plexMono.variable} ${archivo.variable}`} suppressHydrationWarning>
      <head>
        {/* Before the first paint: the dashboard lays out its sidebar for the script that is about to arrive (.js in globals.css). */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="font-body">
        <ClerkProvider appearance={CLERK_APPEARANCE}>
          {children}
          <Assistant />
          <PressKeeper />
        </ClerkProvider>
      </body>
    </html>
  );
}
