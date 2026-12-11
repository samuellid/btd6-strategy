#!/usr/bin/env node
// Builds js/map-geometry.local.js from a local copy of the data-mined BTD6 map models.
//
//   git clone https://github.com/ixenderous/MapModels   (or any copy of the JSON files)
//   node tools/build-geometry.mjs path/to/MapModels
//
// The output is gitignored on purpose: the map models are Ninja Kiwi's data, extracted from the
// game and published without a licence, so this repo ships only the converter, never the data.
// Everything the planner computes from the file (valid spots, track coverage) still works for
// anyone who runs this script themselves.
//
// Area kinds: 0 track, 1 water, 2 land, 3 unplaceable. An unplaceable area with allowed sizes is a
// spot (like a rooftop) where only those tower sizes fit.
// Coordinates are game units with x to the right and y DOWN the screen. The visible play area is
// roughly x -150..150, y -116..116.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
const outFile = process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "js", "map-geometry.local.js");
if (!src || !fs.existsSync(src)) {
  console.error("Usage: node tools/build-geometry.mjs <MapModels folder> [output file]");
  process.exit(1);
}

// Planner map id -> map model file (Ascent, Ship Capture and Protect The Yacht aren't in the map models yet)
const FILES = {
  monkey_meadow: "Tutorial",
  in_the_loop: "InTheLoop",
  tree_stump: "TreeStump",
  town_center: "TownCentre",
  cubism: "Cubism",
  four_circles: "FourCircles",
  hedge: "Hedge",
  end_of_the_road: "EndOfTheRoad",
  logs: "Logs",
  frozen_over: "FrozenOver",
  alpine_run: "AlpineRun",
  park_path: "ParkPath",
  carved: "Carved",
  winter_park: "WinterPark",
  candy_falls: "CandyFalls",
  lotus_island: "LotusIsland",
  skates: "Skates",
  resort: "Resort",
  the_cabin: "TheCabin",
  scrapyard: "Scrapyard",
  one_two_tree: "OneTwoTree",
  middle_of_the_road: "MiddleOfTheRoad",
  tinkerton: "Tinkerton",
  spa_pits: "SpaPits",
  three_mines_round: "ThreeMinesAround",
  skull_tweak: "SkullTweak",
  cracked: "Cracked",
  streambed: "Streambed",
  chutes: "Chutes",
  rake: "Rake",
  spice_islands: "SpiceIslands",
  firing_range: "FiringRange",
  downstream: "Downstream",
  haunted: "Haunted",
  moon_landing: "MoonLanding",
  karts_n_darts: "KartsNDarts",
  spring_spring: "SpringSpring",
  adoras_temple: "AdorasTemple",
  bazaar: "Bazaar",
  encrypted: "Encrypted",
  balance: "Balance",
  bloonarius_prime: "BloonariusPrime",
  quiet_street: "QuietStreet",
  quarry: "Quarry",
  covered_garden: "CoveredGarden",
  polyphemus: "Polyphemus",
  water_park: "WaterPark",
  sulfur_springs: "SulfurSprings",
  luminous_cove: "LuminousCove",
  ancient_portal: "AncientPortal",
  lost_crevasse: "LostCrevasse",
  off_the_coast: "OffTheCoast",
  cornfield: "Cornfield",
  underground: "Underground",
  high_finance: "HighFinance",
  another_brick: "AnotherBrick",
  peninsula: "Peninsula",
  pats_pond: "PatsPond",
  cargo: "Cargo",
  spillway: "Spillway",
  geared: "Geared",
  mesa: "Mesa",
  x_factor: "XFactor",
  sunken_columns: "SunkenColumns",
  midnight_mansion: "MidnightMansion",
  erosion: "Erosion",
  dark_path: "DarkPath",
  castle_revenge: "CastleRevenge",
  last_resort: "LastResort",
  enchanted_glade: "EnchantedGlade",
  sunset_gulch: "SunsetGulch",
  party_parade: "PartyParade",
  mushroom_grotto: "MushroomGrotto",
  tricky_tracks: "TrickyTracks",
  glacial_trail: "GlacialTrail",
  dark_dungeons: "DarkDungeons",
  sanctuary: "Sanctuary",
  ravine: "Ravine",
  flooded_valley: "FloodedValley",
  infernal: "Infernal",
  bloody_puddles: "BloodyPuddles",
  workshop: "Workshop",
  quad: "Quad",
  dark_castle: "DarkCastle",
  muddy_puddles: "MuddyPuddles",
  ouch: "#ouch",
  blons: "Blons"
};

