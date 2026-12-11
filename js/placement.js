// =========================================================================
// PLACEMENT — where each tower in a plan should go.
// Needs MAP_GEOMETRY (built locally by tools/build-geometry.mjs) and
// TOWER_GEOMETRY. Without the geometry file every function here quietly
// reports "no geometry" and the plan works exactly as before.
//
// A spot is scored on what the tower can actually reach from there:
//   • it must be legal: on land (or water), footprint clear of the track,
//     obstacles and towers already planned
//   • coverage is the length of track inside its range that it can see
//     (line of sight against the map's blockers); loops count every pass
//   • track already covered by earlier towers counts for less, so the second
//     tower spreads out instead of stacking on the first
//   • curated spots (pinned from strategy screenshots) win when they fit
// Coordinates are game units, x right and y down, centre of the map at 0,0.
// =========================================================================

const PLAY_AREA = { x0: -150, x1: 150, y0: -112, y1: 115 };
// Parts of the map hidden under the game's HUD (lives/cash and round at the top, powers at the
// bottom-left): you can't click there, so no spot goes there
const HUD_ZONES = [
  { x0: -160, x1: 160, y0: -130, y1: -92 },
  { x0: -160, x1: 10, y0: 96, y1: 130 }
];
// Where the map sits in a 16:10 fullscreen BTD6 frame (fitted to a Monkey Meadow screenshot):
// centre at (cx·width, cy·height), one game unit = unit·height pixels
const SCREEN_FIT = { cx: 0.4254, cy: 0.4909, unit: 0.00443, aspect: 1.6 };
const GRID_STEP = 4;
const SAMPLE_STEP = 3;          // the converter resamples paths every 3 units

// Curated spots: { [mapId]: [{ unit, x, y, note, src }] }. The planner fills
// this from the spots you pin on strategy screenshots (saved in your browser).
let curatedSpots = {};
const setCuratedSpots = (spots) => { curatedSpots = spots || {}; };

const hasMapGeometry = (mapId) => typeof MAP_GEOMETRY !== "undefined" && !!MAP_GEOMETRY?.[mapId];

// ---------- geometry helpers ----------
function makePoly(flat) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < flat.length; i += 2) {
    x0 = Math.min(x0, flat[i]); x1 = Math.max(x1, flat[i]);
    y0 = Math.min(y0, flat[i + 1]); y1 = Math.max(y1, flat[i + 1]);
  }
  return { p: flat, x0, y0, x1, y1 };
}
function inPoly(poly, x, y) {
  if (x < poly.x0 || x > poly.x1 || y < poly.y0 || y > poly.y1) return false;
  const p = poly.p, n = p.length;
  let inside = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const yi = p[i + 1], yj = p[j + 1];
    if ((yi > y) !== (yj > y) && x < ((p[j] - p[i]) * (y - yi)) / (yj - yi) + p[i]) inside = !inside;
  }
  return inside;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function segsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function segHitsPoly(poly, ax, ay, bx, by) {
  if (Math.max(ax, bx) < poly.x0 || Math.min(ax, bx) > poly.x1 || Math.max(ay, by) < poly.y0 || Math.min(ay, by) > poly.y1) return false;
  const p = poly.p, n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (segsCross(ax, ay, bx, by, p[j], p[j + 1], p[i], p[i + 1])) return true;
  return false;
}

