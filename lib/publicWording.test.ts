import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Everything the public pages say about addresses and where numbers go, as one text. */
async function wording(): Promise<string> {
  const [{ GROUPS }, { HOME_QUESTIONS }, { TOPICS }, privacy, terms, { PLANS }] = await Promise.all([
    import("../components/marketing/page/faq/questions"),
    import("../components/marketing/page/faq/homeQuestions"),
    import("../components/assistant/topics"),
    import("../components/legal/privacySections"),
    import("../components/legal/termsSections"),
    import("../components/marketing/plans/data"),
  ]);
  return [
    ...GROUPS.flatMap((group) => group.questions.map((question) => question.answer)),
    ...Object.values(HOME_QUESTIONS).map((question) => question.a),
    ...TOPICS.flatMap((topic) => topic.answer),
    ...privacy.PRIVACY_SECTIONS.flatMap((section) => section.body),
    ...terms.TERMS_SECTIONS.flatMap((section) => section.body),
    ...PLANS.flatMap((plan) => plan.features),
  ].join("\n");
}

const ONLY_WHILE_OFF = [
  /doesn't look up addresses/i,
  /doesn't use addresses/i,
  /we don't look up addresses/i,
  /opens the same sample dashboard/i,
  /today we don't store your evaluations/i,
  /I don't have today's rates/i,
  /today every result comes from a sample home/i,
];
const ONLY_WHILE_ON = [/RentCast, a US property data company/, /add one home by its address/i, /saved in your account/i, /One home looked up by its address/];
/** What the service does not do, or no page of the dashboard offers. */
const UNTRUE_WHILE_ON = [
  /with what you save about it/i,
  /answers about its condition/i,
  /report you (choose to )?saved? to your account/i,
  /latest weekly average/i,
  /to RentCast, a US property data company, and to the U\.S\. Census Bureau/,
];

describe("what the public pages say about real property data", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllEnvs());

  it("says addresses are not looked up while the service is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    const text = await wording();
    for (const claim of ONLY_WHILE_OFF) expect(text).toMatch(claim);
    expect(text).not.toMatch(/add one home by its address/i);
  });

  it("says what is looked up, where it goes and where it is kept once the service is on", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test");
    const text = await wording();
    for (const claim of ONLY_WHILE_ON) expect(text).toMatch(claim);
    for (const claim of [...ONLY_WHILE_OFF, ...UNTRUE_WHILE_ON]) expect(text).not.toMatch(claim);
    // The name comes with the account, and it is kept.
    expect(text).toMatch(/Account information: your name/);
  });

  it.each([
    ["on", "https://api.example.test", "Your home by its address, a sample home, or your own numbers"],
    ["off", "", "A sample home, or your own numbers"],
  ])("names in the footer where the figures come from while the service is %s", async (_state, address, expected) => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", address);
    const { SITE_FACTS } = await import("../components/marketing/roadmapData");
    expect(SITE_FACTS.find((fact) => fact.k === "Figures")?.v).toBe(expected);
  });

  it("never promises something for later, and uses no long dashes in the new answers", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test");
    const { GROUPS } = await import("../components/marketing/page/faq/questions");
    const answers = GROUPS.flatMap((group) => group.questions.map((question) => question.answer)).join("\n");
    expect(answers).not.toMatch(/prototype|coming soon|waitlist|—/i);
  });
});
