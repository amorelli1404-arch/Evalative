import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

// The 3D chapter is closed until the visitor presses its button. These open it the way a visitor does.

const START = "Start the 3D walk-through";

/** Presses the button once the page is awake; what opens is the film, or the slide show where there is no film. */
export async function openWalkThrough(page: Page) {
  const track = page.locator(".cinema-track");
  await expect(track).not.toHaveAttribute("data-mode", "pending");
  await page.getByRole("button", { name: START }).click();
  await expect(track).toHaveAttribute("data-open", "");
}

/** The film, open, with its first picture at the top of the window. */
export async function openFilm(page: Page) {
  await openWalkThrough(page);
  await expect.poll(() => page.locator(".cinema-film").evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top))), { timeout: 8000 }).toBeLessThan(3);
  await page.waitForTimeout(300); // the scroll is at rest, the lengths are measured
}

/** Where the open film stands in the page, and how far one scrolls through it. */
export async function filmTrack(page: Page) {
  return page.locator(".cinema-film").evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { filmTop: box.top + window.scrollY, filmH: box.height, vh: window.innerHeight };
  });
}