// Area types in the map models
const TRACK = 0, WATER = 1, LAND = 2, UNPLACEABLE = 3;
// Tower sizes as bits, and the game's tower names used by area filters
const SIZE_BIT = { small: 1, medium: 2, large: 4, xlarge: 8, "x-large": 8, xl: 8 };
const TOWER_ID = { SuperMonkey: "super", HeliPilot: "heli" };
const sizeMask = (list) => (list || []).reduce((m, s) => m | (SIZE_BIT[String(s).toLowerCase()] || 0), 0);

const r1 = (v) => Math.round(v * 10) / 10;

// Ramer–Douglas–Peucker on a closed ring, keeps the shape to within `eps` units
function simplify(pts, eps = 0.4) {
  if (pts.length <= 4) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let far = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > far) { far = d; idx = i; }
    }
    if (far > eps) { keep[idx] = true; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const flat = (pts) => pts.flatMap(([x, y]) => [r1(x), r1(y)]);

// Resample a path every `step` units so coverage can be counted by length
function resample(points, step = 3) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const seg = Math.hypot(bx - ax, by - ay);
    let t = carry;
    while (t <= seg) {
      const f = seg ? t / seg : 0;
      out.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
      t += step;
    }
    carry = t - seg;
  }
  const last = points[points.length - 1];
  out.push(last);
  return out;
}

const result = {};
for (const [id, file] of Object.entries(FILES)) {
  const fp = path.join(src, `${file}.json`);
  if (!fs.existsSync(fp)) { console.warn(`missing ${file}.json, skipping ${id}`); continue; }
  const m = JSON.parse(fs.readFileSync(fp, "utf8"));
  // areas: [kind, height, allowSizes, denySizes, denyTowers, polygon], sorted so the top layer
  // comes last (higher areas such as rooftops and bridges cover what's under them)
  const g = { areas: [], los: [], losCircles: [], paths: [] };
  (m.areas || []).forEach((a, i) => {
    if (a.isDisabled) return;
    const pts = (a.polygon?.points || []).map(p => [p.x, p.y]);
    if (pts.length < 3) return;
    const poly = flat(simplify(pts));
    const kind = [TRACK, WATER, LAND, UNPLACEABLE].includes(a.type) ? a.type : UNPLACEABLE;
    const outs = a.filterOutSpecificTowers || [];
    g.areas.push({ i, h: a.height || 0, row: [kind, r1(a.height || 0), sizeMask(a.filterInTowerSizes), sizeMask(outs),
      outs.map(t => TOWER_ID[t]).filter(Boolean), poly] });
    if (a.isBlocker) g.los.push(poly);    // blocks line of sight
  });
  g.areas = g.areas.sort((a, b) => a.h - b.h || a.i - b.i).map(a => a.row);
  for (const b of m.blockers || []) {
    const c = b.circle;
    if (c?.position && c.radius > 0) g.losCircles.push([r1(c.position.x), r1(c.position.y), r1(c.radius)]);
  }
  for (const p of m.paths || []) {
    if (p.isActive === false) continue;
    const pts = (p.points || []).map(q => [q.point.x, q.point.y]);
    if (pts.length < 2) continue;
    g.paths.push(flat(resample(pts)));
  }
  result[id] = g;
}

const header = `// GENERATED by tools/build-geometry.mjs from a local copy of the data-mined BTD6 map models.\n` +
  `// Not committed: the map data belongs to Ninja Kiwi. Re-run the script to rebuild it.\n`;
fs.writeFileSync(outFile, `${header}const MAP_GEOMETRY = ${JSON.stringify(result)};\n`);
const kb = Math.round(fs.statSync(outFile).size / 1024);
console.log(`wrote ${Object.keys(result).length} maps to ${outFile} (${kb} KB)`);
