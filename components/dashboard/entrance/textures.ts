/**
 * components/dashboard/entrance/textures.ts
 *
 * The few pictures the entrance needs, painted here on arrival rather than
 * downloaded: soft noise, a leafy sprig, a fir branch, a tuft of grass and a
 * lawn seen from above.
 */

import { steps } from "../../../lib/entrance/house";
import { NOISE_SIZE, noisePixels } from "../../../lib/entrance/noise";
import { seeded } from "../../../lib/entrance/plants";
import type { Slices } from "../../../lib/entrance/slices";

const SIZE = 256;
type Paint = (pen: CanvasRenderingContext2D, random: () => number) => Slices;

/** Gray only: the shaders add the color. */
const gray = (value: number) => { const level = Math.round(Math.max(0, Math.min(1, value)) * 255); return `rgb(${level},${level},${level})`; };

function leaf(pen: CanvasRenderingContext2D, x: number, y: number, angle: number, length: number, tone: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.fillStyle = gray(tone);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(length * 0.36, -length * 0.5, 0, -length);
  pen.quadraticCurveTo(-length * 0.36, -length * 0.5, 0, 0);
  pen.fill();
  pen.strokeStyle = gray(tone * 0.7);
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(0, -length * 0.9);
  pen.stroke();
  pen.restore();
}

const sprig: Paint = function* (pen, random) {
  steps(19).forEach((i) => {
    const up = i / 18;
    leaf(pen, SIZE / 2 + (random() - 0.5) * 16, SIZE * (0.97 - up * 0.52), (i % 2 ? 1 : -1) * (1.25 - up * 0.95) + (random() - 0.5) * 0.35, 56 + random() * 22, 0.45 + random() * 0.55);
  });
};

const branch: Paint = function* (pen, random) {
  pen.lineCap = "round";
  const needles = (x0: number, y0: number, x1: number, y1: number, length: number, count: number) => steps(count).forEach((i) => {
    const t = i / count;
    const angle = Math.atan2(y1 - y0, x1 - x0) + (i % 2 ? 1 : -1) * (0.55 + random() * 0.4);
    const own = length * (1 - t * 0.45) * (0.75 + random() * 0.4);
    const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    pen.strokeStyle = gray(0.4 + random() * 0.55);
    pen.lineWidth = 2.4;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(angle) * own, y + Math.sin(angle) * own);
    pen.stroke();
  });
  steps(12).forEach((i) => {
    const t = i / 12;
    const [y, reach] = [SIZE * (0.94 - t * 0.78), SIZE * 0.4 * (1 - t * 0.8)];
    [-1, 1].forEach((side) => needles(SIZE / 2, y, SIZE / 2 + side * reach, y - reach * 0.75, 21, 34));
  });
  needles(SIZE / 2, SIZE * 0.99, SIZE / 2, SIZE * 0.05, 24, 80);
};

function blade(pen: CanvasRenderingContext2D, x: number, y: number, lean: number, height: number, width: number, tone: number) {
  pen.fillStyle = gray(tone);
  pen.beginPath();
  pen.moveTo(x - width, y);
  pen.quadraticCurveTo(x - width + lean * 0.25, y - height * 0.6, x + lean, y - height);
  pen.quadraticCurveTo(x + width + lean * 0.35, y - height * 0.55, x + width, y);
  pen.fill();
}

const tuft: Paint = function* (pen, random) {
  steps(46).forEach(() => blade(pen, SIZE * (0.1 + random() * 0.8), SIZE, (random() - 0.5) * 90, SIZE * (0.35 + random() * 0.6), 2.2 + random() * 2.2, 0.45 + random() * 0.55));
};

const BLADES = 5200;
const BLADES_TO_A_SLICE = 400;

const lawn: Paint = function* (pen, random) {
  pen.fillStyle = gray(0.3);
  pen.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < BLADES; i++) {
    if (i % BLADES_TO_A_SLICE === 0) yield;
    const [x, y, tone] = [random() * SIZE, random() * SIZE, 0.28 + (i / BLADES) * 0.35 + random() * 0.3];
    const [lean, height] = [(random() - 0.5) * 12, 5 + random() * 11];
    // Drawn again across the edges, so the picture repeats without a seam.
    [-SIZE, 0, SIZE].forEach((dx) => [-SIZE, 0, SIZE].forEach((dy) => { if (x + dx > -20 && x + dx < SIZE + 20 && y + dy > -20 && y + dy < SIZE + 20) blade(pen, x + dx, y + dy, lean, height, 0.9, tone); }));
  }
};

/** The pictures of plants (lib/entrance/plants.ts, PLANT) in order, then the lawn. */
const PICTURES: readonly Paint[] = [sprig, branch, tuft, lawn];
export const LAWN_PICTURE = 3;

function finish(gl: WebGL2RenderingContext, target: number, wrap: number) {
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) gl.texParameteri(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
  gl.generateMipmap(target);
}

/** Yields between pictures, so it sets everything it needs again after each. */
export function* paintPictures(gl: WebGL2RenderingContext, texture: WebGLTexture): Slices {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("The entrance's pictures could not be painted.");
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.log2(SIZE), gl.RGBA8, SIZE, SIZE, PICTURES.length);
  for (const [layer, paint] of Array.from(PICTURES.entries())) {
    pen.clearRect(0, 0, SIZE, SIZE);
    yield* paint(pen, seeded(900 + layer));
    yield;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    yield;
  }
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
  finish(gl, gl.TEXTURE_2D_ARRAY, gl.REPEAT);
}

export function* makeNoise(gl: WebGL2RenderingContext, texture: WebGLTexture): Slices {
  const pixels = yield* noisePixels(seeded(4242));
  yield;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  finish(gl, gl.TEXTURE_2D, gl.REPEAT);
}
