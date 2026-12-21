# Credits: photos, film and software on evalative's public site

Last updated: 18 Dec 2026.

Every photo on the homepage is a real photograph by the person named below, used under the free Unsplash License or the free Pexels License (neither requires attribution; we credit anyway). **Representative photo, not a sample home**: none of these is the sample home in our demo, and none is captioned with a sample address, price or verdict. Locations are as listed by the photographer; "not listed" means the source page gives none.

No photo here is AI-generated, and none was altered beyond the crops, grades and softening listed. The chapter photo masters in `/photos/` are built by `scripts/build-photos.mjs` from originals downloaded on 18 Dec 2026. Unless the row says otherwise, each master also has the shared house finish: saturation × 0.92, then a warm linear grade (R × 1.02, G × 1.00, B × 0.97). Masters are JPEG q82, sRGB, metadata (EXIF, GPS) stripped.

## Homepage photos (self-hosted)

| Key | File | Photographer | Source | Licence | Location | Downloaded | Crop / grade applied | Note |
|---|---|---|---|---|---|---|---|---|
| `heroDusk` | `/hero/dusk-2400.jpg`, `/hero/dusk-1280.jpg` | Michael Brown ([@vettexan](https://unsplash.com/@vettexan)) | [images.unsplash.com/photo-1757359056339-22968344cce6](https://images.unsplash.com/photo-1757359056339-22968344cce6) | [Unsplash License](https://unsplash.com/license) | not listed | before 18 Dec 2026 (unchanged) | none; a metal sculpture at the left edge stays under the text scrim | Representative photo, not a sample home |
| `kitchen` | `/photos/kitchen-2400.jpg` | Cat Han ([@figmentprints](https://unsplash.com/@figmentprints)) | [unsplash.com/photos/VgyN_CWXQVM](https://unsplash.com/photos/VgyN_CWXQVM) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | resized from 6656 px; house finish | Representative photo, not a sample home |
| `farmhouse` | `/photos/farmhouse-2400.jpg` | GoodLifeConstruction | [unsplash.com/photos/MUiv6OcHoto](https://unsplash.com/photos/MUiv6OcHoto) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | right 11% cropped (removes an RV with brand lettering); doormat lettering blurred; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `living` | `/photos/living-2400.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/y8j0gmhtS-4](https://unsplash.com/photos/y8j0gmhtS-4) | [Unsplash License](https://unsplash.com/license) | Callicoon, NY, USA | 18 Dec 2026 | house finish | Representative photo, not a sample home |
| `bathroom` | `/photos/bathroom-2400.jpg` | GoodLifeConstruction | [unsplash.com/photos/p9A8tpM93Hk](https://unsplash.com/photos/p9A8tpM93Hk) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | resized from 7008 px; house finish | Representative photo, not a sample home |
| `facade` | `/photos/facade-2400.jpg` | Eric Ardito ([@ericardito](https://unsplash.com/@ericardito)) | [unsplash.com/photos/Z2WiPyxywQ0](https://unsplash.com/photos/Z2WiPyxywQ0) | [Unsplash License](https://unsplash.com/license) | Lake Nona, Orlando, FL, USA | 18 Dec 2026 | left 14% cropped (removes a neighbouring build with a "Tyvek" trademark wrap and a yard sign); warm grade R × 1.04, B × 0.94; house finish | Representative photo, not a sample home |
| `aerial` | `/photos/aerial-2400.jpg` (2600 px wide) | Avi Waxman ([@aviosly](https://unsplash.com/@aviosly)) | [unsplash.com/photos/ZdtOy25eNn4](https://unsplash.com/photos/ZdtOy25eNn4) | [Unsplash License](https://unsplash.com/license) | Glendale, AZ, USA | 18 Dec 2026 (fresh full-resolution original, 3737 × 1871) | resized to 2600 px; 0.6 px softening (image byte budget); house finish | Representative photo, not a sample home |
| `independence` | `/photos/independence-2400.jpg`, `/photos/independence-mobile-1200x2134.jpg` | Alex Andrews | [pexels.com/photo/833192](https://www.pexels.com/photo/black-and-white-house-under-thick-clouds-833192/) | [Pexels License](https://www.pexels.com/license/) | "USA" as entered by the uploader, unverified | 18 Dec 2026 (fresh full-resolution original, 6043 × 3941) | warm grade R × 1.04, B × 0.95, then a lift (brightness × 1.15, gamma 1.1) (no house finish); mobile master is a 9:16 crop centred on x 62% | Representative photo, not a sample home |
| `lakeRoom` | `/photos/lake-room-2400.jpg` | Clay Banks ([@claybanks](https://unsplash.com/@claybanks)) | [unsplash.com/photos/_E5vVhe6eK8](https://unsplash.com/photos/_E5vVhe6eK8) | [Unsplash License](https://unsplash.com/license) | Roscoe, NY, USA | 18 Dec 2026 | zoom crop x 0–63.8%, y 9–92% (removes a canvas artwork and its hanging rail, and a sculpture cut by the right edge); house finish | Representative photo, not a sample home |
| `sunsetBand` | `/photos/sunset-band-2400.jpg` | Justin Wolff ([@jayphoto](https://unsplash.com/@jayphoto)) | [images.unsplash.com/photo-1756435292384-1bf32eff7baf](https://images.unsplash.com/photo-1756435292384-1bf32eff7baf) | [Unsplash License](https://unsplash.com/license) | not listed | 18 Dec 2026 | resized from 6048 px; house finish | Representative photo, not a sample home |

The verdict tabs in "Get your verdict" reuse `kitchen`, `farmhouse` and `living`.

**Hero depth map** (`/hero/dusk-depth.jpg`): a greyscale depth estimate computed locally from Michael Brown's photo above, used only to drive the hero's parallax. It adds no image content.

## Market photos (hotlinked from Unsplash, "How it works" strip)

Representative images, not coverage claims; the alt text never names a real city. Self-hosting them is a planned follow-up.

| Use | Photographer | Source | Licence |
|---|---|---|---|
| Fast-growing metros (skyline) | photographer not recorded in this repo | [images.unsplash.com/photo-1611005813863-6c1bc3d3908b](https://images.unsplash.com/photo-1611005813863-6c1bc3d3908b) | [Unsplash License](https://unsplash.com/license) |
| Suburban neighborhoods (street) | SnapSaga ([@catauggie](https://unsplash.com/@catauggie)) | [images.unsplash.com/photo-1714199523604-f4f01ae8e0ec](https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec) | [Unsplash License](https://unsplash.com/license) |
| City apartments (building) | Haberdoedas | [images.unsplash.com/photo-1755103114153-eb0a66e3725a](https://images.unsplash.com/photo-1755103114153-eb0a66e3725a) | [Unsplash License](https://unsplash.com/license) |

## Other pages

| Page | Photographer | Source | Licence |
|---|---|---|---|
| About | Bailey Anselme ([@pbanselme](https://unsplash.com/@pbanselme)) | [images.unsplash.com/photo-1558036117-15d82a90b9b1](https://images.unsplash.com/photo-1558036117-15d82a90b9b1) | [Unsplash License](https://unsplash.com/license) |
| About | SnapSaga ([@catauggie](https://unsplash.com/@catauggie)) | [images.unsplash.com/photo-1714199523604-f4f01ae8e0ec](https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec) | [Unsplash License](https://unsplash.com/license) |

## Drone-tour film (homepage chapter 01)

Files: `/media/tour/tour-desktop-v1.hevc.mp4`, `tour-desktop-v1.h264.mp4`, `tour-mobile-v1.hevc.mp4`, `tour-mobile-v1.h264.mp4`, the two posters and the three stills in `/media/tour/stills/`.

> Fly-through rendered by Evalative from "Residence | A Place That Never Existed" by Gezin Studio ([superspl.at/scene/79758e9e](https://superspl.at/scene/79758e9e)), a computer-generated 3D scene licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Camera path, price tags and edits by Evalative. Prices are demo values.

It is a **concept home**: a computer-generated 3D scene, not a scan of a real or American home. No real drone was flown. The furniture prices burned into the film are demo values and are not part of any verdict. The other 3D scenes in the tours demo (`/tours`) are credited on that page.

## Software

| Package | Version | Licence | Use |
|---|---|---|---|
| `gsap` | 3.15.1 (pinned exactly) | GSAP Standard "No Charge" License, [gsap.com/standard-license](https://gsap.com/standard-license). Free for commercial use, including all plugins (ScrollTrigger, SplitText), since 30 Apr 2025. Proprietary, not OSI. The licence's `/*!` comments are kept in the built files. | Scroll and reveal motion on the homepage |
| `@gsap/react` | 2.1.2 (pinned exactly) | Same licence as `gsap` | `useGSAP()` cleanup in React |
| `sharp` (dev) | 0.35.6 | Apache-2.0 | `scripts/build-photos.mjs` (photo masters) and Next.js image optimisation |