// ---------- per-map preparation (cached) ----------
const prepared = new Map();
function prepareMap(mapId) {
  if (!hasMapGeometry(mapId)) return null;
  if (prepared.has(mapId)) return prepared.get(mapId);
  const raw = MAP_GEOMETRY[mapId];
  const g = {
    id: mapId,
    // [kind, height, allowSizes, denySizes, denyTowers, poly], lowest layer first
    areas: raw.areas.map(([kind, h, allow, deny, denyIds, flat]) => ({ kind, h, allow, deny, denyIds, poly: makePoly(flat) })),
    los: raw.los.map(makePoly), losCircles: raw.losCircles,
    paths: raw.paths,
    valid: new Map(), cover: new Map()
  };
  // Track samples: the union of every path, so lanes that share track aren't counted twice
  const xs = [], ys = [], prog = [], lane = [], bucket = new Map();
  const key = (x, y) => `${Math.floor(x / 4)},${Math.floor(y / 4)}`;
  const near = (x, y) => {
    const cx = Math.floor(x / 4), cy = Math.floor(y / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const k of bucket.get(`${cx + i},${cy + j}`) || []) if (Math.hypot(xs[k] - x, ys[k] - y) < 2) return true;
    }
    return false;
  };
  raw.paths.forEach((p, pi) => {
    const n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const x = p[2 * i], y = p[2 * i + 1];
      if (near(x, y)) continue;
      const k = xs.length;
      xs.push(x); ys.push(y); prog.push(n > 1 ? i / (n - 1) : 1); lane.push(pi);
      const b = key(x, y);
      if (!bucket.has(b)) bucket.set(b, []);
      bucket.get(b).push(k);
    }
  });
  g.samples = { xs, ys, prog, lane, n: xs.length };
  g.trackLength = xs.length * SAMPLE_STEP;
  // Candidate grid
  g.cands = [];
  for (let y = PLAY_AREA.y0 + 4; y <= PLAY_AREA.y1 - 4; y += GRID_STEP)
    for (let x = PLAY_AREA.x0 + 4; x <= PLAY_AREA.x1 - 4; x += GRID_STEP) g.cands.push([x, y]);
  prepared.set(mapId, g);
  return g;
}

// The top layer at a point decides what can go there
function topArea(g, x, y) {
  for (let i = g.areas.length - 1; i >= 0; i--) if (inPoly(g.areas[i].poly, x, y)) return g.areas[i];
  return null;
}
const SIZE_BITS = { small: 1, medium: 2, large: 4, xlarge: 8 };
const sizeOf = (r) => (r <= 6 ? "small" : r <= 8 ? "medium" : r <= 13 ? "large" : "xlarge");
// Can this tower stand on this point? Returns "land", "water" or null
function pointSurface(a, geo) {
  if (!a) return null;
  const bit = SIZE_BITS[sizeOf(geo.r)];
  if (a.deny & bit || a.denyIds.includes(geo.id)) return null;
  if (a.kind === 2) return !a.allow || a.allow & bit ? "land" : null;
  if (a.kind === 1) return "water";
  if (a.kind === 3) return a.allow & bit ? "land" : null;   // e.g. a rooftop that takes small towers
  return null;                                               // track
}
// Is a footprint legal at (x, y)? Checks the centre and points around the footprint's edge
function spotLegal(g, x, y, geo) {
  const r = geo.r;
  if (x - r < PLAY_AREA.x0 || x + r > PLAY_AREA.x1 || y - r < PLAY_AREA.y0 || y + r > PLAY_AREA.y1) return false;
  if (HUD_ZONES.some(z => x + r > z.x0 && x - r < z.x1 && y + r > z.y0 && y - r < z.y1)) return false;
  const want = geo.surface;
  const pts = [[x, y]];
  const n = r > 8 ? 16 : 8;
  for (let k = 0; k < n; k++) pts.push([x + r * Math.cos((k * 2 * Math.PI) / n), y + r * Math.sin((k * 2 * Math.PI) / n)]);
  pts.push(...[0.5].flatMap(f => [[x + r * f, y], [x - r * f, y], [x, y + r * f], [x, y - r * f]]));
  let first = null;
  for (const [px, py] of pts) {
    const s = pointSurface(topArea(g, px, py), geo);
    if (!s) return false;
    if (want !== "any" && s !== want) return false;
    if (first && s !== first) return false;   // a footprint sits wholly on land or wholly in water
    first = s;
  }
  return true;
}
function legalCands(g, geo) {
  const k = `${geo.r}|${geo.surface}|${geo.id}`;
  if (!g.valid.has(k)) g.valid.set(k, g.cands.map((c, i) => (spotLegal(g, c[0], c[1], geo) ? i : -1)).filter(i => i >= 0));
  return g.valid.get(k);
}

