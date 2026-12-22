// components/marketing/voxels/engine.ts
//
// Draws houses made of small cubes, and the storm they fly in. One WebGL2
// program, one instanced cube, no library: the whole thing is a few kilobytes
// and is only fetched after the page has loaded (see VoxelLayer).
//
// Space is measured in CSS pixels from the middle of the window, y up, so a
// house can be put exactly on a place in the page. `gather` runs from 0 (every
// cube is somewhere in the storm) to 1 (the house stands). Houses are built
// from the ground up and come apart from the roof down.

import { ALONG, SUN, type Shape } from "./grid";

export interface Light {
  sun: readonly [number, number, number];
  sky: readonly [number, number, number];
  ground: readonly [number, number, number];
  /** How bright windows and lamps are. */
  lamps: number;
}

export interface Frame {
  /** Window size in CSS pixels, and the time in seconds. */
  width: number;
  height: number;
  /** How far the canvas reaches above and below the window, in CSS pixels. */
  over: number;
  time: number;
  /** The pointer's light: x, y (from the middle, y up) and strength. */
  pointer: readonly [number, number, number];
  /** Middle and reach of the storm. */
  storm: readonly [number, number, number, number];
  /** Where text stands (middle x, y, half width, half height): the storm blows around it. At most QUIET. */
  quiet: readonly (readonly [number, number, number, number])[];
}

export const QUIET = 12;

/** How far away the camera stands, CSS pixels: what is z nearer looks DISTANCE / (DISTANCE - z) times as large and as far from the middle. */
export const DISTANCE = 2600;

/** 0 inside a quiet place, 1 well outside (the shader does the same for every cube). */
export function calmAt(quiet: Frame["quiet"], x: number, y: number, margin: number): number {
  let free = 1;
  for (const [cx, cy, hw, hh] of quiet) {
    const d = Math.hypot(Math.max(0, Math.abs(x - cx) - hw), Math.max(0, Math.abs(y - cy) - hh)) / margin;
    free = Math.min(free, d >= 1 ? 1 : d * d * (3 - 2 * d));
  }
  return free;
}

export interface Placed {
  shape: Shape;
  /** Middle of the ground, CSS pixels from the middle of the window, and depth. */
  x: number;
  y: number;
  z: number;
  /** CSS pixels per cube. */
  scale: number;
  yaw: number;
  pitch: number;
  roll?: number;
  gather: number;
  light: Light;
  /** Size of a cube in the storm, CSS pixels. */
  grain: number;
  /** Turns of the part of the shape in group 1 (the drone): its own offset and yaw. */
  part?: readonly [number, number, number, number];
  /** Where the storm of this house is; the frame's storm if left out. */
  storm?: readonly [number, number, number, number];
  /** Makes two storms at once differ. */
  seed?: number;
  /** How far flying cubes take the sunset's colours, 0 to 1. */
  evening?: number;
  shadow?: number;
}

const VERT = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 aCorner;
layout(location=1) in vec4 aPlace;
layout(location=2) in vec4 aPaint;
layout(location=3) in uvec3 aShade;
uniform vec3 uView;      // width, height, camera distance
uniform vec3 uAt;
uniform mat3 uTurn;
uniform vec4 uHouse;     // scale, gather, height in cells, seed
uniform vec4 uStorm;     // centre x, y, reach x, y
uniform vec2 uTime;      // time, grain
uniform vec4 uPart;
uniform vec4 uQuiet[${QUIET}];
uniform int uQuiets;
uniform vec3 uSunDir;
uniform float uEvening;
out vec3 vPaint;
out vec4 vShade;         // corner shade, sun, window light, own light
out vec3 vNormal;
out vec3 vAt;
out vec2 vUv;
out float vFacing;

vec4 hash4(float n) {
  vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099) + vec4(.17, .43, .71, .29));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
vec3 spin(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c);
}
vec3 facing(int f) {
  return f == 0 ? vec3(1, 0, 0) : f == 1 ? vec3(-1, 0, 0) : f == 2 ? vec3(0, 1, 0) : f == 3 ? vec3(0, -1, 0) : f == 4 ? vec3(0, 0, 1) : vec3(0, 0, -1);
}

