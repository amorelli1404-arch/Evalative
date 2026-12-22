// components/marketing/cover/letters.ts
//
// The cover's word as solid letters. Every letter runs back towards the sun,
// so the sides one sees are the ones the sun shines on; when the pointer
// moves, the far ends move and the letters turn. Drawn with multisampling
// into a texture of their own, which SunsetStage puts between the sky and the
// city. WebGL2.

import { WORD } from "./word";
import { MESH } from "./wordMesh";

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aAt;      // x, y in font units (y down), z: 0 front, 1 back
layout(location=1) in vec3 aNormal;
uniform vec4 uBox;     // the word's box in the picture: x, y, width, height (0..1, y down)
uniform vec4 uFrame;   // the texture's box in the picture
uniform vec3 uFar;     // where the letters run to, and how far
uniform float uShape;  // width / height of the picture
uniform vec2 uUnit;    // font units: 1 / width, 1 / height
uniform vec2 uOrigin;
out vec3 vNormal;
out vec2 vPic;
out float vBack;
void main() {
  vec2 p = uBox.xy + (aAt.xy - uOrigin) * uUnit * uBox.zw;
  float s = 1. / (1. + aAt.z * uFar.z);
  p = uFar.xy + (p - uFar.xy) * s;
  vPic = p;
  vNormal = aNormal;
  vBack = aAt.z;
  vec2 q = (p - uFrame.xy) / uFrame.zw;
  gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., aAt.z * 1.8 - .9, 1.);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vPic;
