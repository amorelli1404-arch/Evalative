import type { Metadata } from "next";
import { Playfair_Display, Montserrat, IBM_Plex_Mono, Inter, Cormorant_Garamond } from "next/font/google";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { COLORS } from "../lib/design-tokens";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_TITLE, SITE_URL } from "../lib/site";
import "./globals.css";

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-playfair", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-montserrat", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });
// The property workspace's typeface (components/dashboard/theme.ts). Fixed
// weights, not the variable file: see the note on Archivo below.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
// The wordmark's kind of serif, for names on the dashboard only, so other pages never fetch it.
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-cormorant", display: "swap", preload: false });
// Marketing-site-only typeface (components/marketing/tokens.ts) -- the
// dashboard uses Inter. Self-hosted (public/fonts/archivo)
// rather than next/font/google: Archivo is a variable font that intermittently
// crashes Next 14's google-font loader at build time (upstream bug, fixed only
// in Next 16.4.3+), so fetching it from Google at build time is unreliable.
const archivo = localFont({
  src: "../public/fonts/archivo/Archivo-Variable.woff2",
  weight: "400 800",
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  icons: { icon: "/logo.png" },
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
    <html lang="en" className={`${playfair.variable} ${montserrat.variable} ${plexMono.variable} ${inter.variable} ${cormorant.variable} ${archivo.variable}`}>
      <body className="font-body">
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: COLORS.ink,
              colorText: COLORS.ink,
              borderRadius: "2px",
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
