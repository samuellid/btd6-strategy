// BTD6 Strategy Planner: game state.
// One shared description of a live game. The overlay fills it in, the engine reads it, and
// the advice summary built from it is what gets sent to Ollama.
// What each round sends comes from the round table (js/rounds.js), so the state only needs
// the round number. Bloons can still be entered by hand for modes without a round table
// (Apopalypse) or freeplay past round 140.
// Loaded after js/data.js, js/rounds-data.js, js/bosses.js, js/rounds.js and js/engine.js.

// =========================================================================
// FORMAT
// =========================================================================
/**
 * @typedef {Object} GameState
 * @property {number}  version     Format version. Bump it if the shape changes.
 * @property {number}  time        When it was last changed (ms since 1970, from Date.now()).
 * @property {"manual"|"ocr"} source  Where the latest update came from.
 * @property {string}  mapId       An id from MAPS, e.g. "monkey_meadow".
 * @property {string}  modeId      An id from MODES, e.g. "chimps".
 * @property {?number} round       Current round, or null if unknown.
 * @property {?number} cash        Current cash, or null if unknown.
 * @property {?number} lives       Current lives, or null if unknown.
 * @property {Tower[]} towers      Monkeys on the map, including the hero.
 * @property {Bloon[]} bloons      Bloons entered by hand; only used when there's no round table.
 * @property {Settings} settings
 *
 * @typedef {Object} Settings
 * @property {Object}  prefs       Playstyle toggles, same as the web planner (farm, afk, budget, noHero).
 * @property {Object}  challenge   Challenge rules, same as the web planner (limit, lcc).
 * @property {?{id: string, elite: boolean}} [boss]  Boss event, e.g. { id: "bloonarius", elite: false }.
 * @property {?string} [archetype] Set strategy to follow (an id from ARCHETYPES), or null for the engine's pick.
 *
 * @typedef {Object} Tower
 * @property {string}  id          An id from UNITS, e.g. "ninja" or "quincy".
 * @property {?string} path        Crosspath like "0-2-3". null for heroes.
 * @property {?number} [level]     Hero level (1-20), if known.
 *
 * @typedef {Object} Bloon
 * @property {string}  type        One of BLOON_TYPES, e.g. "ceramic" or "moab".
 * @property {boolean} [camo]
 * @property {boolean} [regrow]
 * @property {boolean} [fortified]
 * @property {number}  [count]
 */

const GAME_STATE_VERSION = 1;

const BLOON_TYPES = ["red", "blue", "green", "yellow", "pink", "black", "white", "purple", "lead",
  "zebra", "rainbow", "ceramic", "moab", "bfb", "zomg", "ddt", "bad"];

// Plain-language names for the threat keys, used in warnings and the Ollama summary
const THREAT_LABEL = { early: "early rounds", camo: "camo", lead: "lead", purple: "purple bloons", ceramic: "a ceramic wave",
  moab: "MOAB-class blimps", ddt: "DDTs", bad: "the BAD", stall: "blimp stall" };

// Example, also handy for testing
const EXAMPLE_GAME_STATE = {
  version: 1, time: 0, source: "manual",
  mapId: "monkey_meadow", modeId: "chimps",
  round: 38, cash: 4200, lives: 150,
  towers: [
    { id: "quincy", path: null, level: 12 },
    { id: "dart", path: "0-2-3" },
    { id: "ninja", path: "4-0-1" }
  ],
  bloons: [],
  settings: { prefs: {}, challenge: {}, boss: null, archetype: null }
};

// =========================================================================
// CREATE AND CHECK
// =========================================================================
// A fresh state with every field present. Pass any fields you already know.
function createGameState(fields = {}) {
  return {
    version: GAME_STATE_VERSION,
    time: Date.now(),
    source: "manual",
    mapId: MAPS[0].id,
    modeId: MODES[0].id,
    round: null,
    cash: null,
    lives: null,
    towers: [],
    bloons: [],
    settings: { prefs: {}, challenge: {}, boss: null, archetype: null },
    ...fields
  };
}