in float vBack;
uniform vec2 uSun;      // the sun in the picture
uniform vec3 uHand;     // the pointer in the picture, and its strength
uniform float uShape;
uniform float uDusk;
uniform vec4 uBox;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  vec2 toSun = (uSun - vPic) * vec2(uShape, 1.);
  float near = 1. / (1. + dot(toSun, toSun) * 5.);
  vec3 l = normalize(vec3(toSun, -.42));
  float lit = max(0., dot(n, l));
  float up = (vPic.y - uBox.y) / uBox.w;        // 0 at the top of the word, 1 at its foot

  // Front: warm white, a little sun in the foot of it.
  vec3 front = mix(vec3(1., .995, .98), vec3(1., .955, .86), smoothstep(.35, 1.05, up) * (.4 + near));
  // Sides: brass in the last sun, losing itself in the haze behind.
  vec3 brass = mix(vec3(.42, .13, .05), vec3(1., .70, .27), pow(lit, .8));
  brass += vec3(1., .82, .52) * pow(lit, 7.) * (.35 + near * .9);
  brass = mix(brass, vec3(.93, .43, .15), vBack * .42);
  // The chamfer between them catches the light first.
  float chamfer = smoothstep(.12, .5, n.z) * (1. - smoothstep(.86, .99, n.z));
  vec3 edge = mix(vec3(.98, .77, .42), vec3(1., .97, .86), smoothstep(-.3, .9, dot(n.xy, normalize(toSun))));

  vec3 c = mix(brass, edge, chamfer);
  c = mix(c, front, smoothstep(.93, .995, n.z));

  // The visitor's light: it runs along the chamfers and warms the sides.
  vec2 toHand = (uHand.xy - vPic) * vec2(uShape, 1.);
  float hand = uHand.z / (1. + dot(toHand, toHand) * 42.);
  float faces = max(0., dot(n, normalize(vec3(toHand, .16))));
  c += vec3(1., .62, .24) * hand * (chamfer * .4 + (1. - smoothstep(.2, .9, n.z)) * faces * .42);

  // After sunset the letters glow by themselves.
  vec3 lamp = mix(vec3(1., .90, .66), vec3(1., .78, .42), up);
  c = mix(c, c * vec3(.62, .34, .30), uDusk * (1. - smoothstep(.9, .99, n.z)));
  c = mix(c, lamp, uDusk * smoothstep(.93, .995, n.z));
  color = vec4(clamp(c, 0., 1.), 1.);
}`;

const CHAMFER = 9; // font units
const CORNER = Math.cos((32 * Math.PI) / 180);

function numbers<T extends Int16Array | Uint16Array>(text: string, Kind: new (b: ArrayBuffer) => T): T {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Kind(bytes.buffer);
}

/** Fronts, chamfers and sides of all letters: x, y, z, normal, and the indices. */
export function build(): { vertices: Float32Array; indices: Uint16Array } {
  const v: number[] = [];
  const index: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => v.push(x, y, z, nx, ny, nz) / 6 - 1;
  for (const letter of MESH) {
    const p = numbers(letter.points, Int16Array);
    const t = numbers(letter.triangles, Uint16Array);
    const base = v.length / 6;
    for (let i = 0; i < p.length; i += 2) add(p[i], p[i + 1], 0, 0, 0, 1);
    for (let i = 0; i < t.length; i++) index.push(base + t[i]);

    let start = 0;
    for (const count of letter.rings) {
      const at = (i: number) => (start + ((i + count) % count)) * 2;
      // Outward normals of the ring's edges (solid parts and holes run in opposite ways, so this holds for both).
      const edge = Array.from({ length: count }, (_, i) => {
        const a = at(i), b = at(i + 1);
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1];
        const l = Math.hypot(dx, dy) || 1;
        return [dy / l, -dx / l] as const;
      });
      for (let i = 0; i < count; i++) {
        const own = edge[i];
        const ends = [i, i + 1].map((k) => {
          const other = edge[(k === i ? i - 1 + count : i + 1) % count];
          const cos = own[0] * other[0] + own[1] * other[1];
          let [nx, ny] = [own[0] + other[0], own[1] + other[1]];
          const l = Math.hypot(nx, ny) || 1;
          nx /= l;
          ny /= l;
          const reach = Math.min(2, 1 / Math.max(0.35, nx * own[0] + ny * own[1])) * CHAMFER;
          const n = cos > CORNER ? [nx, ny] : own; // round where the outline bends, sharp at corners
          return { x: p[at(k)], y: p[at(k) + 1], ox: nx * reach, oy: ny * reach, n };
        });
        const row = (z: number, out: number, tilt: number) =>
          ends.map((e) => add(e.x + e.ox * out, e.y + e.oy * out, z, e.n[0] * Math.sqrt(1 - tilt * tilt), e.n[1] * Math.sqrt(1 - tilt * tilt), tilt));
        const quad = ([a, b]: number[], [c, d]: number[]) => index.push(a, c, b, b, c, d);
        quad(row(0, 0, 0.9), row(0.035, 1, 0.35));
        quad(row(0.035, 1, 0), row(1, 1, 0));
      }
      start += count;
    }
  }
  return { vertices: new Float32Array(v), indices: new Uint16Array(index) };
}

export interface Letters {
  texture: WebGLTexture;
  /** The part of the picture the texture covers: x, y, width, height (0..1, y down). */
  frame: [number, number, number, number];
  /** `box`: the word in the picture; `pixels`: size of the whole picture. */
  resize(box: readonly [number, number, number, number], pixels: readonly [number, number]): void;
  draw(state: { sun: readonly [number, number]; far: readonly [number, number, number]; hand: readonly [number, number, number]; dusk: number; box: readonly [number, number, number, number] }): void;
  dispose(): void;
}

export function createLetters(gl: WebGL2RenderingContext): Letters | null {
  const program = gl.createProgram();
  const texture = gl.createTexture();
  if (!program || !texture) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const { vertices, indices } = build();
  const vao = gl.createVertexArray();
  const buffers = [gl.createBuffer(), gl.createBuffer()];
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);

  const smooth = gl.createFramebuffer(); // many samples per pixel
  const plain = gl.createFramebuffer(); // the texture
  const paint = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { box: at("uBox"), frame: at("uFrame"), far: at("uFar"), shape: at("uShape"), unit: at("uUnit"), origin: at("uOrigin"), sun: at("uSun"), hand: at("uHand"), dusk: at("uDusk") };

  let size = [1, 1];
  let shape = 1;
  const letters: Letters = {
    texture,
    frame: [0, 0, 1, 1],
    resize(box, pixels) {
      // Room below for the letters' backs and around for the pointer's parallax.
      const x0 = Math.max(0, box[0] - 0.03), x1 = Math.min(1, box[0] + box[2] + 0.03);
      const y0 = Math.max(0, box[1] - 0.05), y1 = Math.min(1, box[1] + box[3] + 0.1);
      letters.frame = [x0, y0, x1 - x0, y1 - y0];
      size = [Math.max(1, Math.round((x1 - x0) * pixels[0])), Math.max(1, Math.round((y1 - y0) * pixels[1]))];
      shape = pixels[0] / pixels[1];
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindRenderbuffer(gl.RENDERBUFFER, paint);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, size[0], size[1]);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT16, size[0], size[1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, paint);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    draw({ sun, far, hand, dusk, box }) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
      gl.viewport(0, 0, size[0], size[1]);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform4f(u.box, box[0], box[1], box[2], box[3]);
      gl.uniform4f(u.frame, letters.frame[0], letters.frame[1], letters.frame[2], letters.frame[3]);
      gl.uniform3f(u.far, far[0], far[1], far[2]);
      gl.uniform1f(u.shape, shape);
      gl.uniform2f(u.unit, 1 / WORD.width, 1 / WORD.height);
      gl.uniform2f(u.origin, WORD.x, WORD.y);
      gl.uniform2f(u.sun, sun[0], sun[1]);
      gl.uniform3f(u.hand, hand[0], hand[1], hand[2]);
      gl.uniform1f(u.dusk, dusk);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain);
      gl.blitFramebuffer(0, 0, size[0], size[1], 0, 0, size[0], size[1], gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteTexture(texture);
      gl.deleteVertexArray(vao);
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteFramebuffer(smooth);
      gl.deleteFramebuffer(plain);
      gl.deleteRenderbuffer(paint);
      gl.deleteRenderbuffer(depth);
    },
  };
  return letters;
}