// Track samples a tower at (x, y) can hit: in range and, if it needs it, in line of sight
function reach(g, x, y, range, los) {
  const s = g.samples, out = [];
  if (!(range > 0)) return out;
  const R = range === Infinity ? 1e9 : range;
  let polys = null, circles = null;
  if (los) {
    const box = (x0, y0, x1, y1) => x1 >= x - R && x0 <= x + R && y1 >= y - R && y0 <= y + R;
    polys = g.los.filter(p => box(p.x0, p.y0, p.x1, p.y1) && !inPoly(p, x, y));
    circles = g.losCircles.filter(([cx, cy, cr]) => box(cx - cr, cy - cr, cx + cr, cy + cr) && Math.hypot(cx - x, cy - y) > cr);
  }
  for (let i = 0; i < s.n; i++) {
    const tx = s.xs[i], ty = s.ys[i];
    if (Math.hypot(tx - x, ty - y) > R) continue;
    if (los) {
      if (circles.some(([cx, cy, cr]) => segDist(cx, cy, x, y, tx, ty) < cr * 0.9)) continue;
      if (polys.some(p => segHitsPoly(p, x, y, tx, ty))) continue;
    }
    out.push(i);
  }
  return out;
}
function reachCached(g, ci, range, los) {
  const k = `${range}|${los}`;
  if (!g.cover.has(k)) g.cover.set(k, new Map());
  const m = g.cover.get(k);
  if (!m.has(ci)) m.set(ci, reach(g, g.cands[ci][0], g.cands[ci][1], range, los));
  return m.get(ci);
}
// Number of separate stretches of track in a reach list (each loop past the tower is one pass)
function countPasses(g, idx) {
  let passes = 0, prev = -2, prevLane = -1;
  for (const i of idx) {
    if (i !== prev + 1 || g.samples.lane[i] !== prevLane) passes++;
    prev = i; prevLane = g.samples.lane[i];
  }
  return passes;
}
const nearTrack = (g, x, y, d) => {
  let n = 0;
  const s = g.samples;
  for (let i = 0; i < s.n; i++) if (Math.abs(s.xs[i] - x) <= d && Math.abs(s.ys[i] - y) <= d && Math.hypot(s.xs[i] - x, s.ys[i] - y) <= d) n++;
  return n * SAMPLE_STEP;
};

function regionName(x, y) {
  const h = x < -40 ? "left" : x > 40 ? "right" : "";
  const v = y < -30 ? "top" : y > 30 ? "bottom" : "";
  return v && h ? `${v}-${h}` : v || h || "centre";
}

// Score one candidate spot for a tower; higher is better
function scoreSpot(g, x, y, idx, geo, ctx) {
  const s = g.samples, cov = ctx.covered;
  let dps = 0, late = 0;
  for (const i of idx) {
    const fresh = 1 / (1 + cov[i] * (ctx.stack ?? 1));
    dps += SAMPLE_STEP * fresh;
    late += SAMPLE_STEP * (0.25 + s.prog[i]) / (1 + cov[i] * 0.5);
  }
  const allies = ctx.towers.filter(t => t.value && Math.hypot(t.x - x, t.y - y) <= geo.range + t.r * 0.5);
  const allyValue = allies.reduce((a, t) => a + t.value, 0);
  const nearVillage = ctx.towers.some(t => t.unitId === "village" && Math.hypot(t.x - x, t.y - y) <= 40);
  let score;
  switch (geo.role) {
    case "spike": score = late; break;
    case "support": score = allyValue * 40 + (geo.range ? dps * (ctx.unitId === "alchemist" ? 0.5 : 0.05) : 0); break;
    case "farm": score = -nearTrack(g, x, y, 30) - 0.05 * Math.min(...ctx.towers.filter(t => t.role === "farm").map(t => Math.hypot(t.x - x, t.y - y)), 200); break;
    case "global": score = -0.7 * nearTrack(g, x, y, 35) + (nearVillage ? 40 : 0); break;
    default: score = dps;
  }
  if (ctx.near) {
    const d = Math.hypot(ctx.near.x - x, ctx.near.y - y);
    score -= d > ctx.near.radius ? (d - ctx.near.radius) * 4 : d * 0.1;
  }
  return { score, dps, passes: countPasses(g, idx), allies: allies.length, nearVillage };
}

