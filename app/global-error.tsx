"use client";

/**
 * app/global-error.tsx
 *
 * The last resort: what is shown when the root layout itself fails. It
 * replaces the whole document, so it brings its own <html> and <body> and
 * leans on nothing the layout provides: no fonts, stylesheet or sign-in.
 */

import { useEffect, type CSSProperties } from "react";
import { SEE_SAMPLE } from "../lib/plan";
import { reportError } from "../lib/reportError";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const GROUND = "#120b0e";
const LIGHT = "#fffaf0";

const ACTION: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 48, font: "600 16px system-ui, sans-serif" };
const TEXT_LINK: CSSProperties = { ...ACTION, color: LIGHT, textDecoration: "underline", textUnderlineOffset: 6 };

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => reportError(error, "site"), [error]);
  return (
    <html lang="en">
      <head>
        <title>This page could not be displayed | Evalative</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body style={{ margin: 0, backgroundColor: GROUND, color: LIGHT }}>
        <main style={{ boxSizing: "border-box", display: "grid", alignItems: "center", minHeight: "100vh", padding: "48px 24px" }}>
          <div style={{ width: "100%", maxWidth: 640, margin: "0 auto" }}>
            <div role="alert">
              <h1 style={{ margin: 0, font: "500 40px/1.1 Georgia, serif" }}>This page could not be displayed.</h1>
              <p style={{ margin: "20px 0 0", font: "17px/1.6 system-ui, sans-serif", color: "#e6dccf" }}>Something went wrong while opening it. Try again, or go to the homepage.</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 28px", marginTop: 32 }}>
              <button type="button" onClick={reset} style={{ ...ACTION, padding: "0 28px", border: 0, borderRadius: 999, backgroundColor: "#d4af37", color: GROUND, cursor: "pointer" }}>Try again</button>
              <a href="/" style={TEXT_LINK}>Go to the homepage</a>
              <a href={SEE_SAMPLE.href} style={TEXT_LINK}>{SEE_SAMPLE.label}</a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