void main() {
  int face = int(aCorner.w) / 4;
  int corner = int(aCorner.w) - face * 4;
  vec4 h = hash4(float(gl_InstanceID) + uHouse.w * 977.);
  bool hidden = aPlace.w > 63.;
  float part = hidden ? aPlace.w - 64. : aPlace.w;
  float gather = uHouse.y;

  // From the ground up, with some cubes ahead of the rest.
  float wait = mix(h.x, aPlace.y / max(1., uHouse.z), .62);
  float t = clamp(gather * 1.85 - wait * .85, 0., 1.);
  t = t * t * (3. - 2. * t);
  float away = 1. - t;

  vec3 cell = aPlace.xyz + vec3(0., .5, 0.);
  if (part > .5) {
    float c = cos(uPart.w), s = sin(uPart.w);
    cell = vec3(c * cell.x + s * cell.z, cell.y, c * cell.z - s * cell.x) + uPart.xyz;
  }
  vec3 home = uAt + uTurn * (cell * uHouse.x);

  // Its place in the storm: a wide, tilted ring of wind.
  float ring = mix(.16, 1.12, sqrt(h.y));
  float a = h.z * 6.2832 + uTime.x * mix(.62, .2, h.y) + away * 1.6;
  vec3 wind = vec3(cos(a) * ring * uStorm.z, (h.w * 2. - 1.) * uStorm.w * mix(.5, 1., ring) + sin(a) * ring * uStorm.z * .16, sin(a) * ring * uStorm.z * .75);
  wind += vec3(uStorm.xy, 0.);
  wind.y += sin(uTime.x * 1.7 + h.x * 40.) * 9.;
  vec3 off = (wind - home) * pow(away, 1.35);
  off = spin(off, vec3(0., 1., 0.), away * t * 2.6);
  vec3 middle = home + off;

  // Cubes shrink to nothing at the far end, so nothing ever fades or pops.
  float grain = uTime.y * mix(.35, 1.35, h.x * h.x);
  float size = mix(grain * smoothstep(0., .22, gather - h.y * .1), uHouse.x * 1.004, smoothstep(0., 1., t));
  if (hidden) size = 0.;
  if (away > .001) {
    vec2 seen = middle.xy * uView.z / (uView.z - middle.z);
    float free = 1.;
    for (int i = 0; i < uQuiets; i++) free = min(free, smoothstep(0., 54., length(max(abs(seen - uQuiet[i].xy) - uQuiet[i].zw, 0.))));
    size *= mix(1., free, min(1., away * 6.));
  }
  vec3 axis = normalize(h.yzw - .5 + vec3(.01));
  vec3 normal = facing(face);
  float tumble = away * (h.x * 9. + uTime.x * (h.y * 2. + .6));
  vec3 at = middle + spin(uTurn * (aCorner.xyz * size), axis, tumble);

  vec3 worldNormal = spin(uTurn * normal, axis, tumble);
  float sunBits = float((aShade.z >> uint(face * 4)) & 15u) / 15.;
  int bit = face * 4 + corner;
  uint word = bit < 12 ? aShade.x : aShade.y;
  float shade = float((word >> uint((bit % 12) * 2)) & 3u) / 3.;
  vShade = vec4(mix(1., shade, t), mix(1., sunBits, t), float(aShade.z >> 24u) / 64. * t, aPaint.a);
  vFacing = max(0., dot(normalize(mix(worldNormal, normal, t)), uSunDir));
  // Far from its house a cube takes the colour of the evening it came from.
  vec3 evening = h.w < .3 ? vec3(.98, .87, .70) : h.w < .62 ? vec3(.86, .64, .24) : h.w < .86 ? vec3(.90, .42, .20) : vec3(.46, .21, .28);
  vPaint = mix(aPaint.rgb, evening, smoothstep(.12, .8, away) * uEvening);
  vNormal = worldNormal;
  vAt = at;
  vec3 e = aCorner.xyz * 2.;
  vUv = face < 2 ? e.zy : face < 4 ? e.xz : e.xy;

  float w = 1. - at.z / uView.z;
  gl_Position = vec4(at.xy / (uView.xy * .5), clamp(-at.z / 4000., -.98, .98) * w, w);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vPaint;
in vec4 vShade;
in vec3 vNormal;
in vec3 vAt;
in vec2 vUv;
in float vFacing;
uniform vec3 uSun;
uniform vec3 uSky;
uniform vec3 uGround;
uniform float uLamps;
uniform vec3 uPointer;
out vec4 color;
float curve(float x) { return x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14); }
void main() {
  vec3 paint = pow(vPaint, vec3(2.2));
  vec3 n = normalize(vNormal);
  float open = mix(.34, 1., vShade.x);
  vec3 light = mix(uGround, uSky, n.y * .5 + .5) * open;
  light += uSun * vFacing * vShade.y * mix(.75, 1., vShade.x);
  light += vec3(1., .52, .16) * vShade.z * uLamps * .62;
  // The visitor's own light.
  vec3 to = vec3(uPointer.xy, 170.) - vAt;
  float reach = 1. / (1. + dot(to, to) / 46000.);
  light += vec3(1., .74, .38) * uPointer.z * reach * (max(0., dot(n, normalize(to))) * 1.5 + .12) * open;
  vec3 c = paint * light;
  c += paint * vShade.w * uLamps * 1.55;
  // A fine edge on every cube.
  vec2 e = abs(vUv);
  float w = max(.13, fwidth(vUv.x) * 1.2);
  float edge = smoothstep(1. - w, 1., max(e.x, e.y));
  c *= 1. + edge * mix(-.16, .13, step(0., vUv.y) * step(-.5, n.y)) * (1. - vShade.w);
  // Mostly by the brightest channel, so amber light stays amber.
  float top = max(max(c.r, c.g), max(c.b, 1e-4));
  c = mix(vec3(curve(c.r), curve(c.g), curve(c.b)), c * curve(top) / top, .72);
  color = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aCorner;
uniform vec3 uView;
uniform vec3 uAt;
uniform mat3 uTurn;
uniform vec3 uSize;
out vec2 vUv;
void main() {
  vUv = aCorner.xz * 2.;
  vec3 at = uAt + uTurn * vec3(vUv.x * uSize.x, uSize.z, vUv.y * uSize.y);
  float w = 1. - at.z / uView.z;
  gl_Position = vec4(at.xy / (uView.xy * .5), .97 * w, w);
}`;
const SHADOW_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uDark;
out vec4 color;
void main() {
  float d = length(max(abs(vUv) - .46, 0.)) / .54;
  float a = uDark * pow(1. - clamp(d, 0., 1.), 2.2);
  color = vec4(vec3(.03, .015, .02) * a, a);
}`;

/** 24 corners (x, y, z, face * 4 + corner) and 36 indices of a cube. */
function cube() {
  const at = new Float32Array(96);
  const order = new Uint16Array(36);
  const out = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const around = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let f = 0; f < 6; f++) {
    const [u, v] = ALONG[f];
    for (let k = 0; k < 4; k++) {
      const i = (f * 4 + k) * 4;
      for (let c = 0; c < 3; c++) at[i + c] = (out[f][c] + around[k][0] * u[c] + around[k][1] * v[c]) / 2;
      at[i + 3] = f * 4 + k;
    }
    order.set([0, 1, 2, 0, 2, 3].map((n) => f * 4 + n), f * 6);
  }
  return { at, order };
}

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram();
  if (!p) throw new Error("no program");
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = gl.createShader(type);
    if (!s) throw new Error("no shader");
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join("\n");
    throw new Error(`voxels: ${gl.getProgramInfoLog(p)} ${why ?? ""}`);
  }
  const at = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    u: (name: string) => {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
      return at.get(name) ?? null;
    },
  };
}

