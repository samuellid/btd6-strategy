// =========================================================================
// TOWER GEOMETRY — footprint and base range in game units, for spot finding.
// Ranges are the base (0-0-0) values from the Bloons wiki where known; some
// upgrades extend them, which the placement engine does not model yet.
// Footprints are approximate circles (the big rectangular towers are given the
// circle that fits their shorter side). Treat both as close, not exact.
//
// role: how a spot is scored
//   dps     cover as much unseen track as possible
//   spike   cover track near the exit (spikes catch what leaks)
//   support buff the towers around it (Village, Alchemist)
//   farm    stay out of the way of the good spots
//   global  hits anywhere, so take a spot nobody else wants
// los: false = ignores line of sight (or has no projectile that needs it)
// =========================================================================
const TOWER_GEOMETRY = {
  // Primary
  dart:        { r: 6,  range: 32, role: "dps" },
  boomerang:   { r: 7,  range: 43, role: "dps" },
  bomb:        { r: 8,  range: 40, role: "dps" },
  tack:        { r: 6,  range: 23, role: "dps" },
  ice:         { r: 6,  range: 20, role: "dps", los: false },
  glue:        { r: 6,  range: 46, role: "dps" },
  desperado:   { r: 6,  range: 40, role: "dps" },
  // Military
  sniper:      { r: 6,  range: Infinity, role: "global", los: false },
  sub:         { r: 7,  range: 42, role: "dps", surface: "water" },
  buccaneer:   { r: 11, range: 60, role: "dps", surface: "water" },
  ace:         { r: 11, range: Infinity, role: "global", los: false },
  heli:        { r: 13, range: Infinity, role: "global", los: false },
  mortar:      { r: 9,  range: Infinity, role: "global", los: false },
  dartling:    { r: 8,  range: Infinity, role: "global", los: false },
  // Magic
  wizard:      { r: 6,  range: 40, role: "dps" },
  super:       { r: 8,  range: 50, role: "dps" },
  ninja:       { r: 6,  range: 40, role: "dps" },
  alchemist:   { r: 6,  range: 45, role: "support" },
  druid:       { r: 6,  range: 35, role: "dps" },
  mermonkey:   { r: 6,  range: 38, role: "dps", surface: "any" },
  // Support
  banana_farm: { r: 15, range: 0,  role: "farm", los: false },
  spike:       { r: 8,  range: 34, role: "spike", los: false },
  village:     { r: 11, range: 40, role: "support", los: false },
  engineer:    { r: 6,  range: 40, role: "dps" },
  beast_handler: { r: 7, range: 45, role: "dps" },
  skywarden:   { r: 8,  range: 55, role: "dps" },
  bloonscrapper: { r: 8, range: 40, role: "dps" },
  // Heroes
  quincy:      { r: 6,  range: 50, role: "dps" },
  gwendolin:   { r: 6,  range: 40, role: "dps" },
  striker:     { r: 6,  range: 55, role: "dps" },
  obyn:        { r: 6,  range: 40, role: "dps" },
  churchill:   { r: 9,  range: 65, role: "dps" },
  benjamin:    { r: 6,  range: Infinity, role: "farm", los: false },
  ezili:       { r: 6,  range: 50, role: "dps" },
  pat:         { r: 8,  range: 30, role: "dps", surface: "any" },
  adora:       { r: 6,  range: 55, role: "dps" },
  brickell:    { r: 7,  range: 50, role: "dps", surface: "water" },
  etienne:     { r: 6,  range: Infinity, role: "global", los: false },
  sauda:       { r: 6,  range: 25, role: "dps" },
  psi:         { r: 6,  range: Infinity, role: "global", los: false },
  geraldo:     { r: 6,  range: 40, role: "dps" },
  corvus:      { r: 6,  range: Infinity, role: "global", los: false },
  rosalia:     { r: 6,  range: 60, role: "dps" },
  silas:       { r: 6,  range: 40, role: "dps", surface: "any" },
  dan_dmonke:  { r: 6,  range: 30, role: "dps" }
};
const RANGE_FALLBACK = { short: 25, medium: 40, long: 55, global: Infinity, none: 0 };

function towerGeometry(u) {
  const g = TOWER_GEOMETRY[u.id] || {};
  const surface = g.surface || (u.water === "water" ? "water" : u.water === "amphibious" ? "any" : "land");
  const range = g.range ?? RANGE_FALLBACK[u.range] ?? 40;
  return {
    id: u.id,
    r: g.r ?? 6,
    range,
    role: g.role || (range === Infinity ? "global" : "dps"),
    los: g.los ?? range !== Infinity,
    surface
  };
}