// The mode a state is played in, including its boss event if there is one
function modeForState(gs) {
  return withBoss(MODES.find(m => m.id === gs?.modeId), gs?.settings?.boss);
}

// Checks a state before the engine uses it. errors = unusable, warnings = usable but suspicious.
function validateGameState(gs) {
  const errors = [], warnings = [];
  if (!gs || typeof gs !== "object") return { ok: false, errors: ["Game state is missing."], warnings };
  const map = MAPS.find(m => m.id === gs.mapId);
  const mode = modeForState(gs);
  if (gs.version !== GAME_STATE_VERSION) warnings.push(`Version ${gs.version} is not ${GAME_STATE_VERSION}.`);
  if (!map) errors.push(`Unknown map "${gs.mapId}".`);
  if (!mode) errors.push(`Unknown mode "${gs.modeId}".`);
  if (gs.settings?.boss?.id && !getBoss(gs.settings.boss.id)) errors.push(`Unknown boss "${gs.settings.boss.id}".`);
  if (gs.settings?.archetype && !ARCHETYPES.some(a => a.id === gs.settings.archetype)) errors.push(`Unknown strategy "${gs.settings.archetype}".`);

  const isCount = (n) => n === null || (Number.isFinite(n) && n >= 0);
  if (!isCount(gs.round)) errors.push("round must be a number of 0 or more, or null.");
  if (!isCount(gs.cash)) errors.push("cash must be a number of 0 or more, or null.");
  if (!isCount(gs.lives)) errors.push("lives must be a number of 0 or more, or null.");
  if (mode && Number.isFinite(gs.round) && (gs.round < startRound(mode) || gs.round > mode.endRound)) {
    warnings.push(`Round ${gs.round} is outside ${mode.name} (rounds ${startRound(mode)}-${mode.endRound}).`);
  }

  if (!Array.isArray(gs.towers)) errors.push("towers must be a list.");
  else {
    let heroes = 0;
    gs.towers.forEach((t, i) => {
      const u = getUnit(t?.id);
      if (!u) { errors.push(`Tower ${i + 1}: unknown id "${t?.id}".`); return; }
      if (u.cat === "hero") { heroes++; return; }
      const code = parseTarget(t.path);
      if (!code) errors.push(`${u.name}: path "${t.path}" should look like "0-2-3".`);
      else if (crosspathProblem(code)) errors.push(`${u.name} ${t.path}: ${crosspathProblem(code)}`);
      if (map && mode && checkEligibility(u, map, mode).blocked) warnings.push(`${u.name} isn't allowed on this map or mode.`);
    });
    if (heroes > 1) errors.push("Only one hero can be placed.");
  }

  if (!Array.isArray(gs.bloons)) errors.push("bloons must be a list.");
  else gs.bloons.forEach((b, i) => {
    if (!BLOON_TYPES.includes(b?.type)) errors.push(`Bloon ${i + 1}: unknown type "${b?.type}".`);
  });

  return { ok: errors.length === 0, errors, warnings };
}

