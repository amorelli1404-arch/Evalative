/**
 * components/dashboard/entrance/shaders.ts
 *
 * The entrance's GLSL. Every line of the house starts as a strand of light
 * flowing in from the right, and is carried to its place as `uBuild` rises.
 * There it goes out as the real surface (materials.ts) climbs past it.
 * Colors are linear (each channel squared) and add up; COMPOSITE brings the
 * sum back under white.
 */

import { RISE } from "./materials";

/** Where a point of a strand is: loose, then in the house. */
const STRAND = `
uniform mat4 uView, uProj;
uniform float uTime, uBuild, uGrow, uFanX, uWallX, uFanY;
layout(location=0) in vec3 aA;
layout(location=1) in vec3 aB;
layout(location=2) in vec3 aBulge;
layout(location=3) in vec4 aStyle;  // kind, order, brightness, width
layout(location=4) in vec4 aSeed;

float settled() {
  float start = aStyle.y * 0.62 + aSeed.w * 0.06;
  float m = clamp((uBuild - start) / 0.32, 0.0, 1.0);
  return m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
}
vec3 loose(float t) {
  float band = floor(aSeed.x * 7.0) / 6.0;
  float angle = (mix(aSeed.x, band, step(0.45, aSeed.y)) - 0.5) * 1.9 + (aSeed.z - 0.5) * 0.16;
  float reach = uFanX - uWallX + (aSeed.w - 0.5) * 2.0 - aSeed.z * aSeed.y * 3.5;
  float s = t * reach;
  // Bends late, so the strands leave as one stem and open like a horn.
  float bend = 1.0 - exp(-s * s / 26.0);
  float wave = smoothstep(0.0, 0.35, t);
  float freq = 0.35 + aSeed.y * 0.4;
  float y = s * angle * 0.62 * bend + sin(s * freq + aSeed.z * 6.283 - uTime * (0.35 + aSeed.w * 0.4)) * (0.16 + aSeed.y * 0.42) * wave + sin(t * 3.6 - 0.4 - uTime * 0.12) * 0.9 * wave - t * t * 1.6 * aSeed.z;
  float z = (aSeed.y - 0.5) * 9.0 * t + cos(s * freq * 0.8 + aSeed.x * 9.0 - uTime * 0.3) * 0.5 * wave;
  return vec3(uFanX - s, uFanY + y, z);
}
vec3 placed(float t) { return mix(aA, aB, t) + aBulge * sin(3.14159 * t); }
vec3 strandAt(float t, float m) {
  vec3 lift = vec3(sin(aSeed.x * 6.283) * 1.6, 1.0 + aSeed.y * 1.8, 2.0 * (aSeed.z - 0.2)) * sin(3.14159 * m);
  return mix(loose(t), placed(t), m) + lift;
}`;

export const STRAND_STEPS = 28;

export const LINE_VERTEX = `#version 300 es
precision highp float;
${STRAND}
${RISE}
uniform float uPixel;  // world height of one pixel at distance 1
uniform float uWidth;
out float vSide, vAlong;
out vec3 vColor;
const vec3 HOT = vec3(0.938, 0.813, 0.591), GOLD = vec3(0.80, 0.46, 0.125), DEEP = vec3(0.42, 0.17, 0.04), COOL = vec3(0.10, 0.21, 0.31);
void main() {
  float t = float(gl_VertexID >> 1) / float(${STRAND_STEPS});
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float m = settled(), e = 0.01;
  vec3 world = strandAt(t, m);
  vec3 p = (uView * vec4(world, 1.0)).xyz;
  vec3 along = (uView * vec4(strandAt(t + e, m), 1.0)).xyz - (uView * vec4(strandAt(t - e, m), 1.0)).xyz;
  vec3 across = cross(along, p);
  across = length(across) > 1e-6 ? normalize(across) : vec3(0.0);
  float depth = max(-p.z, 0.05);
  // Drawn wider than it looks: the soft edge falls inside. Near lines grow a little, far ones thin out and dim.
  float wanted = mix(1.5 + aSeed.y * 1.4, aStyle.w, m) * uWidth * clamp(14.0 / depth, 0.55, 3.0);
  float drawn = max(wanted, 1.5);
  p += across * side * drawn * 2.0 * uPixel * depth;
  gl_Position = uProj * vec4(p, 1.0);

  bool isGround = aStyle.x == 1.0;
  vec3 free = mix(mix(DEEP, GOLD, smoothstep(0.0, 0.6, t)), HOT, smoothstep(0.55, 1.0, t) * aSeed.x);
  float freeLight = (0.035 + 0.5 * pow(aSeed.z, 4.0)) * mix(0.3, 1.0, smoothstep(0.0, 0.5, t));
  vec3 home = isGround ? COOL : mix(GOLD, HOT, clamp(aStyle.z - 0.35, 0.0, 1.0));
  float fromPulse = (fract(aSeed.x + uTime * 0.05 * (0.6 + aSeed.y)) * 1.6 - 0.3 - t) * 9.0;
  float pulse = exp(-fromPulse * fromPulse);
  float homeLight = aStyle.z * (0.8 + pulse * 0.9);
  if (isGround) homeLight *= smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(0.7, 1.0, t));
  float left = isGround ? 1.0 - smoothstep(0.0, 0.5, uReal) : smoothstep(-0.25, 0.15, world.y - edgeHeight());
  float grown = 1.0 - smoothstep(uGrow * 1.06 - 0.06, uGrow * 1.06, t);
  float near = smoothstep(0.25, 1.4, depth);
  vColor = mix(free * freeLight, home * homeLight, m) * (wanted / drawn) * mix(grown, 1.0, m) * near * mix(1.0, left, m);
  vSide = side;
  vAlong = t;
}`;

