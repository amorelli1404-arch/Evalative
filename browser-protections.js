/**
 * browser-protections.js
 *
 * The headers that tell a browser what a page of this site may load, where it
 * may send things and who may show it in a frame (next.config.js). They are
 * read when the site is built.
 *
 * A page needs a new outside address? Add it below, with the reason. Until
 * then the browser blocks it and says so in its console.
 */

/** Sign-in: the test instance, and the live one on our own domain. The scripts, the session and the forms come from here. */
const CLERK = ["https://*.clerk.accounts.dev", "https://clerk.evalative.com"];
/** The sign-in pages Clerk hosts itself. A form of Clerk's can lead there. */
const CLERK_PAGES = ["https://*.accounts.dev", "https://accounts.evalative.com"];
/** Pictures of people, and the marks of the services somebody can sign in with. Clerk's own list also names it for requests. */
const CLERK_PICTURES = "https://img.clerk.com";
/** Clerk's check that somebody who signs up is a person: a script and a frame. */
const BOT_CHECK = "https://challenges.cloudflare.com";
/**
 * Clerk's check for fraud. Clerk can switch it on without a change here: a script, a frame, and requests that also go
 * to other ports than the usual one. https://clerk.com/docs/guides/secure/best-practices/csp-headers
 */
const FRAUD_CHECK = "https://*.protect.clerk.com";
/** The account service. A build for another one names it in NEXT_PUBLIC_API_BASE_URL. */
const ACCOUNT_SERVICE = "https://evalative-backend.vercel.app";
/** The street maps of the dashboard, in tiles. */
const MAP_TILES = "https://*.tile.openstreetmap.org";
/** Vercel's comment bar, on a preview of the site only: https://vercel.com/docs/vercel-toolbar/managing-toolbar#using-a-content-security-policy */
const PREVIEW_BAR = {
  "script-src": ["https://vercel.live"],
  "connect-src": ["https://vercel.live", "wss://ws-us3.pusher.com"],
  "img-src": ["https://vercel.live", "https://vercel.com"],
  "style-src": ["https://vercel.live"],
  "font-src": ["https://vercel.live", "https://assets.vercel.com"],
  "frame-src": ["https://vercel.live"],
};
/** `next dev` runs its code with eval and tells the open page about a change over a socket. */
const DEVELOPMENT = { "script-src": ["'unsafe-eval'"], "connect-src": ["ws:"] };

/** Only the site of an address: a path in the policy would block everything next to it. */
function originOf(address) {
  try {
    return [new URL((address ?? "").trim()).origin];
  } catch {
    return [];
  }
}

function allowed(env) {
  const formService = originOf(env.NEXT_PUBLIC_SALES_ENDPOINT); // where /book-a-demo goes, when one is set
  return {
    "default-src": ["'self'"],
    // The pages are made beforehand, so an inline script (Next.js, the motion gate) cannot carry a one-time code.
    "script-src": ["'self'", "'unsafe-inline'", ...CLERK, BOT_CHECK, FRAUD_CHECK],
    "style-src": ["'self'", "'unsafe-inline'"],
    // data: and blob: are the agency's logo and the photos kept in this browser.
    "img-src": ["'self'", "data:", "blob:", CLERK_PICTURES, MAP_TILES],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...CLERK, CLERK_PICTURES, `${FRAUD_CHECK}:*`, ACCOUNT_SERVICE, ...originOf(env.NEXT_PUBLIC_API_BASE_URL), ...formService],
    // The films of /flight are fetched whole and then played from memory.
    "media-src": ["'self'", "blob:"],
    // public/notify-sw.js, and the clock Clerk keeps a session fresh with.
    "worker-src": ["'self'", "blob:"],
    "frame-src": [BOT_CHECK, FRAUD_CHECK],
    // mailto: is /book-a-demo before its script has arrived.
    "form-action": ["'self'", "mailto:", ...CLERK, ...CLERK_PAGES, ...formService],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  };
}

/** The Content-Security-Policy. `canBeFramed` is for the one page that agencies put into their own websites. */
function contentPolicy(env, { canBeFramed = false } = {}) {
  const extras = [env.NODE_ENV === "development" ? DEVELOPMENT : {}, env.VERCEL_ENV === "preview" ? PREVIEW_BAR : {}];
  const rules = Object.entries(allowed(env)).map(([rule, sources]) => {
    const all = [...sources, ...extras.flatMap((extra) => extra[rule] ?? [])];
    return `${rule} ${[...new Set(all)].join(" ")}`;
  });
  return [...rules, ...(canBeFramed ? [] : ["frame-ancestors 'none'"])].join("; ");
}

/** Every page. Nothing here uses the camera, the microphone, the place, a payment or a USB device. */
const EVERYWHERE = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

/** For `headers` in next.config.js. A later entry there wins over these. */
function browserProtections(env) {
  return [
    { source: "/:path*", headers: EVERYWHERE },
    {
      source: "/((?!inquiry/).*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: contentPolicy(env) },
      ],
    },
    // An agency's contact form stands in a frame on the agency's own website (components/dashboard/personal/leads/leadSettingsText.ts).
    { source: "/inquiry/:path*", headers: [{ key: "Content-Security-Policy", value: contentPolicy(env, { canBeFramed: true }) }] },
  ];
}

module.exports = { browserProtections };