// =========================================================================
// THREATS
// =========================================================================
// What this round and the next few send, and which of those threats the defense can't handle.
// With a round table this is exact; without one it falls back to the bloons entered by hand
// and the engine's usual threat rounds.
function threatsFromState(gs, lookahead = 5) {
  const mode = modeForState(gs);
  const cov = computeAggregateCoverage(gs.towers.map(t => t.id));
  const reqOf = {};
  threatSchedule(mode).forEach(t => { reqOf[t.key] = Math.max(reqOf[t.key] || 0, t.req); });
  const covered = (key) => (cov[key] || 0) >= (reqOf[key] ?? 2);
  const round = gs.round ?? startRound(mode);

  const now = roundInfo(mode, round);
  const next = upcomingRounds(mode, round + 1, lookahead);

  let nowKeys;
  if (now) nowKeys = now.keys;
  else {
    // No table for this round: use what was entered by hand
    const keys = new Set();
    for (const b of gs.bloons) {
      if (b.camo || b.type === "ddt") keys.add("camo");
      if (b.type === "lead" || b.type === "ddt") keys.add("lead");
      if (b.type === "purple") keys.add("purple");
      if (b.type === "ceramic") keys.add("ceramic");
      if (MOAB_CLASS.includes(b.type)) keys.add("moab");
      if (b.type === "ddt" || b.type === "bad") keys.add(b.type);
    }
    nowKeys = [...keys];
  }
  const thisRound = nowKeys.map(key => ({ key, label: THREAT_LABEL[key], covered: covered(key) }));

  // Coming up: the first round in the lookahead that tests each threat you can't handle yet
  const upcoming = [];
  if (next.length) {
    for (const info of next) {
      for (const key of info.keys) {
        if (covered(key) || nowKeys.includes(key) || upcoming.some(u => u.key === key)) continue;
        upcoming.push({ key, label: THREAT_LABEL[key], round: info.round, inRounds: info.round - round, text: info.text });
      }
    }
  } else {
    threatSchedule(mode)
      .filter(t => t.key !== "early" && t.round > round && t.round - round <= lookahead && !covered(t.key))
      .forEach(t => upcoming.push({ key: t.key, label: THREAT_LABEL[t.key], round: t.round, inRounds: t.round - round }));
  }

  // Next boss tier, if a boss event is on and it's close
  let boss = null;
  if (mode.boss) {
    const r = BOSS_TIER_ROUNDS.find(r => r >= round);
    if (r) {
      const tier = BOSS_TIER_ROUNDS.indexOf(r) + 1;
      boss = { tier, round: r, inRounds: r - round, hp: bossHp(mode.boss, tier), label: bossLabel(mode.boss, tier) };
    }
  }

  return { coverage: cov, now, next, thisRound, upcoming, boss };
}

// =========================================================================
// ADVICE (what the overlay shows and what goes to Ollama)
// =========================================================================
const towerLabel = (t) => {
  const u = getUnit(t.id);
  return u.cat === "hero" ? `${u.name}${t.level ? ` (level ${t.level})` : ""}` : `${u.name} ${t.path}`;
};
const strongAgainst = (u) => Object.keys(THREAT_LABEL).filter(k => (u.covers[k] || 0) >= 2);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Runs the engine on a game state and returns up to `limit` candidate moves, best first.
// Candidate A is the next purchase of the chosen strategy (the set strategy in
// settings.archetype, or the engine's best plan); the rest are the top new towers from
// recommendBranches. Each one says whether it is affordable now with the cash on screen,
// or the round it should become affordable.
// The part of a placement spot worth passing around: where, how big, and why
const spotView = (s) => s ? { x: s.x, y: s.y, r: s.r, range: s.range === Infinity ? null : s.range, cover: s.cover, passes: s.passes, why: s.why, pinned: !!s.curated } : null;

