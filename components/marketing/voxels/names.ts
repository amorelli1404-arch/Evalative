// components/marketing/voxels/names.ts
//
// What the cubes can build (houses.ts and things.ts). Apart from them, so the
// page can name a house without loading the code that builds it.

export type HouseName = "craftsman" | "farmhouse" | "brownstone" | "midcentury" | "ranch" | "colonial" | "victorian" | "cottage";
export type ThingName = "works" | "drone" | "sign" | "bars" | "dial" | "card" | "tick" | "scales";
export type ShapeName = HouseName | ThingName;

/** Shapes with a part that moves by itself: every cell from this height up. */
export const GROUPS: Partial<Record<ThingName, number>> = { drone: 50 };

/** How each stands: turned about its own axis, and seen from how far above (radians). */
export const POSE: Partial<Record<ShapeName, readonly [yaw: number, pitch: number]>> = {
  bars: [-0.5, 0.3],
  dial: [-0.34, 0.16],
  card: [-0.46, 0.16],
  tick: [-0.4, 0.18],
  scales: [-0.3, 0.2],
};
export const HOUSE_POSE = [-0.52, 0.34] as const;

/** Width, height and depth in cubes, so that a place on the page can be the right size before anything is built. */
export const EXTENT: Record<ShapeName, readonly [number, number, number]> = {
  craftsman: [47, 29, 42],
  farmhouse: [47, 37, 42],
  brownstone: [44, 42, 37],
  midcentury: [48, 44, 43],
  ranch: [47, 25, 42],
  colonial: [48, 39, 42],
  victorian: [39, 46, 40],
  cottage: [34, 27, 36],
  works: [47, 29, 42],
  drone: [48, 57, 43],
  sign: [47, 37, 42],
  bars: [46, 40, 30],
  dial: [54, 39, 26],
  card: [38, 48, 24],
  tick: [42, 42, 26],
  scales: [98, 49, 28],
};
