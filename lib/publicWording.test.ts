import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the public pages say about the product, as one text. Without the Terms and the Privacy Policy, which are worded on their own. */
async function siteWording(): Promise<string> {
  const [{ GROUPS }, { HOME_QUESTIONS }, { TOPICS }, { CHAPTERS }, { SITE_FACTS }, plan, site] = await Promise.all([
    import("../components/marketing/page/faq/questions"),
    import("../components/marketing/page/faq/homeQuestions"),
    import("../components/assistant/topics"),
    import("../components/marketing/chapters/chapters"),
    import("../components/marketing/roadmapData"),
    import("./plan"),
    import("./site"),
  ]);
  return [
    ...GROUPS.flatMap((group) => group.questions.map((question) => question.answer)),
    ...Object.values(HOME_QUESTIONS).map((question) => question.a),
    ...TOPICS.flatMap((topic) => [...topic.answer, ...(topic.list ?? []).map(({ text }) => text), ...(topic.links ?? []).map(({ label }) => label)]),
    ...CHAPTERS.flatMap((chapter) => [chapter.name, chapter.promise]),
    ...SITE_FACTS.map((fact) => `${fact.k}: ${fact.v}`),
    plan.PLAN_LINE,
    ...plan.PLAN_FEATURES,
    site.SITE_TITLE,
    site.SITE_DESCRIPTION,
    site.SITE_SOCIAL_DESCRIPTION,
  ].join("\n");
}

async function legalWording(): Promise<string> {
  const [privacy, terms] = await Promise.all([import("../components/legal/privacySections"), import("../components/legal/termsSections")]);
  return [...privacy.PRIVACY_SECTIONS, ...terms.TERMS_SECTIONS].flatMap((section) => section.body).join("\n");
}

const SERVICE = { on: "https://api.example.test", off: "" } as const;
const turn = (state: keyof typeof SERVICE) => vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", SERVICE[state]);

/** True only while no address can be looked up. */
const ONLY_WHILE_OFF = [/doesn't look up addresses/i, /doesn't look up rents/i, /isn't sent to us\. It stays until/i];
/** True only once one can. */
const ONLY_WHILE_ON = [/RentCast, a US property data company/, /U\.S\. Census Bureau/, /number of lookups is limited each month/i, /saved in your account/i];

describe("what the public pages say about real property data", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllEnvs());

  it("claims no lookups while the service is off", async () => {
    turn("off");
    const text = await siteWording();
    for (const claim of ONLY_WHILE_OFF) expect(text).toMatch(claim);
    for (const claim of [...ONLY_WHILE_ON, /RentCast|Freddie Mac/, /you can (also )?look up/i]) expect(text).not.toMatch(claim);
    expect(await legalWording()).toMatch(/Today we don't look up addresses/);
  });

  it("names RentCast and says where an address goes once the service is on", async () => {
    turn("on");
    const text = await siteWording();
    for (const claim of ONLY_WHILE_ON) expect(text).toMatch(claim);
    for (const claim of ONLY_WHILE_OFF) expect(text).not.toMatch(claim);
    const legal = await legalWording();
    expect(legal).toMatch(/we send the address to RentCast, a US property data company/);
    expect(legal).not.toMatch(/we don't look up addresses/i);
    // The name comes with the account, and it is kept.
    expect(legal).toMatch(/Account information: your name/);
  });

  it.each(["on", "off"] as const)("sells one plan, promises nothing for later and calls nothing an appraisal while the service is %s", async (state) => {
    turn(state);
    const text = await siteWording();
    expect(text).not.toMatch(/prototype|coming soon|coming next|waitlist|early version|not ready yet|works today|\u2014/i);
    expect(text).not.toMatch(/free plan|free account|evalative max|pro plan|one-time report|\$19\.99|\$14\.99/i);
    expect(text).toContain("$499");
    expect(text).toContain("Bigger agencies get custom pricing");
    expect(`${text}\n${await legalWording()}`).not.toMatch(/\b(up to|more than) (\d+|ten) (agents|people)\b/i);
    const legal = await legalWording();
    expect(legal).not.toMatch(/free tier|free account|evalative max|one-time report|\$19\.99|\$14\.99/i);
    expect(legal).toContain("$499 a month per agency");
    expect(legal).toContain("For a bigger agency, we agree a price with you.");
    // Wherever the word stands, it is said that this is not one, or who can give one.
    const claims = text.split(/\n|(?<=[.!?]) /).filter((sentence) => /\bapprais/i.test(sentence));
    expect(claims.length).toBeGreaterThan(0);
    for (const claim of claims) expect(claim).toMatch(/\b(not|never|only a licensed)\b|n't\b|ask a local agent or an appraiser/i);
  });
});
