# Design references

The 50 references behind the design of Evalative's public site, and what each one is used for. We went through component libraries (React Bits, Kokonut UI, Cult UI, Animate UI, Bevel, Tactile UI, Atelier UI, 21st.dev), Codrops demos, pmndrs and other open projects, single sites, and guidance on usability and accessibility.

**No code was copied from any of them.** What we took is an idea, a proportion or a value; the code here was written for this site. Three packages are installed and used as such: `gsap`, `lenis` and `@number-flow/react` (licences in `public/hero/CREDITS.md`). "MIT + Commons Clause" and proprietary sources were used for ideas only.

Paths are inside `components/marketing/` unless they start with another folder.

## The name and the light

| | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 1 | [Extruded Text](https://kokonutui.com/docs/texts/extruded-text), Kokonut UI | MIT | The pointer is the lamp; the thickness of a letter always points away from the light, on a loose spring. | The word on the cover: `cover/letters.ts` |
| 2 | [Resin Text3D with studio light cards](https://github.com/pmndrs/examples/blob/main/examples/inter-epoxy-resin/src/App.tsx), pmndrs/examples | MIT | A very thin bevel between face and side, so that only the edges burn and the faces stay calm. | The chamfer of the cover's letters: `cover/letters.ts` |
| 3 | [Relighting Images with Depth Maps](https://github.com/DGFX/codrops-relightning-images/blob/main/src/effect/nodes/shadow.js), Codrops demo (DGFX) | MIT | Lighting a flat photo from its depth map with a light at the pointer. | The towers of Los Angeles near the pointer: `cover/SunsetStage.tsx` |
| 4 | [Shadow Text](https://kokonutui.com/docs/texts/shadow-text), Kokonut UI | MIT | A headline as a sundial: its shadow turns as the sun goes down. | The chapter titles and page titles: `.solid` in `evening.css` |
| 5 | [Chapter moods: one sun that sets with the scroll](https://timbrik.com/t/average-house-size-by-year/), TimBrik, Average House Size by Year | Not stated: idea and numbers only | One sun for the whole page; every part of the page has its own light, sky and lamps. | Sunset to first light, chapter by chapter: `data-hour`, `voxels/lights.ts` |
| 6 | [Cover card to fixed header](https://scroll-driven-animations.style/demos/cover-to-fixed-header/css/), scroll-driven-animations.style (Bramus) | Apache 2.0 | The name on the cover and the name in the bar are one thing that moves, not two that fade. | The word sinks behind the ridge, the bar carries on: `nav.css` |
| 7 | Fieldline cover (a clip the owner sent). Instagram Reel, no public link | Proprietary: idea only | The composition: one giant word standing behind a real landscape, a small card in the corner, plain facts at the edges. | The cover: `Hero.tsx`, `cover/` |
| 8 | [Sunrise equation](https://en.wikipedia.org/wiki/Sunrise_equation) | CC BY-SA article: the formula only | The time of today's sunset, worked out in the browser instead of typed in. | The line in the cover's corner: `lib/sunset.ts` |

## The pixel storm and its houses

| | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 9 | [Animating 160,000 Cubes (per-cube time window)](https://github.com/damarberlari/visualizing-dithering-codrops/blob/main/src/Grid/shaders/vertexShader.glsl), Codrops demo (Damar Berlari) | MIT (stated in README) | One cube drawn many times; one number from 0 to 1 per house, in which every cube has its own moment, so it runs both ways. | Building and coming apart: `voxels/engine.ts` |
| 10 | [Turning 3D Models to Voxel Art (Voxelizer)](https://github.com/uuuulala/Threejs-voxel-art-tutorial/blob/master/js/main.js), Codrops tutorial (uuuulala) | MIT | A house as a list of small cubes, worked out once, ahead of drawing. Our houses are drawn by our own code, not made from a model. | `voxels/grid.ts`, `voxels/houses.ts`, `voxels/things.ts`, `voxels/bake.worker.ts` |
| 11 | [Voxel vertex ambient occlusion](https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/), 0fps article (Mikola Lysenko) | None stated on the article | Darkening a cube's corner only where neighbours touch, worked out once. | Under eaves and in windows: `voxels/grid.ts` |
| 12 | [The Polygon Shredder](https://github.com/spite/polygon-shredder/blob/master/index.html), spite/polygon-shredder | MIT | Loose boxes that travel through a field of wind. Ours is a tilted ring, without noise. | The cubes and small houses between chapters: `voxels/engine.ts`, `voxels/storm.ts` |
| 13 | [Cubes (instanced, sprung, lit)](https://www.reactbits.dev/animations/cubes), React Bits | MIT + Commons Clause | A block of cubes that answers the hand. | A finished house turns a little towards the pointer: `voxels/storm.ts` |
| 14 | [Contact shadows](https://github.com/pmndrs/drei/blob/master/src/core/ContactShadows.tsx), pmndrs/drei | MIT | A shadow on the ground that gets darker as the thing lands. | Under every house: `voxels/engine.ts` |
| 15 | [A neighbourhood that spreads out from one house](https://timbrik.com/t/average-house-size-by-year/), TimBrik, Average House Size by Year | Not stated: idea and numbers only | A neighbourhood that spreads until it is a street. | The six houses at the end of the homepage: `chapters/ChFaq.tsx` |
| 16 | [Pixel Scroll](https://www.atelier-ui.com/docs/components/scroll/pixel-scroll), Atelier UI | MIT | One change of scene made of square cells, from the ground up. | The street of lit houses at each chapter's edge: `street.css`, `scripts/build-street.mjs` |

## Paper, brass and figures

| | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 17 | [Texture Card (stacked hairline bevels)](https://www.cult-ui.com/docs/components/texture-card), Cult UI | MIT | A thick, machined edge made of stacked one-pixel lines, and the pressed groove as a divider. | Every sheet: `.paper` and `.groove` in `evening.css`, `pricing.css` |
| 18 | [Tilted Card (shadow and glare as one light)](https://www.reactbits.dev/components/tilted-card), React Bits | MIT + Commons Clause | Tilt, shadow and shine come from the same two angles. | Verdict card, plans, demo: `data-tilt` in `light/layer.ts` |
| 19 | [Holo Card, 'gold' preset](https://www.reactbits.dev/components/holo-card), React Bits | MIT + Commons Clause | Gold that is nearly dull at rest and wakes when card and light line up. | The gold seal on the verdict: `cards/Seal.tsx` |
| 20 | [holo.spot Foil Emboss paper card](https://github.com/dmitrykurash/holospot/blob/main/docs/materials/emboss.md), holospot (Dmitry Kurash) | MIT | The proportions of heavy card with stamped foil. | Same seal, and the printed frame of the plans |
| 21 | [Stamp and Seal](https://bevel-ui.vercel.app/components/stamp), Bevel | MIT | A seal that is read from light and shadow only and lands with one press. | The wax seal on the envelope: `pricing.css` |
| 22 | [Gauge and Dial](https://bevel-ui.vercel.app/components/dial), Bevel | MIT | An instrument needle over an ivory face. | The confidence score: `cards/Dial.tsx` |
| 23 | [Mechanical Odometer with a true carry](https://21st.dev/@cipriantitire/components/mechanical-odometer), Tactile UI, listed on 21st.dev | MIT | Drums with ten faces, where the figure is carried over. | All results and prices: `numbers/DrumNumber.tsx` |
| 24 | [NumberFlow](https://number-flow.barvian.me) | MIT (package in use) | Figures that roll from one value to the next. | The small sample card on the cover: `cover/SampleCard.tsx` |
| 25 | [3D pushable button with four timings](https://www.joshwcomeau.com/animation/3d-button/), Josh W. Comeau | Not stated: values as reference, own code | Different timings for hover, press, release and leaving. | The gold button as a brass key: `.mk-btn` in `evening.css` |
| 26 | [Depth Scroll Effects, variation 07 Riffle](https://github.com/codrops/DepthScrollEffects/blob/main/js/riffle.js), Codrops | MIT | Sheets that stand in depth and tip back when they are not being read. | The five steps of chapter 04: `method.css` |
| 27 | [Flick Card](https://kokonutui.com/docs/cards/card-flip), Kokonut UI | MIT | A card with visible thickness. We left out turning it over: a price should not hide on a back side. | The step sheets of chapter 04 |
| 28 | [A thick 3D card that turns out of the dark, edge first](https://www.moto-card.com/), Moto Card | Proprietary site: idea and values only | A single turn as the entrance. | The sheet that falls over the edge of its lot in the plans: `pricing.css` |
| 29 | [Spec Sheet](https://tactileui.dev/blocks/spec-sheet), Tactile UI | Proprietary: idea only, no code | A comparison with lit and unlit lamps next to words, in two columns on phones. | The lamps are the windows of two houses: `ComparisonMatrix.tsx` |
| 30 | [FAQ Index](https://tactileui.dev/blocks/faq-drawer), Tactile UI | MIT | Questions as index cards with tabs in a drawer, on native `<details>`. | The questions of chapter 07: `HomeFaq.tsx`, `dawn.css` |

## The visitor's light and moving about

| | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 31 | [Critically damped spring on the GSAP ticker](https://github.com/codrops/DepthScrollEffects/blob/main/js/spring.js), Codrops (DepthScrollEffects, js/spring.js) | MIT | One small spring that owns the position of the light for the whole page. | `light/hand.ts` |
| 32 | [Spotlight Card (light that reaches neighbours)](https://www.reactbits.dev/components/spotlight-card), React Bits | MIT + Commons Clause | Light that reaches the edge of the next card before the pointer does. | `data-lit` in `light/layer.ts` |
| 33 | [Magnet with a single-owner registry](https://www.reactbits.dev/animations/magnet), React Bits | MIT + Commons Clause | All magnetic buttons share one listener; only the nearest one leans. | `light/layer.ts` |
| 34 | [Cursor with follower](https://animate-ui.com/docs/components/animate/cursor), Animate UI | MIT + Commons Clause | A follower with a spring of its own. We never hide the real pointer. | The ring and the warm pool: `light/LightLayer.tsx` |
| 35 | [Floating focus: a focus ring that travels](https://github.com/Q42/floating-focus-a11y/blob/master/src/floating-focus.scss), Q42 floating-focus-a11y | MIT | One light that travels between focused controls. The normal focus outline stays. | After Tab the light goes to the control: `light/hand.ts` |
| 36 | [Lenis core: one scroll clock on native scroll](https://github.com/darkroomengineering/lenis/blob/main/packages/core/src/lenis.ts), Lenis (darkroom.engineering) | MIT | Wheel steps smoothed on the browser's own scrolling, one clock for everything. | `light/scroll.ts` (package in use) |
| 37 | [Scrubbed, pinned timeline with labels](https://gsap.com/docs/v3/Plugins/ScrollTrigger/), GSAP ScrollTrigger | GSAP standard no-charge licence | Scenes tied to the scroll with named moments. | The film, the cover, the sunrise: `motion/` (package in use) |
| 38 | [SplitText masked line reveal](https://gsap.com/docs/v3/Plugins/SplitText/), GSAP SplitText | GSAP standard no-charge licence | Title lines that rise from behind their own edge. Done without SplitText. | `motion/LineReveal.tsx` |
| 39 | [One flight, always clearing the obstacles](https://github.com/codrops/CinemaSeatPreview/blob/main/js/rig.js), Codrops (CinemaSeatPreview, js/rig.js) | MIT for the code | Long jumps have a capped length, and a reduced-motion version without flight. | `flyTo()` in `light/scroll.ts` |
| 40 | [Back-to-top button: nine guidelines](https://www.nngroup.com/articles/back-to-top/), Nielsen Norman Group | Copyright article: guidance only | When a back-to-top button should appear, where it stands, and that it has words. | `light/BackToTop.tsx` |
| 41 | [Navigation Menu: hover intent and direction](https://github.com/radix-ui/primitives/blob/main/packages/react/navigation-menu/src/navigation-menu.tsx), Radix Primitives | MIT | Hover intent: wait before the first menu, change at once between neighbours. | The menus in the bar: `Header.tsx` |
| 42 | [Disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), WAI-ARIA Authoring Practices Guide | W3C Software License | A site menu is a button and a plain list of links. | Same menus and the phone menu |
| 43 | [Gooey Sticky Menu: a material that ages with the page](https://github.com/codrops/GooeyStickyMenu/blob/main/js/materials.js), Codrops | MIT | One material per part of the page for the bar, with the text colour following in time. | The bar goes from smoked glass to paper: `nav.css` |
| 44 | [Chapter Rail](https://www.reactbits.dev/micro/chapter-rail), React Bits | MIT + Commons Clause | Progress cut into the chapters' real parts. | The seven segments on the bar on phones: `Header.tsx` |

## Rules we worked by

| | Reference | Licence | What we took | Where it is |
|---|---|---|---|---|
| 45 | [Pause, Stop, Hide (WCAG 2.2.2)](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), W3C WAI | W3C document: requirement cited | What moves by itself ends within five seconds. | The storm rests while one reads; the cover's drift on phones stops after 4.8 s |
| 46 | [Responsive design for motion: five vestibular triggers](https://webkit.org/blog/7551/responsive-design-for-motion/), WebKit blog | Not stated: guidance only | With reduced motion: no zoom, spin, parallax or tilt; colour and content stay. | `html.motion-ok` rules everywhere; finished houses as pictures |
| 47 | [Tabs pattern, WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | W3C Software License | Arrow keys, roles and focus for tabs. | The index tabs of the verdict: `InstantSampleReportPreview.tsx` |
| 48 | [Modal dialog pattern, WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | W3C Software License | Where focus goes when a window opens and closes. | The sample report: `SampleReportModal.tsx` |
| 49 | [Design engineering rules by Emil Kowalski](https://aiforui.dev/skills/emil-design-eng) | Not stated: guidance only | Under 300 ms for controls, strong ease-out, nothing grows from zero, hover only with a mouse. | `--ease-enter`, `--ease-ui` and the timings of all controls |
| 50 | [Choreographing motion](https://aiforui.dev/skills/choreograph) | Not stated: guidance only | One entrance per container; no waiting on menus; nothing blocks a click. | All entrances: `useSeen`, `needs-seen` |

## Looked at closely and left out

- [Seam Transitions, variation 02 Crumble](https://github.com/codrops/SeamTransitions/blob/main/js/seams/crumble.js) (Codrops): The photo's edge would crumble right where the headline and the button stand.
- [The film lights the room](https://github.com/codrops/CinemaSeatPreview/blob/main/js/light.js) (Codrops (CinemaSeatPreview, js/light.js)): The drone film fills the screen, so there is no room around it left to light.
- [Pixel Cascade](https://smoothui.dev/docs/components/pixel-cascade) (SmoothUI): A menu should open at once, every time.
- [Flowing Menu band (two edges on two springs)](https://www.reactbits.dev/components/flowing-menu) (React Bits): A second moving highlight next to the pointer's light.
- [Sticky Footer (page lifts off the footer)](https://www.fancycomponents.dev/docs/components/blocks/sticky-footer) (Fancy Components): The page already ends with the city, the word and the street.
- [Ghost outline: the other choice drawn over the house](https://timbrik.com/t/average-house-size-by-year/) (TimBrik, Average House Size by Year): A ghost of the option we advise against confused more than it explained.
- [A total built from standing plates](https://robinhood.com/us/en/gold/) (Robinhood Gold, annual value section): A second way of showing one sum; the tape already shows every step.
- Background cube grids, split-flap text, target cursors, frosted glass bars, holographic card effects: common looks that say nothing about homes or about evidence.
