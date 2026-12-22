# Credits: photos, film and software on evalative's public site

Last updated: 21 Dec 2026.

Every photo on the homepage is a real photograph by the person named below, used under the free Unsplash License or the free Pexels License (neither requires attribution; we credit anyway). **Representative photo, not a sample home**: none of these is the sample home in our demo, and none is captioned with a sample address, price or verdict. Locations are as listed by the photographer; "not listed" means the source page gives none.

No photo here is AI-generated, and none was altered beyond the crops, grades, softening and retouching listed. The chapter photo masters in `/photos/` are built by `scripts/build-photos.mjs` from originals (download dates in the table). Unless the row says otherwise, each master also has the shared house finish: saturation × 0.92, then a warm linear grade (R × 1.02, G × 1.00, B × 0.97). The chapters follow one evening, so several photos are graded darker or warmer than the originals; the exact values are in the table. Masters are JPEG q82, sRGB, metadata (EXIF, GPS) stripped. Each `-mobile-1080x1920` file is a 9:16 crop of the same photo for upright screens (crop centres are in the script); on the page the photos sit behind the text under a see-through veil. In chapter 05 the page also draws the words "No stake." over the sky and tones that part of the sky down; the photo file itself is unchanged.

## Homepage photos (self-hosted)

| Key | File | Photographer | Source | Licence | Location | Downloaded | Crop / grade applied | Note |
|---|---|---|---|---|---|---|---|---|
| `sunset` (cover) | `/hero/sunset-2800.jpg`, `/hero/sunset-portrait.jpg` | Soly Moses | [pexels.com/photo/28451047](https://www.pexels.com/photo/stunning-los-angeles-sunset-skyline-view-28451047/) | [Pexels License](https://www.pexels.com/license/) | Los Angeles, CA, USA (as listed; exact viewpoint not stated) | 21 Dec 2026 (full-resolution original, 5499 × 3472) | retouched, see "The cover photo" below | The Los Angeles skyline, not the sample home. Photographer and licence as shown for this photo in web search; not yet confirmed on its own page |
| `kitchen` | `/photos/kitchen-2400.jpg`, `/photos/kitchen-mobile-1080x1920.jpg` | Cat Han ([@figmentprints](https://unsplash.com/@figmentprints)) | [unsplash.com/photos/VgyN_CWXQVM](https://unsplash.com/photos/VgyN_CWXQVM) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | resized from 6656 px; house finish | Representative photo, not a sample home |
| `farmhouse` | `/photos/farmhouse-2400.jpg`, `/photos/farmhouse-mobile-1080x1920.jpg` | GoodLifeConstruction | [unsplash.com/photos/MUiv6OcHoto](https://unsplash.com/photos/MUiv6OcHoto) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | right 11% cropped (removes an RV with brand lettering); doormat lettering blurred; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `living` | `/photos/living-2400.jpg`, `/photos/living-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/y8j0gmhtS-4](https://unsplash.com/photos/y8j0gmhtS-4) | [Unsplash License](https://unsplash.com/license) | Callicoon, NY, USA | 18 Dec 2026 | house finish | Representative photo, not a sample home |
| `facade` | `/photos/facade-2400.jpg`, `/photos/facade-mobile-1080x1920.jpg` | Eric Ardito ([@ericardito](https://unsplash.com/@ericardito)) | [unsplash.com/photos/Z2WiPyxywQ0](https://unsplash.com/photos/Z2WiPyxywQ0) | [Unsplash License](https://unsplash.com/license) | Lake Nona, Orlando, FL, USA | 18 Dec 2026 | left 14% cropped (removes a neighbouring build with a "Tyvek" trademark wrap and a yard sign); warm grade R × 1.04, B × 0.94; house finish | Representative photo, not a sample home |
| `aerial` | `/photos/aerial-2400.jpg` (2600 px wide), `/photos/aerial-mobile-1080x1920.jpg` | Avi Waxman ([@aviosly](https://unsplash.com/@aviosly)) | [unsplash.com/photos/ZdtOy25eNn4](https://unsplash.com/photos/ZdtOy25eNn4) | [Unsplash License](https://unsplash.com/license) | Glendale, AZ, USA | 18 Dec 2026 (fresh full-resolution original, 3737 × 1871) | resized to 2600 px; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `independence` | `/photos/independence-2400.jpg`, `/photos/independence-mobile-1200x2134.jpg` | Alex Andrews | [pexels.com/photo/833192](https://www.pexels.com/photo/black-and-white-house-under-thick-clouds-833192/) | [Pexels License](https://www.pexels.com/license/) | "USA" as entered by the uploader, unverified | 18 Dec 2026 (fresh full-resolution original, 6043 × 3941) | warm grade R × 1.04, B × 0.95, then a lift (brightness × 1.15, gamma 1.1) (no house finish); mobile master is a 9:16 crop centred on x 62% | Representative photo, not a sample home |
| `lakeRoom` | `/photos/lake-room-2400.jpg`, `/photos/lake-room-mobile-1080x1920.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/_E5vVhe6eK8](https://unsplash.com/photos/_E5vVhe6eK8) | [Unsplash License](https://unsplash.com/license) | Roscoe, NY, USA | 18 Dec 2026 | zoom crop x 0–63.8%, y 9–92% (removes a canvas artwork and its hanging rail, and a sculpture cut by the right edge); house finish | Representative photo, not a sample home |
| `sunsetBand` | `/photos/sunset-band-2400.jpg`, `/photos/sunset-band-mobile-1080x1920.jpg` | Justin Wolff ([@jayphoto](https://unsplash.com/@jayphoto)) | [images.unsplash.com/photo-1756435292384-1bf32eff7baf](https://images.unsplash.com/photo-1756435292384-1bf32eff7baf) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | resized from 6048 px; house finish | Representative photo, not a sample home |

The verdict tabs in "Get your verdict" reuse `kitchen`, `farmhouse` and `living`.

## The cover photo

`scripts/build-cover.py` makes every file from the one original by Soly Moses. What was changed:

- Company signs on the towers (an airline logo, two banks and an audit firm) are filled in with the facade around them. The buildings are real; the signs would suggest partners we don't have.
- The sky is graded to a deeper evening orange and darkened towards the top, so white letters can be read on it. The sun's overexposed white is warmed, and the dark foreground is a little darker.
- `/hero/sunset-portrait.jpg` is a crop of the same picture for upright screens.
- `/hero/sunset-mask.png` (city or sky), `/hero/sunset-sky.jpg` (the sky without the sun and the city, filled in smoothly) and `/hero/sunset-depth.jpg` (a depth estimate computed locally) let the page draw the name behind the skyline, move the layers with the pointer and, as you scroll, **lower the sun behind the trees and darken the scene**. That sunset is an effect made from the photo, not footage.

The Pexels License does not allow a photo to be part of a logo or trademark: the photo is a background here, and the word "Evalative" is separate.

"Sunset in LA today" in the corner is calculated for Los Angeles in the browser (`lib/sunset.ts`).

## Other pages

| Page | Photographer | Source | Licence |
|---|---|---|---|
| About | Bailey Anselme ([@pbanselme](https://unsplash.com/@pbanselme)) | [images.unsplash.com/photo-1558036117-15d82a90b9b1](https://images.unsplash.com/photo-1558036117-15d82a90b9b1) | [Unsplash License](https://unsplash.com/license) |
| About | SnapSaga ([@catauggie](https://unsplash.com/@catauggie)) | [images.unsplash.com/photo-1714199523604-f4f01ae8e0ec](https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec) | [Unsplash License](https://unsplash.com/license) |
| Pricing | John Fornander ([@johnfo](https://unsplash.com/@johnfo)) | [images.unsplash.com/photo-1613977257363-707ba9348227](https://images.unsplash.com/photo-1613977257363-707ba9348227) | [Unsplash License](https://unsplash.com/license) |
| Pricing | Michael Brown ([@vettexan](https://unsplash.com/@vettexan)) | [images.unsplash.com/photo-1757359056339-22968344cce6](https://images.unsplash.com/photo-1757359056339-22968344cce6) | [Unsplash License](https://unsplash.com/license) |

## Drone-tour film (homepage chapter 01)

Files: `/media/tour/tour-desktop-v1.hevc.mp4`, `tour-desktop-v1.h264.mp4`, `tour-mobile-v1.hevc.mp4`, `tour-mobile-v1.h264.mp4`, the two posters and the three stills in `/media/tour/stills/`.

> Fly-through rendered by Evalative from "Residence | A Place That Never Existed" by Gezin Studio ([superspl.at/scene/79758e9e](https://superspl.at/scene/79758e9e)), a computer-generated 3D scene licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Camera path, price tags and edits by Evalative. Prices are demo values.

It is a **concept home**: a computer-generated 3D scene, not a scan of a real or American home. No real drone was flown. The furniture prices burned into the film are demo values and are not part of any verdict. The other 3D scenes in the tours demo (`/tours`) are credited on that page.

## Software

| Package | Version | Licence | Use |
|---|---|---|---|
| `gsap` | 3.15.1 (pinned exactly) | GSAP Standard "No Charge" License, [gsap.com/standard-license](https://gsap.com/standard-license). Free for commercial use, including all plugins (ScrollTrigger, SplitText), since 30 Apr 2025. Proprietary, not OSI. The licence's `/*!` comments are kept in the built files. | Scroll and reveal motion on the homepage |
| `@gsap/react` | 2.1.2 (pinned exactly) | Same licence as `gsap` | `useGSAP()` cleanup in React |
| `@number-flow/react` | 0.6.2 (pinned exactly) | MIT | The rolling figures on the cover's sample card (loaded after the page is up) |
| `sharp` (dev) | 0.35.6 | Apache-2.0 | `scripts/build-photos.mjs` (photo masters) and Next.js image optimisation |

**Typeface in the cover's name:** Playfair Display Bold (SIL Open Font License 1.1), converted to an outline in `components/marketing/cover/word.ts`.
