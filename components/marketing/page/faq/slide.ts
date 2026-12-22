// components/marketing/page/faq/slide.ts
//
// Called on the click that opens or closes a card, before the browser acts on
// it: everything in front of the card then slides from where it stood. The
// layout changes once; only transforms move. (The homepage's drawer does the
// same, HomeFaq.tsx; here whole drawers and the closing words follow.)

import { motionAllowed } from "../../motion/gsap";

const SLIDE = { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)", id: "slide" } as const;

function after(el: Element | null | undefined): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let next = el?.nextElementSibling; next; next = next.nextElementSibling) out.push(next as HTMLElement);
  return out;
}

export function slideAlong(card: HTMLDetailsElement) {
  const box = card.closest(".drawer")?.querySelector<HTMLElement>(".drawer__box");
  if (!box || !box.animate || !motionAllowed()) return;
  // In the order of the page: the cards in front, the drawer's front, the drawers below, the closing words.
  const parts = after(card.parentElement).concat(after(card.closest(".drawer__cards")), after(card.closest(".faq-drawer")), after(card.closest(".faq__list"))).filter((el) => !el.hidden);
  const top = (el: HTMLElement) => el.getBoundingClientRect().top;
  const from = parts.map(top);
  const deep = box.getBoundingClientRect().height;
  requestAnimationFrame(() => {
    // Take over from a slide that is still under way.
    parts.concat(box, card).forEach((el) => el.getAnimations({ subtree: el === card }).forEach((a) => a.id === "slide" && a.cancel()));
    const gaps = parts.map(top).map((to, i) => from[i] - to);
    if (gaps.every((gap) => Math.abs(gap) < 0.5)) return;
    parts.forEach((el, i) => el.animate([{ transform: `translateY(${gaps[i]}px)` }, { transform: "none" }], SLIDE));
    box.animate([{ transform: `scaleY(${deep / box.offsetHeight})` }, { transform: "none" }], SLIDE);
    // A closed card is short at once: its sheet fills the gap until the next one is back.
    if (gaps[0] < 0.5) return;
    card.style.setProperty("--sheet", `${gaps[0]}px`);
    card.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { ...SLIDE, pseudoElement: "::before" });
  });
}
