/**
 * components/dashboard/entrance/gl.ts
 *
 * The WebGL2 housekeeping of the entrance: programs, buffers, targets and the
 * few matrices it needs.
 */

import type { Vec3 } from "../../../lib/entrance/house";
import { REST, type Slices } from "../../../lib/entrance/slices";

function shader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const made = gl.createShader(type);
  if (!made) throw new Error("No WebGL shader could be created.");
  gl.shaderSource(made, source);
  gl.compileShader(made);
  return made;
}

/** A driver that never says it is done is asked for the result after this long all the same. */
const LONGEST_COMPILE_MS = 6000;

interface Compiling<Name extends string> {
  /** Waits for the driver without holding up the page, then checks one program to a slice. */
  finish: () => Slices<Record<Name, Program>>;
  drop: () => void;
}

/**
 * Hands every program to the driver at once, which compiles them side by side
 * and, where it can say when it is done, without holding up the page.
 */
export function startCompiling<Name extends string>(gl: WebGL2RenderingContext, sources: Record<Name, readonly [vertex: string, fragment: string]>): Compiling<Name> {
  const progress = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const started = (Object.entries(sources) as [Name, readonly [string, string]][]).map(([name, [vertex, fragment]]) => {
    const program = gl.createProgram();
    if (!program) throw new Error("No WebGL program could be created.");
    const parts = [shader(gl, gl.VERTEX_SHADER, vertex), shader(gl, gl.FRAGMENT_SHADER, fragment)];
    parts.forEach((part) => gl.attachShader(program, part));
    gl.linkProgram(program);
    return { name, program, parts };
  });
  const isDone = () => progress === null || started.every(({ program }) => gl.getProgramParameter(program, progress.COMPLETION_STATUS_KHR) as boolean);
  const check = ({ name, program, parts }: (typeof started)[number]): [Name, Program] => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${name}: ${parts.map((part) => gl.getShaderInfoLog(part)).join(" ")} ${gl.getProgramInfoLog(program)}`);
    parts.forEach((part) => gl.deleteShader(part));
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (uniform: string) => {
      if (!places.has(uniform)) places.set(uniform, gl.getUniformLocation(program, uniform));
      return places.get(uniform) ?? null;
    };
    return [name, { program, at }];
  };
  function* finish(): Slices<Record<Name, Program>> {
    const since = performance.now();
    while (!isDone() && performance.now() - since < LONGEST_COMPILE_MS) yield REST;
    const checked: [Name, Program][] = [];
    for (const one of started) {
      checked.push(check(one));
      yield;
    }
    return Object.fromEntries(checked) as Record<Name, Program>;
  }
  const drop = () => started.forEach(({ program, parts }) => { parts.forEach((part) => gl.deleteShader(part)); gl.deleteProgram(program); });
  return { finish, drop };
}
export interface Program { program: WebGLProgram; at: (uniform: string) => WebGLUniformLocation | null }

export function vertexArray(gl: WebGL2RenderingContext, data: Float32Array, sizes: readonly number[], divisor: number): { array: WebGLVertexArrayObject; buffer: WebGLBuffer } {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  if (!array || !buffer) throw new Error("No WebGL buffer could be created.");
  const stride = sizes.reduce((sum, size) => sum + size, 0);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  sizes.reduce((offset, size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(location, divisor);
    return offset + size;
  }, 0);
  return { array, buffer };
}

export interface Target { texture: WebGLTexture; framebuffer: WebGLFramebuffer; width: number; height: number }

export function makeTarget(gl: WebGL2RenderingContext, width: number, height: number, isDeep: boolean): Target {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!texture || !framebuffer) throw new Error("No WebGL target could be created.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, isDeep ? gl.RGBA16F : gl.RGBA8, width, height, 0, gl.RGBA, isDeep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer, width, height };
}

export function dropTarget(gl: WebGL2RenderingContext, { texture, framebuffer }: Target) {
  gl.deleteTexture(texture);
  gl.deleteFramebuffer(framebuffer);
}

/** What the scene is drawn into: several samples to a pixel, for clean edges, and depth. */
export interface Easel { framebuffer: WebGLFramebuffer; buffers: WebGLRenderbuffer[]; samples: number }

export function makeEasel(gl: WebGL2RenderingContext, width: number, height: number, isDeep: boolean): Easel {
  const format = isDeep ? gl.RGBA16F : gl.RGBA8;
  const offered = gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) as Int32Array | null;
  const samples = Math.min(4, offered?.[0] ?? 0);
  const framebuffer = gl.createFramebuffer();
  if (!framebuffer) throw new Error("No WebGL target could be created.");
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  const buffers = ([[format, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]] as const).map(([kind, place]) => {
    const buffer = gl.createRenderbuffer();
    if (!buffer) throw new Error("No WebGL target could be created.");
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer);
    return buffer;
  });
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("The graphics driver refused the entrance's drawing surface.");
  return { framebuffer, buffers, samples };
}

export function dropEasel(gl: WebGL2RenderingContext, { framebuffer, buffers }: Easel) {
  gl.deleteFramebuffer(framebuffer);
  buffers.forEach((buffer) => gl.deleteRenderbuffer(buffer));
}

/** A square of depth seen from the sun, that a shader can compare against. */
export function makeShadowMap(gl: WebGL2RenderingContext, size: number): { texture: WebGLTexture; framebuffer: WebGLFramebuffer } {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!texture || !framebuffer) throw new Error("No WebGL target could be created.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  return { texture, framebuffer };
}

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };

export function viewMatrix(eye: Vec3, look: Vec3): Float32Array {
  const back = unit(subtract(eye, look));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  return new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1]);
}

/** Shifts move the picture sideways or up without turning the camera, in halves of the screen. */
export function perspective(fov: number, aspect: number, near: number, far: number, shiftX: number, shiftY: number): Float32Array {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shiftX, -shiftY, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

/** A box seen square on, for the sun. */
export function orthographic(half: number, near: number, far: number): Float32Array {
  return new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}

export function multiply(a: Float32Array, b: Float32Array): Float32Array {
  return Float32Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
}
