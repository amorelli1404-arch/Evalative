# Credits: photos, film and software on evalative's public site

Last updated: 22 Dec 2026.

Every photo on the homepage is a real photograph by the person named below, used under the free Unsplash License or the free Pexels License (neither requires attribution; we credit anyway). **Representative photo, not a sample home**: none of these is the sample home in our demo, and none is captioned with a sample address, price or verdict. Locations are as listed by the photographer; "not listed" means the source page gives none.

No photo here is AI-generated, and none was altered beyond what is listed. The chapter photo masters in `/photos/` are built from the originals by `scripts/build-photos.mjs`, `scripts/build-independence.py` (Long Beach at dusk) and `scripts/build-dawn.py` (Los Angeles at first light); download dates are in the table. Unless the row says otherwise, each master from the first script also has the shared house finish: saturation × 0.92, then a warm linear grade (R × 1.02, G × 1.00, B × 0.97). The chapters follow one evening, so several photos are graded darker or warmer than the originals; the exact values are in the table. Masters are JPEG q82, sRGB, metadata (EXIF, GPS) stripped. Each `-mobile-1080x1920` file is a 9:16 crop of the same photo for upright screens (crop centres are in the script); on the page the photos sit behind the text under a see-through veil.

## Homepage photos (self-hosted)

