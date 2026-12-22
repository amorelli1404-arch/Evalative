// components/marketing/voxels/bake.worker.ts
//
// Builds the houses off the main thread: each takes 20 to 200 ms.

import type { ShapeName } from "./names";
import { bake } from "./things";

self.onmessage = (e: MessageEvent<{ name: ShapeName; small: boolean }>) => {
  const { name, small } = e.data;
  const shape = bake(name, small);
  (self as unknown as Worker).postMessage({ name, small, shape }, [shape.place.buffer, shape.paint.buffer, shape.shade.buffer] as Transferable[]);
};
