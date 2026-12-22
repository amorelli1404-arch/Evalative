# Design references

What the design of Evalative's public site was measured against, and what each reference is used for. Before anything was built we opened the sites and component libraries below (React Bits, Kokonut UI, Watermelon UI, Motion Primitives, Codrops, the Osmo showcase, and the sites of homebuilders, architects, towers and advisers), kept 46 candidates, and had them scored from 0 to 10 by three separate reviews: does it look right next to the cover, does a visitor on a phone understand and trust it at once, and can it be built without faults in every browser. The score is the average.

**No code, photo or lettering was copied from any of them.** What we took is an idea, a proportion or a value; the code here was written for this site. Three packages are installed and used as such: `gsap`, `lenis` and `@number-flow/react` (licences in `public/hero/CREDITS.md`). "Idea only" means the site is proprietary: we looked at it and nothing else.

Paths are inside `components/marketing/` unless they start with another folder.

## The cover and the name

| Score | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 8.4 | [Samara, Backyard](https://www.samara.com/backyard) | Idea only | A flat, thin name over a real house at dusk is enough. No depth, no effect on the letters, one slow rise. | The cover: `Hero.tsx`, `cover/` |
| 8.2 | [53 West 53](https://www.53w53.com/) | Idea only | A skyline as the cover, with the name in its sky. | The cover: `Hero.tsx` |
| 7.9 | [111 West 57th Street](https://www.111w57.com/) | Idea only | The large name gets smaller with the scroll and becomes the logo in the menu, so cover and page are one movement. | `cover/useCoverMotion.ts` |
| 7.9 | [Hanna Stína](https://www.hannastina.is) (found in the Osmo showcase) | Idea only | One flat name as wide as the screen, striking by size and letterform alone. | The width of the name: `cover/cover.css` |
| 7.2 | [Culdesac](https://culdesac.com/) | Idea only | A name laid straight on a photograph, where the picture is plain. | The name stands in the sky, not on the city |
| 6.6 | [Kereliott](https://kereliott.com/) | Idea only | The name standing on the edge of the picture like letters on a wall. | The name's line above the roofs |
| | Fieldline cover (a clip the owner sent; no public link) | Idea only | One giant word in the sky of a real landscape, a small card in one corner, plain facts at the edges. | The composition of the cover |
| | [Sunrise equation](https://en.wikipedia.org/wiki/Sunrise_equation) | CC BY-SA article: the formula only | The time of today's sunrise, worked out in the browser instead of typed in. | The line in the cover's corner: `lib/sunrise.ts` |

## The chapters

| Score | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 8.4 | [Olson Kundig](https://olsonkundig.com/) | Idea only | A still photograph and one sentence at a time. | "Independent by design": `independence/`, `independence.css` |
| 8.0 | [Cover, process list](https://buildcover.com/) | Idea only | The steps stay together on the left, the current one at full strength; the picture on the right follows. | "How it works": `method/`, `method.css` |
| 7.8 | [Luxury Presence, plans](https://www.luxurypresence.com/plans/) | Idea only | Plans without a glow and without a "most popular" badge: name, one line of purpose, limits. | Pricing: `PricingSection.tsx`, `pricing.css` |
| 7.6 | [Homebound](https://www.homebound.com/) | Idea only | Four tall photographs of houses side by side; the chosen one opens, the others stay as strips. | "Choose your decision": `decisions/`, `decisions.css` |
| 7.5 | [Luxury Presence, home page](https://www.luxurypresence.com/) | Idea only | Warm black and gold on full-width pictures, darkened only where the words stand. | The colours in `evening.css` |
| 7.3 | [Animations for Sticky Sections](https://github.com/codrops/StickySections), Codrops | MIT | The section stays and darkens while the next one slides over it. Tied to the scroll, so it runs backwards too. | The cover and the first chapter: `cover/useCoverMotion.ts` |
| 6.9 | [Domain Money](https://www.domainmoney.com/) | Idea only | One claim, one figure, and the working right beside it. | The verdict: `InstantSampleReportPreview.tsx`, `verdict/` |
| 6.8 | [Mosaicist](https://www.mosaicist.com/) (found in the Osmo showcase) | Idea only | Something that isn't ready stands in the row like the others and simply says so. | "Planned" on the fourth decision |
| 6.6 | [Slideshow Animations, demo 1](https://github.com/codrops/SlideshowAnimations), Codrops | MIT | The picture inside a frame moves a little against the slide, which gives depth. | The rooms: `tours/RoomSlides.tsx` |
| 6.2 | [Accordion Gallery](https://www.reactbits.dev/components/accordion-gallery), React Bits | MIT + Commons Clause | How wide the open photo is against the closed ones, and an opening of about 0.65 s. | `decisions/DecisionGallery.tsx` |
| 7.0 | [Fogo Island Inn, footer](https://fogoislandinn.ca/) | Idea only | One building with its lights on in a photograph at nightfall, and the footer's text straight on the picture. Ours keeps the small print on the dark water, where it can be read. | The last page: `closing/LastPage.tsx`, `closing/last-page.css` |
| 6.2 | [Footer 16 and 27](https://github.com/WatermelonCorp/watermellon-registry), Watermelon UI | MIT | A photograph at the end of the page, and the links quietly on it. | The last page: `closing/LastPage.tsx` |
| 6.0 | [Primora](https://primora.xyz/) (found in the Osmo showcase) | Idea only | Open columns between hairlines on one baseline, instead of three boxes. | Pricing: `pricing.css` |
| 6.0 | [Savvy Wealth, independence](https://www.savvywealth.com/independence) | Idea only | A sober comparison table with its own column only a shade lighter, and no red crosses. | `ComparisonMatrix.tsx` |
| 5.9 | [Carousel](https://www.reactbits.dev/components/carousel), React Bits | MIT + Commons Clause | One wide picture, dimmed neighbours at the edges, a fine progress line and two arrows. | `tours/RoomSlides.tsx` |

## Pointer, menu and movement

| Score | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 6.3 | [Magnet](https://www.reactbits.dev/animations/magnet), React Bits | MIT + Commons Clause | All magnetic buttons share one listener; only the nearest one leans, by a few pixels. | `light/layer.ts` |
| 5.6 | [Scroll Index](https://kokonutui.com/docs/navigation/scroll-index), Kokonut UI | MIT | The chapters as a rail of hairlines; the one being read is longer. | `ProgressRail.tsx` |
| | [Cursor with follower](https://animate-ui.com/docs/components/animate/cursor), Animate UI | MIT + Commons Clause | A follower with a spring of its own. We never hide the real pointer. | The ring and the light: `light/LightLayer.tsx` |
| | [Floating focus: a focus ring that travels](https://github.com/Q42/floating-focus-a11y/blob/master/src/floating-focus.scss), Q42 floating-focus-a11y | MIT | One light that travels between focused controls. The normal focus outline stays. | After Tab the light goes to the control: `light/hand.ts` |
| | [Lenis core: one scroll clock on native scroll](https://github.com/darkroomengineering/lenis/blob/main/packages/core/src/lenis.ts), Lenis (darkroom.engineering) | MIT | Wheel steps smoothed on the browser's own scrolling, one clock for everything. | `light/scroll.ts` (package in use) |
| | [Scrubbed, pinned timeline with labels](https://gsap.com/docs/v3/Plugins/ScrollTrigger/), GSAP ScrollTrigger | GSAP standard no-charge licence | Scenes tied to the scroll with named moments. | The film, the cover, the end of the page: `motion/` (package in use) |
| | [SplitText masked line reveal](https://gsap.com/docs/v3/Plugins/SplitText/), GSAP SplitText | GSAP standard no-charge licence | Title lines that rise from behind their own edge. Done without SplitText. | `motion/LineReveal.tsx` |
| | [One flight, always clearing the obstacles](https://github.com/codrops/CinemaSeatPreview/blob/main/js/rig.js), Codrops (CinemaSeatPreview, js/rig.js) | MIT for the code | Long jumps have a capped length, and a reduced-motion version without flight. | `flyTo()` in `light/scroll.ts` |
| | [Back-to-top button: nine guidelines](https://www.nngroup.com/articles/back-to-top/), Nielsen Norman Group | Copyright article: guidance only | When a back-to-top button should appear, where it stands, and that it has words. | `light/BackToTop.tsx` |
| | [Navigation Menu: hover intent and direction](https://github.com/radix-ui/primitives/blob/main/packages/react/navigation-menu/src/navigation-menu.tsx), Radix Primitives | MIT | Hover intent: wait before the first menu, change at once between neighbours. | The menus in the bar: `Header.tsx` |
| | [Disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), WAI-ARIA Authoring Practices Guide | W3C Software License | A site menu is a button and a plain list of links. | Same menus and the phone menu |
| | [Chapter Rail](https://www.reactbits.dev/micro/chapter-rail), React Bits | MIT + Commons Clause | Progress cut into the chapters' real parts. | The seven segments on the bar on phones: `Header.tsx` |

## From the MotionSites library

All 825 designs in the [MotionSites](https://motionsites.ai) library were looked through on 22 Dec 2026; 24 went to three judges (looks, first-time visitor, building and upkeep). The score is their average out of 10. Only the idea is taken: no code, picture or video from the library is in this repository. "Premium" designs were seen as previews only.

| Score | Design | Idea | Where |
|---|---|---|---|
| 9.0 | Skylevel (`floor-picker`), premium | One plain slider moves one large figure, one line of words and the lit part of the picture. | For the demo's own inputs, not built |
| 8.8 | [Halden](https://motionsites.ai/?prompt=atlas-nav) | One sheet serves the whole menu: it travels to the next item and takes its size while the content moves on; the photo follows the row one points at. | Built: `Header.tsx`, `nav.css` |
| 8.3 | [Cumulus](https://motionsites.ai/?prompt=nimbus-pricing), premium | Prices as open type on hairlines, one line on who each plan is for. | Built: `PricingSection.tsx`, `pricing.css` |
| 8.0 | [Solarly](https://motionsites.ai/?prompt=lumen-roof-hero) | A two-part switch under one house, each half with its own answer. | Not built: we have no honest before-and-after photo |
| 8.0 | [Lume](https://motionsites.ai/?prompt=pet-diagnostics) | Our column of the comparison is one raised strip from head to last row. | Built: `ComparisonMatrix.tsx`, `independence.css` |
| 7.7 | [Aeris](https://motionsites.ai/?prompt=infinity-zoom) | A small card names the room that comes next. | Not built: beside the open room one already sees the next one |
| 7.5 | [Driftbar](https://motionsites.ai/?prompt=macos-widget) | The large name sinks into the haze. | Built: the feet of the cover's name take the colour of the horizon, `Hero.tsx`, `cover/cover.css` |
| 7.5 | [Cutora](https://motionsites.ai/?prompt=cutora) | A city at golden hour, one calm sheet with the form. | Built, with the city at night: `page/about/AuthPage.tsx`, `page/auth.css` |
| 6.7 | [Verane](https://motionsites.ai/?prompt=skyline-homes) | One tower crosses the large name between two letters. | Our cover did this already |

## Rules we worked by

| Score | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| | [Pause, Stop, Hide (WCAG 2.2.2)](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), W3C WAI | W3C document: requirement cited | What moves by itself ends within five seconds. | Nothing plays by itself except the film one scrolls through |
| | [Responsive design for motion: five vestibular triggers](https://webkit.org/blog/7551/responsive-design-for-motion/), WebKit blog | Not stated: guidance only | With reduced motion: no zoom, spin, parallax or tilt; colour and content stay. | `html.motion-ok` rules everywhere |
| | [Tabs pattern, WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | W3C Software License | Arrow keys, roles and focus for tabs. | The tabs of the verdict: `InstantSampleReportPreview.tsx` |
| | [Modal dialog pattern, WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | W3C Software License | Where focus goes when a window opens and closes. | The sample report: `SampleReportModal.tsx` |
| | [Design engineering rules by Emil Kowalski](https://aiforui.dev/skills/emil-design-eng) | Not stated: guidance only | Under 300 ms for controls, strong ease-out, nothing grows from zero, hover only with a mouse. | `--ease-enter`, `--ease-ui` and the timings of all controls |
| | [Choreographing motion](https://aiforui.dev/skills/choreograph) | Not stated: guidance only | One entrance per container; no waiting on menus; nothing blocks a click. | All entrances: `useSeen`, `needs-seen` |

## Looked at closely and left out

- [Scroll Expand](https://www.reactbits.dev/animations/scroll-expand) (React Bits, 5.9) and [Scroll Stack](https://www.reactbits.dev/components/scroll-stack) (React Bits, 4.6): widely used, and a second growing picture next to the cover and the film.
- [Scroll Reveal](https://www.reactbits.dev/text-animations/scroll-reveal) (React Bits, 5.7): words that light up one by one make people wait for a sentence.
- [Islas Secas](https://www.islassecas.com/) (5.8): the photograph seen through the letters. The licence of our cover photo doesn't allow it to become part of a name or logo.
- [Pebble](https://pebblelife.com/) (6.3): letters that change colour at the edge of the photo. Beautiful, and one effect too many on a cover that already moves.
- [Reschio](https://www.reschio.com/) (5.3) and [Central Park Tower](https://centralparktower.com/) (5.1): they take over the mouse wheel. We never do.
- [Text Shimmer](https://motion-primitives.com/docs/text-shimmer) (3.4), [Shadow Text](https://kokonutui.com/docs/texts/shadow-text) (2.1), [Lenticular Card](https://kokonutui.com/docs/cards/lenticular-card) (1.3): effects on the letters or on cards. The name is flat on purpose.
- [Pricing Widget](https://raw.githubusercontent.com/WatermelonCorp/watermellon-registry/main/public/r/pricing-widget.json) (Watermelon UI, 3.9): made for a checkout, and nothing is on sale yet.