export const LINE_FRAGMENT = `#version 300 es
precision highp float;
in float vSide, vAlong;
in vec3 vColor;
out vec4 color;
void main() {
  float d = vSide * vSide;
  float ends = smoothstep(0.0, 0.004, vAlong) * (1.0 - smoothstep(0.996, 1.0, vAlong));
  color = vec4(vColor * (exp(-d * 5.0) * 0.55 + exp(-d * 26.0) * 0.9) * mix(0.6, 1.0, ends), 1.0);
}`;

/** The strands' own endings, as beads of light. They go out as the strands find their places. */
export const BEAD_VERTEX = `#version 300 es
precision highp float;
${STRAND}
uniform float uScale;
out vec3 vColor;
void main() {
  float m = settled();
  vec4 p = uView * vec4(strandAt(1.0, m), 1.0);
  gl_Position = uProj * p;
  float depth = max(-p.z, 0.5);
  bool isDisc = aSeed.w > 0.955;
  gl_PointSize = min((isDisc ? 46.0 : 3.5 + aSeed.y * aSeed.y * 9.0) * uScale * 17.0 / depth, 120.0);
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.8 + aSeed.z) + aSeed.x * 30.0);
  vColor = vec3(0.90, 0.68, 0.32) * (isDisc ? 0.05 : 0.3 + aSeed.z * 0.9) * twinkle * smoothstep(0.8, 1.0, uGrow) * (1.0 - smoothstep(0.35, 0.95, m));
}`;

export const BEAD_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  color = vec4(vColor * (1.0 - smoothstep(0.35, 1.0, r)), 1.0);
}`;

export const SCREEN_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;

export const BLUR_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uKnee;  // only what is brighter than this spills over
in vec2 vUv;
out vec4 color;
void main() {
  vec3 sum = texture(uImage, vUv).rgb * 0.227027;
  sum += (texture(uImage, vUv + uStep).rgb + texture(uImage, vUv - uStep).rgb) * 0.1945946;
  sum += (texture(uImage, vUv + uStep * 2.0).rgb + texture(uImage, vUv - uStep * 2.0).rgb) * 0.1216216;
  sum += (texture(uImage, vUv + uStep * 3.0).rgb + texture(uImage, vUv - uStep * 3.0).rgb) * 0.054054;
  sum += (texture(uImage, vUv + uStep * 4.0).rgb + texture(uImage, vUv - uStep * 4.0).rgb) * 0.016216;
  color = vec4(max(sum - uKnee, 0.0), 1.0);
}`;

export const COMPOSITE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uSharp, uNear, uFar;
uniform vec3 uStage;
uniform float uContrast;
uniform vec4 uCalm;  // where the words are: from here, to there, how dark, and whether that is up instead of across
in vec2 vUv;
out vec4 color;
void main() {
  vec3 light = texture(uSharp, vUv).rgb + texture(uNear, vUv).rgb * 0.30 + texture(uFar, vUv).rgb * 0.38;
  float at = mix(vUv.x, vUv.y, uCalm.w);
  light *= 1.0 - uCalm.z * (1.0 - smoothstep(uCalm.x, uCalm.y, at));
  vec3 tone = 1.0 - exp(-light * 0.95);
  vec3 shown = sqrt(uStage * (1.0 - tone) + tone);
  // A photograph's deeper shadows and brighter lights.
  shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), uContrast);
  // A grain too fine to see, so slow gradients do not band.
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  color = vec4(shown + grain / 255.0, 1.0);
}`;
