/**
 * components/dashboard/entrance/engine.ts
 *
 * Draws one frame of the entrance (lib/entrance/story.ts) with WebGL2 and
 * nothing else: strands of light that build a frame, then the real house in
 * its place. Everything is made here, on arrival; nothing is downloaded.
 */

import { buildHouse, type Vec3 } from "../../../lib/entrance/house";
import { PLANT_ATTRIBUTES, PLANT_FLOATS, buildPlants, seeded } from "../../../lib/entrance/plants";
import { SOLID_ATTRIBUTES, SOLID_FLOATS, buildSolid } from "../../../lib/entrance/solid";
import { SCENE, STORY_LENGTH } from "../../../lib/entrance/story";
import { COLORS } from "../theme";
import { startCompiling, dropEasel, dropTarget, makeEasel, makeShadowMap, makeTarget, multiply, orthographic, perspective, vertexArray, viewMatrix, type Easel, type Program, type Target } from "./gl";
import { DEPTH_FRAGMENT, PLANT_FRAGMENT, PLANT_VERTEX, SKY_FRAGMENT, SKY_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX } from "./materials";
import { BEAD_FRAGMENT, BEAD_VERTEX, BLUR_FRAGMENT, COMPOSITE_FRAGMENT, LINE_FRAGMENT, LINE_VERTEX, SCREEN_VERTEX, STRAND_STEPS } from "./shaders";
import { makeNoise, paintPictures } from "./textures";

const MAX_DPR = 1.6;
const FOV = (35 * Math.PI) / 180;
const NEAR = 0.08;
const FAR = 160;
const LINE_ATTRIBUTES = [3, 3, 3, 4, 4] as const;
const LINE_FLOATS = 17;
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

export interface EntranceFrame {
  /** Where in the story, 0 to STORY_LENGTH. */
  at: number;
  seconds: number;
  /** 0 to 1: how far the strands have grown in. */
  grown: number;
}
export interface EntranceScene {
  /** False once the computer has shown that it cannot keep up. */
  draw: (frame: EntranceFrame) => boolean;
  resize: (width: number, height: number) => void;
  dispose: () => void;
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
  // The strands come first; the house has until the reader scrolls to it.
  const waiting = startCompiling(gl, {
    depth: [SOLID_VERTEX, DEPTH_FRAGMENT],
    solid: [SOLID_VERTEX, SOLID_FRAGMENT],
    plant: [PLANT_VERTEX, PLANT_FRAGMENT],
    sky: [SKY_VERTEX, SKY_FRAGMENT],
  });
  const programs = startCompiling(gl, {
    line: [LINE_VERTEX, LINE_FRAGMENT],
    bead: [BEAD_VERTEX, BEAD_FRAGMENT],
    blur: [SCREEN_VERTEX, BLUR_FRAGMENT],
    composite: [SCREEN_VERTEX, COMPOSITE_FRAGMENT],
  }).finish();
  let house: ReturnType<typeof waiting.finish> | null = null;

