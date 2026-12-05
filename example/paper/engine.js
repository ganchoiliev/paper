// The paper, as the page uses it: a crumpled ball that opens into a sheet,
// a sheet that can be folded by hand or asked to fold itself, and a letter.
//
// The physics only keeps the sheet being paper. This file is the hands: it
// decides where the paper is being led and lets the physics decide how it
// gets there. When nothing is moving the sheet is put exactly where it should
// be and the simulation stops.

import { createSheet, flap, N, COLS, ROWS, TOP, BOTTOM, PH, LAYER, CREASE_Y, DT, at } from "./sim.js";
import { crumple, creases, screwUp } from "./crumple.js";
import { createView } from "./draw.js";

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);
const mixLog = (a, b, t) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
const TILT = 0.5, UNFURL_S = 2.6, FOLD_S = 1.3, BALL_FACET = 0.7, BALL_ZOOM = 1.5;

export function createPaper(canvas, { seed = 11, tune = {} } = {}) {
  const sheet = createSheet(), { P, Q, REST, G, GW } = sheet;
  const BEND = tune.bend ?? sheet.bend, ACROSS = tune.across ?? 0.04;
  const marks = creases(crumple(REST, { seed, folds: tune.folds ?? 9, wild: tune.wild ?? 0.5 }).planes, { seed: seed + 3 });
  const wad = screwUp(sheet, { seed, size: tune.ball ?? 80, frames: tune.frames ?? 80, soft: tune.soft ?? 1.5e-3 });
  sheet.bend = BEND;
  const view = createView(canvas, { lift: marks.lift, crease: marks });
  if (!view) return null;

  /** How far each outer panel is folded over: 0 flat, 1 shut. */
  const S = { bottom: 0, top: 0 };
  const move = { bottom: null, top: null }, hands = { bottom: [], top: [] }, after = [];
  let mode = "ball", unfurl = 0, grab = null, asleep = true, dirty = true, idle = 0, owed = 0;
  const look = { facet: BALL_FACET, round: 0, zoom: BALL_ZOOM, sheen: 0.07, folds: [0, 0], crease: 1, through: 0.6, lift: 0, tilt: TILT };
  const frame = { cx: 0, cy: 0, scale: 1 };
  const spot = [0, 0, 0];

  // ---------- Hands ----------
  /** A hand on one row of a panel: firm where it holds, lighter either side. */
  function hand(name, row, col, width, firm, lag = 0) {
    const w = new Map(), to = new Map();
    for (let c = 0; c < COLS; c++) { const pull = firm * Math.exp(-((c - col) ** 2) / (2 * width * width)); if (pull > 0.01) { w.set(at(c, row) * 3, pull); to.set(at(c, row) * 3, new Float32Array(3)); } }
    return { name, row, w, to, lag, reach: Math.abs(REST[at(0, row) * 3 + 1] - CREASE_Y[name]) };
  }
  /** Where a point `reach` from the crease is when its panel is `s` of the way over. Loose paper bows, so the path is slack in the middle. */
  function onPath(name, reach, s, slack, z0, out) {
    const th = Math.PI * s, r = reach * (1 - slack * Math.sin(th)), sign = name === "top" ? 1 : -1;
    out[1] = CREASE_Y[name] + sign * r * Math.cos(th); out[2] = r * Math.sin(th) + z0 * s;
    return out;
  }
  const slackOf = (name) => 0.25 - 0.19 * sheet.crease[name].formed;
  const restOf = (name) => (name === "bottom" ? LAYER : S.bottom > 0.5 ? 2 * LAYER : LAYER);
  const rowsOf = (name) => (name === "top" ? [0, TOP - 1, TOP] : [BOTTOM + 1, ROWS - 1, BOTTOM]);

  // ---------- Leading the sheet, a small step at a time ----------
  function pose(name, dt) {
    const top = name === "top", cr = sheet.crease[name], m = move[name], held = grab && grab.name === name, [r0, r1, creaseRow] = rowsOf(name), z0 = restOf(name);
    if (m) { m.t += dt / m.dur; S[name] = m.from + (m.to - m.from) * ease(Math.min(1, m.t)); }
    else if (held) S[name] += (grab.s - S[name]) * 0.18;
    const s = S[name];
    let lead = 0, shut = s > 0.5;
    if (m || held) {
      const slack = slackOf(name);
      for (const h of hands[name]) { const sh = Math.max(0, Math.min(1, s - h.lag * Math.sin(Math.PI * s))); for (const [i, to] of h.to) { onPath(name, h.reach, sh, slack, z0, to); to[0] = REST[i]; } }
      if (m && m.to > m.from) { // being folded: near the end the crease is pressed in and the panel is laid exactly
        const press = smooth(0.7, 0.96, s);
        cr.formed = Math.max(cr.formed, press); cr.set = press; cr.angle = Math.PI * smooth(0.45, 0.96, s);
        lead = 0.55 * smooth(0.8, 1, s) ** 2; shut = true;
      } else if (m) { cr.set = 0; lead = 0.55 * smooth(0.24, 0, s) ** 2; shut = false; }
      else { cr.set = 0; lead = 0; }
    } else { lead = 1; cr.set = shut ? 1 : 0; cr.angle = shut ? Math.PI : 0; }
    for (let r = r0; r <= r1; r++) for (let c = 0; c < COLS; c++) { const n = at(c, r), i = n * 3; flap(REST, i, top, shut ? Math.PI : 0, z0, spot); G[i] = spot[0]; G[i + 1] = spot[1]; G[i + 2] = spot[2]; GW[n] = lead; }
    for (let c = 0; c < COLS; c++) { const n = at(c, creaseRow), i = n * 3; G[i] = REST[i]; G[i + 1] = REST[i + 1]; G[i + 2] = shut ? z0 / 2 : 0; GW[n] = lead; }
    if (m && after.length && Math.abs(S[name] - m.to) < 0.16) after.shift()(); // the other hand is already reaching for the next panel
    if (m && m.t >= 1) { move[name] = null; hands[name] = []; S[name] = m.to; sync(); const next = after.shift(); if (next) next(); }
  }
  function sync() { sheet.hands = [...hands.bottom, ...hands.top]; sheet.rests.bottom = LAYER; sheet.rests.top = restOf("top"); }

  // Where the hands take hold to open the ball: the four corners and the middle of each side.
  const holds = new Float32Array(N);
  for (const [hc, hr] of [[0, 0], [15, 0], [30, 0], [0, 21], [30, 21], [0, 42], [15, 42], [30, 42]]) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) holds[at(c, r)] = Math.max(holds[at(c, r)], Math.exp(-((c - hc) ** 2 + (r - hr) ** 2) / (2 * 2.6 * 2.6)));
  function leadUnfurl(dt) {
    unfurl += dt / UNFURL_S;
    const u = Math.min(1, unfurl);
    // First it loosens on its own, as a crumpled sheet does when you let go of it. Then hands take its corners and edges
    // and draw them out to where they belong, a little off the table, and a palm smooths the rest down.
    sheet.bend = mixLog(tune.soft ?? 1.5e-3, BEND, smooth(0, 0.6, u)); sheet.drag = 0.974; sheet.across = 1;
    const carry = smooth(0.04, 0.7, u), grip = 0.12 * smooth(0.03, 0.16, u), up = 58 * Math.sin(Math.PI * Math.min(1, carry * 1.06)) ** 1.3, palm = 0.012 * smooth(0.5, 1, u) ** 2.5;
    for (let n = 0, i = 0; n < N; n++, i += 3) {
      const w = grip * holds[n];
      if (palm >= w) { G[i] = REST[i]; G[i + 1] = REST[i + 1]; G[i + 2] = 0; GW[n] = palm; }
      else { G[i] = wad.pos[i] + (REST[i] - wad.pos[i]) * carry; G[i + 1] = wad.pos[i + 1] + (REST[i + 1] - wad.pos[i + 1]) * carry; G[i + 2] = wad.pos[i + 2] * (1 - carry) + up; GW[n] = w; }
    }
    look.facet = BALL_FACET * (1 - smooth(0.1, 0.7, u)); look.round = smooth(0.05, 0.6, u); look.zoom = BALL_ZOOM + (1 - BALL_ZOOM) * smooth(0, 0.62, u);
    if (u >= 1) { mode = "sheet"; sheet.bend = BEND; sheet.drag = 0.986; sheet.across = ACROSS; sheet.holdMiddle = true; G.set(REST); GW.fill(1); P.set(REST); Q.set(REST); look.facet = 0; look.round = 1; look.zoom = 1; }
  }
  function lead(dt) {
    if (mode === "unfurl") return leadUnfurl(dt);
    if (mode !== "sheet") return;
    pose("bottom", dt); pose("top", dt);
  }

  // ---------- What can be asked of it ----------
  const busy = () => mode === "unfurl" || move.bottom || move.top || grab;
  function start(name, to, dur = FOLD_S) {
    if (Math.abs(S[name] - to) < 1e-3) { const next = after.shift(); if (next) next(); return; }
    move[name] = { from: S[name], to, t: 0, dur: Math.max(0.25, dur * Math.abs(to - S[name])) };
    const edge = name === "top" ? 0 : ROWS - 1;
    // Two hands on the far edge, the left a touch behind the right.
    hands[name] = [hand(name, edge, 6, 4.5, 0.5, 0.035), hand(name, edge, 24, 4.5, 0.5, 0)];
    sync(); wake();
  }
  function wake() { if (asleep) { asleep = false; sheet.wake(); } dirty = true; }
  const paper = {
    view, sheet, S, look, wad,
    get mode() { return mode; }, get asleep() { return asleep; }, get busy() { return Boolean(busy()); },
    get state() { return mode === "ball" ? "ball" : mode === "unfurl" ? "opening" : busy() ? "moving" : S.top > 0.5 ? "sealed" : S.bottom > 0.5 ? "half" : "open"; },
    /** Back to the ball it started as. */
    ball() { mode = "ball"; unfurl = 0; S.bottom = S.top = 0; move.bottom = move.top = null; hands.bottom = []; hands.top = []; after.length = 0; grab = null; sheet.hands = []; sheet.holdMiddle = false; sheet.across = 1; sheet.crease.top = { formed: 0, set: 0, angle: 0 }; sheet.crease.bottom = { formed: 0, set: 0, angle: 0 }; GW.fill(0); P.set(wad.pos); Q.set(wad.pos); look.facet = BALL_FACET; look.round = 0; look.zoom = BALL_ZOOM; asleep = true; dirty = true; },
    /** A flat sheet, with no opening. `sealed` for a letter that arrives folded. */
    flat(sealed = false) { paper.ball(); mode = "sheet"; sheet.holdMiddle = true; sheet.across = ACROSS; look.facet = 0; look.round = 1; look.zoom = 1; S.bottom = S.top = sealed ? 1 : 0; if (sealed) sheet.crease.top.formed = sheet.crease.bottom.formed = 1; sync(); for (let k = 0; k < 2; k++) lead(0); for (let i = 0; i < N * 3; i++) P[i] = Q[i] = G[i]; settleCreaseRows(); dirty = true; },
    open() { if (mode === "ball") { mode = "unfurl"; unfurl = 0; sheet.holdMiddle = false; sheet.rests.top = sheet.rests.bottom = 0; wake(); return; } if (busy()) return; after.length = 0; after.push(() => start("bottom", 0)); start("top", 0); },
    fold() { if (mode !== "sheet" || busy()) return; after.length = 0; after.push(() => start("top", 1)); start("bottom", 1); },
    /** A finger goes down at a point of the page. True if it took hold of the paper. */
    press(px, py) {
      if (mode === "ball") { paper.open(); return true; }
      if (mode !== "sheet" || move.bottom || move.top) return false;
      const ray = view.ray(px, py), k = -ray.o[2] / ray.d[2], x = ray.o[0] + ray.d[0] * k, y = ray.o[1] + ray.d[1] * k;
      // Only a panel that is free to move can be picked up: the bottom third of an open sheet, the top third once the bottom is over.
      const isOpen = S.bottom < 0.01 && S.top < 0.01, half = S.bottom > 0.99 && S.top < 0.01, sealed = S.top > 0.99, over = Math.abs(y) < PH / 2 - 12;
      const name = isOpen ? (y < CREASE_Y.bottom - 18 ? "bottom" : null) : half ? (y > CREASE_Y.top + 18 ? "top" : over ? "bottom" : null) : sealed && over ? "top" : null;
      if (!name || Math.abs(x) > 230) return false;
      const [r0, r1] = rowsOf(name); let best = -1, far = 1e9;
      for (let r = r0; r <= r1; r++) for (let c = 0; c < COLS; c++) { const i = at(c, r) * 3, d = Math.hypot(P[i] - x, P[i + 1] - y); if (d < far) { far = d; best = at(c, r); } }
      if (best < 0 || far > 60) return false;
      const row = Math.floor(best / COLS), col = best % COLS;
      if (Math.abs(row - (name === "top" ? TOP : BOTTOM)) < 3) return false; // too near the crease to turn it by
      hands[name] = [hand(name, row, col, 3, 0.5)];
      grab = { name, reach: hands[name][0].reach, s: S[name] };
      sync(); wake(); paper.drag(px, py);
      return true;
    },
    drag(px, py) {
      if (!grab) return;
      const { o, d } = view.ray(px, py), name = grab.name, slack = slackOf(name), z0 = restOf(name), f = (s) => { onPath(name, grab.reach, s, slack, z0, spot); return (spot[1] - o[1]) * d[2] - (spot[2] - o[2]) * d[1]; };
      // The held point travels one path. Find where on it the finger is; if the finger crosses it twice, stay with the nearer.
      let best = grab.s, gap = Infinity, last = f(0);
      for (let k = 1; k <= 64; k++) {
        const s1 = k / 64, v = f(s1);
        if ((last <= 0) !== (v <= 0)) { let a = s1 - 1 / 64, b = s1; for (let it = 0; it < 18; it++) { const mid = (a + b) / 2; if ((f(mid) <= 0) === (last <= 0)) a = mid; else b = mid; } const root = (a + b) / 2; if (Math.abs(root - grab.s) < gap) { gap = Math.abs(root - grab.s); best = root; } }
        last = v;
      }
      if (gap === Infinity) { const hit = o[1] + d[1] * (-o[2] / d[2]), side = (hit - CREASE_Y[name]) * (name === "top" ? 1 : -1); best = side > 0 ? 0 : 1; }
      grab.s = best; dirty = true;
    },
    release() {
      if (!grab) return;
      const name = grab.name, to = grab.s > 0.5 ? 1 : 0; grab = null; // where the finger left it, not where the paper has got to: a quick flick counts
      after.length = 0; move[name] = { from: S[name], to, t: 0, dur: 0.3 + 0.7 * Math.abs(to - S[name]) }; sync();
    },
    /**
     * Let `dt` seconds pass (a sixtieth if not said). The paper moves in fixed small steps however often the screen
     * redraws, so it is the same speed at 60 frames a second and at 120. Returns false once there is nothing left to do.
     */
    step(dt = 1 / 60) {
      const target = mode === "ball" || busy() ? TILT : 0, toward = (rate) => 1 - Math.exp(-rate * dt);
      idle = target ? 0 : idle + dt;
      // The camera leans in at once and straightens up slowly, after a pause.
      if (target || idle > 0.4) { if (Math.abs(look.tilt - target) > 2e-4) { look.tilt += (target - look.tilt) * toward(target ? 5.7 : 3.1); dirty = true; } else look.tilt = target; }
      const liftTo = mode === "sheet" && !busy() ? 1 : 0; if (Math.abs(look.lift - liftTo) > 1e-3) { look.lift += (liftTo - look.lift) * toward(7.7); dirty = true; } else look.lift = liftTo;
      if (!asleep) {
        owed = Math.min(owed + dt, 2 / 60);
        const n = Math.floor(owed / DT + 1e-6); owed -= n * DT;
        if (n) { sheet.step(lead, n); dirty = true; }
        if (mode === "sheet" && !busy()) { for (let i = 0; i < N * 3; i++) P[i] = Q[i] = G[i]; settleCreaseRows(); asleep = true; owed = 0; }
      }
      return !asleep || look.tilt !== target || look.lift !== liftTo;
    },
    place(cx, cy, scale) { frame.cx = cx; frame.cy = cy; frame.scale = scale; dirty = true; },
    draw(force) {
      if (!dirty && !force) return false;
      look.folds[0] = sheet.crease.top.formed; look.folds[1] = sheet.crease.bottom.formed;
      // Leaning back brings the near edge closer, so the camera steps back a little as it leans.
      const lean = look.tilt / TILT;
      view.aim({ cx: frame.cx, cy: frame.cy - 14 * frame.scale * lean, scale: frame.scale * look.zoom * (1 - 0.1 * lean), tilt: look.tilt });
      view.draw(P, look); dirty = false;
      return true;
    },
    touch() { dirty = true; },
  };
  // The crease rows sit between two thicknesses when shut.
  function settleCreaseRows() { for (const name of ["top", "bottom"]) { const row = name === "top" ? TOP : BOTTOM, shut = S[name] > 0.5; for (let c = 0; c < COLS; c++) { const i = at(c, row) * 3; P[i] = Q[i] = REST[i]; P[i + 1] = Q[i + 1] = REST[i + 1]; P[i + 2] = Q[i + 2] = shut ? restOf(name) / 2 : 0; } } }
  paper.ball();
  return paper;
}