/** Column-major turn: yaw about y, then pitch about x, then roll about z. */
function turn(yaw: number, pitch: number, roll: number): Float32Array {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
  // R = Rz * Rx * Ry
  const m = [
    [cz * cy - sz * sx * sy, -sz * cx, cz * sy + sz * sx * cy],
    [sz * cy + cz * sx * sy, cz * cx, sz * sy - cz * sx * cy],
    [-cx * sy, sx, cx * cy],
  ];
  return new Float32Array([m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]]);
}

export interface Engine {
  resize(width: number, height: number, density: number): void;
  draw(frame: Frame, houses: readonly Placed[]): void;
  dispose(): void;
}

export function createEngine(canvas: HTMLCanvasElement): Engine | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance", stencil: false });
  if (!gl) return null;

  const main = program(gl, VERT, FRAG);
  const under = program(gl, SHADOW_VERT, SHADOW_FRAG);
  const { at, order } = cube();
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
  const indices = gl.createBuffer();

  const plain = gl.createVertexArray();
  gl.bindVertexArray(plain);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const ready = new Map<Shape, { vao: WebGLVertexArrayObject | null; buffers: (WebGLBuffer | null)[] }>();
  const upload = (shape: Shape) => {
    const have = ready.get(shape);
    if (have) return have.vao;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    const buffers = [shape.place, shape.paint, shape.shade].map((data, i) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i + 1);
      if (i === 0) gl.vertexAttribPointer(1, 4, gl.BYTE, false, 0, 0);
      else if (i === 1) gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      else gl.vertexAttribIPointer(3, 3, gl.UNSIGNED_INT, 0, 0);
      gl.vertexAttribDivisor(i + 1, 1);
      return b;
    });
    ready.set(shape, { vao, buffers });
    return vao;
  };

  let density = 1;

  return {
    resize(width, height, d) {
      density = d;
      canvas.width = Math.max(1, Math.round(width * density));
      canvas.height = Math.max(1, Math.round(height * density));
    },
    draw(frame, houses) {
      const tall = frame.height + frame.over * 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);

      gl.useProgram(under.p);
      gl.bindVertexArray(plain);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3f(under.u("uView"), frame.width, tall, DISTANCE);
      for (const h of houses) {
        const dark = (h.shadow ?? 0) * Math.max(0, h.gather * 1.6 - 0.6);
        if (dark <= 0.01) continue;
        gl.uniform3f(under.u("uAt"), h.x, h.y, h.z);
        gl.uniformMatrix3fv(under.u("uTurn"), false, turn(h.yaw, h.pitch, 0));
        gl.uniform3f(under.u("uSize"), h.shape.extent[0] * h.scale * 0.92, h.shape.extent[2] * h.scale * 0.92, -h.scale * 2.4);
        gl.uniform1f(under.u("uDark"), dark);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 24);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      gl.useProgram(main.p);
      gl.uniform3f(main.u("uView"), frame.width, tall, DISTANCE);
      gl.uniform3f(main.u("uPointer"), frame.pointer[0], frame.pointer[1], frame.pointer[2]);
      gl.uniform3f(main.u("uSunDir"), SUN[0], SUN[1], SUN[2]);
      const quiet = frame.quiet.slice(0, QUIET);
      gl.uniform1i(main.u("uQuiets"), quiet.length);
      if (quiet.length) gl.uniform4fv(main.u("uQuiet"), quiet.flat());
      for (const h of houses) {
        if (h.gather <= 0.002) continue;
        const s = h.storm ?? frame.storm;
        gl.bindVertexArray(upload(h.shape));
        gl.uniform3f(main.u("uAt"), h.x, h.y, h.z);
        gl.uniformMatrix3fv(main.u("uTurn"), false, turn(h.yaw, h.pitch, h.roll ?? 0));
        gl.uniform4f(main.u("uHouse"), h.scale, h.gather, h.shape.extent[1], h.seed ?? 1);
        gl.uniform4f(main.u("uStorm"), s[0], s[1], s[2], s[3]);
        gl.uniform2f(main.u("uTime"), frame.time, h.grain);
        const p = h.part;
        gl.uniform4f(main.u("uPart"), p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0, p ? p[3] : 0);
        gl.uniform3f(main.u("uSun"), h.light.sun[0], h.light.sun[1], h.light.sun[2]);
        gl.uniform3f(main.u("uSky"), h.light.sky[0], h.light.sky[1], h.light.sky[2]);
        gl.uniform3f(main.u("uGround"), h.light.ground[0], h.light.ground[1], h.light.ground[2]);
        gl.uniform1f(main.u("uLamps"), h.light.lamps);
        gl.uniform1f(main.u("uEvening"), h.evening ?? 1);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, h.shape.used);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      ready.forEach(({ vao, buffers }) => {
        gl.deleteVertexArray(vao);
        buffers.forEach((b) => gl.deleteBuffer(b));
      });
      ready.clear();
      gl.deleteVertexArray(plain);
      gl.deleteBuffer(corners);
      gl.deleteBuffer(indices);
      gl.deleteProgram(main.p);
      gl.deleteProgram(under.p);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
