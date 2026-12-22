/**
 * components/dashboard/entrance/materials.ts
 *
 * What the finished house looks like: the hour after sunset, with the lamps
 * on. Surfaces (lib/entrance/solid.ts) are painted by material from their own
 * measurements in meters, so boards, shingles and stones are life size. Colors
 * are linear, as in shaders.ts.
 */

import { HALL } from "../../../lib/entrance/house";
import { PATH_LIGHTS } from "../../../lib/entrance/solid";
import { LAWN_PICTURE } from "./textures";

const number = (value: number) => value.toFixed(3);

/** The materials rise up the house from the ground. */
export const RISE = `
uniform float uReal;
float edgeHeight() { return uReal * 13.8 - 0.9; }`;

const SKY = `
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.0);
  float west = pow(clamp(dot(normalize(d.xz + vec2(1e-5)), vec2(0.35, -0.937)) * 0.5 + 0.5, 0.0, 1.0), 2.5);
  vec3 c = mix(vec3(0.255, 0.112, 0.058), vec3(0.090, 0.062, 0.080), smoothstep(0.0, 0.13, h));
  c = mix(c, vec3(0.017, 0.026, 0.055), smoothstep(0.07, 0.36, h));
  c = mix(c, vec3(0.005, 0.009, 0.023), smoothstep(0.3, 0.85, h));
  return c * mix(0.35, 1.1, west);
}`;

/** Read by fragment shaders only: some drivers give up when a vertex shader compares depths. */
const SHADOW = `
uniform mat4 uSun;
uniform highp sampler2DShadow uShadow;
float lit(vec3 p) {
  vec3 s = (uSun * vec4(p, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
  float sum = 0.0;
  // Turned a little differently at every pixel, so soft edges do not show as steps.
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0), a = float(i) * 2.39996 + turn;
    sum += textureLod(uShadow, vec3(s.xy + vec2(cos(a), sin(a)) * r * 0.0042, s.z - 0.0019), 0.0);
  }
  return sum / 12.0;
}`;

const LIGHT = `
uniform float uPanes, uLight;
const vec3 SUN = vec3(-0.545, 0.445, 0.711);
const vec3 WARM = vec3(1.0, 0.54, 0.215);

vec3 lamp(vec3 p, vec3 n, vec3 at, float power, float size) {
  vec3 d = at - p;
  float r2 = dot(d, d);
  return WARM * power * max(dot(n, d) / sqrt(r2 + 1e-4) * 0.85 + 0.15, 0.0) / (r2 + size);
}
/** Every lamp outdoors. The porch roof keeps its lanterns off the wall above. */
vec3 lamps(vec3 p, vec3 n) {
  float under = 1.0 - smoothstep(2.95, 3.1, p.y);
  vec3 sum = (lamp(p, n, vec3(-1.02, 2.1, 3.34), 0.6, 0.05) + lamp(p, n, vec3(1.02, 2.1, 3.34), 0.6, 0.05) + lamp(p, n, vec3(-3.2, 2.5, 4.0), 0.35, 0.4)) * under;
  const vec3 PATH[4] = vec3[4](${PATH_LIGHTS.map((at) => `vec3(${at.map(number).join(", ")})`).join(", ")});
  for (int i = 0; i < 4; i++) sum += lamp(p, n, PATH[i], 0.055, 0.03);
  // Light falling out of the big front window onto the garden.
  vec3 d = vec3(3.4, 1.9, 4.1) - p;
  float r2 = dot(d, d);
  sum += WARM * 1.5 * max(-d.z, 0.0) / sqrt(r2) * max(dot(n, d) / sqrt(r2) * 0.8 + 0.2, 0.0) / (r2 + 1.2) * step(4.24, p.z);
  return sum * uPanes;
}
vec3 skyLight(vec3 n) { return mix(vec3(0.020, 0.019, 0.017), vec3(0.056, 0.068, 0.104), n.y * 0.5 + 0.5) + vec3(0.030, 0.022, 0.020) * max(n.z, 0.0); }
const vec3 SUNLIGHT = vec3(0.50, 0.435, 0.40);`;

