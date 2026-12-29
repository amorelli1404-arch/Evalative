"use client";

/**
 * app/error.tsx
 *
 * What a visitor sees when a page outside the dashboard fails, the sample
 * dashboard included. It stands on its own, in the site's colors, because the
 * shared header or footer may be what failed.
 */

import { useEffect, type CSSProperties } from "react";
import { SEE_SAMPLE } from "../lib/plan";
import { reportError } from "../lib/reportError";

interface SiteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const GROUND = "#120b0e";
const LIGHT = "#fffaf0";
const SOFT = "#e6dccf";
const BUTTON = LIGHT;
const BUTTON_INK = "#152466"; // the logo's navy
const SANS = "var(--font-montserrat), system-ui, sans-serif";

const ACTION: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 48, fontFamily: SANS, fontSize: 16, fontWeight: 600 };
const TEXT_LINK: CSSProperties = { ...ACTION, color: LIGHT, textDecoration: "underline", textUnderlineOffset: 6 };

export default function SiteError({ error, reset }: SiteErrorProps) {
  useEffect(() => reportError(error, "site"), [error]);
  return (
    <main style={{ display: "grid", alignItems: "center", minHeight: "100vh", padding: "48px 24px", backgroundColor: GROUND, color: LIGHT }}>
      <div style={{ width: "100%", maxWidth: 640, margin: "0 auto" }}>
        <div role="alert">
          <h1 style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontWeight: 500, fontSize: "clamp(2.25rem, 1.6rem + 2.8vw, 3.5rem)", lineHeight: 1.08 }}>This page could not be displayed.</h1>
          <p style={{ marginTop: 20, fontFamily: SANS, fontSize: 17, lineHeight: 1.6, color: SOFT }}>Something went wrong while opening it. Try again, or go to the homepage.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 28px", marginTop: 32 }}>
          <button type="button" onClick={reset} style={{ ...ACTION, padding: "0 28px", border: 0, borderRadius: 999, backgroundColor: BUTTON, color: BUTTON_INK, cursor: "pointer" }}>Try again</button>
          {/* Plain links: they load the site afresh, whatever is broken here. */}
          <a href="/" style={TEXT_LINK}>Go to the homepage</a>
          <a href={SEE_SAMPLE.href} style={TEXT_LINK}>{SEE_SAMPLE.label}</a>
        </div>
      </div>
    </main>
  );
}