function clearOfTowers(ctx, x, y, r) {
  return ctx.towers.every(t => Math.hypot(t.x - x, t.y - y) >= t.r + r);
}

// Best spot for one tower. ctx = { covered, towers, near?, stack?, unitId }
function bestSpot(g, u, geo, ctx) {
  // 1. A curated spot for this monkey that's still free wins outright
  for (const c of curatedSpots[g.id] || []) {
    if (c.unit !== u.id || ctx.usedCurated.has(c)) continue;
    if (!clearOfTowers(ctx, c.x, c.y, geo.r)) continue;
    const idx = reach(g, c.x, c.y, geo.range, geo.los);
    ctx.usedCurated.add(c);
    return { x: c.x, y: c.y, idx, curated: c, ...scoreSpot(g, c.x, c.y, idx, geo, ctx) };
  }
  // 2. Grid search, then a finer look around the winner
  let best = null;
  for (const ci of legalCands(g, geo)) {
    const [x, y] = g.cands[ci];
    if (!clearOfTowers(ctx, x, y, geo.r)) continue;
    const idx = geo.range === Infinity ? [] : reachCached(g, ci, geo.range, geo.los);
    const sc = scoreSpot(g, x, y, idx, geo, ctx);
    if (!best || sc.score > best.score) best = { x, y, idx, ...sc };
  }
  if (!best) return null;
  if (geo.role === "dps" || geo.role === "spike") {
    const base = best;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      if (!dx && !dy) continue;
      const x = base.x + dx, y = base.y + dy;
      if (!spotLegal(g, x, y, geo) || !clearOfTowers(ctx, x, y, geo.r)) continue;
      const idx = reach(g, x, y, geo.range, geo.los);
      const sc = scoreSpot(g, x, y, idx, geo, ctx);
      if (sc.score > best.score) best = { x, y, idx, ...sc };
    }
  }
  return best;
}

function spotWhy(g, spot, geo) {
  const where = `the ${regionName(spot.x, spot.y)} of the map`;
  const pinned = spot.curated ? `Pinned spot${spot.curated.note ? ` (${spot.curated.note})` : ""}. ` : "";
  switch (geo.role) {
    case "spike": return `${pinned}Near the exit in ${where}, so the spikes catch what slips past.`;
    case "support": return `${pinned}In ${where}, close enough to buff ${spot.allies} tower${spot.allies === 1 ? "" : "s"}.`;
    case "farm": return `${pinned}Out of the way in ${where}, leaving the good track spots free.`;
    case "global": return `${pinned}Hits anywhere, so it takes a quiet spot in ${where}${spot.nearVillage ? " inside a Village's buff" : ""}.`;
    default: {
      const len = Math.round(spot.idx.length * SAMPLE_STEP);
      return `${pinned}Sees about ${len} units of track${spot.passes > 1 ? ` over ${spot.passes} passes` : ""} from ${where}.`;
    }
  }
}

