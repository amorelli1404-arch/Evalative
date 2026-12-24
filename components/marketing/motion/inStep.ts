// components/marketing/motion/inStep.ts
//
// Movements that belong together stay together: a window (`clip-path`) and
// what is seen through it (`transform`, `translate`).
//
// Browsers run `transform` apart from the page. An animated `clip-path` is
// drawn by the page itself, anew for every frame, and arrives later: the photo
// is already further on, and at its edge one sees the ground or a word cut in
// half. (Chrome 161, the four photographs: in more than half of the frames, by
// up to 68 px.) Run by the page as well, both are drawn in the same frame.

type Moves = readonly Animation[];
const WINDOW_OR_PLACE = ["clipPath", "transform", "translate"] as const;

const effectOf = (a: Animation) => (a.effect instanceof KeyframeEffect ? a.effect : null);
const lengthOf = (a: Animation) => Number(a.effect?.getTiming().duration) || 0;
/** The curve of every movement that was taken over. */
const curves = new WeakMap<AnimationEffect, string>();

/**
 * Browsers run an animation themselves, not apart from the page, when it also
 * changes something they cannot run apart: in Chrome any other property (its
 * value has to change), in Safari a timing with points. Neither is seen: a
 * margin that only counts when the page scrolls to the element, and a straight
 * line. The curve itself moves into the keyframes, because Safari applies the
 * one of a transition twice once its keyframes have been set.
 */
function takeOver(effect: KeyframeEffect, frames: Keyframe[]) {
  const curve = curves.get(effect) ?? effect.getTiming().easing ?? "linear";
  curves.set(effect, curve);
  effect.updateTiming({ easing: CSS.supports("transition-timing-function", "linear(0, 1)") ? "linear(0, 0.5, 1)" : "linear" });
  effect.setKeyframes(frames.map((frame, i) => ({ ...frame, easing: curve, scrollMarginTop: `${i}px` })));
}

/** Has the page itself run these movements. When they set off stays the browser's business: together, with the first frame that is drawn. */
export function inStep(animations: Moves) {
  animations.forEach((a) => {
    const effect = effectOf(a);
    if (!effect || curves.has(effect)) return;
    const frames = effect.getKeyframes();
    if (frames.length === 2 && WINDOW_OR_PLACE.some((name) => name in frames[0])) takeOver(effect, frames as Keyframe[]);
  });
}

type Place = Pick<CSSStyleDeclaration, (typeof WINDOW_OR_PLACE)[number]>;
export type Places = ReadonlyMap<Element, Place>;

/**
 * Stops the moves, all at the same moment, and tells where the parts stand.
 * Stopped first, because Safari's clock goes on between two readings: on a busy
 * computer a window and its place would be told from different moments.
 * To be called just before the change; setOutTogether sends them on.
 */
export function holdPlaces(parts: readonly HTMLElement[], moves: Moves): Places {
  const now = Number(document.timeline.currentTime);
  moves.forEach((a) => {
    if (a.startTime === null) return; // not even set out yet
    const at = Math.max(0, now - Number(a.startTime));
    a.startTime = null;
    a.currentTime = at;
  });
  // Safari tells a `clip-path` as it was when it last worked out the element's style. Any change to it makes it do so now.
  parts.forEach((el) => el.style.setProperty("--asked", "1"));
  const places = new Map(
    parts.map((el) => {
      const { clipPath, transform, translate } = getComputedStyle(el);
      return [el, { clipPath, transform, translate }];
    }),
  );
  parts.forEach((el) => el.style.removeProperty("--asked"));
  return places;
}

/**
 * For transitions that are set off again while some of them are still under
 * way. Left alone, one goes on with what is left of its time, one starts from
 * standstill and one that returns to where it came from gets a shorter time:
 * the parts of one movement come apart. Here all of them set out anew for the
 * same time, from where they stood just before the change (holdPlaces).
 */
export function setOutTogether(transitions: Moves, before: Places) {
  const length = Math.max(0, ...transitions.map(lengthOf));
  transitions.forEach((a) => {
    const effect = effectOf(a);
    const place = effect?.target && before.get(effect.target);
    const last = effect?.getKeyframes().at(-1);
    const name = WINDOW_OR_PLACE.find((n) => last && n in last);
    if (!effect || !place || !last || !name) return;
    takeOver(effect, [{ [name]: place[name] }, { [name]: last[name] as string }]);
    effect.updateTiming({ duration: length });
    // Every one of them, also those that seem to wait for their first frame: pressed twice before the browser has drawn
    // anything, the first ones would keep an earlier start.
    a.startTime = null;
    a.currentTime = 0;
    a.play();
  });
}
