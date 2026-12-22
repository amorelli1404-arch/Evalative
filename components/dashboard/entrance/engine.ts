/**
 * components/dashboard/entrance/engine.ts
 *
 * Draws one frame of the entrance (lib/entrance/story.ts) with WebGL2 and
 * nothing else: strands of light that build a frame, then the real house in
 * its place. Everything is made here; nothing is downloaded. The strands come
 * first, and the house is made in slices between their frames.
 */

import { buildHouse, type Vec3 } from "../../../lib/entrance/house";
import { PLANT_ATTRIBUTES, plantParts, seeded } from "../../../lib/entrance/plants";
import { gather, inSlices, type Slices } from "../../../lib/entrance/slices";
import { SOLID_ATTRIBUTES, solidParts } from "../../../lib/entrance/solid";
import { HOUSE_RISES_AT, SCENE, STORY_LENGTH } from "../../../lib/entrance/story";
import { COLORS } from "../theme";
import { dropEasel, dropTarget, makeEasel, makeShadowMap, makeTarget, multiply, orthographic, perspective, startCompiling, vertexArray, viewMatrix, type Easel, type Program, type Target } from "./gl";
import { DEPTH_FRAGMENT, PLANT_FRAGMENT, PLANT_VERTEX, SKY_FRAGMENT, SKY_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX } from "./materials";
import { BEAD_FRAGMENT, BEAD_VERTEX, BLUR_FRAGMENT, COMPOSITE_FRAGMENT, LINE_FRAGMENT, LINE_VERTEX, SCREEN_VERTEX, STRAND_STEPS } from "./shaders";
import { makeNoise, paintPictures } from "./textures";

const MAX_DPR = 1.6;
const FOV = (35 * Math.PI) / 180;
const NEAR = 0.08;
const FAR = 160;
const LINE_ATTRIBUTES = [3, 3, 3, 4, 4] as const;
/** The strands' loose shape is laid out for the camera's first position, this far from it. */
const FAN_DISTANCE = 21;
/** Below this shape the words sit under the house instead of beside it. */
const NARROW_ASPECT = 1;
const SHADOW_SIZE = 2048;
const SHADOW_HALF = 15;
/** Toward the low light in the sky; the same direction as SUN in materials.ts. */
const SUN: Vec3 = [-0.545, 0.445, 0.711];
/** Drawn smaller, and stretched, on a computer that cannot keep up. */
const DETAIL_LEVELS = [1, 0.78, 0.6] as const;
/** Above the 33 of a phone that saves its battery by drawing half as often. */
const SLOW_FRAME_MS = 37;
const FRAMES_TO_JUDGE = 24;
/** Longer than this is a pause, not a slow frame, unless it keeps happening. */
const PAUSE_MS = 250;
const PAUSES_TO_GIVE_UP = 4;
/** Slower than this even at the least detail, it is no longer worth watching. */
const HOPELESS_FRAME_MS = 70;
/** What making the house may take of each frame: a share of it, within these. */
const WORK_SHARE = 0.35;
const LEAST_WORK_MS = 5;
const MOST_WORK_MS = 24;

export interface EntranceFrame {
  /** Where in the story, 0 to STORY_LENGTH. */
  at: number;
  seconds: number;
  /** 0 to 1: how far the strands have grown in. */
  grown: number;
}
/** "waiting": nothing to show yet. "too slow": the computer has shown that it cannot keep up. */
export type Drawn = "waiting" | "drawn" | "too slow";
export interface EntranceScene {
  draw: (frame: EntranceFrame) => Drawn;
  /** How far the story can go for now: up to the house, until there is one. */
  reach: () => number;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}
interface Shape { array: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number }
interface House {
  programs: Record<"depth" | "solid" | "plant" | "sky", Program>;
  solid: Shape;
  plants: Shape;
  noise: WebGLTexture;
  pictures: WebGLTexture;
  shadow: ReturnType<typeof makeShadowMap>;
}
interface Targets { easel: Easel; sharp: Target; near: [Target, Target]; far: [Target, Target] }

const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2) as [number, number, number];
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function strandData(): Float32Array {
  const random = seeded(20260);
  return new Float32Array(buildHouse().flatMap(({ a, b, bulge, kind, order, brightness, width }) => [...a, ...b, ...bulge, kind, order, brightness, width, random(), random(), random(), random()]));
}

