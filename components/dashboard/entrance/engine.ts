/**
 * components/dashboard/entrance/engine.ts
 *
 * Draws one frame of the entrance (lib/entrance/story.ts) with WebGL2 and
 * nothing else. Faces go into the depth buffer first, so the finished house
 * hides its own far side; lines behind a face fade as the walls turn solid.
 */

import { HALL, KIND, buildHouse, type Quad, type Vec3 } from "../../../lib/entrance/house";
import { SCENE } from "../../../lib/entrance/story";
import { COLORS } from "../theme";
import { BEAD_FRAGMENT, BEAD_VERTEX, BLUR_FRAGMENT, COMPOSITE_FRAGMENT, FACE_FRAGMENT, FACE_VERTEX, LINE_FRAGMENT, LINE_VERTEX, SCREEN_VERTEX, STRAND_STEPS } from "./shaders";

const MAX_DPR = 1.6;
const FOV = (35 * Math.PI) / 180;
const NEAR = 0.08;
const FAR = 120;
const LINE_FLOATS = 17;
const FACE_FLOATS = 7;
const LINE_ATTRIBUTES = [3, 3, 3, 4, 4] as const;
/** The strands' loose shape is laid out for the camera's first position, this far from it. */
const FAN_DISTANCE = 21;
/** Below this shape the words sit under the house instead of beside it. */
const NARROW_ASPECT = 1;

export interface EntranceFrame {
  /** Where in the story, 0 to STORY_LENGTH. */
  at: number;
  seconds: number;
  /** 0 to 1: how far the strands have grown in. */
  grown: number;
}
export interface EntranceScene {
  draw: (frame: EntranceFrame) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

/** The same scattered numbers on every visit. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  if (!program) throw new Error("No WebGL program could be created.");
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("No WebGL shader could be created.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "A shader did not compile.");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "A program did not link.");
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };
  return { program, at };
}
type Program = ReturnType<typeof compile>;

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };

function viewMatrix(eye: Vec3, look: Vec3): Float32Array {
  const back = unit(subtract(eye, look));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  return new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1]);
}

/** Shifts move the picture sideways or up without turning the camera, in halves of the screen. */
function projection(aspect: number, shiftX: number, shiftY: number): Float32Array {
  const f = 1 / Math.tan(FOV / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shiftX, -shiftY, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0]);
}

function faceVertices(quad: Quad, what: number, shade: number): number[] {
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
  return [0, 1, 2, 0, 2, 3].flatMap((i) => [...quad[i], ...corners[i], what, shade]);
}

function sceneData() {
  const random = seeded(20260);
  const house = buildHouse();
  const lines = new Float32Array(house.lines.flatMap(({ a, b, bulge, kind, order, brightness, width }) => [...a, ...b, ...bulge, kind, order, brightness, width, random(), random(), random(), random()]));
  const light: Quad = [[-HALL.half, 0.45, HALL.end + 0.02], [HALL.half, 0.45, HALL.end + 0.02], [HALL.half, HALL.top, HALL.end + 0.02], [-HALL.half, HALL.top, HALL.end + 0.02]];
  const walls = house.faces.flatMap(({ quad, isDoor, shade }) => faceVertices(quad, isDoor ? KIND.door : 0, shade));
  const shining = [...house.panes.flatMap((quad) => faceVertices(quad, 2, 0.6 + random() * 0.5)), ...faceVertices(light, 3, 1)];
  return { lines, walls: new Float32Array(walls), shining: new Float32Array(shining) };
}

interface Target { texture: WebGLTexture; framebuffer: WebGLFramebuffer; depth: WebGLRenderbuffer | null; width: number; height: number }

function makeTarget(gl: WebGL2RenderingContext, width: number, height: number, isDeep: boolean, hasDepth: boolean): Target {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!texture || !framebuffer) throw new Error("No WebGL target could be created.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, isDeep ? gl.RGBA16F : gl.RGBA8, width, height, 0, gl.RGBA, isDeep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const depth = hasDepth ? gl.createRenderbuffer() : null;
  if (depth) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  return { texture, framebuffer, depth, width, height };
}

