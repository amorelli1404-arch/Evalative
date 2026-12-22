"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { PHOTO } from "./skyline";
import { createLetters } from "./letters";

/**
 * components/marketing/cover/SunsetStage.tsx
 *
 * The cover photo taken apart into layers and put back together in WebGL, so
 * the scene can move: sky, then the sun, then the word, then the city. The
 * pointer shifts each layer by its distance, and scrolling lowers the sun
 * behind the trees (down and to the right, the way it sets at Los Angeles'
 * latitude) while the sky and the city go dark and the word sinks with it.
 *
 * It never owns the first paint. The photo is a normal <img> underneath and
 * the word an SVG behind a clip path; this canvas draws the same picture on
 * top of them and fades in once the entrance has finished. If anything is
 * missing (WebGL, a fast enough GPU, a texture, motion turned off,
 * Save-Data), they stay or come back.
 *
 * How a moved layer leaves no seam: every pixel is the photo plus the
 * difference between the background we want and the background that was there
 * (`P - (1 - a) * was + (1 - a) * wanted`, a = how much of it is city). With
 * nothing moved, that is exactly the photo.
 */

const VERT = `
attribute vec2 p;
varying vec2 v;
void main(){ v = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }
`;

// Coordinates: v = the canvas, y down. f = the whole photo, y down (upright screens show a part of it).
const FRAG = `
precision highp float;
uniform sampler2D img, city, sky, dep, word;
uniform vec2 crop;   // x offset and width of the shown part of the photo
uniform vec2 par;    // parallax at depth 1, in shares of the photo
uniform float dusk;  // 0 = as photographed, 1 = the sun is behind the trees
uniform vec4 frame;  // the part of the canvas the word's texture covers
uniform vec4 lamp;   // the visitor's light on the canvas, its strength, and the canvas' width / height
varying vec2 v;

vec4 letters(vec2 at){
  vec2 q = (at - frame.xy) / frame.zw;
  vec2 inside = step(0.002, q) * step(q, vec2(0.998));
  return texture2D(word, vec2(q.x, 1.0 - q.y)) * inside.x * inside.y;
}

const vec2 SUN = vec2(0.2665, 0.6420);
const vec2 SUN_R = vec2(0.0590, 0.0822);

vec3 photo(vec2 f){ return texture2D(img, vec2((f.x - crop.x) / crop.y, f.y)).rgb; }

const vec3 SUNLIGHT = vec3(1.0, 0.957, 0.827);

// The sky with a drawn sun: the part of it that stands behind the palm and the trees.
vec3 drawnSun(vec2 f, float e){ return mix(texture2D(sky, f).rgb, SUNLIGHT, 1.0 - smoothstep(0.965, 1.02, e)); }

// The background as photographed at f. Behind the city (a > 0) it has to be drawn.
vec3 before(vec2 f, float a){
  float e = length((f - SUN) / SUN_R);
  if (e > 1.5) return texture2D(sky, f).rgb;
  return mix(mix(photo(f), texture2D(sky, f).rgb, smoothstep(1.12, 1.5, e)), drawnSun(f, e), smoothstep(0.01, 0.2, a));
}

// What the sun adds to the plain sky at f: its real edge at the top, a drawn one where the palm stands before it.
vec3 sunAt(vec2 f){
  float e = length((f - SUN) / SUN_R);
  if (e > 1.5) return vec3(0.0);
  float drawn = max(1.0 - smoothstep(0.88, 0.94, e), smoothstep(0.672, 0.692, f.y));
  vec3 light = mix(photo(f), drawnSun(f, e), drawn);
  return (light - texture2D(sky, f).rgb) * (1.0 - smoothstep(1.12, 1.5, e));
}

void main(){
  vec2 f = vec2(crop.x + v.x * crop.y, v.y);

  vec2 c = f + par * (0.22 + texture2D(dep, f).r);
  float a = texture2D(city, c).r;
  vec3 was = before(c, a);

  vec2 s = f + par * 0.08;
  vec3 low = mix(vec3(1.0), vec3(1.0, 0.46, 0.12), min(1.0, dusk * 1.5));
  vec3 wanted = texture2D(sky, s).rgb * mix(vec3(1.0), vec3(0.66, 0.44, 0.52), dusk) + vec3(0.02, 0.01, 0.05) * dusk;
  wanted += sunAt(s - vec2(0.080, 0.190) * dusk) * low;

  // The evening is deeper above the word's feet (the same veil as .cover-sky::before).
  wanted *= mix(vec3(1.0), vec3(0.66, 0.50, 0.50), smoothstep(0.60, 0.12, f.y) * 0.9);

  // The haze carries the letters' shadows away from the sun.
  vec2 sun = vec2((SUN.x + 0.080 * dusk - crop.x) / crop.y, SUN.y + 0.190 * dusk);
  // mod: some drivers' sin() breaks down on large numbers and would paint the top of the sky black.
  float grain = fract(sin(dot(mod(gl_FragCoord.xy, 256.0), vec2(12.9898, 78.233))) * 43758.5453);
  float shadow = 0.0;
  for (int i = 0; i < 12; i++) shadow += letters(mix(v, sun, (float(i) + grain) / 12.0 * 0.30)).a * (1.0 - float(i) / 13.0);
  wanted *= 1.0 - 0.052 * shadow * (1.0 - dusk * 0.7);

  vec4 solid = letters(v);
  float letter = solid.a;
  wanted = wanted * (1.0 - letter) + solid.rgb;

  vec3 kept = photo(c) - (1.0 - a) * was;   // the city, or the sky's own fine texture (not on the letters)
  vec3 o = kept * mix(1.0, 0.55, dusk) * (1.0 - letter * step(a, 0.02)) + (1.0 - a) * wanted;

  // The visitor's light falls on the city: the depth picture says which way each wall faces.
  if (a > 0.01 && lamp.z > 0.01) {
    vec2 d = vec2(2.5 / 512.0, 2.5 / 323.0);
    vec2 slope = vec2(texture2D(dep, c + vec2(d.x, 0.0)).r - texture2D(dep, c - vec2(d.x, 0.0)).r, texture2D(dep, c + vec2(0.0, d.y)).r - texture2D(dep, c - vec2(0.0, d.y)).r);
    vec2 way = (lamp.xy - v) * vec2(lamp.w, 1.0);
    float facing = max(0.0, dot(normalize(vec3(-slope * 7.0, 1.0)), normalize(vec3(way, 0.09))));
    // Not on the lower part, where the headline stands.
    float reach = exp(-dot(way, way) * 15.0) * (0.25 + 0.75 * facing) * smoothstep(0.74, 0.58, v.y);
    vec3 glow = photo(c) * vec3(1.75, 0.98, 0.42) + vec3(0.055, 0.026, 0.008);
    o += a * lamp.z * reach * glow * (1.0 - o) * (1.0 - letter * 0.8);
  }
  gl_FragColor = vec4(o + (grain - 0.5) / 170.0, 1.0);
}
`;

