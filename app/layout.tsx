import type { Metadata } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { Analytics } from "@vercel/analytics/next";
import PressKeeper from "../components/PressKeeper";
import Assistant from "../components/assistant/Assistant";
import { CLERK_APPEARANCE } from "../lib/clerk-appearance";
import { COMPANY_EMAIL } from "../lib/inquiry";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_TITLE, SITE_URL } from "../lib/site";
import "./globals.css";
import "../components/dashboard/paper.css";
import "../components/dashboard/sheet.css";

// Every typeface is in the repository (public/fonts, latin, SIL OFL), so a
// build never waits for Google: next/font/google fails whenever Google answers with a font address
// that has no file ending, which happens now and then.
// Cormorant Garamond: the letters of the logo, for every heading.
const cormorant = localFont({
  src: "../public/fonts/cormorant/CormorantGaramond-latin.woff2",
  weight: "500 600",
  variable: "--font-cormorant",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
const montserrat = localFont({
  src: "../public/fonts/montserrat/Montserrat-latin.woff2",
  weight: "400 700",
  variable: "--font-montserrat",
  display: "swap",
});

// The property workspace's typefaces (components/dashboard/theme.ts): Inter for everything read or
// compared, Plex Mono and Archivo in the contractor's report. Not preloaded, so the public pages never fetch them.
const inter = localFont({
  src: "../public/fonts/inter/Inter-latin.woff2",
  weight: "400 700",
  variable: "--font-inter",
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

const MOTION_GATE_SCRIPT =
  "var d=document.documentElement;d.classList.add('js');" +
  "if(matchMedia('(prefers-reduced-motion: no-preference)').matches){d.classList.add('motion-ok','cover-stays');" +
  "var user=0,jump=0,inputs=['wheel','touchmove','keydown','pointerdown'];" +
  "var stop=function(){removeEventListener('scroll',chk);inputs.forEach(function(t){removeEventListener(t,mark)})};" +
  "var off=function(){if(!d.classList.contains('motion-ready'))d.classList.remove('motion-ok');stop()};" +
  "var mark=function(){user=1};" +
  "var chk=function(){if(d.classList.contains('motion-ready'))return stop();if(scrollY<=innerHeight*0.5)return;if(user)off();else if(!jump)jump=setTimeout(off,2500)};" +
  "addEventListener('scroll',chk,{passive:true});inputs.forEach(function(t){addEventListener(t,mark,{passive:true})});setTimeout(off,location.hash?2500:8000);}";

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
        {/* Pre-paint motion gate and failsafe (build-spec §3.2). Adds .js; adds .motion-ok only when
            reduced motion is off. Every pre-hide rule in globals.css is scoped to .motion-ok, and
            components/marketing/motion/gsap.ts adds .motion-ready when GSAP arrives. If GSAP has not
            arrived by the visitor's first scroll past half a viewport, or after 8 s, .motion-ok is removed
            so all content shows and no pattern is built for the rest of the visit. .cover-stays is layout
            (cover.css) and remains: nothing may move under someone who is scrolling. The browser's own
            jump (a #link, a reload further down) is not the visitor scrolling: it allows 2.5 s, or
            every deep link would lose its motion.
            GSAP itself is never imported here. */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_GATE_SCRIPT }} />
      </head>
      <body className="font-body">
        {/* No usage figures to Clerk: signing in works without them, and the site sends nothing out that it does not need. */}
        <ClerkProvider appearance={CLERK_APPEARANCE} supportEmail={COMPANY_EMAIL} telemetry={false}>
          {children}
          <Assistant />
          <PressKeeper />
          <Analytics />
        </ClerkProvider>
      </body>
    </html>
  );
}
