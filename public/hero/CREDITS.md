# Credits: photos, film and software on evalative's public site

Last updated: 23 Dec 2026.

Every photo on the homepage is a real photograph by the person named below, used under the free Unsplash License (it does not require attribution; we credit anyway). **Representative photo, not a sample home**: none of these is the sample home in our demo, and none is captioned with a sample address, price or verdict. Locations are as listed by the photographer; "not listed" means the source page gives none.

No photo here is AI-generated, and none was altered beyond what is listed. The chapter photo masters in `/photos/` are built from the originals by `scripts/build-photos.mjs`, `scripts/build-independence.py` (Long Beach at dusk), `scripts/build-dawn.py` (the cover) and `scripts/build-night.py` (the last page); download dates are in the table. Unless the row says otherwise, each master from the first script also has the shared house finish: saturation × 0.92, then a warm linear grade (R × 1.02, G × 1.00, B × 0.97). The page follows one day from first light to night, so several photos are graded darker or warmer than the originals; the exact values are in the table. Masters are JPEG q82 to q86, sRGB, metadata (EXIF, GPS) stripped. Each `-mobile-1080x1920` file is a 9:16 crop of the same photo for upright screens (crop centres are in the script); on the page the photos sit behind the text under a see-through veil.

## Homepage photos (self-hosted)