const LAYERS = { city: "/hero/sunset-mask.png", sky: "/hero/sunset-sky.jpg", dep: "/hero/sunset-depth.jpg" } as const;

/** Share of the first screen's height that has scrolled away when the sun is down. */
const SUN_DOWN_AT = 0.7;
const MAX_PIXELS = 4_000_000;
/** How far the letters run back towards the sun: their far end is 1 / (1 + DEPTH) of the front. */
const DEPTH = 0.115;
/** The nearest layer moves by this many parallaxes (0.22 + depth 1 in the shader). */
const NEAREST = 1.22;
/** Touch screens drift for this long after the last scroll, then rest (WCAG 2.2.2: at most five seconds). */
const DRIFT_MS = 4_800;
/** This many frames in a row slower than SLOW_MS: the still photo is the better cover. */
const SLOW_FRAMES = 10;
const SLOW_MS = 120;

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new window.Image();
    im.decoding = "async";
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`image failed: ${url}`));
    im.src = url;
  });
}

const loaded = (img: HTMLImageElement) =>
  img.complete && img.naturalWidth > 0
    ? Promise.resolve()
    : new Promise<void>((resolve, reject) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => reject(new Error("cover photo failed")), { once: true });
      });

export default function SunsetStage({ photoRef, wordRef }: { photoRef: RefObject<HTMLImageElement>; wordRef: RefObject<HTMLElement> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // "ready": the canvas shows. "leaving": it fades out. "": it is hidden at once.
  const [stage, setStage] = useState<"" | "ready" | "leaving">("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const photo = photoRef.current;
    const wordBox = wordRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!canvas || !photo || !wordBox || reduce.matches || conn?.saveData) return;
    // alpha: true although every pixel is opaque: Chrome without a GPU crops an "opaque" WebGL layer
    // wrongly under the fixed header and leaves a hole there; like this the photo below fills it.
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (!gl) return;

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type);
      if (!program || !shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    if (!program) return;
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = { crop: uniform("crop"), par: uniform("par"), dusk: uniform("dusk"), frame: uniform("frame"), lamp: uniform("lamp") };
    const word = createLetters(gl);
    if (!word) return;
    gl.useProgram(program);
    gl.uniform1i(uniform("word"), 4);
    const textures = ["img", "city", "sky", "dep"].map((name, unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.uniform1i(uniform(name), unit);
      return texture;
    });
    const fill = (unit: number, source: TexImageSource) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    };

    let disposed = false;
    let running = false; // textures are in and the first frame is drawn
    let raf = 0;
    let last = 0;
    let visible = true;
    let slow = 0;
    let driftEnd = 0;
    const room = { left: 0, right: 0 }; // how far the photo may move before its edge would show
    const goal = { x: 0, y: 0, dusk: 0, hx: 0.5, hy: 0.4, hand: 0 };
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const pointer = { x: 0, y: 0 };
    const now = { x: 0, y: 0, dusk: 0, hx: 0.5, hy: 0.4, hand: 0 };

    const place: [number, number, number, number] = [0, 0, 1, 1]; // the word in the canvas, in shares of it
    let crop: readonly [number, number] = [0, 1];
    let upright = false; // which of the two photos the texture holds
    let swapping = false; // the screen was turned and the other photo is still loading
    const fillPhoto = () => {
      fill(0, photo);
      upright = photo.naturalWidth < photo.naturalHeight;
    };

    const placeWord = () => {
      const box = canvas.getBoundingClientRect();
      const at = wordBox.getBoundingClientRect();
      place.splice(0, 4, (at.left - box.left) / box.width, (at.top - box.top) / box.height, at.width / box.width, at.height / box.height);
      gl.activeTexture(gl.TEXTURE0 + 4);
      word.resize(place, [canvas.width, canvas.height]);
    };

    const draw = () => {
      const [x0, wide] = crop;
      const sun = [(0.2665 + 0.08 * now.dusk - x0) / wide, 0.642 + 0.19 * now.dusk] as const;
      // The word moves a little, its far end more: seen from another place, not just shifted.
      const box = [place[0] - (now.x / wide) * 0.13, place[1] - (now.y + now.dusk * 0.02) * 0.13 + 0.085 * now.dusk, place[2], place[3]] as const;
      const far = [sun[0] + (now.x / wide) * 26, sun[1] + now.y * 30, DEPTH] as const;
      word.draw({ sun, far, box, dusk: now.dusk, hand: [now.hx, now.hy, now.hand] });
      gl.useProgram(program);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.activeTexture(gl.TEXTURE0 + 4);
      gl.bindTexture(gl.TEXTURE_2D, word.texture);
      gl.uniform2f(u.par, now.x, now.y + now.dusk * 0.02);
      gl.uniform1f(u.dusk, now.dusk);
      gl.uniform4f(u.lamp, now.hx, now.hy, now.hand, canvas.width / canvas.height);
      gl.uniform4f(u.frame, word.frame[0], word.frame[1], word.frame[2], word.frame[3]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const resize = () => {
      const { clientWidth, clientHeight } = canvas;
      if (!clientWidth || !clientHeight) return;
      // Turning a tablet swaps the photo for its upright crop, or back. Until that file is in, the
      // blurred placeholder and the word show, not the old photo stretched into the new shape.
      swapping = upright !== (clientWidth < clientHeight);
      photo.style.opacity = swapping ? "0" : "";
      if (swapping) return setStage("");
      const k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)));
      canvas.width = Math.round(clientWidth * k);
      canvas.height = Math.round(clientHeight * k);
      const [x0, x1] = upright ? PHOTO.cropX : [0, 1];
      crop = [x0, x1 - x0];
      gl.useProgram(program);
      gl.uniform2f(u.crop, x0, x1 - x0);
      const box = canvas.getBoundingClientRect();
      const share = (x1 - x0) / box.width / NEAREST;
      room.left = Math.max(0, -box.left) * share;
      room.right = Math.max(0, box.right - document.documentElement.clientWidth) * share;
      placeWord();
      draw();
      setStage("ready");
      wake();
    };

    const frame = (time: number) => {
      raf = 0;
      if (disposed || swapping || !visible || document.hidden) return;
      const gap = last ? time - last : 0;
      slow = gap > SLOW_MS ? slow + 1 : 0;
      if (slow >= SLOW_FRAMES) return leave();
      const dt = last ? Math.min(0.1, gap / 1000) : 1 / 60;
      last = time;
      // Touch screens have no pointer to follow: a very slow drift instead.
      const drifting = !finePointer && time < driftEnd;
      if (finePointer || drifting) {
        const x = finePointer ? pointer.x : Math.sin(time / 3200) * 0.5;
        const y = finePointer ? pointer.y : Math.cos(time / 4100) * 0.3;
        goal.x = Math.min(room.right, Math.max(-room.left, x * 0.009));
        goal.y = y * 0.005;
      }
      goal.dusk = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * SUN_DOWN_AT)));
      const follow = 1 - Math.exp(-dt * 4.5); // the same feel at 60 and 120 Hz
      now.x += (goal.x - now.x) * follow;
      now.y += (goal.y - now.y) * follow;
      now.hx += (goal.hx - now.hx) * Math.min(1, follow * 1.8);
      now.hy += (goal.hy - now.hy) * Math.min(1, follow * 1.8);
      now.hand += (goal.hand - now.hand) * follow;
      now.dusk += (goal.dusk - now.dusk) * Math.min(1, follow * 2);
      draw();
      const settled = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) < 0.00004 && Math.abs(goal.dusk - now.dusk) < 0.0006 && Math.abs(goal.hx - now.hx) + Math.abs(goal.hy - now.hy) < 0.0005 && Math.abs(goal.hand - now.hand) < 0.004;
      if (!settled || drifting) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      driftEnd = performance.now() + DRIFT_MS;
      if (raf || disposed || swapping || !running || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      const box = canvas.getBoundingClientRect();
      goal.hx = (e.clientX - box.left) / box.width;
      goal.hy = (e.clientY - box.top) / box.height;
      if (goal.hand === 0) Object.assign(now, { hx: goal.hx, hy: goal.hy });
      goal.hand = 1;
      wake();
    };
    const onPhoto = () => {
      if (!running || disposed || !photo.naturalWidth) return;
      fillPhoto();
      resize();
    };
    const stop = (e?: Event) => {
      e?.preventDefault();
      disposed = true;
      photo.style.opacity = "";
      setStage("");
    };
    const leave = () => {
      disposed = true;
      photo.style.opacity = "";
      setStage("leaving");
    };
    const onReduce = () => {
      if (reduce.matches) stop();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    const ro = new ResizeObserver(() => running && !disposed && resize());

    const begin = async () => {
      const [, city, sky, dep] = await Promise.all([loaded(photo), loadImage(LAYERS.city), loadImage(LAYERS.sky), loadImage(LAYERS.dep)]);
      // The entrance (globals: .cover-word, .cover-box) runs on the elements below; take over when it is done.
      await Promise.all([...(photo.closest(".cover-box")?.getAnimations({ subtree: true }) ?? [])].map((a) => a.finished.catch(() => undefined)));
      await loaded(photo); // again: the window may have been turned meanwhile
      if (disposed) return;
      fillPhoto();
      fill(1, city);
      fill(2, sky);
      fill(3, dep);
      running = true;
      resize();
      io.observe(canvas);
      ro.observe(canvas);
    };

    // Let the page become usable first.
    const idleWindow = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const run = () => {
      if (!disposed) begin().catch(() => undefined); // the photo and the SVG word stay
    };
    if (idleWindow.requestIdleCallback) idleWindow.requestIdleCallback(run, { timeout: 1200 });
    else window.setTimeout(run, 300);

    canvas.addEventListener("webglcontextlost", stop);
    photo.addEventListener("load", onPhoto);
    reduce.addEventListener("change", onReduce);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);

    return () => {
      disposed = true;
      photo.style.opacity = "";
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", stop);
      photo.removeEventListener("load", onPhoto);
      reduce.removeEventListener("change", onReduce);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", wake);
      word.dispose();
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
    };
  }, [photoRef, wordRef]);

  return <canvas ref={canvasRef} aria-hidden="true" data-sunset-stage={stage} className="cover-stage" />;
}
