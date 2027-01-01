import { describe, expect, it } from "vitest";
import { browserProtections } from "../browser-protections";
import { iframeCode } from "../components/dashboard/personal/leads/leadSettingsText";

const LIVE = { NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_API_BASE_URL: "https://api.example.test/v1" };

/** What a browser is told for one page, a later entry over an earlier one. */
function headersOf(path: string, env: Record<string, string> = LIVE): Record<string, string> {
  const matching = browserProtections(env).filter(({ source }) => new RegExp(`^${source.replace("/:path*", "(?:/.*)?")}$`).test(path));
  return Object.fromEntries(matching.flatMap(({ headers }) => headers.map(({ key, value }) => [key, value])));
}

const ruleOf = (policy: string, rule: string): string[] => policy.split("; ").find((part) => part.startsWith(`${rule} `))?.split(" ").slice(1) ?? [];

describe("the browser protections", () => {
  it("lets a live page run no text as code, load no plugin and stand in no frame", () => {
    for (const path of ["/", "/dashboard", "/r/abc", "/flight"]) {
      const { "Content-Security-Policy": policy, "X-Frame-Options": framing, "X-Content-Type-Options": sniffing } = headersOf(path);
      expect(policy, path).not.toContain("unsafe-eval");
      expect(ruleOf(policy, "object-src"), path).toEqual(["'none'"]);
      expect(ruleOf(policy, "frame-ancestors"), path).toEqual(["'none'"]);
      expect([framing, sniffing], path).toEqual(["DENY", "nosniff"]);
    }
    expect(ruleOf(headersOf("/", { NODE_ENV: "development" })["Content-Security-Policy"], "script-src")).toContain("'unsafe-eval'");
  });

  it("leaves an agency's contact form free to stand on the agency's own website", () => {
    const [, address] = /src="([^"]+)"/.exec(iframeCode("https://www.evalative.com", "abc-123_X", "Doe Realty")) ?? [];
    const headers = headersOf(new URL(address).pathname);
    expect(headers["X-Frame-Options"]).toBeUndefined();
    expect(headers["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(headers["Content-Security-Policy"]).not.toContain("frame-ancestors");
  });

  it("lets Clerk load, ask and show what its guide to this policy lists", () => {
    const policy = headersOf("/sign-in")["Content-Security-Policy"];
    expect(ruleOf(policy, "script-src")).toEqual(expect.arrayContaining(["https://clerk.evalative.com", "https://challenges.cloudflare.com", "https://*.protect.clerk.com"]));
    expect(ruleOf(policy, "connect-src")).toEqual(expect.arrayContaining(["https://clerk.evalative.com", "https://img.clerk.com", "https://*.protect.clerk.com:*"]));
    expect(ruleOf(policy, "frame-src")).toEqual(expect.arrayContaining(["https://challenges.cloudflare.com", "https://*.protect.clerk.com"]));
    // data: is a new profile picture before it is uploaded.
    expect(ruleOf(policy, "img-src")).toEqual(expect.arrayContaining(["https://img.clerk.com", "data:"]));
    expect(ruleOf(policy, "worker-src")).toEqual(["'self'", "blob:"]);
  });

  it("lets pages reach the services the build names, and Vercel's comment bar on a preview only", () => {
    const policy = headersOf("/", { ...LIVE, NEXT_PUBLIC_SALES_ENDPOINT: "https://forms.example.test/f/1" })["Content-Security-Policy"];
    expect(ruleOf(policy, "connect-src")).toEqual(expect.arrayContaining(["https://api.example.test", "https://forms.example.test", "https://clerk.evalative.com"]));
    expect(ruleOf(policy, "form-action")).toContain("https://forms.example.test");
    expect(policy).not.toContain("vercel.live");
    expect(headersOf("/", { ...LIVE, VERCEL_ENV: "preview" })["Content-Security-Policy"]).toContain("https://vercel.live");
  });
});