function dropTarget(gl: WebGL2RenderingContext, target: Target) {
  gl.deleteTexture(target.texture);
  gl.deleteFramebuffer(target.framebuffer);
  gl.deleteRenderbuffer(target.depth);
}

function vertexArray(gl: WebGL2RenderingContext, data: Float32Array, sizes: readonly number[], stride: number, divisor: number): WebGLVertexArrayObject {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  if (!array || !buffer) throw new Error("No WebGL buffer could be created.");
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  sizes.reduce((offset, size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(location, divisor);
    return offset + size;
  }, 0);
  return array;
}

const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2) as [number, number, number];

/** Null where WebGL2 is missing. Throws when the graphics driver refuses the scene. */
export function createEntranceScene(canvas: HTMLCanvasElement): EntranceScene | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const isDeep = gl.getExtension("EXT_color_buffer_float") !== null;
  const line = compile(gl, LINE_VERTEX, LINE_FRAGMENT);
  const bead = compile(gl, BEAD_VERTEX, BEAD_FRAGMENT);
  const face = compile(gl, FACE_VERTEX, FACE_FRAGMENT);
  const blur = compile(gl, SCREEN_VERTEX, BLUR_FRAGMENT);
  const composite = compile(gl, SCREEN_VERTEX, COMPOSITE_FRAGMENT);

  const data = sceneData();
  const lineCount = data.lines.length / LINE_FLOATS;
  const lineArray = vertexArray(gl, data.lines, LINE_ATTRIBUTES, LINE_FLOATS, 1);
  const beadArray = vertexArray(gl, data.lines, LINE_ATTRIBUTES, LINE_FLOATS, 0);
  const wallArray = vertexArray(gl, data.walls, [3, 4], FACE_FLOATS, 0);
  const shineArray = vertexArray(gl, data.shining, [3, 4], FACE_FLOATS, 0);
  const emptyArray = gl.createVertexArray();
  const stage = linear(COLORS.canvas);

  let targets: { sharp: Target; near: [Target, Target]; far: [Target, Target] } | null = null;
  let scale = 1;

  const dropTargets = () => {
    if (targets) [targets.sharp, ...targets.near, ...targets.far].forEach((target) => dropTarget(gl, target));
    targets = null;
  };
  const resize = (cssWidth: number, cssHeight: number) => {
    scale = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const [width, height] = [cssWidth, cssHeight].map((size) => Math.max(8, Math.round(size * scale)));
    if (targets && canvas.width === width && canvas.height === height) return;
    dropTargets();
    canvas.width = width;
    canvas.height = height;
    const small = (by: number) => makeTarget(gl, Math.ceil(width / by), Math.ceil(height / by), isDeep, false);
    targets = { sharp: makeTarget(gl, width, height, isDeep, true), near: [small(4), small(4)], far: [small(8), small(8)] };
  };

  const useProgram = ({ program, at }: Program, numbers: Record<string, number>, view?: Float32Array, proj?: Float32Array) => {
    gl.useProgram(program);
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(at(name), value);
    if (view) gl.uniformMatrix4fv(at("uView"), false, view);
    if (proj) gl.uniformMatrix4fv(at("uProj"), false, proj);
  };
  const bindImage = (program: Program, name: string, unitIndex: number, texture: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unitIndex);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(program.at(name), unitIndex);
  };
  const soften = (from: Target, [first, second]: [Target, Target]) => {
    gl.viewport(0, 0, first.width, first.height);
    useProgram(blur, {});
    const pass = (source: Target, into: Target, x: number, y: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, into.framebuffer);
      bindImage(blur, "uImage", 0, source.texture);
      gl.uniform2f(blur.at("uStep"), x / into.width, y / into.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(from, first, 1, 0);
    pass(first, second, 0, 1);
    pass(second, first, 1.6, 0);
    pass(first, second, 0, 1.6);
  };

  const drawScene = (sharp: Target, { at, seconds, grown }: EntranceFrame) => {
    const aspect = sharp.width / sharp.height;
    const isNarrow = aspect < NARROW_ASPECT;
    // A narrow screen steps back far enough to fit the house, until the walk to the door.
    const stepBack = isNarrow ? 1 + (Math.min(2.1, 1 / aspect) - 1) * Math.max(0, Math.min(1, (SCENE.eyeZ(at) - 6) / 8)) : 1;
    const eye: Vec3 = [SCENE.eyeX(at) * stepBack, SCENE.eyeY(at), SCENE.eyeZ(at) * stepBack];
    const view = viewMatrix(eye, [SCENE.lookX(at), SCENE.lookY(at), Math.min(0, eye[2] - 4)]);
    const aside = SCENE.aside(at);
    const proj = projection(aspect, isNarrow ? 0 : aside, isNarrow ? 0.16 + aside * 0.5 : 0);
    const halfWidth = Math.tan(FOV / 2) * FAN_DISTANCE * stepBack * aspect;
    const strands = { uTime: seconds, uBuild: SCENE.build(at), uDoor: SCENE.door(at), uGrow: grown, uFanX: halfWidth * 1.1, uWallX: isNarrow ? -halfWidth * 0.7 : -halfWidth * 0.02, uFanY: 3.4 };
    const solid = SCENE.solid(at);
    const faces = { uDoor: strands.uDoor, uSolid: solid, uPanes: SCENE.windows(at), uLight: SCENE.light(at) };

    gl.bindFramebuffer(gl.FRAMEBUFFER, sharp.framebuffer);
    gl.viewport(0, 0, sharp.width, sharp.height);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    // Faces sit a hair behind the lines drawn on them.
    gl.polygonOffset(1.5, 4);
    useProgram(face, faces, view, proj);
    gl.bindVertexArray(wallArray);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    gl.drawArrays(gl.TRIANGLES, 0, data.walls.length / FACE_FLOATS);
    gl.colorMask(true, true, true, true);
    gl.drawArrays(gl.TRIANGLES, 0, data.walls.length / FACE_FLOATS);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(shineArray);
    gl.drawArrays(gl.TRIANGLES, 0, data.shining.length / FACE_FLOATS);

    gl.bindVertexArray(lineArray);
    const lines = { ...strands, uPixel: (2 * Math.tan(FOV / 2)) / sharp.height, uWidth: scale };
    useProgram(line, { ...lines, uShown: 1 }, view, proj);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STRAND_STEPS + 1) * 2, lineCount);
    if (solid < 1) {
      gl.depthFunc(gl.GREATER);
      useProgram(line, { uShown: 1 - solid });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STRAND_STEPS + 1) * 2, lineCount);
    }
    gl.disable(gl.DEPTH_TEST);
    if (strands.uBuild < 1) {
      gl.bindVertexArray(beadArray);
      useProgram(bead, { ...strands, uScale: scale }, view, proj);
      gl.drawArrays(gl.POINTS, 0, lineCount);
    }
    gl.disable(gl.BLEND);
  };

  const draw = (frame: EntranceFrame) => {
    if (!targets || gl.isContextLost()) return;
    const { sharp, near, far } = targets;
    drawScene(sharp, frame);
    gl.bindVertexArray(emptyArray);
    soften(sharp, near);
    soften(near[1], far);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    useProgram(composite, {});
    gl.uniform3f(composite.at("uStage"), ...stage);
    bindImage(composite, "uSharp", 0, sharp.texture);
    bindImage(composite, "uNear", 1, near[1].texture);
    bindImage(composite, "uFar", 2, far[1].texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    draw,
    resize,
    dispose: () => {
      dropTargets();
      [line, bead, face, blur, composite].forEach(({ program }) => gl.deleteProgram(program));
      [lineArray, beadArray, wallArray, shineArray, emptyArray].forEach((array) => gl.deleteVertexArray(array));
    },
  };
}