| Key | File | Photographer | Source | Licence | Location | Downloaded | Crop / grade applied | Note |
|---|---|---|---|---|---|---|---|---|
| cover | `/hero/sunset-sky.jpg`, `/hero/sunset-sun.webp`, `/hero/sunset-city.webp`, `/hero/sunset-city-upright.webp` | Soly Moses | [pexels.com/photo/28451047](https://www.pexels.com/photo/stunning-los-angeles-sunset-skyline-view-28451047/) | [Pexels License](https://www.pexels.com/license/) | Los Angeles, CA, USA (as listed; exact viewpoint not stated) | 21 Dec 2026 (full-resolution original, 5499 × 3472) | retouched and cut into layers, see "The cover photo" below | The Los Angeles skyline, not the sample home. Photographer and licence as shown for this photo in web search; not yet confirmed on its own page |
| `kitchen` | `/photos/kitchen-evening-2400.jpg`, `/photos/kitchen-evening-mobile-1080x1920.jpg` | Jonathan Ikemura | [unsplash.com/photos/4LJMOpAHEIc](https://unsplash.com/photos/4LJMOpAHEIc) | [Unsplash License](https://unsplash.com/license) | not listed | 22 Dec 2026 | graded from a bright room to evening: brightness × 0.92, gamma 0.74, R × 1.05, G × 0.98, B × 0.88; house finish | Representative photo, not a sample home |
| `farmhouse` | `/photos/farmhouse-evening-2400.jpg`, `/photos/farmhouse-evening-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/yqozBsi5ioc](https://unsplash.com/photos/yqozBsi5ioc) | [Unsplash License](https://unsplash.com/license) | Eldred, NY, USA | 22 Dec 2026 | the house number on the porch post is covered with the plain post below it; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `living` | `/photos/dining-malibu-2400.jpg`, `/photos/dining-malibu-mobile-1080x1920.jpg` | Roberto Nickson | [unsplash.com/photos/tleCJiDOri0](https://unsplash.com/photos/tleCJiDOri0) | [Unsplash License](https://unsplash.com/license) | Malibu, CA, USA | 22 Dec 2026 | brightness × 0.96, gamma 0.86, R × 1.02, G × 0.98, B × 0.98; house finish | Representative photo, not a sample home |
| `facade` | `/photos/shingle-dusk-2400.jpg`, `/photos/shingle-dusk-mobile-1080x1920.jpg` | Naomi August | [unsplash.com/photos/wI55e75C5TY](https://unsplash.com/photos/wI55e75C5TY) | [Unsplash License](https://unsplash.com/license) | not listed | 22 Dec 2026 | lowest 14% cropped; brightness × 1.12, gamma 1.08; 0.7 px softening (0.95 px in the upright crop); house finish | Representative photo, not a sample home |
| `city` | `/photos/la-night-2400.jpg`, `/photos/la-night-mobile-1080x1920.jpg` | Kevin Wu | [unsplash.com/photos/uhpjHyt6A4s](https://unsplash.com/photos/uhpjHyt6A4s) | [Unsplash License](https://unsplash.com/license) | Los Angeles, CA, USA | 22 Dec 2026 | lowest 22% (black hillside) cropped; 0.5 px softening; house finish | The city, not a sample home |
| `dusk` | `/photos/long-beach-dusk-2400.jpg`, `/photos/long-beach-dusk-mobile-1080x1920.jpg` | Logan Voss | [unsplash.com/photos/pd_sOWFYvnA](https://unsplash.com/photos/pd_sOWFYvnA) | [Unsplash License](https://unsplash.com/license) | Long Beach, CA, USA | 22 Dec 2026 | taken at first light and graded to dusk: the sky keeps its own clouds and runs from plum to rose, the city below is darkened (no house finish) | A neighbourhood, not a sample home |
| `lakeHouse` | `/photos/lake-house-2400.jpg`, `/photos/lake-house-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/wk7tGHSxSoM](https://unsplash.com/photos/wk7tGHSxSoM) | [Unsplash License](https://unsplash.com/license) | Owasco Lake, NY, USA | 22 Dec 2026 | brightness × 0.95, gamma 0.8, G × 0.95, B × 0.98; 0.7 px softening; house finish | Representative photo, not a sample home |
| first light | `/photos/la-dawn-3000.jpg`, `/photos/la-dawn-upright-1200.jpg` | Martin Adams | [unsplash.com/photos/pTCcJSBOTxY](https://unsplash.com/photos/pTCcJSBOTxY) | [Unsplash License](https://unsplash.com/license) | Los Angeles, CA, USA | 22 Dec 2026 | the sky is continued upwards in its own colours to make room above the city; two distant airliners are painted out; the city is unchanged (no house finish) | The city, not a sample home |

The four decisions show `kitchen`, `farmhouse`, `facade` and `lakeHouse`; the verdict stands on `living`, the method on `city` with `farmhouse` beside it.

## The cover photo

`scripts/build-cover.py` makes every file from the one original by Soly Moses. What was changed:

- Company signs on the towers (an airline logo, two banks and an audit firm) are filled in with the facade around them. The buildings are real; the signs would suggest partners we don't have.
- The sky is graded to a deeper evening orange and darkened towards the top, so white letters can be read on it. The sun's overexposed white is warmed, and the dark foreground is a little darker.
- The picture is cut into four layers: the sky without sun and city (filled in smoothly), the sun, the city with its trees, and a crop of the city for upright screens. Put together they are the photo again. That lets the name stand behind the skyline and lets the page, as you scroll, **lower the sun behind the trees and darken the scene**. That sunset is an effect made from the photo, not footage.

The Pexels License does not allow a photo to be part of a logo or trademark: the photo is a background here, and the word "Evalative" is separate. Never save the name and the photo together as a logo, and never fill the letters with it.

"Sunset there today" in the corner is calculated for Los Angeles in the browser (`lib/sunset.ts`).

## Other pages

The other pages use photos from the table above, with a dark layer over them:

| Page | Photos |
|---|---|
| `/pricing` | `lakeHouse`, `facade`, `city` |
| `/about` | `facade`, `kitchen`, `dusk`, `farmhouse` |
| `/faq` | first light (Los Angeles) |
| `/privacy`, `/terms`, `/sign-in`, `/sign-up` | `city` |
| The page for a wrong address | `living` |
| `/tours`, start screen | `dusk`, as two smaller copies: `/tours/start-1920.webp`, `/tours/start-upright-900.webp` |
| Sample dashboards | `farmhouse`, as a stand-in: the dashboards have no photo of a listing |

The picture shown when someone shares a link (`/brand/link-preview.jpg`) is the cover, put together from its own layers by `scripts/build-link-preview.mjs`.

## Drone-tour film (homepage chapter 01)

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