// Attach spots to every placement of a plan: pl.spots = [{ x, y, r, range, passes, cover, why }]
// opts.skip(pl) -> true to leave a placement without a spot (e.g. towers already in the game)
// Results are remembered per plan shape, so re-rendering (the overlay does it every cash tick)
// costs nothing until the plan itself changes
const spotMemo = new Map();
function assignSpots(plan, mapId, opts = {}) {
  const g = prepareMap(mapId);
  plan.spotsReady = !!g;
  if (!g) return plan;
  const key = `${mapId}|${JSON.stringify(curatedSpots[mapId] || [])}|` + plan.placements.map(pl =>
    [pl.id, pl.meta.count || 1, pl.need, pl.order, opts.skip?.(pl) ? 1 : 0, pl.u === plan.carry ? 1 : 0].join(":")).join(",");
  const hit = spotMemo.get(key);
  if (hit) {
    plan.placements.forEach((pl, i) => { pl.spots = hit.spots[i]; });
    plan.spotCtx = hit.ctx;
    return plan;
  }
  const ctx = { covered: new Float32Array(g.samples.n), towers: [], usedCurated: new Set() };
  // Attackers first (in the order they're bought), then the buffers that sit beside them,
  // then the hit-anywhere towers (which like a Village nearby), then farms out of the way
  const stage = { dps: 0, spike: 0, support: 1, global: 2, farm: 3 };
  const order = plan.placements.slice().sort((a, b) =>
    stage[towerGeometry(a.u).role] - stage[towerGeometry(b.u).role] || a.need - b.need || a.order - b.order);
  const firstSpot = {};   // first spot of each monkey type: the leader members gather around
  for (const pl of order) {
    pl.spots = [];
    const geo = towerGeometry(pl.u);
    if (opts.skip?.(pl)) continue;
    const copies = pl.meta.count || 1;
    const isGroup = !!pl.meta.group;
    const value = pl.u.cat === "hero" ? 1 : pl.id === "banana_farm" || pl.id === "village" ? 0 : pl.u === plan.carry ? 3 : 1;
    for (let k = 0; k < copies; k++) {
      const c = {
        ...ctx,
        unitId: pl.id,
        // members of a set strategy stay together near their leader
        near: isGroup && firstSpot[pl.id] ? { x: firstSpot[pl.id].x, y: firstSpot[pl.id].y, radius: pl.id === "dart" ? 45 : 70 } : null,
        stack: isGroup ? 0.35 : 1
      };
      const spot = bestSpot(g, pl.u, geo, c);
      if (!spot) break;
      spot.r = geo.r; spot.range = geo.range; spot.role = geo.role;
      spot.cover = Math.round(spot.idx.length * SAMPLE_STEP);
      spot.why = spotWhy(g, spot, geo);
      pl.spots.push(spot);
      ctx.towers.push({ x: spot.x, y: spot.y, r: geo.r, value, role: geo.role, unitId: pl.id });
      if (geo.role === "dps" || geo.role === "spike") for (const i of spot.idx) ctx.covered[i]++;
    }
    if (!isGroup && pl.spots[0] && !firstSpot[pl.id]) firstSpot[pl.id] = pl.spots[0];
  }
  plan.spotCtx = ctx;
  spotMemo.set(key, { spots: plan.placements.map(pl => pl.spots), ctx });
  if (spotMemo.size > 40) spotMemo.delete(spotMemo.keys().next().value);
  return plan;
}

// A spot for a tower that isn't in the plan (the overlay's other suggestions), fitted around
// the plan's own spots. Returns null without geometry.
function extraSpot(plan, mapId, u) {
  const g = prepareMap(mapId);
  if (!g || !plan.spotCtx) return null;
  const geo = towerGeometry(u);
  const ctx = { ...plan.spotCtx, usedCurated: new Set(plan.spotCtx.usedCurated), unitId: u.id, near: null, stack: 1 };
  const spot = bestSpot(g, u, geo, ctx);
  if (!spot) return null;
  Object.assign(spot, { r: geo.r, range: geo.range, role: geo.role, cover: Math.round(spot.idx.length * SAMPLE_STEP) });
  spot.why = spotWhy(g, spot, geo);
  return spot;
}

// Fraction of a fullscreen frame of the given aspect ratio (width / height) -> game units
function frameToSpot(fx, fy, aspect = SCREEN_FIT.aspect) {
  return { x: ((fx - SCREEN_FIT.cx * (SCREEN_FIT.aspect / aspect)) * aspect) / SCREEN_FIT.unit, y: (fy - SCREEN_FIT.cy) / SCREEN_FIT.unit };
}