export const SOLID_VERTEX = `#version 300 es
precision highp float;
uniform mat4 uView, uProj;
uniform float uDoor;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUv;
layout(location=3) in float aMaterial;
layout(location=4) in float aSwings;
layout(location=5) in vec3 aPane;
invariant gl_Position;
out vec3 vWorld, vNormal, vPane;
out vec2 vUv;
flat out int vMaterial;
const vec2 HINGE = vec2(-0.62, 3.0);
void main() {
  vec3 p = aPosition, n = aNormal;
  if (aSwings > 0.5) {
    float a = uDoor * 1.72, c = cos(a), s = sin(a);
    vec2 d = p.xz - HINGE;
    p = vec3(HINGE.x + d.x * c + d.y * s, p.y, HINGE.y - d.x * s + d.y * c);
    n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
  }
  vWorld = p; vNormal = n; vUv = aUv; vPane = aPane; vMaterial = int(aMaterial + 0.5);
  gl_Position = uProj * uView * vec4(p, 1.0);
}`;

/** Depth alone, for the shadows and to find the nearest surface before any is painted. */
export const DEPTH_FRAGMENT = `#version 300 es
precision highp float;
${RISE}
in vec3 vWorld;
void main() { if (vWorld.y > edgeHeight()) discard; }`;

