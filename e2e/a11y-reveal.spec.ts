import { expect, test } from "./fixtures";
import { CHAPTERS } from "../components/marketing/chapters/chapters";
import { BEATS } from "../components/marketing/chapters/tourData";
import { openFilm } from "./tour";

// Review blocker: with motion on, content that has not been scrolled to yet
// must still be in the accessibility tree and in the Tab order (reveals use
// opacity, never visibility; focus finishes a pending reveal at once).

/** First words of a sentence, normalised (no quotes, hyphen variants unified), for matching an aria snapshot. */
const lead = (text: string, words = 6) =>
  text
    .replace(/[\u2010\u2011]/g, "-")
    .replace(/['"\u2019]/g, "")
    .split(/\s+/)
    .slice(0, words)
    .join(" ");

test("right after load, every promise line and film beat is in the accessibility tree", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/motion-ok/);
  const snapshot = (await page.locator("main").ariaSnapshot()).replace(/[\u2010\u2011]/g, "-").replace(/['"\u2019\\]/g, "");
  for (const ch of CHAPTERS) expect(snapshot, `${ch.id} promise line`).toContain(lead(ch.promise));
  // The film's words come with the film, all of them as soon as it is open.
  await openFilm(page);
  const film = (await page.locator(".cinema-film").ariaSnapshot()).replace(/[\u2010\u2011]/g, "-").replace(/['"\u2019\\]/g, "");
  for (const beat of BEATS) expect(film, beat.id).toContain(lead(beat.text, 5));
});

test("Tab from the top to the footer never drops focus or lands on an invisible control", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit skips links on Tab unless the OS setting is on");
  test.setTimeout(240_000);
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/motion-ok/);

  const problems: string[] = [];
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press("Tab");
    const read = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return { body: true, footer: false, opacity: 1, label: "body" };
        let opacity = 1;
        for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
        const label = `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 50)}"`;
        return { body: false, footer: Boolean(el.closest("footer")), opacity, label };
      });
    let state = await read();
    // Rail and header fade in on focus (280 ms transitions): give a transition time to finish, more of it on a busy machine.
    for (let wait = 0; wait < 8 && !state.body && state.opacity < 0.5; wait++) {
      await page.waitForTimeout(300);
      state = await read();
    }
    if (state.body) problems.push(`Tab ${i + 1}: focus fell to <body>`);
    else if (state.opacity < 0.5) problems.push(`Tab ${i + 1}: ${state.label} focused at opacity ${state.opacity.toFixed(2)}`);
    if (state.footer) break;
    if (i === 399) problems.push("never reached the footer");
  }
  expect(problems).toEqual([]);
});
