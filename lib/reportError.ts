/**
 * lib/reportError.ts
 *
 * Tells the account service that a page failed: the kind of error, the page
 * and the place in our own code. Never the error's message, which can quote
 * what somebody typed, and never the rest of the address. It does not throw
 * or wait, so a report can't make a failure worse. Somebody who is not
 * signed in sends nothing.
 */

import { API_BASE_URL } from "./api/config";

/** Who noticed: one part of the dashboard, the dashboard, another page, or nobody (the browser's own two events). */
export type CaughtBy = "section" | "page" | "site" | "window" | "promise";

interface ErrorReport {
  kind: string;
  page: string;
  /** The open view of the dashboard. */
  part: string;
  caught_by: CaughtBy;
  place: string;
}

/** The part of Clerk's browser object that is used. Read from the window, because the outermost error page stands outside ClerkProvider. */
interface WindowWithClerk {
  Clerk?: { session?: { getToken: () => Promise<string | null> } | null };
}

const PATH = "/error-reports";
const MAX_REPORTS_PER_LOAD = 5;
/** Ordinary failures of a request, which the page already explains. */
const EXPECTED: readonly string[] = ["ApiError", "AbortError", "TimeoutError"];
const KIND_SHAPE = /^[A-Za-z]{1,40}$/;
const PAGE_SHAPE = /^[a-z0-9-]{1,40}$/;
const PART_SHAPE = /^[a-z_]{1,40}$/;
/** A file of our own build with its line and column, without the version Vercel may add after a "?". */
const OWN_FRAME = /\/_next\/static\/([A-Za-z0-9_./()[\]%-]{1,160})(?:\?[^\s:)]*)?((?::\d{1,7}){1,2})/;

const sent = new Set<string>();

function placeOf(error: unknown): string {
  if (!(error instanceof Error) || typeof error.stack !== "string") return "";
  // The stack repeats the message in front of the frames. It is taken out, so only our own files are ever read.
  const frames = error.message === "" ? error.stack : error.stack.split(error.message).join("");
  const found = OWN_FRAME.exec(frames);
  return found ? `${found[1]}${found[2]}` : "";
}

/** The first part of the address only: what follows can hold an id. */
function pageOf(pathname: string): string {
  const [first = ""] = pathname.split("/").filter((part) => part !== "");
  return PAGE_SHAPE.test(first) ? `/${first}` : "/";
}

function describe(error: unknown, caughtBy: CaughtBy, part: string): ErrorReport | null {
  const name = error instanceof Error ? error.name : "";
  if (EXPECTED.includes(name)) return null;
  const place = placeOf(error);
  // Without a place of ours it comes from a browser extension or another site's script.
  if (place === "" && (caughtBy === "window" || caughtBy === "promise")) return null;
  return {
    kind: KIND_SHAPE.test(name) ? name : "Error",
    page: pageOf(window.location.pathname),
    part: PART_SHAPE.test(part) ? part : "",
    caught_by: caughtBy,
    place,
  };
}

async function send(body: string): Promise<void> {
  const token = await (window as Window & WindowWithClerk).Clerk?.session?.getToken();
  if (!token) return;
  await fetch(`${API_BASE_URL}${PATH}`, {
    method: "POST",
    // Still sent when the reader leaves the failed page right away.
    keepalive: true,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body,
  });
}

export function reportError(error: unknown, caughtBy: CaughtBy, part = ""): void {
  try {
    if (!API_BASE_URL || window.navigator.onLine === false) return;
    const report = describe(error, caughtBy, part);
    if (report === null) return;
    const body = JSON.stringify(report);
    if (sent.has(body) || sent.size >= MAX_REPORTS_PER_LOAD) return;
    sent.add(body);
    // A report that does not arrive is not worth a second error.
    send(body).catch(() => undefined);
  } catch {
    // As above.
  }
}