export const SOLID_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform vec3 uEye;
uniform sampler2D uNoise;
uniform sampler2DArray uPictures;
in vec3 vWorld, vNormal, vPane;
in vec2 vUv;
flat in int vMaterial;
out vec4 color;
${RISE}
${SKY}
${LIGHT}
${SHADOW}
/** From one, at or below the low end, down to nothing at the high end. */
float falling(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

/** How much of this pixel a joint of the given width covers, joints lying one apart. */
float joint(float x, float width, float blur) {
  float d = abs(fract(x + 0.5) - 0.5);
  float w = max(width, blur * 0.7);
  return (1.0 - smoothstep(w * 0.5, w, d)) * min(1.0, width / w);
}
/** Rows of blocks, every other row shifted: a number for each block, and its joints. */
vec2 blocks(vec2 uv, vec2 size, float shift, float width) {
  vec2 cell = uv / size, blur = fwidth(uv) / size;
  float row = floor(cell.y);
  cell.x += row * shift + hash(vec2(row, 7.0)) * 0.2;
  float gap = max(joint(cell.x, width / size.x, blur.x), joint(cell.y, width / size.y, blur.y));
  return vec2(mix(hash(vec2(floor(cell.x), row)), 0.5, smoothstep(0.3, 1.2, max(blur.x, blur.y))), gap);
}
vec3 bumped(vec3 n, vec2 at, float strength) {
  vec3 side = normalize(cross(abs(n.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), n));
  vec2 slope = texture(uNoise, at).rg - 0.5;
  return normalize(n + (side * slope.x + cross(n, side) * slope.y) * strength);
}

/** A room behind the glass, found by following the eye's line into a box. */
vec3 room(vec3 eye, vec3 n) {
  vec3 across = cross(vec3(0.0, 1.0, 0.0), n);
  vec3 ray = vec3(dot(eye, across), eye.y, -dot(eye, n));
  ray += vec3(equal(ray, vec3(0.0))) * 1e-4;
  float seed = vPane.z;
  vec3 low = vec3(-0.8 - seed, -0.75, 0.0), high = vec3(vPane.x + 1.4 - seed, vPane.y + 0.55, 3.0);
  vec3 from = vec3(vUv, 0.0);
  vec3 reach = (mix(low, high, step(0.0, ray)) - from) / ray;
  float t = min(reach.x, min(reach.y, reach.z));
  vec3 hit = from + ray * t;
  vec3 bulb = vec3(mix(low.x, high.x, 0.3 + seed * 0.4), 0.72, 2.45);
  vec3 wall = mix(vec3(0.58, 0.46, 0.33), vec3(0.46, 0.43, 0.38), step(0.5, fract(seed * 7.0)));
  if (reach.y <= t) wall = ray.y > 0.0 ? vec3(0.62, 0.55, 0.45) : vec3(0.20, 0.11, 0.055);
  else if (reach.z <= t) {
    vec2 frame = abs(hit.xy - vec2(mix(low.x, high.x, 0.68), 0.95)) - vec2(0.34, 0.25);
    float outside = max(frame.x, frame.y);
    wall = mix(wall, vec3(0.05, 0.035, 0.025), 1.0 - smoothstep(0.0, 0.02, outside));
    wall = mix(wall, mix(vec3(0.42, 0.36, 0.27), vec3(0.16, 0.2, 0.19), textureLod(uNoise, hit.xy * 0.4, 0.0).r), 1.0 - smoothstep(-0.05, -0.03, outside));
    // A low cabinet along the wall.
    wall = mix(wall, vec3(0.10, 0.055, 0.03), 1.0 - smoothstep(-0.02, 0.0, hit.y - 0.12));
  }
  vec3 away = bulb - hit;
  vec3 c = wall * (vec3(1.0, 0.62, 0.30) * 1.05 / (dot(away, away) + 0.55) + vec3(0.20, 0.115, 0.05));
  // The lamp itself: a shade in front of the far wall.
  vec2 shade = (from.xy + ray.xy * (bulb.z / ray.z)) - bulb.xy;
  float inShade = (1.0 - smoothstep(0.15 - shade.y * 0.22, 0.17 - shade.y * 0.22, abs(shade.x))) * (1.0 - smoothstep(0.14, 0.16, abs(shade.y)));
  if (t * ray.z > bulb.z - 0.01) c = mix(c, vec3(1.5, 0.95, 0.46), inShade);
  // Curtains, just inside the glass.
  vec2 cloth = from.xy + ray.xy * (0.14 / max(ray.z, 0.05));
  float reachIn = vPane.x * 0.17 + 0.03 * sin(cloth.y * 2.0 + seed * 9.0);
  float drawn = max(1.0 - smoothstep(reachIn, reachIn + 0.015, cloth.x), smoothstep(vPane.x - reachIn - 0.015, vPane.x - reachIn, cloth.x));
  float fold = 0.62 + 0.38 * sin(cloth.x * 62.0 + sin(cloth.y * 1.7) * 0.8);
  c = mix(c, vec3(0.70, 0.46, 0.255) * fold * (0.55 + 0.25 * cloth.y / vPane.y), drawn * 0.94);
  return c * mix(1.35, 2.0, fract(seed * 5.3));
}

/** How open a point outdoors is to the sky. */
float openness(vec3 p, vec3 n) {
  float open = 1.0 - 0.42 * exp(-max(p.y, 0.0) * 2.2) * (1.0 - abs(n.y));
  bool isWing = p.x > 1.55 && p.x < 5.25;
  float front = isWing ? 4.2 : 3.0;
  if (abs(n.y) < 0.5 && p.y < 5.9) open *= 1.0 - 0.6 * exp(-(5.8 - p.y) * 2.6);
  float deep = falling(3.6, 5.25, p.z) * step(2.99, p.z) * falling(3.0, 3.25, p.y) * smoothstep(-5.9, -5.3, p.x) * step(p.x, 1.62);
  open *= 1.0 - 0.62 * deep;
  if (p.z > 2.95 && p.z < 4.25 && p.y > 3.2) open *= 1.0 - 0.45 * exp(-abs(p.x - 1.6) * 2.2);
  if (n.y > 0.7 && p.y < 0.1) {
    vec2 gap = max(vec2(max(-5.7 - p.x, p.x - 5.2), max(p.z - (p.x < 1.6 ? 5.2 : front), -4.0 - p.z)), 0.0);
    open *= 1.0 - 0.6 * exp(-length(gap) * 1.7);
  }
  return open;
}

/** Hills under a pale sky. */
vec3 painting(vec2 at) {
  float up = at.y - 1.7;
  vec3 c = mix(vec3(0.60, 0.46, 0.32), vec3(0.32, 0.38, 0.40), smoothstep(0.25, 0.6, up));
  c = mix(c, vec3(0.20, 0.25, 0.26), step(up, 0.22 + 0.22 * texture(uNoise, vec2(at.x * 0.5, 0.2)).r));
  c = mix(c, vec3(0.10, 0.14, 0.11), step(up, 0.08 + 0.2 * texture(uNoise, vec2(at.x * 0.6, 0.6)).g));
  return c * (0.85 + 0.3 * texture(uNoise, at * 3.0).b);
}

struct Surface { vec3 albedo; vec3 normal; float gloss; };

Surface paint(vec3 p, vec3 n) {
  vec4 broad = texture(uNoise, vUv * 0.23), fine = texture(uNoise, vUv * 1.9);
  Surface s = Surface(vec3(0.70, 0.69, 0.655) * (0.94 + 0.1 * broad.r), n, 0.0);
  if (vMaterial == 0) {
    float board = vUv.y / 0.17, blur = fwidth(board), f = fract(board);
    float fade = 1.0 - smoothstep(0.25, 0.9, blur);
    float lap = joint(board, 0.075, blur) * fade;
    float grain = texture(uNoise, vUv * vec2(0.7, 9.0)).g;
    s.albedo = vec3(0.60, 0.605, 0.585) * (0.90 + 0.12 * broad.g) * (0.95 + 0.09 * grain) * (1.0 + (hash(vec2(floor(board), 3.0)) - 0.5) * 0.07 * fade) * mix(1.0, 0.36, lap) * mix(0.9, 1.0, fade);
    s.normal = normalize(n + vec3(0.0, 0.16 * (0.5 - f) * fade, 0.0));
  } else if (vMaterial == 1) {
    if (n.y < -0.5) s.albedo *= 1.0 - 0.5 * joint(vUv.y / 0.1, 0.08, fwidth(vUv.y) / 0.1);
  } else if (vMaterial == 2) {
    vec2 tab = blocks(vUv, vec2(0.30, 0.16), 0.5, 0.011);
    float f = fract(vUv.y / 0.16);
    vec3 tone = mix(vec3(0.052, 0.054, 0.062), vec3(0.128, 0.120, 0.118), tab.x * 0.75 + broad.b * 0.35);
    s.albedo = tone * (0.72 + 0.5 * fine.a) * mix(1.0, 0.25, tab.y) * mix(1.12, 0.82, f);
    s.normal = bumped(n, vUv * 2.6, 0.55);
  } else if (vMaterial == 3) {
    vec2 stone = blocks(vUv + (broad.rg - 0.5) * 0.06, vec2(0.42, 0.17), 0.43, 0.017);
    s.albedo = mix(vec3(0.13, 0.125, 0.12), vec3(0.34, 0.30, 0.25), stone.x) * (0.6 + 0.8 * fine.r) * mix(1.0, 0.4, stone.y);
    s.normal = bumped(n, vUv * 1.3 + stone.x * 3.0, 0.8);
  } else if (vMaterial == 4) {
    vec2 brick = blocks(vUv, vec2(0.215, 0.075), 0.5, 0.012);
    s.albedo = mix(mix(vec3(0.17, 0.062, 0.042), vec3(0.30, 0.125, 0.078), brick.x) * (0.65 + 0.7 * fine.g), vec3(0.27, 0.25, 0.225), brick.y);
    s.normal = bumped(n, vUv * 3.0, 0.4);
  } else if (vMaterial == 5) {
    float grain = texture(uNoise, vUv * vec2(3.1, 0.22)).r * 0.65 + texture(uNoise, vUv * vec2(11.0, 0.5)).g * 0.35;
    s.albedo = mix(vec3(0.085, 0.030, 0.012), vec3(0.33, 0.145, 0.056), smoothstep(0.22, 0.8, grain));
    s.gloss = 0.5;
    if (vPane.x > 0.5) {
      // The grooves round the door's panels.
      vec2 halfSize = vec2(0.18, vUv.y < 1.55 ? 0.375 : 0.425);
      vec2 q = abs(vec2(abs(vUv.x) - 0.26, vUv.y - (vUv.y < 1.55 ? 1.075 : 2.075))) - halfSize;
      float rim = max(q.x, q.y);
      s.albedo *= 1.0 - 0.72 * exp(-pow(abs(rim) * 60.0, 1.4)) - 0.35 * exp(-pow(abs(rim + 0.06) * 110.0, 1.4));
      s.albedo *= 1.0 - 0.25 * falling(-0.012, -0.005, rim) * smoothstep(-0.062, -0.055, rim);
    }
  } else if (vMaterial == 6) {
    s.albedo = vec3(0.62, 0.40, 0.15);
    s.gloss = 1.0;
  } else if (vMaterial == 7) {
    float board = vUv.y / 0.14;
    float grain = texture(uNoise, vec2(vUv.x * 0.3, vUv.y * 5.0) + hash(vec2(floor(board), 1.0))).r;
    s.albedo = mix(vec3(0.15, 0.105, 0.075), vec3(0.30, 0.225, 0.165), grain) * mix(1.0, 0.2, joint(board, 0.05, fwidth(board)));
    s.gloss = 0.25;
  } else if (vMaterial == 10) {
    float slat = vUv.y / 0.062, blur = fwidth(slat);
    s.albedo = vec3(0.028, 0.040, 0.052) * mix(1.0, 0.45 + 1.1 * fract(slat), 1.0 - smoothstep(0.3, 1.0, blur));
    s.gloss = 0.2;
  } else if (vMaterial == 11) {
    s.albedo = p.y < 1.33 ? vec3(0.70, 0.67, 0.61) : vec3(0.50, 0.435, 0.335) * (0.95 + 0.1 * fine.r);
  } else if (vMaterial == 12) {
    vec2 plank = blocks(vUv.yx, vec2(1.35, 0.115), 0.37, 0.004);
    float grain = texture(uNoise, vec2(vUv.x * 6.0, vUv.y * 0.35) + plank.x * 5.0).r;
    s.albedo = mix(vec3(0.115, 0.050, 0.022), vec3(0.30, 0.155, 0.075), grain * 0.7 + plank.x * 0.4) * mix(1.0, 0.35, plank.y);
    s.gloss = 0.8;
  } else if (vMaterial == 13) {
    s.albedo = vec3(0.74, 0.71, 0.65);
  } else if (vMaterial == 15) {
    vec2 turned = mat2(0.8, -0.6, 0.6, 0.8) * p.xz;
    float blades = texture(uPictures, vec3(p.xz * 0.9, ${number(LAWN_PICTURE)})).r * 0.6 + texture(uPictures, vec3(turned * 0.37, ${number(LAWN_PICTURE)})).r * 0.4;
    vec4 patches = texture(uNoise, p.xz * 0.021);
    float mown = 0.93 + 0.07 * smoothstep(-0.25, 0.25, sin(p.x * 2.6 + p.z * 0.5));
    s.albedo = mix(vec3(0.030, 0.062, 0.017), vec3(0.082, 0.112, 0.030), patches.r * 0.7 + broad.b * 0.3) * (0.5 + 1.1 * blades * blades) * mown * 1.35;
    s.normal = bumped(n, p.xz * 0.5, 0.5);
  } else if (vMaterial == 16) {
    vec2 slab = blocks(vUv, vec2(0.8, 0.55), 0.37, 0.016);
    s.albedo = mix(vec3(0.115, 0.125, 0.14), vec3(0.235, 0.225, 0.215), slab.x) * (0.7 + 0.6 * fine.b) * (0.8 + 0.4 * broad.r) * mix(1.0, 0.35, slab.y);
    s.normal = bumped(n, vUv * 1.1, 0.22);
    s.gloss = 0.3;
  } else if (vMaterial == 17) {
    s.albedo = vec3(0.022, 0.021, 0.021);
    s.gloss = 0.5;
  } else if (vMaterial == 18) {
    vec2 q = abs(vec2(vUv.x / 0.52, fract(vUv.y * 0.95) * 2.0 - 1.0));
    float border = step(0.8, q.x) - step(0.9, q.x);
    float motif = falling(0.0, 0.03, abs(q.x * 1.2 + q.y - 0.8) - 0.05);
    s.albedo = mix(vec3(0.045, 0.075, 0.105), vec3(0.42, 0.31, 0.19), max(border, motif * step(q.x, 0.78))) * (0.75 + 0.5 * fine.g);
  } else if (vMaterial == 19) {
    s.albedo = painting(p.zy + vec2(p.x, 0.0));
  }
  return s;
}

vec3 outdoors(vec3 p, Surface s, vec3 geometric, vec3 view) {
  float open = openness(p, geometric);
  float sun = max(dot(s.normal, SUN), 0.0);
  if (dot(geometric, SUN) <= 0.0) sun = 0.0;
  if (sun > 0.0) sun *= lit(p + geometric * 0.075);
  vec3 c = s.albedo * (skyLight(s.normal) * open + SUNLIGHT * sun + lamps(p, s.normal));
  if (s.gloss > 0.0) {
    float edge = 0.04 + 0.96 * pow(1.0 - clamp(dot(s.normal, view), 0.0, 1.0), 5.0);
    vec3 tint = vMaterial == 6 ? s.albedo * 5.0 : vec3(1.0);
    vec3 mirror = reflect(-view, s.normal);
    c += skyAt(mirror) * edge * s.gloss * open * 0.6 * tint;
    for (int i = 0; i < 2; i++) {
      vec3 toLamp = normalize(vec3(i == 0 ? -1.02 : 1.02, 2.1, 3.3) - p);
      c += WARM * tint * pow(max(dot(mirror, toLamp), 0.0), 60.0) * s.gloss * 0.45 * uPanes * step(p.y, 3.0);
    }
  }
  return c;
}

vec3 indoors(vec3 p, Surface s, vec3 view) {
  const vec3 GLOW = vec3(1.0, 0.76, 0.47);
  vec3 toEnd = vec3(0.0, 1.65, ${number(HALL.end)}) - p;
  float r2 = dot(toEnd, toEnd);
  vec3 light = GLOW * uLight * 2.3 * max(dot(s.normal, toEnd) / sqrt(r2) * 0.8 + 0.2, 0.0) / (r2 + 1.4);
  for (int i = 0; i < 2; i++) light += lamp(p, s.normal, vec3(0.0, 2.72, i == 0 ? 1.5 : -1.4), 0.42, 0.3) * uPanes;
  float corner = min(min(1.5 - abs(p.x), 0.4), min(p.y - 0.45, 3.1 - p.y)) ;
  float open = 0.62 + 0.38 * smoothstep(-0.02, 0.4, corner);
  vec3 c = s.albedo * (light + vec3(0.085, 0.062, 0.042) * uPanes) * open;
  if (s.gloss > 0.0) {
    vec3 mirror = reflect(-view, s.normal);
    float t = (${number(HALL.end)} - p.z) / min(mirror.z, -1e-3);
    vec3 hit = p + mirror * t;
    float seen = falling(0.6, 1.35, abs(hit.x)) * falling(2.2, 3.0, hit.y) * step(0.0, t);
    c += GLOW * uLight * seen * s.gloss * (0.06 + 0.75 * pow(1.0 - clamp(dot(s.normal, view), 0.0, 1.0), 4.0));
  }
  return c;
}

void main() {
  vec3 p = vWorld, n = normalize(vNormal);
  vec3 view = normalize(uEye - p);
  vec3 c;
  if (vMaterial == 8) {
    float edge = 0.045 + 0.955 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 5.0);
    c = room(-view, n) * mix(0.10, 1.0, uPanes) * (1.0 - edge) + skyAt(reflect(-view, bumped(n, vUv * 0.12, 0.05))) * edge * 0.9;
  } else if (vMaterial == 9) {
    c = vec3(2.6, 1.55, 0.66) * uPanes + 0.03;
  } else if (vMaterial == 14) {
    float d = length((p.xy - vec2(0.0, 1.6)) * vec2(0.8, 0.62));
    c = (vec3(1.0, 0.85, 0.60) * exp(-d * d * 1.6) * 1.9 + vec3(0.95, 0.58, 0.27) * 0.5) * uLight;
  } else {
    Surface s = paint(p, n);
    bool isIn = abs(p.x) < 1.53 && p.y > 0.44 && p.y < 3.12 && p.z < 2.97 && p.z > -4.2;
    float inside = isIn ? falling(2.6, 2.97, p.z) : 0.0;
    c = vec3(0.0);
    if (inside < 1.0) c += outdoors(p, s, n, view) * (1.0 - inside);
    if (inside > 0.0) c += indoors(p, s, view) * inside;
  }
  float far = length(p.xz - vec2(0.0, 2.0));
  if (vMaterial == 15 || vMaterial == 16) {
    c = mix(c, vec3(0.010, 0.012, 0.014), smoothstep(16.0, 62.0, far));
    c *= 1.0 - smoothstep(uReal * 95.0 - 14.0, uReal * 95.0, far);
  } else if (uReal < 1.0) {
    c += vec3(1.0, 0.62, 0.22) * exp(-(edgeHeight() - p.y) * 7.0) * 1.1;
  }
  color = vec4(c, 1.0);
}`;

export const PLANT_VERTEX = `#version 300 es
precision highp float;
uniform mat4 uView, uProj;
uniform vec3 uEye;
uniform float uTime;
layout(location=0) in vec3 aRoot;
layout(location=1) in vec3 aStem;
layout(location=2) in vec3 aFacing;
layout(location=3) in vec3 aCard;  // half width, picture, tint
out vec3 vUv;
out vec3 vLight, vSunlight;
flat out vec3 vMiddle;
${RISE}
${LIGHT}
void main() {
  vec2 at = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, float(gl_VertexID >> 1));
  float shown = smoothstep(0.0, 1.6, edgeHeight() - aRoot.y);
  vec3 p = aRoot + aStem * at.y * shown;
  p.xz += vec2(sin(uTime * 1.1 + aRoot.x * 0.7 + aRoot.z), cos(uTime * 0.9 + aRoot.z * 0.8)) * at.y * length(aStem) * 0.035;
  p += normalize(cross(aStem, uEye - aRoot) + vec3(1e-5)) * at.x * aCard.x * shown;
  vec3 n = normalize(aFacing);
  vec3 warm = lamps(p, n) + lamps(p, vec3(0.0, 1.0, 0.0)) * 0.3;
  float sun = max(dot(n, SUN) * 0.75 + 0.25, 0.0);
  vMiddle = aRoot + aStem * 0.5 + SUN * 0.2;
  bool isFir = aCard.y == 1.0, isGrass = aCard.y == 2.0;
  vec3 dark = isFir ? vec3(0.012, 0.025, 0.014) : isGrass ? vec3(0.040, 0.078, 0.021) : vec3(0.024, 0.048, 0.017);
  vec3 pale = isFir ? vec3(0.034, 0.058, 0.028) : isGrass ? vec3(0.105, 0.140, 0.038) : vec3(0.070, 0.108, 0.034);
  vec3 leaf = mix(dark, pale, aCard.z) * (isGrass ? mix(0.95, 1.25, at.y) : mix(0.65, 1.6, at.y)) * 1.1 * smoothstep(0.05, 0.6, uReal);
  vLight = leaf * (skyLight(n) + warm);
  vSunlight = leaf * SUNLIGHT * sun;
  vUv = vec3(at.x * 0.5 + 0.5, at.y * 0.99 + 0.005, aCard.y);
  gl_Position = uProj * uView * vec4(p, 1.0);
}`;

export const PLANT_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uPictures;
in vec3 vUv;
in vec3 vLight, vSunlight;
flat in vec3 vMiddle;
out vec4 color;
${SHADOW}
void main() {
  vec4 picture = texture(uPictures, vUv);
  // Far away the leaves average out to a haze; keep them from thinning.
  float blur = length(fwidth(vUv.xy)) * 256.0;
  float cover = picture.a * (1.0 + clamp(log2(max(blur, 1.0)), 0.0, 5.0) * 0.28);
  float edge = clamp((cover - 0.45) / max(fwidth(cover), 1e-3) + 0.5, 0.0, 1.0);
  if (edge < 0.02) discard;
  color = vec4((vLight + vSunlight * lit(vMiddle)) * (0.25 + 1.2 * picture.r / max(picture.a, 0.01)), edge);
}`;

