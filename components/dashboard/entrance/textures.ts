/**
 * components/dashboard/entrance/textures.ts
 *
 * The few pictures the entrance needs, painted here on arrival rather than
 * downloaded: soft noise, a leafy sprig, a fir branch, a tuft of grass and a
 * lawn seen from above.
 */

import { steps } from "../../../lib/entrance/house";
import { seeded } from "../../../lib/entrance/plants";

const SIZE = 256;
type Paint = (pen: CanvasRenderingContext2D, random: () => number) => void;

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

const sprig: Paint = (pen, random) => {
  steps(19).forEach((i) => {
    const up = i / 18;
    leaf(pen, SIZE / 2 + (random() - 0.5) * 16, SIZE * (0.97 - up * 0.52), (i % 2 ? 1 : -1) * (1.25 - up * 0.95) + (random() - 0.5) * 0.35, 56 + random() * 22, 0.45 + random() * 0.55);
  });
};

const branch: Paint = (pen, random) => {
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

const tuft: Paint = (pen, random) => steps(46).forEach(() => blade(pen, SIZE * (0.1 + random() * 0.8), SIZE, (random() - 0.5) * 90, SIZE * (0.35 + random() * 0.6), 2.2 + random() * 2.2, 0.45 + random() * 0.55));

const lawn: Paint = (pen, random) => {
  pen.fillStyle = gray(0.3);
  pen.fillRect(0, 0, SIZE, SIZE);
  steps(5200).forEach((i) => {
    const [x, y, tone] = [random() * SIZE, random() * SIZE, 0.28 + (i / 5200) * 0.35 + random() * 0.3];
    const [lean, height] = [(random() - 0.5) * 12, 5 + random() * 11];
    // Drawn again across the edges, so the picture repeats without a seam.
    [-SIZE, 0, SIZE].forEach((dx) => [-SIZE, 0, SIZE].forEach((dy) => { if (x + dx > -20 && x + dx < SIZE + 20 && y + dy > -20 && y + dy < SIZE + 20) blade(pen, x + dx, y + dy, lean, height, 0.9, tone); }));
  });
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

export function paintPictures(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = gl.createTexture();
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!texture || !pen) throw new Error("The entrance's pictures could not be painted.");
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.log2(SIZE), gl.RGBA8, SIZE, SIZE, PICTURES.length);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  PICTURES.forEach((paint, layer) => {
    pen.clearRect(0, 0, SIZE, SIZE);
    paint(pen, seeded(900 + layer));
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  finish(gl, gl.TEXTURE_2D_ARRAY, gl.REPEAT);
  return texture;
}

const OCTAVES = [8, 16, 32, 64, 128] as const;
const FALLOFF = 0.58;
const CONTRAST = 1.9;

/** Plain loops over one buffer: this runs a million times while the customer waits. */
function noisePixels(random: () => number): Uint8Array {
  const sums = new Float32Array(SIZE * SIZE * 4);
  const total = OCTAVES.reduce((sum, _, i) => sum + FALLOFF ** i, 0);
  OCTAVES.forEach((cells, octave) => {
    const grid = Float32Array.from({ length: cells * cells * 4 }, random);
    const weight = FALLOFF ** octave / total;
    const step = SIZE / cells;
    for (let y = 0; y < SIZE; y++) {
      const [j, v] = [Math.floor(y / step), (y % step) / step];
      const fv = v * v * (3 - 2 * v);
      const [above, below] = [j * cells, ((j + 1) % cells) * cells];
      for (let x = 0; x < SIZE; x++) {
        const i = Math.floor(x / step);
        const u = (x % step) / step;
        const fu = u * u * (3 - 2 * u);
        const next = (i + 1) % cells;
        for (let channel = 0; channel < 4; channel++) {
          const top = grid[(above + i) * 4 + channel] * (1 - fu) + grid[(above + next) * 4 + channel] * fu;
          const bottom = grid[(below + i) * 4 + channel] * (1 - fu) + grid[(below + next) * 4 + channel] * fu;
          sums[(y * SIZE + x) * 4 + channel] += weight * (top * (1 - fv) + bottom * fv);
        }
      }
    }
  });
  return Uint8Array.from(sums, (value) => Math.max(0, Math.min(255, ((value - 0.5) * CONTRAST + 0.5) * 255)));
}

/** Four unrelated clouds of noise, one to a channel, that repeat without a seam. */
export function makeNoise(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error("The entrance's noise could not be made.");
  const pixels = noisePixels(seeded(4242));
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  finish(gl, gl.TEXTURE_2D, gl.REPEAT);
  return texture;
}

