// components/marketing/voxels/lights.ts

import type { Light } from "./engine";

/** The hours of the evening, from the cover down to the footer. */
export const LIGHTS: Record<string, Light> = {
  sunset: { sun: [2.75, 1.3, 0.52], sky: [0.46, 0.36, 0.5], ground: [0.36, 0.17, 0.12], lamps: 1 },
  dusk: { sun: [2.2, 1.12, 0.72], sky: [0.38, 0.36, 0.62], ground: [0.28, 0.16, 0.17], lamps: 1.05 },
  night: { sun: [0.62, 0.62, 0.92], sky: [0.22, 0.24, 0.44], ground: [0.14, 0.09, 0.1], lamps: 1.25 },
  dawn: { sun: [2.3, 1.72, 1.24], sky: [0.62, 0.62, 0.74], ground: [0.4, 0.32, 0.28], lamps: 0.7 },
};