| Key | File | Photographer | Source | Licence | Location | Downloaded | Crop / grade applied | Note |
|---|---|---|---|---|---|---|---|---|
| `kitchen` | `/photos/kitchen-evening-2400.jpg`, `/photos/kitchen-evening-mobile-1080x1920.jpg` | Jonathan Ikemura | [unsplash.com/photos/4LJMOpAHEIc](https://unsplash.com/photos/4LJMOpAHEIc) | [Unsplash License](https://unsplash.com/license) | not listed | 22 Dec 2026 | graded from a bright room to evening: brightness × 0.92, gamma 0.74, R × 1.05, G × 0.98, B × 0.88; house finish | Representative photo, not a sample home |
| `farmhouse` | `/photos/farmhouse-evening-2400.jpg`, `/photos/farmhouse-evening-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/yqozBsi5ioc](https://unsplash.com/photos/yqozBsi5ioc) | [Unsplash License](https://unsplash.com/license) | Eldred, NY, USA | 22 Dec 2026 | the house number on the porch post is covered with the plain post below it; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `living` | `/photos/dining-malibu-2400.jpg`, `/photos/dining-malibu-mobile-1080x1920.jpg` | Roberto Nickson | [unsplash.com/photos/tleCJiDOri0](https://unsplash.com/photos/tleCJiDOri0) | [Unsplash License](https://unsplash.com/license) | Malibu, CA, USA | 22 Dec 2026 | brightness × 0.96, gamma 0.86, R × 1.02, G × 0.98, B × 0.98; house finish | Representative photo, not a sample home |
| `facade` | `/photos/shingle-dusk-2400.jpg`, `/photos/shingle-dusk-mobile-1080x1920.jpg` | Naomi August | [unsplash.com/photos/wI55e75C5TY](https://unsplash.com/photos/wI55e75C5TY) | [Unsplash License](https://unsplash.com/license) | not listed | 22 Dec 2026 | lowest 14% cropped; brightness × 1.12, gamma 1.08; 0.7 px softening (0.95 px in the upright crop); house finish | Representative photo, not a sample home |
| `city` | `/photos/la-night-2400.jpg`, `/photos/la-night-mobile-1080x1920.jpg` | Kevin Wu | [unsplash.com/photos/uhpjHyt6A4s](https://unsplash.com/photos/uhpjHyt6A4s) | [Unsplash License](https://unsplash.com/license) | Los Angeles, CA, USA | 22 Dec 2026 | lowest 22% (black hillside) cropped; 0.5 px softening; house finish | The city, not a sample home |
| `dusk` | `/photos/long-beach-dusk-2400.jpg`, `/photos/long-beach-dusk-mobile-1080x1920.jpg` | Logan Voss | [unsplash.com/photos/pd_sOWFYvnA](https://unsplash.com/photos/pd_sOWFYvnA) | [Unsplash License](https://unsplash.com/license) | Long Beach, CA, USA | 22 Dec 2026 | taken at first light and graded to dusk: the sky keeps its own clouds and runs from plum to rose, the city below is darkened (no house finish) | A neighbourhood, not a sample home |
| `lakeHouse` | `/photos/lake-house-2400.jpg`, `/photos/lake-house-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/wk7tGHSxSoM](https://unsplash.com/photos/wk7tGHSxSoM) | [Unsplash License](https://unsplash.com/license) | Owasco Lake, NY, USA | 22 Dec 2026 | brightness × 0.95, gamma 0.8, G × 0.95, B × 0.98; 0.7 px softening; house finish | Representative photo, not a sample home |
| cover | `/photos/la-dawn-3000.jpg`, `/photos/la-dawn-upright-1200.jpg` | Martin Adams | [unsplash.com/photos/pTCcJSBOTxY](https://unsplash.com/photos/pTCcJSBOTxY) | [Unsplash License](https://unsplash.com/license) | Los Angeles, CA, USA | 22 Dec 2026 | the sky is continued upwards in its own colours to make room above the city; two distant airliners are painted out; the city is unchanged (no house finish) | The city, not a sample home |
| last page | `/photos/marsh-house-2580.jpg`, `/photos/marsh-house-upright-1080.jpg`, `/photos/marsh-house-dark.webp` | Keith Polischuk | [unsplash.com/photos/15RpelTxDls](https://unsplash.com/photos/white-house-under-blue-sky-15RpelTxDls) | [Unsplash License](https://unsplash.com/license) | Essex, MA, USA | 22 Dec 2026 | see "The last page's photo" below | Representative photo, not a sample home |

The four decisions show `kitchen`, `farmhouse`, `facade` and `lakeHouse`; the sample dashboard stands on `living`, the method on `city` with `farmhouse` beside it.

## The cover's photo

The name "Evalative" stands in the sky of Martin Adams's photo as a separate layer, and the photo is a background only. Never save the name and the photo together as a logo, and never fill the letters with it.

"Sunrise there today" in the corner is calculated for Los Angeles in the browser (`lib/sunrise.ts`).

## The last page's photo

`scripts/build-night.py` makes every file from the one original by Keith Polischuk. What was changed:

- The crop leaves out a utility pole on the right. The house, its lights and its reflection are as photographed.
- Colour noise is smoothed, the blue is a little calmer, and the sky and the water run out into one dark colour each at the top and the bottom edge.
- The lowest, empty part of the water is drawn longer, and a few stars mirrored in the water are taken out, because the footer's small print stands there.
- `/photos/marsh-house-dark.webp` is a see-through shadow over the windows and the porch. It lifts when the house comes into view, so that **the lights come on**. That is an effect made from the photo, not footage.

## Other pages

The other pages use photos from the table above, most of them with a dark layer over them:

| Page | Photos |
|---|---|
| `/pricing` | `lakeHouse`, `facade`, `city` |
| `/about` | `facade`, `kitchen`, `dusk`, `farmhouse` |
| `/faq` | the cover's photo |
| `/privacy`, `/terms`, `/sign-in`, `/sign-up` | `city` |
| The page for a wrong address | `living` |
| `/tours`, start screen | `dusk`, as two smaller copies: `/tours/start-1920.webp`, `/tours/start-upright-900.webp` |
| Sample dashboards | `lakeHouse`, as a copy of its own: `/workspace/lake-house.webp` (resized, cropped and brightened; details in `/workspace/CREDITS.md`). It stands in because the dashboards have no photo of a listing |

The picture shown when someone shares a link (`/brand/link-preview.jpg`) is the cover's photo with the name, put together by `scripts/build-link-preview.mjs`.

`/hero/sunset-*` (Los Angeles at sunset by Soly Moses, [Pexels License](https://www.pexels.com/license/), [pexels.com/photo/28451047](https://www.pexels.com/photo/stunning-los-angeles-sunset-skyline-view-28451047/)) was the cover before and is not shown any more.

## 3D film (homepage, "See it in 3D")

Files: `/media/tour/tour-desktop-v1.hevc.mp4`, `tour-desktop-v1.h264.mp4`, `tour-mobile-v1.hevc.mp4`, `tour-mobile-v1.h264.mp4`, the two posters and the three stills in `/media/tour/stills/`.

> Fly-through rendered by Evalative from "Residence | A Place That Never Existed" by Gezin Studio ([superspl.at/scene/79758e9e](https://superspl.at/scene/79758e9e)), a computer-generated 3D scene licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Camera path, price tags and edits by Evalative. Prices are demo values.

It is a **concept home**: a computer-generated 3D scene, not a scan of a real or American home. No real drone was flown. The furniture prices burned into the film are demo values and are not part of any verdict. The other 3D scenes in the tours demo (`/tours`) are credited on that page.

Three of them have a small picture in the menu, taken from the scene and used under the same licence, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

| File | Scene | By |
|---|---|---|
| `/tours-preview/ranch.jpg` | [NJ Ranch Home](https://superspl.at/scene/3f89bbd3) | luxury_scans |
| `/tours-preview/villa-pool.jpg` | [Luxury Villa Interior](https://superspl.at/scene/e47d3c98) | havuzsalim |
| `/tours-preview/library.jpg` | [The Grange Library](https://superspl.at/scene/ef1dc612) | artfletch |

## Software

| Package | Version | Licence | Use |
|---|---|---|---|
| `gsap` | 3.15.1 (pinned exactly) | GSAP Standard "No Charge" License, [gsap.com/standard-license](https://gsap.com/standard-license). Free for commercial use, including all plugins (ScrollTrigger, SplitText), since 30 Apr 2025. Proprietary, not OSI. The licence's `/*!` comments are kept in the built files. | Scroll and reveal motion on the homepage |
| `@gsap/react` | 2.1.2 (pinned exactly) | Same licence as `gsap` | `useGSAP()` cleanup in React |
| `@number-flow/react` | 0.6.2 (pinned exactly) | MIT | The rolling figures on the cover's sample card (loaded after the page is up) |
| `lenis` | 1.3.32 (pinned exactly) | MIT | Smooth wheel scrolling on the browser's own scrollbar (loaded after the page is up) |
| `sharp` (dev) | 0.35.6 | Apache-2.0 | `scripts/build-photos.mjs` (photo masters) and Next.js image optimisation |

Everything else that moves is Evalative's own work, drawn by the code in `components/marketing/`. What it was measured against is listed in `docs/design-references.md`.

**The name.** The wordmark is the team's own (`public/brand/evalative-wordmark.png`), drawn as outlines in `components/marketing/brand/wordmark.ts`. Its letters are those of Cormorant Garamond, which also sets the headings (SIL Open Font License 1.1). Text is Montserrat (same licence). Both are served from the site itself, with their licences beside them: `public/fonts/cormorant/`, `public/fonts/montserrat/`.
