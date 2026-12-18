"use client";

import { useEffect, useRef, useState } from "react";

/**
 * components/marketing/DepthStage.tsx
 *
 * WebGL "depth parallax" layer for a single photo: a depth map (white =
 * near) shifts each pixel by its distance, so the photo reads as a 3D
 * scene when the pointer moves, the page scrolls, or (on touch screens)
 * during a slow idle drift.
 *
 * It never owns the first paint. The caller renders the photo as a normal
 * <Image priority> poster underneath (that is the LCP element); this canvas
 * fades in on top only once both textures have loaded and the first frame
 * is drawn. Anything that goes wrong (no WebGL, Save-Data, reduced motion,
 * lost context, failed texture) simply leaves the poster in place.
 */

const VERT = `
attribute vec2 p;
varying vec2 v;
void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;
uniform sampler2D img;
uniform sampler2D dep;
uniform vec2 cover;   // uv scale for object-fit: cover
uniform vec2 shift;   // parallax offset, uv units at depth 1
uniform float zoom;   // scroll dolly
uniform float dim;    // 0..1 darkening as the hero scrolls away
varying vec2 v;
void main(){
  vec2 uv = (v - 0.5) * cover / zoom + 0.5;
  uv.y = 1.0 - uv.y;
  float d = texture2D(dep, uv).r;
  vec2 o = shift * (d - 0.35);
  vec3 c = texture2D(img, clamp(uv + o, 0.001, 0.999)).rgb;
  gl_FragColor = vec4(c * (1.0 - dim), 1.0);
}
`;

interface DepthStageProps {
  /** Photo URL; `srcLarge` is used when the canvas is wider than ~1600 device px. */
  src: string;
  srcLarge?: string;
  depth: string;
  /** Intrinsic photo aspect ratio (width / height). */
  aspect: number;
  /** Max parallax shift as a fraction of the frame. */
  strength?: number;
  className?: string;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new window.Image();
    im.decoding = "async";
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`image failed: ${url}`));
    im.src = url;
  });
}

export default function DepthStage({ src, srcLarge, depth, aspect, strength = 0.018, className = "" }: DepthStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (reduce.matches || conn?.saveData) return;

    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) return;

    let disposed = false;
    let raf = 0;
    let visible = true;
    let last = 0;
    const finePointer = window.matchMedia("(pointer: fine)").matches;

    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = {
      img: gl.getUniformLocation(prog, "img"),
      dep: gl.getUniformLocation(prog, "dep"),
      cover: gl.getUniformLocation(prog, "cover"),
      shift: gl.getUniformLocation(prog, "shift"),
      zoom: gl.getUniformLocation(prog, "zoom"),
      dim: gl.getUniformLocation(prog, "dim"),
    };

    const texture = (unit: number, im: HTMLImageElement) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    };

    // State: target values written by input, eased values used for drawing.
    const target = { x: 0, y: 0 };
    const eased = { x: 0, y: 0, scroll: 0 };
    let width = 0;
    let height = 0;
    let heroHeight = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = Math.max(1, Math.round(rect.width * dpr));
      height = Math.max(1, Math.round(rect.height * dpr));
      heroHeight = Math.max(1, rect.height);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      // object-fit: cover, slightly overscanned so parallax never shows an edge.
      const frame = width / height;
      const over = 1 + strength * 3;
      const cx = frame > aspect ? 1 : frame / aspect;
      const cy = frame > aspect ? aspect / frame : 1;
      gl.uniform2f(u.cover, cx / over, cy / over);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const frame = (now: number) => {
      raf = 0;
      if (disposed || !visible || document.hidden) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      // Frame-rate independent easing (same feel at 60 Hz and 120 Hz).
      const k = 1 - Math.exp(-dt * 4.5);
      const t = now / 1000;
      const idleX = finePointer ? 0 : Math.sin(t * 0.35) * 0.55;
      const idleY = finePointer ? 0 : Math.cos(t * 0.27) * 0.3;
      eased.x += (target.x + idleX - eased.x) * k;
      eased.y += (target.y + idleY - eased.y) * k;
      const scroll = Math.min(1, Math.max(0, window.scrollY / heroHeight));
      eased.scroll += (scroll - eased.scroll) * Math.min(1, k * 2);

      gl.uniform2f(u.shift, -eased.x * strength, eased.y * strength * 0.6 + eased.scroll * strength * 1.4);
      gl.uniform1f(u.zoom, 1 + eased.scroll * 0.06);
      gl.uniform1f(u.dim, eased.scroll * 0.35);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && !disposed && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    const ro = new ResizeObserver(resize);
    const onVisibility = () => start();
    const onLost = (e: Event) => {
      e.preventDefault();
      disposed = true;
      setReady(false);
    };

    // Wait until the browser is idle so the poster and page hydrate first.
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const idle = (cb: () => void) => (ric ? ric.call(window, cb, { timeout: 1200 }) : window.setTimeout(cb, 300));

    idle(() => {
      if (disposed) return;
      const big = srcLarge && canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 1.75) > 1600;
      Promise.all([loadImage(big ? srcLarge! : src), loadImage(depth)])
        .then(([im, dm]) => {
          if (disposed) return;
          texture(0, im);
          texture(1, dm);
          gl.uniform1i(u.img, 0);
          gl.uniform1i(u.dep, 1);
          resize();
          gl.uniform2f(u.shift, 0, 0);
          gl.uniform1f(u.zoom, 1);
          gl.uniform1f(u.dim, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          setReady(true);
          io.observe(canvas);
          ro.observe(canvas);
          window.addEventListener("pointermove", onPointer, { passive: true });
          document.addEventListener("visibilitychange", onVisibility);
          start();
        })
        .catch(() => {
          /* poster stays */
        });
    });

    canvas.addEventListener("webglcontextlost", onLost);
    const onReduce = () => {
      if (reduce.matches) {
        disposed = true;
        setReady(false);
      }
    };
    reduce.addEventListener?.("change", onReduce);

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      reduce.removeEventListener?.("change", onReduce);
    };
  }, [src, srcLarge, depth, aspect, strength]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ opacity: ready ? 1 : 0, transition: "opacity 900ms cubic-bezier(.23,1,.32,1)" }}
    />
  );
}