function adviseFromState(gs, { limit = 3 } = {}) {
  const check = validateGameState(gs);
  if (!check.ok) return { ok: false, errors: check.errors, warnings: check.warnings };

  const map = MAPS.find(m => m.id === gs.mapId);
  const mode = modeForState(gs);
  const round = gs.round ?? startRound(mode);
  const cash = gs.cash ?? cashBy(round, mode);   // unknown cash: assume a typical amount for the round
  const chainIds = gs.towers.map(t => t.id);
  const seeds = gs.towers.map((t, i) => ({ id: t.id, path: t.path, uid: i + 1, edited: false }));

  const prevSettings = engineSettings;
  useEngineSettings(gs.settings || { prefs: {}, challenge: {} });
  try {
    const candidates = [];
    const affordability = (cost) => {
      const sim = simulateRounds([{ cost, pl: { u: { id: null } }, type: "place" }], mode, { cash, round });
      return { affordableNow: cost <= cash, affordableByRound: sim[0].round };
    };

    // A: the next step of the chosen strategy
    const strategies = buildStrategies(seeds, map, mode);
    const wanted = gs.settings?.archetype;
    const chosen = (wanted && strategies.find(s => s.archetype?.id === wanted)) || strategies.find(s => !s.archetype) || strategies[0];
    if (chosen) {
      // Spots for the towers still to place (where your placed ones stand isn't known)
      if (typeof assignSpots === "function") assignSpots(chosen.plan, map.id, { skip: pl => pl.meta.placed });
      const todo = simulateRounds(planPurchases(chosen.plan, mode).filter(pc => !purchaseDone(pc)), mode, { cash, round });
      const pc = todo[0];
      if (pc) {
        const u = pc.pl.u;
        const group = pc.copies ? ` (${pc.pl.meta.source.toLowerCase()}, ${pc.copies} still to place)` : "";
        candidates.push({
          kind: pc.type === "place" ? "place" : "upgrade",
          unitId: u.id,
          move: pc.type === "place" ? `Place ${u.name}${group}` : `Upgrade ${u.name} to ${fmtCode(pc.to)} (${upgradeName(u.id, pc.path, pc.tier)})`,
          path: pc.to ? fmtCode(pc.to) : null,
          towerIndex: pc.type === "place" ? null : pc.pl.meta.uid - 1,   // which entry in gs.towers to upgrade
          cost: pc.cost,
          affordableNow: pc.cost <= cash,
          affordableByRound: pc.round,
          strongAgainst: strongAgainst(u),
          why: chosen.archetype ? `Next step of ${chosen.archetype.name}. ${pc.pl.meta.reason}` : "Next step of the engine's best full plan",
          spot: pc.type === "place" ? spotView(pc.pl.spots?.[(pc.copy || 1) - 1]) : null
        });
      }
    }

    // B, C...: new towers from the next-move recommender
    for (const r of recommendBranches(chainIds, map, mode)) {
      if (candidates.length >= limit) break;
      if (candidates.some(c => c.kind === "place" && c.unitId === r.unit.id)) continue;
      const cost = baseCost(r.unit, mode);
      const path = r.unit.cat === "hero" ? null : r.suggestedPath || null;   // heroes level up instead
      candidates.push({
        kind: "place",
        unitId: r.unit.id,
        move: `Place ${r.unit.name}${path ? `, aim for ${path}` : ""}`,
        path,
        cost,
        ...affordability(cost),
        strongAgainst: strongAgainst(r.unit),
        why: [r.branchType, ...(r.reasons || [])].filter(Boolean).join("; "),
        spot: chosen && typeof extraSpot === "function" ? spotView(extraSpot(chosen.plan, map.id, r.unit)) : null
      });
    }
    const lettered = candidates.map((c, i) => ({ id: String.fromCharCode(65 + i), ...c }));   // A, B, C

    const threats = threatsFromState(gs);
    const warnings = [...check.warnings];
    threats.thisRound.filter(t => !t.covered).forEach(t => warnings.push(`This round has ${t.label} and your defense is weak against it`));
    threats.upcoming.forEach(t => warnings.push(`${t.label} in ${plural(t.inRounds, "round")} (round ${t.round}) and not covered`));
    if (threats.boss && threats.boss.inRounds <= 5) {
      warnings.push(`${threats.boss.label} ${threats.boss.inRounds ? `in ${plural(threats.boss.inRounds, "round")}` : "this round"}: ${threats.boss.hp.toLocaleString("en-US")} HP`);
    }

    return {
      ok: true,
      map: map.name,
      mode: mode.name,
      strategy: chosen?.archetype?.name || null,
      round, cash, lives: gs.lives,
      cashIsEstimate: gs.cash == null,
      towers: gs.towers.map(towerLabel),
      thisRound: threats.now ? threats.now.text : null,
      nextRounds: threats.next.map(i => ({ round: i.round, text: i.text })),
      onScreen: threats.now ? threats.thisRound.map(t => t.label)
        : gs.bloons.map(b => [b.fortified && "fortified", b.regrow && "regrow", b.camo && "camo", b.type].filter(Boolean).join(" ")),
      boss: threats.boss,
      warnings,
      candidates: lettered
    };
  } finally {
    useEngineSettings(prevSettings);
  }
}