  const [strands, solid, plants] = [strandData(), new Float32Array(buildSolid()), new Float32Array(buildPlants())];
  const [lineCount, solidCount, plantCount] = [strands.length / LINE_FLOATS, solid.length / SOLID_FLOATS, plants.length / PLANT_FLOATS];
  const shapes = {
    line: vertexArray(gl, strands, LINE_ATTRIBUTES, 1),
    bead: vertexArray(gl, strands, LINE_ATTRIBUTES, 0),
    solid: vertexArray(gl, solid, SOLID_ATTRIBUTES, 0),
    plant: vertexArray(gl, plants, PLANT_ATTRIBUTES, 1),
  };
  const emptyArray = gl.createVertexArray();
  const [noise, pictures] = [makeNoise(gl), paintPictures(gl)];
  const shadow = makeShadowMap(gl, SHADOW_SIZE);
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
  const castShadows = (depth: Program) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.framebuffer);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    useProgram(depth, { uDoor: 0, uReal: 9 }, { uView: sunView, uProj: sunBox });
    gl.bindVertexArray(shapes.solid.array);
    gl.drawArrays(gl.TRIANGLES, 0, solidCount);
  };

  let targets: Targets | null = null;
  let scale = 1;
  let size = { width: 0, height: 0 };
  let detail = 0;
  let pace = { previous: 0, average: 0, frames: 0, pauses: 0 };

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
    const took = now - pace.previous;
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

  const soften = (from: Target, [first, second]: [Target, Target], knee: number) => {
    gl.viewport(0, 0, first.width, first.height);
    const pass = (source: Target, into: Target, x: number, y: number, uKnee = 0) => {
      useProgram(programs.blur, { uKnee });
      gl.bindFramebuffer(gl.FRAMEBUFFER, into.framebuffer);
      bindImage(programs.blur, "uImage", 0, source.texture);
      gl.uniform2f(programs.blur.at("uStep"), x / into.width, y / into.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(from, first, 1, 0, knee);
    pass(first, second, 0, 1);
    pass(second, first, 1.6, 0);
    pass(first, second, 0, 1.6);
  };

  const drawHouse = ({ depth, solid: walls, plant, sky }: NonNullable<typeof house>, eye: Vec3, seconds: number, at: number, uReal: number, matrices: Record<string, Float32Array>) => {
    const light = { uReal, uPanes: SCENE.windows(at), uLight: SCENE.light(at) };
    const withSun = { ...matrices, uSun: sunMatrix };
    const door = SCENE.door(at);
    // Lines drawn on a face win over it.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 4);
    gl.bindVertexArray(shapes.solid.array);
    gl.colorMask(false, false, false, false);
    useProgram(depth, { uReal, uDoor: door }, matrices);
    gl.drawArrays(gl.TRIANGLES, 0, solidCount);
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.depthFunc(gl.EQUAL);
    useProgram(walls, { ...light, uDoor: door }, withSun);
    gl.uniform3f(walls.at("uEye"), ...eye);
    bindImage(walls, "uNoise", 0, noise);
    bindImage(walls, "uShadow", 1, shadow.texture);
    bindImage(walls, "uPictures", 2, pictures, gl.TEXTURE_2D_ARRAY);
    gl.drawArrays(gl.TRIANGLES, 0, solidCount);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);

    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    useProgram(plant, { ...light, uTime: seconds }, withSun);
    gl.uniform3f(plant.at("uEye"), ...eye);
    bindImage(plant, "uShadow", 1, shadow.texture);
    bindImage(plant, "uPictures", 2, pictures, gl.TEXTURE_2D_ARRAY);
    gl.bindVertexArray(shapes.plant.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plantCount);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    useProgram(sky, { uReal }, matrices);
    bindImage(sky, "uNoise", 0, noise);
    gl.bindVertexArray(emptyArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drawScene = ({ easel, sharp }: Targets, { at, seconds, grown }: EntranceFrame, isNarrow: boolean) => {
    const aspect = sharp.width / sharp.height;
    // A narrow screen steps back far enough to fit the house, until the walk to the door.
    const stepBack = isNarrow ? 1 + (Math.min(2.1, 1 / aspect) - 1) * clamp((SCENE.eyeZ(at) - 6) / 8) : 1;
    const eye: Vec3 = [SCENE.eyeX(at) * stepBack, SCENE.eyeY(at), SCENE.eyeZ(at) * stepBack];
    const aside = SCENE.aside(at);
    const matrices = { uView: viewMatrix(eye, [SCENE.lookX(at), SCENE.lookY(at), Math.min(0, eye[2] - 4)]), uProj: perspective(FOV, aspect, NEAR, FAR, isNarrow ? 0 : aside, isNarrow ? 0.16 + aside * 0.5 : 0) };
    const halfWidth = Math.tan(FOV / 2) * FAN_DISTANCE * stepBack * aspect;
    const uReal = SCENE.real(at);

    const isJustReady = house === null && (uReal > 0 || waiting.isDone());
    if (isJustReady) house = waiting.finish();
    if (isJustReady && house) castShadows(house.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel.framebuffer);
    gl.viewport(0, 0, sharp.width, sharp.height);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    // Drawn once out of sight, so the driver is warmed up before the house is first seen.
    if (isJustReady && house) drawHouse(house, eye, seconds, STORY_LENGTH / 2, 1, matrices);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (uReal > 0 && house) drawHouse(house, eye, seconds, at, uReal, matrices);

    if (uReal < 1) {
      const strand = { uTime: seconds, uBuild: SCENE.build(at), uGrow: grown, uFanX: halfWidth * 1.1, uWallX: isNarrow ? -halfWidth * 0.7 : -halfWidth * 0.02, uFanY: 3.4 };
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(shapes.line.array);
      useProgram(programs.line, { ...strand, uReal, uPixel: (2 * Math.tan(FOV / 2)) / sharp.height, uWidth: scale }, matrices);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STRAND_STEPS + 1) * 2, lineCount);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(shapes.bead.array);
      useProgram(programs.bead, { ...strand, uScale: scale }, matrices);
      gl.drawArrays(gl.POINTS, 0, lineCount);
      gl.disable(gl.BLEND);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easel.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sharp.framebuffer);
    gl.blitFramebuffer(0, 0, sharp.width, sharp.height, 0, 0, sharp.width, sharp.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };

  const draw = (frame: EntranceFrame) => {
    if (!keepPace()) return false;
    if (!targets || gl.isContextLost()) return true;
    const { sharp, near, far } = targets;
    const isNarrow = sharp.width / sharp.height < NARROW_ASPECT;
    drawScene(targets, frame, isNarrow);
    const real = SCENE.real(frame.at);
    gl.bindVertexArray(emptyArray);
    soften(sharp, near, real * 0.42);
    soften(near[1], far, 0);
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
    return true;
  };

  return {
    draw,
    resize,
    dispose: () => {
      dropTargets();
      if (house === null) waiting.drop();
      [...Object.values(programs), ...Object.values(house ?? {})].forEach(({ program }) => gl.deleteProgram(program));
      Object.values(shapes).forEach(({ array, buffer }) => { gl.deleteVertexArray(array); gl.deleteBuffer(buffer); });
      gl.deleteVertexArray(emptyArray);
      [noise, pictures, shadow.texture].forEach((texture) => gl.deleteTexture(texture));
      gl.deleteFramebuffer(shadow.framebuffer);
    },
  };
}
