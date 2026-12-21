import type { Metadata } from "next";
import { Playfair_Display, Montserrat, IBM_Plex_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { COLORS } from "../lib/design-tokens";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_TITLE, SITE_URL } from "../lib/site";
import "./globals.css";

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-playfair", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-montserrat", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

const MOTION_GATE_SCRIPT =
  "var d=document.documentElement;d.classList.add('js');" +
  "if(matchMedia('(prefers-reduced-motion: no-preference)').matches){d.classList.add('motion-ok');" +
  "var off=function(){if(!d.classList.contains('motion-ready')){d.classList.remove('motion-ok');removeEventListener('scroll',chk)}};" +
  "var chk=function(){if(d.classList.contains('motion-ready')){removeEventListener('scroll',chk);return}if(scrollY>innerHeight*0.5)off()};" +
  "addEventListener('scroll',chk,{passive:true});setTimeout(off,location.hash?2500:8000);}";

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
    <html lang="en" className={`${playfair.variable} ${montserrat.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Pre-paint motion gate and failsafe (build-spec §3.2). Adds .js; adds .motion-ok only when
            reduced motion is off. Every pre-hide rule in globals.css is scoped to .motion-ok, and
            components/marketing/motion/gsap.ts adds .motion-ready when GSAP arrives. If GSAP has not
            arrived by the first scroll past half a viewport, or after 8 s (2.5 s with a hash), .motion-ok
            is removed so all content shows and no pattern is built for the rest of the visit.
            GSAP itself is never imported here. */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_GATE_SCRIPT }} />
      </head>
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
