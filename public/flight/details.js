/* What is drawn over the flight: a measuring box around each piece as it gets its price, the price that stays on it,
   and the floor plan that fills up. index.html loads it before its own program.

   Everything stands in the metres of the 3D scene, and the film knows where its camera was in every picture, so a line
   drawn here lies on the furniture. The sizes were measured in the film's pictures and are approximate.
   The house stands turned by 33 degrees in its scene. u and v run along its walls; x and z are the scene's own. */
window.FlightDetails = (() => {
  const RAD = Math.PI / 180, COS = Math.cos(33 * RAD), SIN = Math.sin(33 * RAD), FLOOR = -0.55, NEAR = 0.05;
  const LIGHT = "255,250,240", DARK = "11,12,14", DRAWN = 0.95; // seconds until a box stands
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const xz = (u, v) => [u * COS + v * SIN, -u * SIN + v * COS], uv = (x, z) => [x * COS - z * SIN, x * SIN + z * COS];

  // ---- The furniture, in the order of the home's items ----
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const ring = (u, v, r) => Array.from({ length: 36 }, (_, i) => [u + r * Math.cos(i * 10 * RAD), v + r * Math.sin(i * 10 * RAD)]);
  const part = (ground, y0, y1) => ({ ground, y0, y1 });
  const PIECES = [
    { name: "Nailhead sectional with chaise", size: "about 7 ft 3 in wide", room: "FAMILY ROOM", parts: [part(rect(3.05, 5.25, -5.32, -4.42), FLOOR, 0.44), part(rect(3.17, 3.82, -4.42, -3.6), FLOOR, -0.06)] },
    { name: "Swivel armchair", size: "about 2 ft 8 in wide", room: "FAMILY ROOM", parts: [part([[5.2, -1.95], [5.62, -2.64], [6.31, -2.22], [5.89, -1.53]], FLOOR, 0.47)] },
    { name: "Round wood coffee table", size: "about 3 ft 1 in across", room: "FAMILY ROOM", parts: [part(ring(4.55, -3.28, 0.47), FLOOR, -0.11)] },
    { name: "Dining table and 4 chairs", size: "about 5 ft 5 in with the chairs", room: "DINING", parts: [part(rect(-0.14, 1.5, -4.45, -3.02), FLOOR, 0.43)] },
    { name: "Stainless refrigerator", size: "about 5 ft 10 in tall", room: "KITCHEN", parts: [part(rect(-2.99, -2.08, -3.07, -2.26), FLOOR, 1.22)] },
    { name: "Three-seat sofa", size: "about 7 ft 2 in wide", room: "LIVING ROOM", parts: [part(rect(-2.42, -0.24, 2.13, 3.08), FLOOR, 0.33)] },
    { name: "Carved console table", size: "about 4 ft 3 in wide", room: "LIVING ROOM", parts: [part(rect(-3.75, -3.34, -0.28, 1.02), FLOOR, 0.25)] },
    { name: "Patterned area rug", size: "9 ft by 12 ft", room: "LIVING ROOM", parts: [part(rect(-2.9, -0.16, -1.2, 2.46), FLOOR, FLOOR)] },
    { name: "Drum coffee table", size: "about 3 ft 6 in across", room: "LIVING ROOM", parts: [part(ring(-1.52, 0.68, 0.53), FLOOR, -0.08)] },
    { name: "Pair of abstract canvases", size: "about 2 ft 6 in wide each", room: "LIVING ROOM", wall: true, parts: [part(rect(-3.77, -3.73, 0.45, 1.22), 0.57, 1.52), part(rect(-3.77, -3.73, -0.49, 0.29), 0.58, 1.53)] },
    { name: "Queen bed with headboard and bedding", size: "about 5 ft 3 in wide", room: "PRIMARY BEDROOM", parts: [part(rect(-9.52, -7.75, -7.15, -5.55), FLOOR, 0.14), part(rect(-9.62, -9.52, -7.14, -5.58), FLOOR, 0.88)] },
    { name: "Accent chair", size: "about 2 ft 2 in wide", room: "PRIMARY BEDROOM", parts: [part([[-6.62, -7.2], [-6.25, -6.98], [-5.72, -7.72], [-6.08, -7.86]], FLOOR, 0.27)] },
  ];
  for (const p of PIECES) {
    const all = p.parts.flatMap((q) => q.ground), us = all.map((a) => a[0]), vs = all.map((a) => a[1]), top = Math.max(...p.parts.map((q) => q.y1)), low = Math.min(...p.parts.map((q) => q.y0));
    const [x, z] = xz((Math.min(...us) + Math.max(...us)) / 2, (Math.min(...vs) + Math.max(...vs)) / 2);
    p.middle = [x, (top + low) / 2, z]; p.above = [x, top + 0.12, z];
    p.corners = p.parts.flatMap((q) => (q.ground.length > 8 ? q.ground.filter((_, i) => i % 9 === 0) : q.ground).flatMap(([u, v]) => { const [a, b] = xz(u, v); return [[a, q.y0, b], [a, q.y1, b]]; }));
    for (const q of p.parts) q.at = q.ground.map(([u, v]) => xz(u, v));
  }

  // ---- The rooms, for the plan ----
  const ROOMS = {
    "FAMILY ROOM": rect(1.03, 6.78, -5.5, -1), DINING: rect(-1, 1.03, -5.5, -2.2), KITCHEN: rect(-3.95, -1, -5.5, -2.2),
    "LIVING ROOM": rect(-3.76, 0.55, -2.2, 3.25), "PRIMARY BEDROOM": rect(-9.65, -5.35, -7.87, -4.8),
  };
  const WALLS = [
    [[1.03, -2.2], [1.03, -1], [6.78, -1], [6.78, -5.5], [-3.95, -5.5], [-3.95, -2.2], [-1.95, -2.2]], [[-1, -2.2], [1.03, -2.2]],
    [[0.55, -2.2], [0.55, 3.25], [-2.75, 3.25]], [[-3.65, 3.25], [-3.76, 3.25], [-3.76, -0.6], [-6.7, -0.6], [-6.7, -4.8], [-9.65, -4.8], [-9.65, -7.87], [-5.35, -7.87], [-5.35, -4.8]],
    [[-5.6, -4.8], [-5.35, -4.8], [-5.35, -2.2], [-3.95, -2.2]],
  ];
  // Whether a wall stands between two places on the plan.
  const LINES = WALLS.flatMap((w) => w.slice(1).map((b, i) => [w[i], b])), way = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const hidden = (a, b) => LINES.some(([c, d]) => way(a, b, c) > 0 !== way(a, b, d) > 0 && way(c, d, a) > 0 !== way(c, d, b) > 0);
  const U0 = -10, V0 = -8.2, WIDE = 17.1, HIGH = 11.8;

  // ---- Lines in space ----
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const depth = (cam, p) => (p[0] - cam.pos[0]) * cam.f[0] + (p[1] - cam.pos[1]) * cam.f[1] + (p[2] - cam.pos[2]) * cam.f[2];
  function stroke(c, cam, a, b) { // one straight line, cut off where it would pass the camera
    let da = depth(cam, a), db = depth(cam, b); if (da < NEAR && db < NEAR) return;
    if (da < NEAR) a = lerp(a, b, (NEAR - da) / (db - da)); else if (db < NEAR) b = lerp(b, a, (NEAR - db) / (da - db));
    const p = cam.project(a), q = cam.project(b); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y);
  }
  function ground(c, cam, points) {
    const cut = []; for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], da = depth(cam, a), db = depth(cam, b);
      if (da >= NEAR) cut.push(a); if (da >= NEAR !== db >= NEAR) cut.push(lerp(a, b, (NEAR - da) / (db - da)));
    }
    cut.forEach((p, i) => { const q = cam.project(p); if (i) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); }); if (cut.length) c.closePath();
  }
  // The lines of one box, k from 0 (nothing) to 1 (it stands): round the floor, up the corners, round the top. `front`: the ones the camera sees, or the ones behind.
  function box(c, cam, q, k, front) {
    const P = q.at, n = P.length, lo = (i) => [P[i % n][0], q.y0, P[i % n][1]], hi = (i) => [P[i % n][0], q.y1, P[i % n][1]], round = n > 8;
    let turn = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; }
    const seen = P.map((a, i) => { const b = P[(i + 1) % n], nx = (b[1] - a[1]) * Math.sign(turn), nz = -(b[0] - a[0]) * Math.sign(turn); return (cam.pos[0] - a[0]) * nx + (cam.pos[2] - a[1]) * nz > 0; });
    const flat = q.y1 - q.y0 < 0.01, over = cam.pos[1] > q.y1, under = cam.pos[1] < q.y0, a = out(k / 0.5) * n, up = out((k - 0.35) / 0.35), b = out((k - 0.6) / 0.4) * n;
    for (let i = 0; i < n; i++) {
      if (a > i && (flat || seen[i] || under) === front) stroke(c, cam, lo(i), lerp(lo(i), lo(i + 1), clamp(a - i, 0, 1)));
      if (flat) continue;
      const side = seen[i], before = seen[(i + n - 1) % n];
      if (up > 0 && (round ? side !== before : true) && (side || before) === front) stroke(c, cam, lo(i), lerp(lo(i), hi(i), up));
      if (b > i && (side || over) === front) stroke(c, cam, hi(i), lerp(hi(i), hi(i + 1), clamp(b - i, 0, 1)));
    }
  }

  return function create({ film, items, usd }) {
    const poses = film.clips.lap.p, LAST = film.clips.lap.n - 1, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const lines = document.getElementById("lines"), plan = document.getElementById("plan"), L = lines.getContext("2d"), M = plan.getContext("2d");
    const state = PIECES.map(() => ({ k: 0, a: 0, chip: 0, plan: 0 }));
    let W = 0, H = 0, K = 1, dpr = 1, dirty = false, pw = 0, ph = 0, walls = null, wides = [], font = "";

    function size(w, h, k) {
      W = w; H = h; K = k; dpr = Math.min(2, window.devicePixelRatio || 1); lines.width = Math.round(W * dpr); lines.height = Math.round(H * dpr);
      font = `600 ${(14 * K).toFixed(1)}px Montserrat, system-ui, sans-serif`; wides = [];
      const box = plan.getBoundingClientRect(); pw = box.width; ph = box.height; plan.width = Math.round(pw * dpr); plan.height = Math.round(ph * dpr); walls = null;
    }
    const chipText = (i) => { L.font = font; if (!wides[i]) wides[i] = L.measureText(usd(items[i].value)).width + 20 * K; return wides[i]; };

    function draw(cam, dt, now) {
      const { current, seen, room, keep, closed } = now, fast = calm.matches; let work = false;
      state.forEach((s, i) => {
        const on = i === current; if (on && s.a < 0.02) s.k = 0;
        s.a = clamp(s.a + (on ? dt / 0.12 : -dt / 0.32), 0, 1); s.k = fast ? 1 : clamp(s.k + dt / DRAWN, 0, 1); if (s.a > 0) work = true;
        s.see = seen[i] && !on && PIECES[i].room === room && !closed ? 1 : 0; s.chip = clamp(s.chip + (s.see ? dt / 0.35 : -dt / 0.2), 0, 1); if (s.chip > 0) work = true;
      });
      if (!work && !dirty) return;
      L.setTransform(dpr, 0, 0, dpr, 0, 0); L.clearRect(0, 0, W, H); dirty = work; if (!work) return;
      L.lineCap = L.lineJoin = "round";
      state.forEach((s, i) => {
        if (!s.a) return; const p = PIECES[i];
        L.beginPath(); for (const q of p.parts) if (!p.wall) ground(L, cam, q.at.map((a) => [a[0], q.y0, a[1]])); L.fillStyle = `rgba(${LIGHT},${(0.16 * s.a * out(s.k / 0.5)).toFixed(3)})`; L.fill();
        for (const front of [false, true]) {
          L.beginPath(); for (const q of p.parts) box(L, cam, q, s.k, front);
          L.strokeStyle = `rgba(${DARK},${((front ? 0.5 : 0.16) * s.a).toFixed(3)})`; L.lineWidth = (front ? 4.6 : 3) * K; L.stroke();
          L.strokeStyle = `rgba(${LIGHT},${((front ? 1 : 0.42) * s.a).toFixed(3)})`; L.lineWidth = (front ? 2.1 : 1.3) * K; L.stroke();
        }
      });
      // The price stays on a piece while its room is on the screen.
      L.font = font; L.textAlign = "center"; L.textBaseline = "middle"; const put = [];
      state.forEach((s, i) => {
        if (!s.chip) return; const q = cam.project(PIECES[i].above), w = chipText(i), h = 27 * K, x = q.x - w / 2, y = q.y - h; if (q.z < 0.9 || q.d > 7.5 || x < 8 || x + w > W - 8 || y < 8 || y + h > H - 8) return;
        const hit = (r) => r && x < r.right + 8 && x + w > r.left - 8 && y < r.bottom + 8 && y + h > r.top - 8; if (keep.some(hit) || put.some(hit)) { s.chip = Math.max(0, s.chip - dt / 0.12); }
        put.push({ left: x, right: x + w, top: y, bottom: y + h }); L.globalAlpha = s.chip;
        L.beginPath(); if (L.roundRect) L.roundRect(x, y, w, h, h / 2); else L.rect(x, y, w, h); L.fillStyle = `rgba(${LIGHT},.94)`; L.fill(); L.fillStyle = "#152466"; L.fillText(usd(items[i].value), q.x, y + h / 2 + 0.5 * K); L.globalAlpha = 1;
      });
    }

    // ---- The floor plan ----
    const at = (u, v) => [(u - U0) / WIDE * pw, (v - V0) / HIGH * ph];
    const trace = (c, points, close) => { points.forEach(([u, v], i) => { const [x, y] = at(u, v); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); if (close) c.closePath(); };
    function drawPlan(dt, now) {
      if (!pw) return; const { t, pos, yaw, current, seen, room } = now, big = pw > 200;
      if (!walls) {
        walls = document.createElement("canvas"); walls.width = plan.width; walls.height = plan.height; const c = walls.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = c.lineCap = "round";
        c.strokeStyle = `rgba(${LIGHT},.78)`; c.lineWidth = big ? 1.7 : 1.1; c.beginPath(); WALLS.forEach((w) => trace(c, w)); c.stroke();
        c.strokeStyle = `rgba(${LIGHT},.38)`; c.lineWidth = big ? 1 : 0.7; c.beginPath(); PIECES.forEach((p) => p.parts.forEach((q) => trace(c, q.ground, true))); c.stroke();
      }
      M.setTransform(1, 0, 0, 1, 0, 0); M.clearRect(0, 0, plan.width, plan.height); M.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (ROOMS[room]) { M.beginPath(); trace(M, ROOMS[room], true); M.fillStyle = `rgba(${LIGHT},.13)`; M.fill(); }
      M.save(); M.setTransform(1, 0, 0, 1, 0, 0); M.drawImage(walls, 0, 0); M.restore();
      state.forEach((s, i) => { s.plan = clamp(s.plan + (seen[i] ? dt / 0.5 : -dt / 0.2), 0, 1); if (!s.plan) return; M.beginPath(); PIECES[i].parts.forEach((q) => trace(M, q.ground, true)); M.fillStyle = `rgba(${LIGHT},${((i === current ? 1 : 0.66) * out(s.plan)).toFixed(3)})`; M.fill(); });
      // The way flown so far. Between the living room and the bedroom the film changes places, so the line does too.
      M.beginPath(); let last = null; for (let i = 0; i <= Math.min(LAST, t * film.fps); i += 6) { const p = poses[i], q = at(...uv(p[0], p[2])); if (last && Math.hypot(p[0] - last[0], p[2] - last[2]) < 1.2) M.lineTo(q[0], q[1]); else M.moveTo(q[0], q[1]); last = p; }
      M.strokeStyle = `rgba(${LIGHT},.6)`; M.lineWidth = big ? 1.4 : 0.9; M.setLineDash(big ? [2, 4] : [1.5, 2.5]); M.stroke(); M.setLineDash([]);
      const [x, y] = at(...uv(pos[0], pos[2])), a = Math.atan2(...uv(-Math.sin(yaw), -Math.cos(yaw)).reverse()), r = big ? 38 : 20;
      M.beginPath(); M.moveTo(x, y); M.arc(x, y, r, a - 0.6, a + 0.6); M.closePath(); M.fillStyle = `rgba(${LIGHT},.3)`; M.fill();
      M.beginPath(); M.arc(x, y, big ? 5 : 3.4, 0, 7); M.fillStyle = `rgb(${LIGHT})`; M.fill(); M.strokeStyle = `rgb(${DARK})`; M.lineWidth = big ? 2 : 1.4; M.stroke();
    }

    // The moment of the flight that shows a piece best: large, near the middle of what is free, with all its corners in view with its price's own point too, and no wall before it.
    function best(i, camera, free, pin) {
      const p = PIECES[i], own = ROOMS[p.room], open = !/LIVING|BEDROOM/.test(p.room), within = (a) => open || (a[0] > own[0][0] && a[0] < own[2][0] && a[1] > own[0][1] + 0.25 && a[1] < own[2][1]); /* rooms with a door: only from inside */ let top = -Infinity, when = 1;
      for (let n = 15; n < LAST; n += 3) {
        const q = poses[n], room = q && camera({ pos: [q[0], q[1], q[2]], yaw: q[3], pitch: q[4], roll: q[5], fov: q[6] }), m = room.project(p.middle); from = q && uv(q[0], q[2]); if (m.z < 0.6 || m.d > 6 || !within(from) || hidden(from, uv(p.middle[0], p.middle[2]))) continue;
        let inside = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const c of p.corners) { const s = room.project(c), near = lerp(p.middle, c, 0.85); if (s.z < 0.2 || hidden(from, uv(near[0], near[2]))) continue; if (s.x > free.left && s.x < free.right && s.y > free.top && s.y < free.bottom) inside++; x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); }
        const fills = Math.min(0.62, Math.max((x1 - x0) / (free.right - free.left), (y1 - y0) / (free.bottom - free.top)));
        const cx = (free.left + free.right) / 2, cy = (free.top + free.bottom) / 2, off = Math.hypot((m.x - cx) / (free.right - free.left), (m.y - cy) / (free.bottom - free.top)), s = room.project(pin), held = s.z > 0.3 && s.x > free.left + 20 && s.x < free.right - 20 && s.y > free.top + 40 && s.y < free.bottom - 20, score = (held ? 0 : -4) + inside / p.corners.length * 3 - off * 1.6 + fills * 3;
        if (score > top) { top = score; when = n / film.fps; }
      }
      return when;
    }
    return { pieces: PIECES, size, draw, drawPlan, best, forget: () => state.forEach((s) => { s.a = s.chip = s.plan = 0; }) };
  };
})();