/** Null where WebGL2 is missing, or only imitated by the processor. Throws when the graphics driver refuses the scene. */
export function createEntranceScene(canvas: HTMLCanvasElement): EntranceScene | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const isDeep = gl.getExtension("EXT_color_buffer_float") !== null;
  const lightSources = startCompiling(gl, {
    line: [LINE_VERTEX, LINE_FRAGMENT],
    bead: [BEAD_VERTEX, BEAD_FRAGMENT],
    blur: [SCREEN_VERTEX, BLUR_FRAGMENT],
    composite: [SCREEN_VERTEX, COMPOSITE_FRAGMENT],
  });
  let programs: Record<"line" | "bead" | "blur" | "composite", Program> | null = null;
  let house: House | null = null;
  /** The story has reached the house, and waits: more of each frame goes to making it. */
  let isHurried = false;
  /** Undoes everything made so far, however far that got. */
  const undo: (() => void)[] = [lightSources.drop];

  const makeShape = (data: Float32Array, sizes: readonly number[], divisor: number): Shape => {
    const { array, buffer } = vertexArray(gl, data, sizes, divisor);
    undo.push(() => { gl.deleteVertexArray(array); gl.deleteBuffer(buffer); });
    return { array, buffer, count: data.length / sizes.reduce((sum, size) => sum + size, 0) };
  };
  const makeTexture = (): WebGLTexture => {
    const texture = gl.createTexture();
    if (!texture) throw new Error("No WebGL texture could be created.");
    undo.push(() => gl.deleteTexture(texture));
    return texture;
  };
  const strands = strandData();
  const shapes = { line: makeShape(strands, LINE_ATTRIBUTES, 1), bead: makeShape(strands, LINE_ATTRIBUTES, 0) };
  const emptyArray = gl.createVertexArray();
  undo.push(() => gl.deleteVertexArray(emptyArray));
  const stage = linear(COLORS.canvas);

  const useProgram = ({ program, at }: Program, numbers: Record<string, number>, matrices: Record<string, Float32Array> = {}) => {
    gl.useProgram(program);
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(at(name), value);
    for (const [name, value] of Object.entries(matrices)) gl.uniformMatrix4fv(at(name), false, value);
  };
  const bindImage = (program: Program, name: string, unit: number, texture: WebGLTexture, kind: number = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, texture);
    gl.uniform1i(program.at(name), unit);
  };

  // The low sun does not move, so its shadows are found once.
  const sunLook: Vec3 = [0, 3.5, 2];
  const sunView = viewMatrix([sunLook[0] + SUN[0] * 40, sunLook[1] + SUN[1] * 40, sunLook[2] + SUN[2] * 40], sunLook);
  const sunBox = orthographic(SHADOW_HALF, 10, 75);
  const sunMatrix = multiply(sunBox, sunView);
  const castShadows = ({ programs: { depth }, solid, shadow }: House) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.framebuffer);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    useProgram(depth, { uDoor: 0, uReal: 9 }, { uView: sunView, uProj: sunBox });
    gl.bindVertexArray(solid.array);
    gl.drawArrays(gl.TRIANGLES, 0, solid.count);
  };

  let targets: Targets | null = null;
  let scale = 1;
  let size = { width: 0, height: 0 };
  let detail = 0;
  let pace = { previous: 0, average: 0, frames: 0, pauses: 0 };
  /** What making the house took of the last frame, which says nothing about how fast it draws. */
  let worked = 0;

  const dropTargets = () => {
    if (!targets) return;
    [targets.sharp, ...targets.near, ...targets.far].forEach((target) => dropTarget(gl, target));
    dropEasel(gl, targets.easel);
    targets = null;
  };
  const resize = (cssWidth: number, cssHeight: number) => {
    size = { width: cssWidth, height: cssHeight };
    scale = Math.min(MAX_DPR, window.devicePixelRatio || 1) * DETAIL_LEVELS[detail];
    const [width, height] = [cssWidth, cssHeight].map((length) => Math.max(8, Math.round(length * scale)));
    if (targets && canvas.width === width && canvas.height === height) return;
    dropTargets();
    canvas.width = width;
    canvas.height = height;
    const small = (by: number) => makeTarget(gl, Math.ceil(width / by), Math.ceil(height / by), isDeep);
    targets = { easel: makeEasel(gl, width, height, isDeep), sharp: makeTarget(gl, width, height, isDeep), near: [small(4), small(4)], far: [small(8), small(8)] };
  };
  const keepPace = (): boolean => {
    const now = performance.now();
    const took = now - pace.previous - worked;
    if (took > PAUSE_MS) pace = { ...pace, previous: now, pauses: pace.pauses + 1 };
    else pace = { previous: now, pauses: 0, average: pace.average + (took - pace.average) / Math.min(pace.frames + 1, FRAMES_TO_JUDGE), frames: pace.frames + 1 };
    if (pace.pauses >= PAUSES_TO_GIVE_UP) return false;
    if (pace.frames < FRAMES_TO_JUDGE || pace.average < SLOW_FRAME_MS) return true;
    if (detail === DETAIL_LEVELS.length - 1) return pace.average < HOPELESS_FRAME_MS;
    detail += 1;
    pace = { previous: now, average: 0, frames: 0, pauses: 0 };
    resize(size.width, size.height);
    return true;
  };

  const soften = (blur: Program, from: Target, [first, second]: [Target, Target], knee: number) => {
    gl.viewport(0, 0, first.width, first.height);
    const pass = (source: Target, into: Target, x: number, y: number, uKnee = 0) => {
      useProgram(blur, { uKnee });
      gl.bindFramebuffer(gl.FRAMEBUFFER, into.framebuffer);
      bindImage(blur, "uImage", 0, source.texture);
      gl.uniform2f(blur.at("uStep"), x / into.width, y / into.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(from, first, 1, 0, knee);
    pass(first, second, 0, 1);
    pass(second, first, 1.6, 0);
    pass(first, second, 0, 1.6);
  };

  const drawHouse = ({ programs: { depth, solid: walls, plant, sky }, solid, plants, noise, pictures, shadow }: House, eye: Vec3, seconds: number, at: number, uReal: number, matrices: Record<string, Float32Array>) => {
    const light = { uReal, uPanes: SCENE.windows(at), uLight: SCENE.light(at) };
    const withSun = { ...matrices, uSun: sunMatrix };
    const door = SCENE.door(at);
    // Lines drawn on a face win over it.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 4);
    gl.bindVertexArray(solid.array);
    gl.colorMask(false, false, false, false);
    useProgram(depth, { uReal, uDoor: door }, matrices);
    gl.drawArrays(gl.TRIANGLES, 0, solid.count);
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.depthFunc(gl.EQUAL);
    useProgram(walls, { ...light, uDoor: door }, withSun);
    gl.uniform3f(walls.at("uEye"), ...eye);
    bindImage(walls, "uNoise", 0, noise);
    bindImage(walls, "uShadow", 1, shadow.texture);
    bindImage(walls, "uPictures", 2, pictures, gl.TEXTURE_2D_ARRAY);
    gl.drawArrays(gl.TRIANGLES, 0, solid.count);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);

    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    useProgram(plant, { ...light, uTime: seconds }, withSun);
    gl.uniform3f(plant.at("uEye"), ...eye);
    bindImage(plant, "uShadow", 1, shadow.texture);
    bindImage(plant, "uPictures", 2, pictures, gl.TEXTURE_2D_ARRAY);
    gl.bindVertexArray(plants.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plants.count);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    useProgram(sky, { uReal }, matrices);
    bindImage(sky, "uNoise", 0, noise);
    gl.bindVertexArray(emptyArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drawScene = ({ line, bead }: Record<"line" | "bead", Program>, { easel, sharp }: Targets, { at, seconds, grown }: EntranceFrame, isNarrow: boolean) => {
    const aspect = sharp.width / sharp.height;
    // A narrow screen steps back far enough to fit the house, until the walk to the door.
    const stepBack = isNarrow ? 1 + (Math.min(2.1, 1 / aspect) - 1) * clamp((SCENE.eyeZ(at) - 6) / 8) : 1;
    const eye: Vec3 = [SCENE.eyeX(at) * stepBack, SCENE.eyeY(at), SCENE.eyeZ(at) * stepBack];
    const aside = SCENE.aside(at);
    const matrices = { uView: viewMatrix(eye, [SCENE.lookX(at), SCENE.lookY(at), Math.min(0, eye[2] - 4)]), uProj: perspective(FOV, aspect, NEAR, FAR, isNarrow ? 0 : aside, isNarrow ? 0.16 + aside * 0.5 : 0) };
    const halfWidth = Math.tan(FOV / 2) * FAN_DISTANCE * stepBack * aspect;
    const uReal = SCENE.real(at);

    gl.bindFramebuffer(gl.FRAMEBUFFER, easel.framebuffer);
    gl.viewport(0, 0, sharp.width, sharp.height);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (uReal > 0 && house) drawHouse(house, eye, seconds, at, uReal, matrices);

    if (uReal < 1) {
      const strand = { uTime: seconds, uBuild: SCENE.build(at), uGrow: grown, uFanX: halfWidth * 1.1, uWallX: isNarrow ? -halfWidth * 0.7 : -halfWidth * 0.02, uFanY: 3.4 };
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(shapes.line.array);
      useProgram(line, { ...strand, uReal, uPixel: (2 * Math.tan(FOV / 2)) / sharp.height, uWidth: scale }, matrices);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STRAND_STEPS + 1) * 2, shapes.line.count);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(shapes.bead.array);
      useProgram(bead, { ...strand, uScale: scale }, matrices);
      gl.drawArrays(gl.POINTS, 0, shapes.bead.count);
      gl.disable(gl.BLEND);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easel.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sharp.framebuffer);
    gl.blitFramebuffer(0, 0, sharp.width, sharp.height, 0, 0, sharp.width, sharp.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };

  /** Out of sight, so the driver is warmed up before the house is first seen. */
  const rehearse = (made: House) => {
    if (!targets) return;
    const { easel, sharp } = targets;
    const at = STORY_LENGTH / 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel.framebuffer);
    gl.viewport(0, 0, sharp.width, sharp.height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const eye: Vec3 = [SCENE.eyeX(at), SCENE.eyeY(at), SCENE.eyeZ(at)];
    drawHouse(made, eye, 0, at, 1, { uView: viewMatrix(eye, [SCENE.lookX(at), SCENE.lookY(at), 0]), uProj: perspective(FOV, sharp.width / sharp.height, NEAR, FAR, 0, 0) });
  };

  /** All there is to make, in the order it is needed. Anything the frames in between change is set again after each pause. */
  const make = function* (): Slices {
    programs = yield* lightSources.finish();
    const houseSources = startCompiling(gl, {
      depth: [SOLID_VERTEX, DEPTH_FRAGMENT],
      solid: [SOLID_VERTEX, SOLID_FRAGMENT],
      plant: [PLANT_VERTEX, PLANT_FRAGMENT],
      sky: [SKY_VERTEX, SKY_FRAGMENT],
    });
    undo.push(houseSources.drop);
    yield;
    const [noise, pictures] = [makeTexture(), makeTexture()];
    yield* makeNoise(gl, noise);
    yield;
    yield* paintPictures(gl, pictures);
    yield;
    const solid = makeShape(yield* gather(solidParts()), SOLID_ATTRIBUTES, 0);
    yield;
    const plants = makeShape(yield* gather(plantParts()), PLANT_ATTRIBUTES, 1);
    yield;
    const shadow = makeShadowMap(gl, SHADOW_SIZE);
    undo.push(() => { gl.deleteTexture(shadow.texture); gl.deleteFramebuffer(shadow.framebuffer); });
    const made: House = { programs: yield* houseSources.finish(), solid, plants, noise, pictures, shadow };
    castShadows(made);
    yield;
    rehearse(made);
    yield;
    house = made;
  };
  const work = inSlices(make());
  let isMade = false;
  const keepWorking = () => {
    if (isMade) return;
    const start = performance.now();
    isMade = work.run(isHurried ? MOST_WORK_MS : Math.max(LEAST_WORK_MS, Math.min(MOST_WORK_MS, pace.average * WORK_SHARE)));
    worked = performance.now() - start;
  };

  const draw = (frame: EntranceFrame): Drawn => {
    if (gl.isContextLost()) return "waiting";
    const isSteady = programs === null || keepPace();
    worked = 0;
    if (!isSteady) return "too slow";
    isHurried = frame.at > HOUSE_RISES_AT - 0.5;
    keepWorking();
    if (!programs || !targets) {
      // An untouched canvas is black; this is the page's own color.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(Math.sqrt(stage[0]), Math.sqrt(stage[1]), Math.sqrt(stage[2]), 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return "waiting";
    }
    const { sharp, near, far } = targets;
    const isNarrow = sharp.width / sharp.height < NARROW_ASPECT;
    drawScene(programs, targets, frame, isNarrow);
    const real = SCENE.real(frame.at);
    gl.bindVertexArray(emptyArray);
    soften(programs.blur, sharp, near, real * 0.42);
    soften(programs.blur, near[1], far, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const { composite } = programs;
    useProgram(composite, { uContrast: real * 0.5 });
    gl.uniform3f(composite.at("uStage"), ...stage);
    const calm = real * clamp(SCENE.aside(frame.at) / 0.4);
    if (isNarrow) gl.uniform4f(composite.at("uCalm"), 0.12, 0.46, calm * 0.6, 1);
    else gl.uniform4f(composite.at("uCalm"), 0.12, 0.44, calm * 0.62, 0);
    bindImage(composite, "uSharp", 0, sharp.texture);
    bindImage(composite, "uNear", 1, near[1].texture);
    bindImage(composite, "uFar", 2, far[1].texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return "drawn";
  };

  return {
    draw,
    reach: () => (house ? STORY_LENGTH : HOUSE_RISES_AT),
    resize,
    dispose: () => {
      dropTargets();
      undo.forEach((step) => step());
    },
  };
}