/** Drawn last, where nothing else is. */
export const SKY_VERTEX = `#version 300 es
uniform mat4 uProj;
uniform mat4 uView;
out vec3 vRay;
void main() {
  vec2 at = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  vec3 seen = vec3((at.x + uProj[2][0]) / uProj[0][0], (at.y + uProj[2][1]) / uProj[1][1], -1.0);
  vRay = transpose(mat3(uView)) * seen;
  gl_Position = vec4(at, 1.0, 1.0);
}`;

export const SKY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uNoise;
in vec3 vRay;
out vec4 color;
${RISE}
${SKY}
void main() {
  vec3 d = normalize(vRay);
  vec3 c = skyAt(d);
  vec2 plane = d.xz / (max(d.y, 0.0) + 0.16);
  float cloud = smoothstep(0.52, 0.86, texture(uNoise, plane * vec2(0.045, 0.13) + 0.3).r * 0.7 + texture(uNoise, plane * vec2(0.13, 0.4)).g * 0.3);
  c += mix(vec3(0.16, 0.075, 0.055), vec3(0.022, 0.026, 0.045), smoothstep(0.03, 0.3, d.y)) * cloud * smoothstep(0.01, 0.08, d.y) * 0.8;
  // Woods along the horizon, in two depths.
  float turn = atan(d.x, -d.z);
  float near = 0.018 + 0.034 * texture(uNoise, vec2(turn * 0.55, 0.13)).r + 0.016 * texture(uNoise, vec2(turn * 4.0, 0.57)).g;
  float back = 0.030 + 0.045 * texture(uNoise, vec2(turn * 0.38 + 0.4, 0.71)).b + 0.010 * texture(uNoise, vec2(turn * 3.1, 0.31)).a;
  c = mix(c, vec3(0.026, 0.024, 0.030), 1.0 - smoothstep(back - 0.004, back + 0.004, d.y));
  c = mix(c, vec3(0.010, 0.012, 0.014), 1.0 - smoothstep(near - 0.003, near + 0.003, d.y));
  color = vec4(c * smoothstep(0.1, 0.9, uReal), 1.0);
}`;
