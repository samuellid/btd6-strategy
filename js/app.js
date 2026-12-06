// BTD6 Strategy Planner: recommendation engine, game-plan builder and UI.
// Loaded after js/data.js, which defines MAPS, MODES, UNITS, TOWER_COSTS, HERO_COSTS, UPGRADE_NAMES and UPGRADE_DESC.

// Difficulty price multipliers (rounded to the nearest $5, as in-game)
const PRICE_MULT = { Easy: 0.85, Medium: 1, Hard: 1.08, CHIMPS: 1.08, Impoppable: 1.2 };
const priceMult = (mode) => PRICE_MULT[mode.diff] ?? 1;
const scalePrice = (n, mode) => Math.round((n * priceMult(mode)) / 5) * 5;
const PATH_KEYS = ["top", "mid", "bot"];

function isEstimate(u) {
  return u.cat === "hero" ? HERO_EST.has(u.id) : !!TOWER_COSTS[u.id]?.est;
}

function baseCost(u, mode) {
  const raw = u.cat === "hero" ? HERO_COSTS[u.id] : TOWER_COSTS[u.id]?.base;
  return raw == null ? 0 : scalePrice(raw, mode);
}

// Cost of upgrading from crosspath `from` to `to` (arrays like [2,0,5])
function upgradeCostBetween(u, from, to, mode) {
  const t = TOWER_COSTS[u.id];
  if (!t || !to) return 0;
  let sum = 0;
  for (let p = 0; p < 3; p++) {
    for (let tier = (from ? from[p] : 0) + 1; tier <= to[p]; tier++) {
      sum += scalePrice(t[PATH_KEYS[p]][tier - 1], mode);
    }
  }
  return sum;
}

// Total cost to place a unit and buy every upgrade up to `code`
function totalCost(u, code, mode) {
  return baseCost(u, mode) + (u.cat === "hero" ? 0 : upgradeCostBetween(u, null, code, mode));
}

// est = true marks a price that is only an estimate (newer towers/heroes); shown with a leading "~"
function money(n, est = false) {
  return `${est ? "~" : ""}$${Math.round(n).toLocaleString("en-US")}`;
}

const baseDesc = (id) => UPGRADE_DESC[id]?.base || null;
const upgradeDesc = (id, p, tier) => UPGRADE_DESC[id]?.tiers?.[p]?.[tier - 1] || null;

const upgradeName = (id, p, tier) => UPGRADE_NAMES[id]?.[p]?.[tier - 1] || `Tier ${tier}`;

// The name of the "headline" upgrade for a crosspath, e.g. 2-0-5 → The Tack Zone
function codeName(u, code) {
  if (u.cat === "hero") return u.paths[0].name;
  if (!code || code.every(d => d === 0)) return "Base tower";
  let best = 0;
  for (let p = 1; p < 3; p++) if (code[p] > code[best]) best = p;
  return upgradeName(u.id, best, code[best]);
}

// BTD6 crosspath rule: at most two paths, and only one past Tier 2
function crosspathProblem(code) {
  if (code.some(d => d < 0 || d > 5)) return "Tiers go from 0 to 5.";
  if (code.filter(d => d > 0).length > 2) return "Only two paths can be upgraded. Lower another path to 0 first.";
  if (code.filter(d => d > 2).length > 1) return "Only one path can go past Tier 2. Lower the other path first.";
  return null;
}

// =========================================================================
// 4. APPLICATION STATE
// =========================================================================
const state = {
  mapId: "monkey_meadow",
  modeId: "chimps",
  filterCat: "all",
  search: "",
  prefs: (() => { try { return { farm: false, afk: false, budget: false, noHero: false, ...JSON.parse(localStorage.getItem("btd6-planner-prefs") || "{}") }; } catch { return { farm: false, afk: false, budget: false, noHero: false }; } })(),
  // Challenges: limit = max monkeys including the hero (0 = no limit); lcc = least cash spent
  challenge: (() => { try { return { limit: 0, lcc: false, ...JSON.parse(localStorage.getItem("btd6-planner-challenge") || "{}") }; } catch { return { limit: 0, lcc: false }; } })()
};
// Short labels used as tags on strategies
function challengeTags() {
  const c = state.challenge || {};
  const tags = [];
  if (c.limit) tags.push(`${c.limit} monkey${c.limit > 1 ? "s" : ""}`);
  if (c.lcc) tags.push("Least cash");
  return tags;
}

const getMap = () => MAPS.find(m => m.id === state.mapId);
const getMode = () => MODES.find(m => m.id === state.modeId);
const getUnit = (id) => UNITS.find(u => u.id === id);

// Whether a unit can be used on the current map and mode
function checkEligibility(unit, map, mode) {
  const reasons = [];
  let blocked = false;
  let warning = null;

  if (mode.allowedClasses && unit.cat !== "hero" && !mode.allowedClasses.includes(unit.cat)) {
    blocked = true;
    reasons.push(`Not allowed in ${mode.name.split("(")[0].trim()}`);
  }
  if ((mode.chimps || mode.deflation) && unit.id === "banana_farm") {
    blocked = true;
    reasons.push("Disabled in CHIMPS / Deflation");
  }
  if (mode.chimps && unit.id === "benjamin") {
    warning = "Benjamin generates zero cash in CHIMPS (and Trojan loses cash)!";
  }
  if (!map.water && unit.water === "water") {
    blocked = true;
    reasons.push("No water on this map");
  }
  if (map.waterOnly && unit.water === "none") {
    warning = "Very limited land! Use 0-3-2 Arctic Wind, 5-2-0 Carrier Flagship, or 5-0-2 Lord of the Abyss to place land towers over water.";
  }
  return { blocked, warning, reasons };
}

// =========================================================================
// 5. NEXT-MOVE RECOMMENDATION ENGINE
// =========================================================================
function computeAggregateCoverage(chainIds) {
  const totals = { early: 0, camo: 0, lead: 0, purple: 0, ceramic: 0, moab: 0, ddt: 0, bad: 0, stall: 0, buff: 0, cleanup: 0 };
  chainIds.forEach(id => {
    const u = getUnit(id);
    if (!u) return;
    for (const k of Object.keys(totals)) {
      totals[k] = Math.min(4, totals[k] + (u.covers[k] || 0));
    }
  });
  return totals;
}

// ---- Affordability: what you can actually buy when you need it ----
// An opener is a tower that can hold the first rounds on its own AND fits in the starting cash.
// (e.g. CHIMPS starts on round 6 with $650, so a Dartling Gunner can't be the first tower.)
const isOpener = (u, mode) => !!u && u.cat !== "hero" && (u.covers.early || 0) >= 2 && baseCost(u, mode) <= startCash(mode);
const hasOpener = (ids, mode) => ids.some(id => isOpener(getUnit(id), mode));
// Rough cash earned from the start round up to (not including) round R
function cashBy(R, mode) {
  let cash = startCash(mode);
  for (let r = startRound(mode); r < R && r <= mode.endRound; r++) cash += roundIncome(r, mode);
  return cash;
}
const capAtRound = (r) => (PHASE_DEFS.find(p => r >= p.from && r <= p.to) || PHASE_DEFS[PHASE_DEFS.length - 1]).cap;

function analyzeSituation(chainIds, map, mode) {
  const cov = computeAggregateCoverage(chainIds);
  const gaps = [];
  const directives = [];

  if (cov.early < 2 && chainIds.length === 1) gaps.push("Weak Early Game (r6–20)");
  const noOpener = chainIds.length > 0 && !hasOpener(chainIds, mode);
  if (noOpener) gaps.push(`No affordable opener for round ${startRound(mode)}`);
  if (cov.camo < 2) gaps.push(mode.abr ? "Urgent Camo (ABR r5!)" : "Needs Camo Detection (r24/r33/r59)");
  if (cov.lead < 2) gaps.push(mode.abr ? "Urgent Lead (ABR r10!)" : "Needs Lead Popping (r28/r30)");
  if (cov.purple < 2) gaps.push("Vulnerable to Purple Bloons (r25+)");
  if (cov.ceramic < 3 && mode.endRound >= 60) gaps.push("Needs Grouped Ceramic Clear (r63/76/78)");
  if (cov.moab < 2 || (mode.doubleMoab && cov.moab < 3)) {
    gaps.push(mode.doubleMoab ? "Needs Heavy Double-HP MOAB Shred" : "Needs MOAB Single-Target (r40/60)");
  }
  if (mode.endRound >= 90 && cov.ddt < 3) gaps.push("DDT Threat (r90/95/99 — Camo+Lead+Fast)");
  if (mode.endRound >= 100 && cov.bad < 3) gaps.push("BAD Boss Layer Threat (r100)");
  if (mode.endRound >= 80 && cov.stall < 2) gaps.push("No Blimp Stall / Slow (r98 control)");

  if (mode.chimps) directives.push("CHIMPS: Farming & selling disabled — prioritize high-efficiency synergies & r95/98/100.");
  if (mode.halfCash) directives.push("Half Cash: Favor cheap, high-value T3/T4 carries over greedy Tier 5s.");
  if (mode.deflation) directives.push("Deflation ($20k): Build a tight 2–3 tower Alch/Village carry for r31–60.");
  if (mode.doubleMoab) directives.push("Double HP MOABs: Boost % damage, MOAB Maulers, First Strike & stall.");
  if (noOpener) {
    const first = getUnit(chainIds.find(id => getUnit(id)?.cat !== "hero") || chainIds[0]);
    directives.push(`You start round ${startRound(mode)} with ${money(startCash(mode))}${first && baseCost(first, mode) > startCash(mode) ? `, but ${first.name} costs ${money(baseCost(first, mode))}` : ""}. Open with a cheap tower that can hold the early rounds (like a Dart Monkey, Sub or Ninja) or you'll leak before you can afford the rest.`);
  }
  if (mode.abr) directives.push("ABR: Expect early Camo (r5), Lead (r10), Camo-Lead (r24) & Fortified MOAB (r40).");
  if (map.lanes > 1) directives.push(`${map.lanes}-Lane Map: Favor global-range (Sub, Sniper, Ace, Heli, Psi) or intersection anchors.`);
  if (map.obstacles) directives.push("Obstacles / LOS Blockers: Seeking projectiles, Wizard Guided Magic, Mortar, Ace, Heli, or Psi bypass walls.");
  if (map.waterOnly) directives.push("Water-Heavy Map: Anchor on Sub/Buccaneer/Brickell/Mermonkey or bridge with Arctic Wind.");
  const prefs = state.prefs || {};
  const econOK = mode.incomeAllowed && !mode.chimps && !mode.deflation;
  if (prefs.farm) directives.push(econOK
    ? "Farming: build Banana Farms early (Monkey Banks first), defend cheaply, then turn the extra cash into Tier 5s."
    : "Farming is on, but this mode doesn't allow income, so no farms are suggested.");
  if (prefs.afk) directives.push("Low micro: favouring towers that work on their own and avoiding ones that need constant ability use or manual aiming.");
  if (prefs.budget) directives.push("No Tier 5s: suggestions stop at Tier 4. Cheaper and steadier, but late rounds will be tougher.");
  if (prefs.noHero) directives.push("No hero: heroes aren't recommended. You can still add one yourself.");
  const ch = state.challenge || {};
  if (ch.limit) {
    directives.push(`${ch.limit}-monkey challenge: strategies use at most ${ch.limit} monkey${ch.limit > 1 ? "s" : ""}, counting the hero. Each one has to carry, so expect some weak spots.`);
    if (chainIds.length > ch.limit) directives.push(`You have ${chainIds.length} monkeys, which is over the ${ch.limit}-monkey limit.`);
  }
  if (ch.lcc) directives.push("Least cash: favours cheap towers and stops at Tier 4, adding only what's needed to cover each threat. Strategies are sorted cheapest first.");

  return { cov, gaps, directives };
}

let BAN = new Set(); // towers temporarily excluded while building alternative strategies

function recommendBranches(chainIds, map, mode) {
  const cov = computeAggregateCoverage(chainIds);
  const chainUnits = chainIds.map(getUnit).filter(Boolean);
  const hasHero = chainUnits.some(u => u.cat === "hero");
  const hasFarm = chainIds.includes("banana_farm");
  const alreadyCounts = {};
  chainIds.forEach(id => { alreadyCounts[id] = (alreadyCounts[id] || 0) + 1; });

  const candidates = [];

  for (const cand of UNITS) {
    const elig = checkEligibility(cand, map, mode);
    if (elig.blocked) continue;
    if (cand.cat === "hero" && hasHero) continue; // one hero per game
    if (cand.cat === "hero" && state.prefs?.noHero) continue;
    if (BAN.has(cand.id)) continue;

    const count = alreadyCounts[cand.id] || 0;
    const farmStyle = state.prefs?.farm && mode.incomeAllowed && !mode.chimps && !mode.deflation;
    const stackable = ["ninja", "druid", "sniper"].includes(cand.id) || (farmStyle && cand.id === "banana_farm");
    if (count >= 1 && !stackable) continue;
    if (count >= (farmStyle && cand.id === "banana_farm" ? 3 : 2)) continue;

    let score = 0;
    const reasons = [];
    let synergyReason = null;
    let suggestedPath = cand.paths[0]?.code || "";

    // 1. Direct synergies with towers already in the chain
    for (const u of chainUnits) {
      const hit = (u.synergies || []).find(s => s.target === cand.id);
      if (hit) {
        score += hit.score;
        synergyReason = hit.reason;
        suggestedPath = hit.path;
        reasons.push(`Synergizes with ${u.name}`);
      }
      const revHit = (cand.synergies || []).find(s => s.target === u.id);
      if (revHit && !hit) {
        score += Math.round(revHit.score * 0.85);
        synergyReason = revHit.reason;
        reasons.push(`Pairs well with ${u.name}`);
      }
    }

    // 2. Gap filling
    if (cov.early < 2) {
      score += cand.covers.early * 14;
      if (cand.covers.early >= 3) reasons.push("Strong early game");
    }
    if (cov.camo < 2) {
      score += cand.covers.camo * (mode.abr ? 22 : 16);
      if (cand.covers.camo >= 2) reasons.push("Solves Camo");
    }
    if (cov.lead < 2) {
      score += cand.covers.lead * (mode.abr ? 22 : 16);
      if (cand.covers.lead >= 2) reasons.push("Solves Lead");
    }
    if (cov.purple < 2 && cand.covers.purple >= 2) {
      score += 18;
      reasons.push("Pops Purples");
    }
    if (cov.ceramic < 3 && mode.endRound >= 60) {
      score += cand.covers.ceramic * 11;
      if (cand.covers.ceramic >= 3) reasons.push("r63/76/78 Ceramic clear");
    }
    if (cov.moab < 2 || (mode.doubleMoab && cov.moab < 3)) {
      score += cand.covers.moab * (mode.doubleMoab ? 18 : 12);
      if (cand.covers.moab >= 3) reasons.push(mode.doubleMoab ? "Double-HP MOAB shredder" : "MOAB killer");
    }
    if (mode.endRound >= 90 && cov.ddt < 3) {
      score += cand.covers.ddt * 15;
      if (cand.covers.ddt >= 3) reasons.push("DDT counter (r90–99)");
    }
    if (mode.endRound >= 100 && cov.bad < 3) {
      score += cand.covers.bad * 16;
      if (cand.covers.bad >= 3) reasons.push("r100 BAD DPS");
    }
    if (mode.endRound >= 80 && cov.stall < 2 && cand.covers.stall >= 2) {
      score += cand.covers.stall * 12;
      reasons.push("Blimp/Ceramic Stall");
    }

    // 3. Map geometry
    if (map.lanes > 1) {
      if (cand.range === "global") {
        score += 24;
        reasons.push("Global range for multi-lane");
      } else if (cand.range === "short" && map.id !== "balance") {
        score -= 16;
      }
    }
    if (map.obstacles && ["mortar", "ace", "heli", "wizard", "psi", "alchemist"].includes(cand.id)) {
      score += 14;
      reasons.push("Ignores/bypasses walls");
    }
    if (map.waterOnly) {
      if (cand.water !== "none") {
        score += 28;
        reasons.push("Fits water map");
      } else if (cand.id === "ice") {
        score += 26;
        reasons.push("Arctic Wind builds water platforms");
      } else {
        score -= 24;
      }
    } else if (map.water && cand.water === "water") {
      score += 8;
    }
    if (map.length === "short" && cand.covers.stall >= 2) score += 12;

    // 4. Mode modifiers
    if (mode.chimps) {
      if (cand.id === "benjamin") score -= 100;
      if (cand.id === "banana_farm") score -= 999;
      if (cand.id === "alchemist" && suggestedPath.includes("1-0-4")) suggestedPath = "4-2-0";
      if (cand.id === "buccaneer" && suggestedPath.includes("0-0-4")) suggestedPath = "5-2-0";
    }
    if (mode.deflation) {
      if (cand.income && cand.id !== "alchemist" && cand.id !== "village") score -= 60;
      if (["super", "dartling"].includes(cand.id)) score -= 25;
      if (["sniper", "alchemist", "village", "ninja", "wizard", "tack", "sub"].includes(cand.id)) score += 16;
    }
    if (mode.halfCash) {
      if (["super", "banana_farm"].includes(cand.id)) score -= 18;
      if (["sub", "ninja", "alchemist", "wizard", "tack", "sniper", "sauda", "quincy"].includes(cand.id)) score += 16;
    }
    if (mode.incomeAllowed && !mode.halfCash && !mode.deflation && !mode.chimps) {
      if (cand.id === "banana_farm" && !hasFarm && chainIds.length <= 2) {
        score += 36;
        reasons.push("Snowball economy allowed");
      }
      if (cand.id === "buccaneer" && map.water && chainIds.length <= 2) score += 18;
    }
    if (elig.warning) score -= 15;

    // 5. Playstyle toggles
    if (farmStyle) {
      if (cand.id === "banana_farm") { score += 90; reasons.push("Farming playstyle"); suggestedPath = count ? "4-2-0" : "2-3-0"; }
      if (cand.id === "benjamin") { score += 45; reasons.push("Boosts your farms"); }
      if (cand.id === "buccaneer" && map.water) { score += 30; suggestedPath = "0-0-4"; reasons.push("Merchantman income"); }
    }
    if (state.prefs?.afk) {
      const MICRO = { corvus: 60, geraldo: 50, mortar: 30, dartling: 30, ace: 15, heli: 10 };
      score -= MICRO[cand.id] || 0;
      if (["sub", "sniper", "ninja", "tack", "spike", "druid", "village", "alchemist", "ice", "glue"].includes(cand.id)) score += 8;
    }
    if (state.prefs?.budget) {
      if (cand.id === "super") score -= 25;
      const t = parseTarget(suggestedPath);
      if (t) suggestedPath = fmtCode(t.map(d => Math.min(d, 4)));
    }

    // 6. Challenges
    const ch = state.challenge || {};
    if (ch.limit) {
      // Few monkeys: each one has to carry a lot, so favour strong all-rounders and late-game power
      const c = cand.covers;
      score += (c.moab + c.bad + c.ddt + c.ceramic + c.camo + c.lead) * 4;
      if (cand.id === "banana_farm" || cand.id === "village") score -= 120;
      if (cand.cat === "hero") score += 10;
    }
    if (ch.lcc) {
      // Least cash: cheaper upgrades and cheaper towers win; no Tier 5s, no farms
      const t = parseTarget(suggestedPath);
      if (t) suggestedPath = fmtCode(t.map(d => Math.min(d, 4)));
      score -= totalCost(cand, parseTarget(suggestedPath), mode) / 400;
      if (cand.id === "banana_farm") score -= 200;
    }

    // 7. Affordability: can you actually buy it (at the tier that matters) before the threat it's for?
    if (cand.cat !== "hero" && !mode.deflation) {
      const threats = threatSchedule(mode).filter(t => cov[t.key] < t.req && (cand.covers[t.key] || 0) >= 2);
      if (threats.length) {
        const need = Math.min(...threats.map(t => t.round));
        const spent = chainUnits.reduce((sum, u) => sum + baseCost(u, mode), 0);
        const target = parseTarget(suggestedPath);
        const cost = baseCost(cand, mode) + (target ? upgradeCostBetween(cand, [0, 0, 0], clampCode(target, Math.min(capAtRound(need), 2)), mode) : 0);
        const short = cost - (cashBy(need, mode) - spent);
        if (short > 0) score -= Math.min(80, 25 + short / 40);
      }
    }

    candidates.push({
      unit: cand,
      score,
      suggestedPath,
      synergyReason,
      reasons: [...new Set(reasons)].slice(0, 3),
      warning: elig.warning
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  // No affordable opener yet: only suggest things you can buy with the starting cash
  if (!hasOpener(chainIds, mode)) {
    const affordable = candidates.filter(c => isOpener(c.unit, mode) || (c.unit.cat === "hero" && baseCost(c.unit, mode) <= startCash(mode)));
    if (affordable.some(c => c.unit.cat !== "hero")) {
      candidates.length = 0;
      affordable.forEach(c => {
        if (c.unit.cat !== "hero") c.reasons = ["Affordable opener", ...c.reasons.filter(r => r !== "Affordable opener")].slice(0, 3);
        candidates.push(c);
      });
    }
  }

  // Three distinct branches: best synergy, gap counter, economy / late closer
  const picked = [];
  const usedIds = new Set();

  if (candidates[0]) {
    picked.push({ ...candidates[0], branchType: "Best Synergy", badgeClass: "badge-synergy" });
    usedIds.add(candidates[0].unit.id);
  }

  const branch2 = candidates.find(c =>
    !usedIds.has(c.unit.id) &&
    (c.reasons.some(r => r.includes("Solves") || r.includes("DDT") || r.includes("Stall") || r.includes("MOAB") || r.includes("Ceramic")) ||
     ["village", "glue", "ice", "spike", "sub", "sniper", "wizard"].includes(c.unit.id))
  ) || candidates.find(c => !usedIds.has(c.unit.id));
  if (branch2) {
    picked.push({ ...branch2, branchType: "Fills a Gap", badgeClass: "badge-gap" });
    usedIds.add(branch2.unit.id);
  }

  let branch3 = null;
  if (mode.incomeAllowed && !mode.chimps && !mode.deflation && (!hasFarm || state.prefs?.farm)) {
    branch3 = candidates.find(c => !usedIds.has(c.unit.id) && (c.unit.id === "banana_farm" || (c.unit.id === "buccaneer" && map.water)));
  }
  if (branch3) {
    picked.push({ ...branch3, branchType: "Economy", badgeClass: "badge-econ" });
    usedIds.add(branch3.unit.id);
  } else {
    const latePick = candidates.find(c =>
      !usedIds.has(c.unit.id) &&
      (c.unit.covers.bad >= 2 || c.unit.covers.ddt >= 2 || c.unit.covers.buff >= 2)
    ) || candidates.find(c => !usedIds.has(c.unit.id));
    if (latePick) {
      picked.push({ ...latePick, branchType: mode.endRound >= 90 ? "Lategame Closer" : "Alt Carry", badgeClass: "badge-late" });
      usedIds.add(latePick.unit.id);
    }
  }

  return picked;
}

// =========================================================================
// 6. FULL GAME PLAN ENGINE
// =========================================================================
function startRound(mode) {
  if (mode.deflation) return 31;
  return ({ Easy: 1, Medium: 1, Hard: 3 })[mode.diff] ?? 6;
}

const PHASE_DEFS = [
  { id: "opening", name: "Opening",    from: 1,  to: 20,  cap: 2, color: "#5c9a35", icon: "", goal: "Survive the early rounds cheaply and build up cash." },
  { id: "early",   name: "Early Game", from: 21, to: 40,  cap: 3, color: "#3f8f9e", icon: "", goal: "Get camo detection and lead popping in place, then prepare for the first MOAB." },
  { id: "mid",     name: "Midgame",    from: 41, to: 63,  cap: 4, color: "#b9892a", icon: "", goal: "Turn your carry into a real damage dealer and get ready for ceramic waves." },
  { id: "late",    name: "Lategame",   from: 64, to: 85,  cap: 5, color: "#b8622f", icon: "", goal: "Save for Tier 5s, clear ceramic rushes and add blimp control." },
  { id: "end",     name: "Endgame",    from: 86, to: 100, cap: 5, color: "#8f3b4a", icon: "", goal: "Lock down the DDT rounds and finish the boss blimps." }
];

function buildPhases(mode) {
  const s = startRound(mode);
  const e = mode.endRound;
  const phases = PHASE_DEFS
    .map(p => ({ ...p, from: Math.max(p.from, s), to: Math.min(p.to, e), steps: [] }))
    .filter(p => p.from <= p.to);
  if (mode.halfCash) phases.forEach((p, i) => { if (i < phases.length - 1) p.cap = Math.min(p.cap, 4); });
  phases[phases.length - 1].cap = Math.max(phases[phases.length - 1].cap, 4);
  return phases;
}

// Rounds a tower must be ready for (used to decide WHEN to place it)
function threatSchedule(mode) {
  const s = startRound(mode);
  const end = mode.endRound;
  return [
    { key: "early",   round: s,                    req: 2 },
    { key: "camo",    round: mode.abr ? 5 : 24,    req: 2 },
    { key: "purple",  round: 25,                   req: 2 },
    { key: "lead",    round: mode.abr ? 10 : 28,   req: 2 },
    { key: "moab",    round: 40,                   req: mode.doubleMoab ? 3 : 2 },
    { key: "ceramic", round: end >= 63 ? 63 : 50,  req: 3, need: end >= 60 },
    { key: "stall",   round: 80,                   req: 2, need: end >= 80 },
    { key: "ddt",     round: 90,                   req: 3, need: end >= 90 },
    { key: "bad",     round: 100,                  req: 3, need: end >= 100 }
  ].filter(t => t.need !== false && t.round <= end)
   .map(t => ({ ...t, round: Math.max(t.round, s) }));
}

// Milestone rounds shown on the timeline and inside each phase
function keyRounds(mode) {
  const s = startRound(mode);
  const end = mode.endRound;
  const x2 = mode.doubleMoab ? " (2× HP)" : "";
  let list;
  if (mode.abr) {
    list = [
      { r: 5,  label: "Camo",           cls: "camo", tip: "ABR camo arrives very early — get detection now." },
      { r: 10, label: "Lead",           cls: "lead", tip: "ABR lead bloons — sharp darts bounce off." },
      { r: 24, label: "Camo Lead",      cls: "lead", tip: "Needs camo detection AND lead popping together." },
      { r: 40, label: "Fortified MOAB", cls: "moab", tip: "Fortified MOAB has double health." }
    ];
  } else {
    list = [
      { r: 24,  label: "Camo",         cls: "camo", tip: "First camo bloons — get detection." },
      { r: 28,  label: "Lead",         cls: "lead", tip: "Lead bloons — sharp attacks bounce off." },
      { r: 40,  label: "MOAB",         cls: "moab", tip: "First MOAB" + x2 + " — needs single-target damage." },
      { r: 60,  label: "BFB",          cls: "bfb",  tip: "First BFB" + x2 + " — a big health check." },
      { r: 63,  label: "Ceramic rush", cls: "cer",  tip: "Dense ceramic wave — needs area damage." },
      { r: 76,  label: "Ceramics",     cls: "cer",  tip: "Another heavy ceramic round." },
      { r: 78,  label: "Ceramic rush", cls: "cer",  tip: "Huge ceramic rush — a common leak point." },
      { r: 80,  label: "ZOMG",         cls: "zomg", tip: "First ZOMG" + x2 + "." },
      { r: 90,  label: "DDTs",         cls: "ddt",  tip: "DDTs: camo, lead, black and very fast." },
      { r: 95,  label: "DDTs",         cls: "ddt",  tip: "Heavy DDT round — slow them down." },
      { r: 98,  label: "Fortified",    cls: "zomg", tip: "Fortified BFBs & ZOMGs" + x2 + " — the hardest round for many runs." },
      { r: 100, label: "BAD",          cls: "bad",  tip: "The BAD boss blimp" + x2 + "." }
    ];
  }
  list = list.filter(k => k.r >= s && k.r <= end);
  if (!list.some(k => k.r === end)) list.push({ r: end, label: "Win!", cls: "end", tip: `Survive round ${end} to win.` });
  return list;
}

const parseTarget = (pathStr) => {
  const m = String(pathStr || "").match(/\d-\d-\d/);
  return m ? m[0].split("-").map(Number) : null;
};
const clampCode = (t, cap) => t.map(d => Math.min(d, cap));
const fmtCode = (t) => t.join("-");
const tierOf = (t) => Math.max(...t);

function pathNameFor(unit, code) {
  const p = unit.paths.find(p => p.code.includes(code)) || unit.paths[0];
  return p ? p.name : "";
}

// Best default path for a unit given what's already on the board
function defaultPathFor(id, chainIds) {
  const u = getUnit(id);
  let path = u.paths[0]?.code || "";
  let reason = null;
  chainIds.map(getUnit).filter(Boolean).forEach(p => {
    const s = (p.synergies || []).find(s => s.target === id);
    if (s && parseTarget(s.path)) { path = s.path; reason = s.reason; }
  });
  return { path, reason };
}

// seeds: [{ id, path, uid }] — towers the player has placed, in placement order
function buildGamePlan(seeds, map, mode) {
  const chain = [];
  const meta = [];
  const add = (id, info) => {
    info.covPrev = computeAggregateCoverage(chain);
    chain.push(id);
    meta.push(info);
  };

  // 1. Respect what the player has already placed (duplicates allowed)
  seeds.forEach((seed, i) => {
    const u = getUnit(seed.id);
    if (!u || checkEligibility(u, map, mode).blocked) return;
    if (u.cat === "hero" && chain.some(c => getUnit(c).cat === "hero")) return;
    const def = defaultPathFor(seed.id, chain);
    // Target = the path the player picked; if they haven't picked one, grow their current
    // upgrades toward the suggested crosspath (as long as the crosspath rules allow it)
    const cur = parseTarget(seed.path) || [0, 0, 0];
    let goal = cur;
    if (!seed.edited && u.cat !== "hero") {
      let sg = parseTarget(def.path) || parseTarget(u.paths[0]?.code) || cur;
      if (state.prefs?.budget || state.challenge?.lcc) sg = sg.map(d => Math.min(d, 4));
      const merged = cur.map((d, k) => Math.max(d, sg[k]));
      if (!crosspathProblem(merged)) goal = merged;
    }
    add(seed.id, {
      path: fmtCode(goal),
      current: cur,
      reason: def.reason || u.paths[0].role,
      source: i === 0 ? "Your starter" : "On your map",
      placed: true,
      uid: seed.uid
    });
  });
  const placedCount = chain.length;

  // 1b. Every plan must start with a tower you can afford on the first round that holds the early game.
  // Move one you already have to the front, or add the best affordable one.
  {
    let idx = chain.findIndex(id => isOpener(getUnit(id), mode));
    if (idx < 0 && !(state.challenge?.limit && chain.length >= state.challenge.limit)) {
      const rec = recommendBranches(chain, map, mode).find(r => isOpener(r.unit, mode) && !BAN.has(r.unit.id));
      const fallback = UNITS.filter(u => isOpener(u, mode) && !BAN.has(u.id) && !checkEligibility(u, map, mode).blocked)
        .sort((a, b) => b.covers.early - a.covers.early || baseCost(a, mode) - baseCost(b, mode))[0];
      const u = rec ? rec.unit : fallback;
      if (u) {
        const def = defaultPathFor(u.id, chain);
        add(u.id, {
          path: rec?.suggestedPath || def.path,
          reason: `Affordable with your ${money(startCash(mode))} starting cash and holds the early rounds while you save for the rest.`,
          source: "Opener"
        });
        idx = chain.length - 1;
      }
    }
    if (idx > 0) {
      chain.unshift(chain.splice(idx, 1)[0]);
      meta.unshift(meta.splice(idx, 1)[0]);
    }
    meta.forEach((m, i) => { m.covPrev = computeAggregateCoverage(chain.slice(0, i)); });
  }

  // 2. Fill the rest of the defense greedily with the recommendation engine
  const farm = getUnit("banana_farm");
  const farmAllowed = mode.incomeAllowed && !mode.chimps && !mode.deflation && !checkEligibility(farm, map, mode).blocked;
  let maxTowers = Math.max(placedCount + 1, (mode.endRound >= 90 ? 7 : mode.endRound >= 60 ? 6 : 5) + (state.prefs?.farm ? 2 : 0));
  if (state.challenge?.limit) maxTowers = Math.max(placedCount, state.challenge.limit);

  for (let guard = 0; chain.length < maxTowers && guard < 20; guard++) {
    const farmsWanted = state.prefs?.farm ? (mode.endRound >= 80 ? 3 : 2) : 1;
    const farmsHave = chain.filter(id => id === "banana_farm").length;
    const noFarms = state.challenge?.limit || state.challenge?.lcc;
    if (!noFarms && farmAllowed && farmsHave < farmsWanted && chain.length >= (state.prefs?.farm ? 1 : 2)) {
      add("banana_farm", {
        path: farmsHave && mode.endRound >= 60 ? (state.prefs?.budget ? "4-2-0" : "4-2-0") : "2-3-0",
        reason: chain.includes("benjamin")
          ? "Monkey Banks + Benjamin's Bank Hack snowball your cash for the late rounds."
          : "Farming is allowed: an early Monkey Bank pays for your Tier 5s later.",
        source: "Economy"
      });
      continue;
    }
    const { gaps } = analyzeSituation(chain, map, mode);
    // Stop once threats are covered, but always keep at least 2 non-hero towers that actually pop bloons
    // (farms and Villages don't count)
    const poppers = chain.filter(id => !["banana_farm", "village"].includes(id) && getUnit(id).cat !== "hero").length;
    if (state.challenge?.lcc && !state.challenge?.limit && gaps.length === 0 && chain.length >= Math.max(2, placedCount)) break;
    if (!state.challenge?.limit && gaps.length === 0 && chain.length >= Math.max(4, placedCount) && poppers >= 2) break;
    const recs = recommendBranches(chain, map, mode).filter(r => !chain.includes(r.unit.id) && r.unit.id !== "banana_farm");
    if (!recs.length) break;
    const pick = recs[0];
    add(pick.unit.id, {
      path: pick.suggestedPath,
      reason: pick.synergyReason || `Covers ${(pick.reasons.join(", ") || "remaining gaps").toLowerCase()}.`,
      source: pick.reasons[0] || "Recommended"
    });
  }

  // 3. Decide WHEN each tower goes down (just before the first threat it solves)
  const s = startRound(mode);
  const threats = threatSchedule(mode);
  const phases = buildPhases(mode);
  const phaseIndexFor = (r) => {
    const idx = phases.findIndex(p => r >= p.from && r <= p.to);
    return idx >= 0 ? idx : (r < phases[0].from ? 0 : phases.length - 1);
  };
  const LEAD_TIME = 4;
  let lastRound = s;

  const placements = chain.map((id, i) => {
    const u = getUnit(id);
    const m = meta[i];
    let need;
    let solves = [];
    if (i === 0 || u.cat === "hero" || id === "banana_farm") {
      need = s;
    } else {
      const hits = threats.filter(t => m.covPrev[t.key] < t.req && (u.covers[t.key] || 0) >= 2);
      solves = hits.map(t => t.key);
      need = hits.length ? Math.max(s, Math.min(...hits.map(t => t.round)) - LEAD_TIME) : lastRound;
      lastRound = Math.max(lastRound, need);
    }
    let target = parseTarget(m.path) || parseTarget(u.paths[0]?.code);
    if ((state.prefs?.budget || state.challenge?.lcc) && !m.placed && target) target = target.map(d => Math.min(d, 4));
    return { id, u, meta: m, need, solves, phaseIdx: phaseIndexFor(need), target, order: i };
  });

  // 4. Turn placements into per-phase steps (place, then upgrade as tier caps rise)
  placements.forEach(pl => {
    if (pl.u.cat === "hero") {
      phases[pl.phaseIdx].steps.push({ kind: "hero", pl });
      return;
    }
    let prev = null;
    for (let pi = pl.phaseIdx; pi < phases.length; pi++) {
      if (!pl.target) {
        if (pi === pl.phaseIdx) phases[pi].steps.push({ kind: "place", pl, code: null });
        break;
      }
      const code = clampCode(pl.target, phases[pi].cap);
      const done = fmtCode(code) === fmtCode(pl.target);
      if (pi === pl.phaseIdx) {
        phases[pi].steps.push({ kind: pl.id === "banana_farm" ? "econ" : "place", pl, code, done });
      } else if (fmtCode(code) !== fmtCode(prev)) {
        phases[pi].steps.push({ kind: "upgrade", pl, code, from: prev, done });
      }
      prev = code;
      if (done) break;
    }
    pl.finalCode = prev;
  });
  const kindOrder = { hero: 0, econ: 1, place: 2, upgrade: 3 };
  const rank = (st) => st.pl.order === 0 && st.kind === "place" && isOpener(st.pl.u, mode) ? -1 : kindOrder[st.kind];
  phases.forEach(p => p.steps.sort((a, b) => rank(a) - rank(b) || a.pl.order - b.pl.order));

  // 5. Milestones per phase
  const milestones = keyRounds(mode);
  phases.forEach(p => { p.milestones = milestones.filter(k => k.r >= p.from && k.r <= p.to); });

  // 6. Summary
  const nonSupport = placements.filter(p => p.u.cat !== "hero" && p.id !== "banana_farm");
  const carry = nonSupport.slice().sort((a, b) => {
    const sc = u => u.covers.moab + u.covers.bad + u.covers.ceramic + u.covers.ddt;
    return sc(b.u) - sc(a.u);
  })[0];
  const hero = placements.find(p => p.u.cat === "hero");

  return {
    chain, placements, phases, milestones,
    start: s, end: mode.endRound,
    hero: hero ? hero.u : null,
    carry: carry ? carry.u : null,
    coverage: computeAggregateCoverage(chain),
    gaps: analyzeSituation(chain, map, mode).gaps,
    directives: analyzeSituation(chain, map, mode).directives
  };
}

// =========================================================================
// 7. MONKEY PORTRAITS (optional images, with a drawn fallback)
// =========================================================================
const CAT_COLOR = { hero: "#ff4f9a", primary: "#2f9bff", military: "#43c440", magic: "#a056ff", support: "#ff9a1f" };
const CAT_DARK = { hero: "#b8175f", primary: "#1258ad", military: "#1f761c", magic: "#5b1bbd", support: "#bf5c00" };
const CAT_LABEL = { hero: "Hero", primary: "Primary", military: "Military", magic: "Magic", support: "Support" };
const RANGE_PCT = { short: 0.11, medium: 0.16, long: 0.23 };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shortName = (u) => u.name.replace(" (Prince Adam)", "");

// ---------- Portraits (from images/manifest.js) ----------
// The manifest maps each tower to its base image ("000") and every single-path tier
// ("100"…"500", "010"…"050", "001"…"005"), and each hero to its level portraits.
const MANIFEST = window.PORTRAIT_MANIFEST || { towers: {}, heroes: {} };
const imgLoaded = {};
const imgFailed = {};

// A crosspath shows the art of its main (highest) path, like the game does: 2-0-5 → "005"
function portraitKey(code) {
  if (!code || code.every(d => !d)) return "000";
  let best = 0;
  for (let p = 1; p < 3; p++) if (code[p] > code[best]) best = p;
  const k = [0, 0, 0];
  k[best] = code[best];
  return k.join("");
}

function portraitFile(u, code, level) {
  if (u.cat === "hero") {
    const h = MANIFEST.heroes[u.id];
    if (!h) return null;
    if (level) {
      const lv = Object.keys(h).map(Number).filter(n => n <= level).sort((x, y) => y - x)[0];
      if (lv) return h[lv];
    }
    return h[1] || h[Object.keys(h)[0]];
  }
  const t = MANIFEST.towers[u.id];
  if (!t) return null;
  const want = t[portraitKey(code)];
  return (want && !imgFailed[want]) ? want : (t["000"] || null);
}

const imgUrl = (f) => "images/" + f.split("/").map(encodeURIComponent).join("/");

function onPortraitLoad(img) {
  imgLoaded[img.dataset.file] = true;
  updatePortraitStatus();
}
function onPortraitError(img) {
  imgFailed[img.dataset.file] = true;
  img.parentElement.classList.add("no-img");
  img.remove();
  updatePortraitStatus();
}

let portraitTimer;
function updatePortraitStatus() {
  clearTimeout(portraitTimer);
  portraitTimer = setTimeout(() => {
    const el = document.getElementById("portrait-status");
    if (!el) return;
    const base = UNITS.map(u => ({ u, f: portraitFile(u, null, 1) }));
    const missing = base.filter(x => !x.f || imgFailed[x.f]).map(x => shortName(x.u));
    const loaded = base.filter(x => x.f && imgLoaded[x.f]).length;
    if (!missing.length && loaded) el.textContent = `Portraits: all ${loaded} monkeys and heroes loaded, with upgrade art.`;
    else if (missing.length === UNITS.length) el.textContent = `Using drawn placeholder monkeys. To show tower portraits, add your own images (see images/README.md).`;
    else if (missing.length) el.textContent = `Portraits: ${UNITS.length - missing.length}/${UNITS.length} found. Missing: ${missing.join(", ")}.`;
  }, 500);
}

function fallbackMonkey(u) {
  const hero = u.cat === "hero";
  const topper = hero
    ? `<path d="M33 33 L36 17 L44 27 L50 13 L56 27 L64 17 L67 33 Z" fill="url(#gold)" stroke="#b87400" stroke-width="1.5" stroke-linejoin="round"/>
       <circle cx="50" cy="14" r="2.6" fill="#fff6b0"/>`
    : `<path d="M30 44 Q50 29 70 44 L70 37 Q50 22 30 37 Z" fill="${CAT_COLOR[u.cat]}" stroke="${CAT_DARK[u.cat]}" stroke-width="1.2"/>
       <path d="M34 37 Q50 26 66 37" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.6" stroke-linecap="round"/>`;
  return `<svg class="fb" viewBox="0 0 100 100" draggable="false">
    <ellipse cx="50" cy="90" rx="26" ry="6" fill="rgba(0,0,0,.3)"/>
    <circle cx="27" cy="55" r="10" fill="url(#fur)"/><circle cx="27" cy="55" r="5.5" fill="url(#skin)"/>
    <circle cx="73" cy="55" r="10" fill="url(#fur)"/><circle cx="73" cy="55" r="5.5" fill="url(#skin)"/>
    <ellipse cx="50" cy="80" rx="17" ry="10" fill="url(#fur)"/>
    <circle cx="50" cy="54" r="24" fill="url(#fur)"/>
    <circle cx="43" cy="52" r="8.5" fill="url(#skin)"/><circle cx="57" cy="52" r="8.5" fill="url(#skin)"/>
    <ellipse cx="50" cy="63" rx="13" ry="9.5" fill="url(#skin)"/>
    <ellipse cx="43" cy="52" rx="3" ry="3.9" fill="#1d1208"/><ellipse cx="57" cy="52" rx="3" ry="3.9" fill="#1d1208"/>
    <circle cx="44.1" cy="50.4" r="1.2" fill="#fff"/><circle cx="58.1" cy="50.4" r="1.2" fill="#fff"/>
    <circle cx="47.6" cy="60.5" r="1" fill="#7a3d14"/><circle cx="52.4" cy="60.5" r="1" fill="#7a3d14"/>
    <path d="M44 65.5 Q50 70.5 56 65.5" fill="none" stroke="#6b3410" stroke-width="2.4" stroke-linecap="round"/>
    ${topper}
  </svg>`;
}

// A portrait PNG (no circle). code = crosspath like [4,0,2]; level = hero level. Falls back to a drawn monkey.
function avatar(u, size = 48, code = null, level = null) {
  const f = portraitFile(u, code, level);
  if (!f || imgFailed[f]) {
    return `<span class="mk no-img" style="--sz:${size}px" aria-hidden="true">${fallbackMonkey(u)}</span>`;
  }
  return `<span class="mk" style="--sz:${size}px" aria-hidden="true"><img src="${imgUrl(f)}" alt="" draggable="false" loading="lazy"
    data-file="${esc(f)}" onload="onPortraitLoad(this)" onerror="onPortraitError(this)">${fallbackMonkey(u)}</span>`;
}

function coverageMetrics(mode) {
  return [
    { key: "early", label: "Early game", req: 2 },
    { key: "camo", label: mode.abr ? "Camo (r5+)" : "Camo (r24+)", req: 2 },
    { key: "lead", label: mode.abr ? "Lead (r10+)" : "Lead (r28+)", req: 2 },
    { key: "purple", label: "Purple (r25+)", req: 2 },
    { key: "ceramic", label: "Ceramics (r63)", req: mode.endRound >= 60 ? 3 : 1 },
    { key: "moab", label: mode.doubleMoab ? "2× HP MOABs" : "MOABs (r40+)", req: mode.doubleMoab ? 3 : 2 },
    { key: "ddt", label: "DDTs (r90+)", req: mode.endRound >= 90 ? 3 : 0 },
    { key: "bad", label: "BAD (r100)", req: mode.endRound >= 100 ? 3 : 0 },
    { key: "stall", label: "Stall / Control", req: mode.endRound >= 80 ? 2 : 0 }
  ];
}

function renderCoverage(el, ids) {
  const mode = getMode();
  const cov = computeAggregateCoverage(ids);
  el.innerHTML = coverageMetrics(mode).map(m => {
    const val = cov[m.key];
    const pct = Math.min(100, Math.round((val / 3) * 100));
    let color = "var(--green)", status = m.req === 0 ? "Optional" : "Ready ✓", txt = "var(--green-dark)";
    if (val < m.req) {
      color = val === 0 ? "var(--red)" : "var(--yellow)";
      txt = val === 0 ? "#ff8f82" : "#ffe07a";
      status = val === 0 ? "Gap!" : "Partial";
    }
    if (m.req === 0 && val === 0) { color = "rgba(255,255,255,.15)"; txt = "var(--text-muted)"; }
    return `<div class="cov-item">
      <div class="cov-label"><span>${m.label}</span><strong style="color:${txt}">${status}</strong></div>
      <div class="cov-bar"><div class="cov-fill" style="width:${Math.max(pct, 4)}%; background:${color};"></div></div>
    </div>`;
  }).join("");
}

function renderTimeline(plan, mode) {
  const el = $("timeline");
  const W = Math.max(320, el.clientWidth || 700);
  const span = Math.max(1, plan.end - plan.start);
  const xOf = (r) => ((Math.min(Math.max(r, plan.start), plan.end) - plan.start) / span) * W;

  // Put labels into rows so none overlap and none spill past the edges
  function layout(items, widthOf, gap = 8) {
    const rows = [];
    items.forEach(it => {
      const w = widthOf(it);
      it.w = w;
      it.cx = Math.min(Math.max(it.x, w / 2), W - w / 2);
      let row = rows.findIndex(end => end + gap <= it.cx - w / 2);
      if (row < 0) { row = rows.length; rows.push(-Infinity); }
      rows[row] = it.cx + w / 2;
      it.row = row;
    });
    return rows.length;
  }

  // Milestones above the track
  const miles = plan.milestones.map(k => ({ ...k, x: xOf(k.r) }));
  const mRows = layout(miles, k => Math.max(46, (`R${k.r} ${k.label}`).length * 6.4 + 18));
  const M_ROW = 30, TOP = mRows * M_ROW + 8, TRACK = 26;

  // Your purchases below the track (one marker per plan step)
  const steps = [];
  plan.phases.forEach(ph => ph.steps.forEach(st => { if (st.round != null) steps.push({ st, x: xOf(st.round) }); }));
  steps.sort((a, b) => a.x - b.x);
  const sRows = layout(steps, () => 40, 4);
  const S_TOP = TOP + TRACK + 44, S_ROW = 58;
  const H = S_TOP + Math.max(1, sRows) * S_ROW + 4;

  const track = plan.phases.map(p => {
    const x1 = xOf(p.from), x2 = p.to >= plan.end ? W : xOf(p.to + 1);
    const wide = x2 - x1 > p.name.length * 7 + 16;
    return `<div class="tl2-phase" style="left:${x1}px;width:${Math.max(2, x2 - x1)}px;background:${p.color}" title="${esc(`${p.name}: rounds ${p.from}–${p.to}`)}">${wide ? esc(p.name) : ""}</div>`;
  }).join("");

  const ticks = [];
  for (let r = Math.ceil(plan.start / 10) * 10; r <= plan.end; r += 10) ticks.push(r);
  if (!ticks.includes(plan.start)) ticks.unshift(plan.start);
  if (!ticks.includes(plan.end)) ticks.push(plan.end);
  const tickHtml = ticks.filter((r, i, a) => i === 0 || i === a.length - 1 || (xOf(r) - xOf(a[i - 1]) > 24 && xOf(a[a.length - 1]) - xOf(r) > 24))
    .map((r, i, a) => `<div class="tl2-tick ${i === 0 ? "first" : i === a.length - 1 ? "last" : ""}" style="left:${xOf(r)}px;top:${TOP + TRACK + 3}px">${r}</div>`).join("");

  const mileHtml = miles.map(k => {
    const y = TOP - (k.row + 1) * M_ROW;
    return `<div class="tl2-stem" style="left:${k.x}px;top:${y + 22}px;height:${TOP - y - 22}px"></div>
      <div class="tl2-mile" style="left:${k.cx - k.w / 2}px;top:${y}px;width:${k.w}px" title="${esc(`Round ${k.r}: ${k.tip}`)}">
        <span class="bloon bl-${k.cls}"></span><b>R${k.r}</b> ${esc(k.label)}</div>`;
  }).join("");

  const stepHtml2 = steps.map(s => {
    const y = S_TOP + s.row * S_ROW;
    const st = s.st;
    const title = `${st.kind === "upgrade" ? "Upgrade" : "Place"} ${st.pl.u.name}${st.code ? " " + fmtCode(st.code) : ""}: ~round ${st.round}`;
    return `<div class="tl2-pin" style="left:${s.x}px;top:${TOP + TRACK}px;height:${y - TOP - TRACK + 4}px"></div>
      <div class="tl2-step ${st.pl.meta.placed ? "" : "sugg"}" style="left:${s.cx - 20}px;top:${y}px" title="${esc(title)}">
        ${avatar(st.pl.u, 36, st.code, 1)}<span class="tl2-r">R${st.round}</span></div>`;
  }).join("");

  el.style.height = H + "px";
  el.innerHTML = `<div class="tl2-track" style="top:${TOP}px;height:${TRACK}px">${track}</div>${tickHtml}${mileHtml}${stepHtml2}
    <div class="tl2-axis" style="top:${S_TOP - 22}px">Your purchases (when you can afford them)</div>`;
  $("timeline-note").textContent = mode.id === "apopalypse"
    ? "Apopalypse sends rounds back-to-back, so treat these as rough timings."
    : "Hover any marker for details";
}

function copyPlan() {
  if (!currentPlan) return;
  const map = getMap(), mode = getMode();
  const lines = [`BTD6 Game Plan — ${map.name} / ${mode.name}`, ""];
  currentPlan.phases.forEach(p => {
    lines.push(`== ${p.name} (Rounds ${p.from}–${p.to}) — spend ${money(p.spend)}, total ${money(p.runningTotal)} ==`);
    if (p.milestones.length) lines.push(`Watch for: ${p.milestones.map(k => `R${k.r} ${k.label}`).join(", ")}`);
    p.steps.forEach(st => {
      const code = st.code ? ` ${fmtCode(st.code)}` : "";
      const verb = { hero: "Place hero", econ: "Place", place: "Place", upgrade: st.done ? "Finish" : "Upgrade" }[st.kind];
      lines.push(`- ${verb} ${st.pl.u.name}${code} (${st.kind === "upgrade" ? "+" : ""}${money(st.cost)}${st.round ? `, ~round ${st.round}` : ""})`);
    });
    if (!p.steps.length) lines.push("- Save cash, use abilities on key rounds");
    lines.push("");
  });
  (navigator.clipboard?.writeText(lines.join("\n")) || Promise.reject())
    .then(() => toast("Plan copied to clipboard"))
    .catch(() => toast("Couldn't copy. Your browser blocked clipboard access"));
}

let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}


// =========================================================================
// 8. DEFENSE STATE
// =========================================================================
Object.assign(state, { placed: [], history: [], openUid: null, justDropped: null });
let uidSeq = 0;

// ---- Save / restore the current session (map, mode and defense) between visits ----
const SESSION_KEY = "btd6-planner-session";
function saveSession() {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ mapId: state.mapId, modeId: state.modeId, placed: state.placed }));
  } catch {}
}
function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!s) return;
    if (MAPS.some(m => m.id === s.mapId)) state.mapId = s.mapId;
    if (MODES.some(m => m.id === s.modeId)) state.modeId = s.modeId;
    if (Array.isArray(s.placed)) {
      state.placed = s.placed
        .filter(p => p && UNITS.some(u => u.id === p.id))
        .map(p => ({ uid: ++uidSeq, id: p.id, path: typeof p.path === "string" ? p.path : null, edited: !!p.edited }));
    }
  } catch {}
}
let currentRecs = [];
let currentPlan = null;

const $ = (id) => document.getElementById(id);
const zoneEl = $("dropzone");
const shopEl = $("shop");
const upDialog = $("upgrade-dialog");
const chainIds = () => state.placed.map(p => p.id);
const seeds = () => state.placed.map(p => ({ id: p.id, path: p.path, uid: p.uid, edited: !!p.edited }));
const placedHero = () => state.placed.find(p => getUnit(p.id).cat === "hero");
const findPlaced = (uid) => state.placed.find(p => p.uid === uid);
const PATH_LABELS = ["Top", "Middle", "Bottom"];

// Undo history: each entry is a snapshot of the defense plus the map and mode
function pushHistory() {
  state.history.push(JSON.stringify({ placed: state.placed, mapId: state.mapId, modeId: state.modeId }));
  if (state.history.length > 80) state.history.shift();
}

// What the planner would pick for this monkey, given the monkeys placed before it
function suggestedCode(p) {
  const u = getUnit(p.id);
  if (u.cat === "hero") return null;
  const before = state.placed.slice(0, state.placed.indexOf(p)).map(q => q.id);
  const t = parseTarget(defaultPathFor(p.id, before).path) || parseTarget(u.paths[0]?.code) || [0, 0, 0];
  return (state.prefs?.budget || state.challenge?.lcc) ? t.map(d => Math.min(d, 4)) : t;
}

function addUnit(id, index, pathHint) {
  const map = getMap(), mode = getMode();
  const u = getUnit(id);
  const elig = checkEligibility(u, map, mode);
  if (elig.blocked) { toast(`${shortName(u)}: ${elig.reasons[0]}`); return; }
  pushHistory();
  if (u.cat === "hero") {
    const old = placedHero();
    if (old && old.id === id) { state.history.pop(); toast("You can only have one of each hero"); return; }
    if (old) {
      index = Math.min(index, state.placed.indexOf(old));
      state.placed = state.placed.filter(p => p !== old);
      toast(`Swapped hero: ${shortName(getUnit(old.id))} → ${shortName(u)}`);
    }
  }
  // Monkeys arrive un-upgraded; the suggested crosspath is shown as a star button on the card
  const path = u.cat === "hero" ? null : "0-0-0";
  const uid = ++uidSeq;
  state.placed.splice(Math.max(0, Math.min(index, state.placed.length)), 0, { uid, id, path, edited: false });
  state.justDropped = uid;
  renderAll();
}

function removeUnit(uid) {
  const p = findPlaced(uid);
  if (!p) return;
  pushHistory();
  state.placed = state.placed.filter(q => q.uid !== uid);
  if (state.openUid === uid) { upDialog.close(); state.openUid = null; }
  toast(`Removed ${shortName(getUnit(p.id))}`);
  renderAll();
}

function moveUnit(uid, toIndex) {
  const from = state.placed.findIndex(p => p.uid === uid);
  if (from < 0) return;
  const target = toIndex > from ? toIndex - 1 : toIndex;
  if (target === from) return;
  pushHistory();
  const [p] = state.placed.splice(from, 1);
  state.placed.splice(target, 0, p);
  renderAll();
}

// =========================================================================
// 9. RENDERING
// =========================================================================
const mapSelect = $("map-select");
const modeSelect = $("mode-select");

function initSelectors() {
  ["Beginner", "Intermediate", "Advanced", "Expert"].forEach(d => {
    const grp = document.createElement("optgroup");
    grp.label = `${d} Maps`;
    MAPS.filter(m => m.diff === d).forEach(m => grp.appendChild(new Option(m.name, m.id)));
    mapSelect.appendChild(grp);
  });
  mapSelect.value = state.mapId;
  MODES.forEach(m => modeSelect.appendChild(new Option(m.name, m.id)));
  modeSelect.value = state.modeId;
  $("synergy-list").innerHTML = WIKI_SYNERGY_CARDS
    .map(s => `<div class="syn-card"><strong>${esc(s.title)}</strong>${esc(s.text)}</div>`).join("");
  $("brand-avatar").innerHTML = avatar(getUnit("dart"), 50);
}

function renderRules() {
  const map = getMap(), mode = getMode();
  $("rule-pills").innerHTML = `
    <span class="pill info" title="${esc(map.note)}">${esc(map.name)}</span>
    <span class="pill ${map.water ? "ok" : "warn"}">${map.waterOnly ? "Mostly water" : map.water ? "Water" : "No water"}</span>
    <span class="pill">${map.lanes} ${map.lanes === 1 ? "lane" : "lanes"}</span>
    ${map.obstacles ? '<span class="pill warn">Line-of-sight blockers</span>' : ""}
    <span class="pill info" title="${esc(mode.note)}">Rounds ${startRound(mode)}–${mode.endRound}</span>
    <span class="pill ${mode.incomeAllowed ? "ok" : "danger"}">${mode.incomeAllowed ? "Farming OK" : "No farming"}</span>
    ${mode.allowedClasses ? `<span class="pill warn">${CAT_LABEL[mode.allowedClasses[0]]} only</span>` : ""}
    ${mode.halfCash ? '<span class="pill danger">Half cash</span>' : ""}
    ${mode.doubleMoab ? '<span class="pill danger">2× MOAB HP</span>' : ""}
    ${mode.abr ? '<span class="pill warn">Alt rounds</span>' : ""}
    <span class="pill" title="Prices scale with difficulty">Prices ×${priceMult(mode)}</span>`;
}

function renderShop() {
  const map = getMap(), mode = getMode();
  const q = state.search.trim().toLowerCase();
  const recIds = new Set(currentRecs.map(r => r.unit.id));
  const counts = {};
  state.placed.forEach(p => { counts[p.id] = (counts[p.id] || 0) + 1; });
  const list = UNITS.filter(u => (state.filterCat === "all" || u.cat === state.filterCat) && (!q || u.name.toLowerCase().includes(q)));
  if (!list.length) { $("shop-grid").innerHTML = `<div class="empty-note">No monkeys match “${esc(state.search)}”.</div>`; return; }
  const hero = placedHero();
  $("shop-grid").innerHTML = list.map(u => {
    const elig = checkEligibility(u, map, mode);
    const rec = recIds.has(u.id) && !elig.blocked;
    const cls = ["shop-tile", elig.blocked ? "disabled" : "", rec ? "recommended" : ""].join(" ");
    const sub = elig.blocked ? elig.reasons[0] : u.cat === "hero" && hero && hero.id !== u.id ? "Swap hero" : CAT_LABEL[u.cat];
    const tip = elig.blocked ? elig.reasons.join(" • ") : `Drag into your defense • ${u.paths[0]?.role || ""}`;
    return `<button class="${cls}" ${elig.blocked ? 'aria-disabled="true"' : 'data-drag="shop"'} data-unit="${u.id}" title="${esc(tip)}" draggable="false"
              aria-label="${esc(shortName(u))}, ${money(baseCost(u, mode))}. Press Enter to add.">
      ${rec ? '<span class="rec-flag">Next</span>' : ""}
      ${counts[u.id] ? `<span class="count-flag">${counts[u.id]}</span>` : ""}
      ${avatar(u, 66)}
      <span class="u-name">${esc(shortName(u))}</span>
      <span class="price">${money(baseCost(u, mode), isEstimate(u))}</span>
      <span class="u-sub">${esc(sub)}</span>
    </button>`;
  }).join("");
}

function pipsHtml(code) {
  return `<div class="pips">${[0, 1, 2].map(p => `<div class="pip-row"><span>${"TMB"[p]}</span>${[1, 2, 3, 4, 5].map(t =>
    `<span class="pip ${code[p] >= t ? "on" : ""} ${t === 5 ? "t5" : ""}"></span>`).join("")}</div>`).join("")}</div>`;
}

// Small star button showing the planner's suggested crosspath; click to apply it
function suggestButton(p, u, code) {
  const sugg = suggestedCode(p);
  if (!sugg || fmtCode(sugg) === fmtCode(code)) return "";
  const label = `Suggested crosspath: ${fmtCode(sugg)} ${codeName(u, sugg)} (${money(totalCost(u, sugg, getMode()), isEstimate(u))}). Click to apply.`;
  return `<button class="dc-sugg" data-suggest="${p.uid}" title="${esc(label)}" aria-label="${esc(label)}"><svg class="ico-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>${fmtCode(sugg)}</button>`;
}

function renderZone() {
  const mode = getMode();
  const addTile = `<button class="add-tile" id="add-tile" aria-label="Add a monkey" title="Add a monkey"><span class="plus" aria-hidden="true"></span></button>`;
  zoneEl.classList.toggle("is-empty", !state.placed.length);
  if (!state.placed.length) {
    zoneEl.innerHTML = addTile;
    return;
  }
  zoneEl.innerHTML = state.placed.map((p, i) => {
    const u = getUnit(p.id);
    const hero = u.cat === "hero";
    const code = parseTarget(p.path) || [0, 0, 0];
    const cost = totalCost(u, code, mode);
    return `<div class="def-card ${p.uid === state.justDropped ? "just-dropped" : ""}" role="button" tabindex="0" data-drag="card" data-uid="${p.uid}"
              aria-label="${esc(u.name)}${hero ? "" : " " + fmtCode(code)}. Enter to upgrade, arrow keys to reorder, Delete to remove.">
      <span class="dc-num">${i + 1}</span>
      <button class="dc-x" data-remove="${p.uid}" aria-label="Remove ${esc(u.name)}" title="Remove">✕</button>
      <div class="dc-art">${avatar(u, 92, code)}</div>
      <div><div class="dc-name">${esc(shortName(u))}</div><div class="dc-sub">${esc(codeName(u, code))}</div></div>
      ${hero ? `<div class="pill-row"><span class="pill">Hero</span><span class="pill">Levels 1–20 for free</span></div>` : pipsHtml(code)}
      <div class="dc-foot">
        ${hero ? `<span class="dc-tag mine">${i === 0 ? "Opener" : "Hero"}</span>` : `<span class="code">${fmtCode(code)}</span>`}
        <span class="price">${money(cost, isEstimate(u))}</span>
        ${hero ? "" : suggestButton(p, u, code)}
      </div>
      <div class="dc-cta">${hero ? "Tap for hero info" : "Tap to upgrade"}</div>
    </div>`;
  }).join("") + addTile;
  state.justDropped = null;
}

function renderSpend() {
  const mode = getMode();
  const est = state.placed.some(p => isEstimate(getUnit(p.id)));
  const placeOnly = state.placed.reduce((s, p) => s + baseCost(getUnit(p.id), mode), 0);
  const full = state.placed.reduce((s, p) => s + totalCost(getUnit(p.id), parseTarget(p.path), mode), 0);
  const over = mode.deflation && full > 20000;
  $("spend-chips").innerHTML = `
    <span class="spend-chip" title="Placement cost only">To place<b>${money(placeOnly, est)}</b></span>
    <span class="spend-chip ${over ? "over" : ""}" title="Including every upgrade you've chosen">With upgrades<b>${money(full, est)}</b></span>
    ${mode.deflation ? `<span class="spend-chip ${over ? "over" : ""}">Budget<b>$20,000</b></span>` : ""}`;
}

function renderStrategy() {
  const map = getMap(), mode = getMode();
  const ids = chainIds();
  const empty = !ids.length;
  $("rec-title").textContent = empty ? "Good Openers" : "Best Next Moves";
  const atLimit = state.challenge?.limit && ids.length >= state.challenge.limit;
  $("rec-list").innerHTML = atLimit
    ? `<div class="phase-empty">You've reached your ${state.challenge.limit}-monkey limit. Upgrade the monkeys you have, or raise the limit in Challenge.</div>`
    : currentRecs.length ? currentRecs.map((rec, i) => {
    // Openers are shown as the plain 0-0-0 tower, not its fully upgraded version
    const code = rec.unit.cat === "hero" ? null : (empty ? [0, 0, 0] : parseTarget(rec.suggestedPath));
    const cost = rec.unit.cat === "hero" ? baseCost(rec.unit, mode) : totalCost(rec.unit, code, mode);
    const reasonText = rec.synergyReason || `Fills key gaps (${rec.reasons.join(", ") || "balanced support"}) on ${map.name}.`;
    return `<div class="rec-card" data-drag="rec" data-unit="${rec.unit.id}" data-path="${esc(code ? fmtCode(code) : "")}" tabindex="0" title="Drag into your defense">
      <span class="rec-rank">#${i + 1}</span>
      <div class="node-header">${avatar(rec.unit, 66, code)}
        <div class="grow"><h3 class="node-title">${esc(rec.unit.name)}</h3>
        <span class="branch-badge ${rec.badgeClass}">${empty ? "Opener" : rec.branchType}</span></div>
      </div>
      <div class="path-box">
        <span>${code ? `<span class="code">${fmtCode(code)}</span> ` : ""}<strong>${esc(codeName(rec.unit, code))}</strong></span>
        <span class="price">${money(cost, isEstimate(rec.unit))}</span>
      </div>
      <p class="node-desc">${esc(reasonText)}</p>
      <div class="drag-tag">Click or drag into your defense</div>
    </div>`;
  }).join("") : `<div class="phase-empty">Nothing else needed under these rules.</div>`;

  const a = analyzeSituation(ids, map, mode);
  $("gap-list").innerHTML = empty ? `<span class="pill">Add a monkey to start the analysis</span>`
    : a.gaps.length ? a.gaps.map(g => `<span class="pill warn">${esc(g)}</span>`).join("")
    : `<span class="pill ok">✓ All core threats covered</span>`;
  renderCoverage($("coverage-grid"), ids);
  $("directives").innerHTML = a.directives.map(d => `<li>${esc(d)}</li>`).join("");
}

function heroLevelsHtml(u) {
  const h = MANIFEST.heroes[u.id];
  if (!h) return "";
  const lvls = Object.keys(h).map(Number).sort((a, b) => a - b);
  if (lvls.length < 2) return "";
  return `<div><div class="sub-title" style="margin-top:4px;">How ${esc(shortName(u))} looks as they level up</div>
    <div class="hero-levels">${lvls.map(l => `<div class="hero-level">${avatar(u, 72, null, l)}<span>Lv ${l}</span></div>`).join("")}</div></div>`;
}

// ---------------------------- Upgrade menu ----------------------------
function openUpgrade(uid) {
  state.openUid = uid;
  renderUpgrade("");
  if (!upDialog.open) upDialog.showModal();
}

function renderUpgrade(msg) {
  const p = findPlaced(state.openUid);
  if (!p) { if (upDialog.open) upDialog.close(); return; }
  const u = getUnit(p.id);
  const mode = getMode();
  const idx = state.placed.indexOf(p) + 1;

  if (u.cat === "hero") {
    const syn = (u.synergies || []).map(s => {
      const t = getUnit(s.target);
      return t ? `<div class="syn"><strong>${esc(t.name)} ${esc(s.path)}</strong> · ${esc(s.reason)}</div>` : "";
    }).join("");
    $("upgrade-content").innerHTML = `
      <div class="up-head">${avatar(u, 110, null, 1)}
        <div class="grow"><div class="kicker">#${idx} in your defense • Hero</div><h2 id="up-title">${esc(u.name)}</h2>
          <div class="up-sub">${esc(u.paths[0].name)}: ${esc(u.paths[0].role)}</div></div>
        <div class="up-total"><div class="kicker">Cost</div><div class="money-big">${money(baseCost(u, mode), isEstimate(u))}</div></div>
      </div>
      <div class="up-body hero-info">
        <div class="pill-row"><span class="pill ok">Heroes level up on their own (Lv 1–20). There are no upgrades to buy.</span></div>
        ${heroLevelsHtml(u)}
        <div><div class="sub-title" style="margin-top:4px;">Watch out for</div><div class="pill-row">${u.weaknesses.map(w => `<span class="pill warn">${esc(w)}</span>`).join("")}</div></div>
        <div><div class="sub-title" style="margin-top:4px;">Pairs well with</div>${syn}</div>
      </div>
      <div class="up-foot"><div class="left"></div>
        <div class="right"><button class="btn btn-berry" data-up="remove">Remove</button><button class="btn btn-leaf" data-up="done">Done</button></div></div>`;
    return;
  }

  const code = parseTarget(p.path) || [0, 0, 0];
  const sugg = suggestedCode(p);
  const costs = TOWER_COSTS[u.id];
  const cols = [0, 1, 2].map(pi => {
    const tiers = [1, 2, 3, 4, 5].map(t => {
      const owned = code[pi] >= t;
      const cand = code.slice(); cand[pi] = t;
      const problem = owned ? null : crosspathProblem(cand);
      const cls = owned ? "owned" : problem ? "locked" : t === code[pi] + 1 ? "next" : "avail";
      const stateTxt = owned ? (t === code[pi] ? "Owned ✓ · tap to remove" : "Owned ✓")
        : problem ? "Crosspath limit"
        : t === code[pi] + 1 ? "Next upgrade" : "Tap to buy up to here";
      const price = scalePrice(costs[PATH_KEYS[pi]][t - 1], mode);
      const star = sugg && sugg[pi] >= t ? `<span class="sugg-star"><svg class="ico-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>Suggested</span>` : "";
      const tierCode = [0, 0, 0]; tierCode[pi] = t;
      return `<button class="tier ${cls} ${t === 5 ? "t5" : ""}" data-p="${pi}" data-t="${t}" ${problem ? `aria-disabled="true" title="${esc(problem)}"` : ""}>
        ${star}<span class="t-art">${avatar(u, 42, tierCode)}<span class="t-n">${t}</span></span>
        <span><span class="t-name">${esc(upgradeName(u.id, pi, t))}</span>
          ${upgradeDesc(u.id, pi, t) ? `<span class="t-desc">${esc(upgradeDesc(u.id, pi, t))}</span>` : ""}
          <span class="t-meta"><span class="t-state">${stateTxt}</span><span class="price">${money(price, isEstimate(u))}</span></span></span>
      </button>`;
    }).join("");
    return `<div class="up-col"><h3>${PATH_LABELS[pi]} path <small>${code[pi]}/5</small></h3>${tiers}</div>`;
  }).join("");
  const suggDiff = sugg && fmtCode(sugg) !== fmtCode(code);

  $("upgrade-content").innerHTML = `
    <div class="up-head">${avatar(u, 84, code)}
      <div class="grow"><div class="kicker">#${idx} in your defense • ${CAT_LABEL[u.cat]}</div>
        <h2 id="up-title">${esc(u.name)}</h2>
        <div class="up-sub"><span class="code">${fmtCode(code)}</span> ${esc(codeName(u, code))} · ${code.every(d => !d) ? "not upgraded yet" : p.edited ? "your path" : "suggested path"}
          ${suggDiff ? `<button class="dc-sugg" data-up="suggest" title="Apply the suggested crosspath: ${esc(fmtCode(sugg) + " " + codeName(u, sugg))}"><svg class="ico-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>Use ${fmtCode(sugg)}</button>` : ""}</div>
        ${baseDesc(u.id) ? `<p class="up-desc">${esc(baseDesc(u.id))}</p>` : ""}</div>
      <div class="up-total"><div class="kicker">Total with upgrades</div><div class="money-big">${money(totalCost(u, code, mode), isEstimate(u))}</div>
        <div class="up-sub">Base ${money(baseCost(u, mode), isEstimate(u))}</div></div>
    </div>
    <div class="up-body">
      <div class="up-paths">${cols}</div>
      <p class="up-msg" role="alert">${esc(msg || "")}</p>
    </div>
    <div class="up-foot">
      <div class="left">
        <button class="btn" data-up="reset">Reset to 0-0-0</button>
        <span class="up-rule">Tap a tier to buy up to it, or tap the top owned tier to remove it. Two paths max, and only one past Tier 2.</span>
      </div>
      <div class="right">
        <button class="btn btn-berry" data-up="remove">Remove</button>
        <button class="btn btn-leaf" data-up="done">Done</button>
      </div>
    </div>`;
}

function setPath(p, code, edited) {
  pushHistory();
  p.path = fmtCode(code);
  p.edited = edited;
  renderAll();
  renderUpgrade("");
}

upDialog.addEventListener("click", e => {
  if (e.target === upDialog) { upDialog.close(); return; }
  const p = findPlaced(state.openUid);
  if (!p) return;
  const tier = e.target.closest(".tier");
  if (tier) {
    const pi = Number(tier.dataset.p), t = Number(tier.dataset.t);
    const code = parseTarget(p.path) || [0, 0, 0];
    const cand = code.slice();
    if (code[pi] >= t) {
      cand[pi] = t - 1;
    } else {
      cand[pi] = t;
      const problem = crosspathProblem(cand);
      if (problem) { renderUpgrade(problem); return; }
    }
    setPath(p, cand, true);
    return;
  }
  const act = e.target.closest("[data-up]")?.dataset.up;
  if (act === "done") upDialog.close();
  if (act === "remove") removeUnit(p.uid);
  if (act === "reset") setPath(p, [0, 0, 0], true);
  if (act === "suggest") { const s = suggestedCode(p); if (s) setPath(p, s, false); }
});
upDialog.addEventListener("close", () => { state.openUid = null; });

// ---------------------------- Game plan ----------------------------
// =========================================================================
// CASH MODEL — estimated income per round, used for "affordable by round X"
// Typical pop cash + end-of-round bonus on standard rounds. It ignores how
// efficiently you pop, so treat the rounds as a guide.
// =========================================================================
const startCash = (mode) => mode.deflation ? 20000 : 650;
function roundIncome(r, mode) {
  if (mode.deflation) return 0;
  const bonus = 100 + r;
  let pop;
  if (r <= 10) pop = 40 + r * 12;
  else if (r <= 20) pop = 160 + (r - 10) * 25;
  else if (r <= 30) pop = 410 + (r - 20) * 30;
  else if (r <= 40) pop = 710 + (r - 30) * 60;
  else if (r <= 50) pop = 1100 + (r - 40) * 50;
  else if (r <= 60) pop = 900 + (r - 50) * 40;   // pop cash is reduced from round 51
  else if (r <= 80) pop = 1300 + (r - 60) * 70;
  else if (r <= 90) pop = 2200 + (r - 80) * 60;
  else pop = 2600 + (r - 90) * 90;
  return (pop + bonus) * (mode.halfCash ? 0.5 : 1);
}
// Rough per-round income from farms, Merchantmen and Benjamin (only where income is allowed)
function econIncome(u, code, mode) {
  if (!mode.incomeAllowed || mode.chimps || mode.deflation) return 0;
  const [t, m, b] = code || [0, 0, 0];
  if (u.id === "banana_farm") {
    const top = [80, 120, 160, 320, 1200, 2500][t];
    return top * (m >= 2 ? 1.25 : 1) + [0, 0, 0, 230, 300, 600][m] + (b >= 4 ? 300 : 0) + (b >= 5 ? 2000 : 0);
  }
  if (u.id === "buccaneer") return [0, 0, 0, 200, 500, 1200][b];
  if (u.id === "benjamin") return 150;
  return 0;
}

// Break a plan into single purchases: place a tower, then one upgrade tier at a time
function planPurchases(plan, mode) {
  const out = [];
  plan.phases.forEach((ph, phaseIdx) => ph.steps.forEach(st => {
    const pl = st.pl, u = pl.u;
    if (st.kind === "hero") { out.push({ type: "place", pl, st, phaseIdx, cost: baseCost(u, mode), to: null }); return; }
    let cur = [0, 0, 0];
    if (st.kind === "upgrade") cur = st.from.slice();
    else out.push({ type: "place", pl, st, phaseIdx, cost: baseCost(u, mode), to: [0, 0, 0] });
    const to = st.code || [0, 0, 0];
    for (let lvl = 1; lvl <= 5; lvl++) for (let p = 0; p < 3; p++) {
      if (to[p] >= lvl && cur[p] < lvl) {
        const prev = cur.slice();
        cur[p] = lvl;
        out.push({ type: "up", pl, st, phaseIdx, from: prev, to: cur.slice(), path: p, tier: lvl, cost: upgradeCostBetween(u, prev, cur, mode) });
      }
    }
  }));
  return out;
}
const purchaseDone = (pc) => pc.pl.meta.placed && (pc.type === "place" || pc.to.every((d, k) => d <= pc.pl.meta.current[k]));

// Walk through purchases in order, saving up between them; tags each with the round it becomes affordable
function simulateRounds(purchases, mode) {
  let cash = startCash(mode), r = startRound(mode);
  const income = new Map();
  for (const pc of purchases) {
    while (cash < pc.cost && r <= mode.endRound) {
      cash += roundIncome(r, mode) + [...income.values()].reduce((a, b) => a + b, 0);
      r++;
    }
    pc.round = cash >= pc.cost ? r : null;   // null = can't afford before the game ends
    cash -= pc.cost;
    income.set(pc.pl, econIncome(pc.pl.u, pc.type === "place" ? (pc.to || [0, 0, 0]) : pc.to, mode));
  }
  return purchases;
}

// Up to 5 different strategies: each new one bans the previous suggested carry (and sometimes hero)
const carryScore = (u) => u.covers.moab + u.covers.bad + u.covers.ceramic + u.covers.ddt;
function buildStrategies(seedList, map, mode) {
  const out = [];
  const bans = [];
  for (let k = 0; k < 8 && out.length < 5; k++) {
    BAN = new Set(bans);
    let plan;
    try { plan = buildGamePlan(seedList, map, mode); } finally { BAN = new Set(); }
    const key = plan.chain.slice().sort().join(",");
    if (!out.some(o => o.key === key)) out.push({ plan, key });
    const sugg = plan.placements.filter(pl => !pl.meta.placed);
    const carry = sugg.filter(pl => pl.u.cat !== "hero" && pl.id !== "banana_farm").sort((a, b) => carryScore(b.u) - carryScore(a.u))[0];
    if (carry) bans.push(carry.id);
    if (k % 2 === 1) { const h = sugg.find(pl => pl.u.cat === "hero"); if (h) bans.push(h.id); }
    if (!carry && !sugg.length) break;
  }
  if (state.challenge?.lcc) {
    const cost = (pl) => pl.phases.reduce((sum, ph) => sum + ph.steps.reduce((t, x) => t + stepCost(x, mode), 0), 0);
    out.sort((a, b) => cost(a.plan) - cost(b.plan));
  }
  return out;
}

function planHeadline(plan) {
  const starter = getUnit(plan.chain[0]);
  const suggested = plan.placements.filter(pl => !pl.meta.placed && pl.u.cat !== "hero" && !["banana_farm", "village"].includes(pl.id))
    .sort((a, b) => carryScore(b.u) - carryScore(a.u))[0];
  const carry = suggested ? suggested.u : plan.carry;
  return carry && carry.id !== starter.id ? `${shortName(starter)} into ${carry.name}` : `${shortName(starter)} carry`;
}

// ---------------------------- Next step ----------------------------
let currentNext = null;
function describePurchase(pc) {
  const u = pc.pl.u;
  if (pc.type === "place") return { title: `Place ${u.name}`, sub: u.cat === "hero" ? "Hero" : "Base tower" };
  return { title: `Upgrade ${shortName(u)} to ${fmtCode(pc.to)}`, sub: upgradeName(u.id, pc.path, pc.tier) };
}
function roundText(round, mode) {
  if (round == null) return `Not affordable before round ${mode.endRound}`;
  if (round <= startRound(mode)) return "Affordable now";
  return `Affordable by round ${round}`;
}
function renderNextStep(plan, mode) {
  const box = $("next-step");
  if (!plan) { box.innerHTML = ""; currentNext = null; return; }
  const all = planPurchases(plan, mode);
  const done = all.filter(purchaseDone);
  const todo = all.filter(pc => !purchaseDone(pc));
  simulateRounds([...done, ...todo], mode);
  currentNext = todo[0] || null;
  if (!currentNext) {
    box.innerHTML = `<div class="ns-done">Your defense matches this strategy. Pick another strategy below, or add more monkeys.</div>`;
    return;
  }
  const d = describePurchase(currentNext);
  const art = currentNext.type === "place" ? null : currentNext.to;
  box.innerHTML = `
    <button class="btn btn-banana ns-btn" id="btn-next" title="Apply the next step of the selected strategy">Next step</button>
    <div class="ns-art">${avatar(currentNext.pl.u, 46, art, 1)}</div>
    <div class="ns-text"><b>${esc(d.title)}</b><span>${esc(d.sub)}</span></div>
    <span class="price">${money(currentNext.cost)}</span>
    <span class="ns-round ${currentNext.round == null ? "late" : ""}">${roundText(currentNext.round, mode)}</span>`;
  $("btn-next").addEventListener("click", applyNextStep);
}
function applyNextStep() {
  const pc = currentNext;
  if (!pc) return;
  const u = pc.pl.u;
  if (pc.type === "place") {
    addUnit(u.id, state.placed.length, null);
    toast(`Placed ${u.name}`);
    return;
  }
  const p = findPlaced(pc.pl.meta.uid);
  if (!p) return;
  pushHistory();
  p.path = fmtCode(pc.to);
  renderAll();
  toast(`${shortName(u)} upgraded to ${fmtCode(pc.to)} ${upgradeName(u.id, pc.path, pc.tier)}`);
}

function stepCost(st, mode) {
  const u = st.pl.u;
  if (st.kind === "hero") return baseCost(u, mode);
  if (st.kind === "upgrade") return upgradeCostBetween(u, st.from, st.code, mode);
  return totalCost(u, st.code, mode);
}

function renderPlan() {
  const map = getMap(), mode = getMode();
  const strategies = buildStrategies(seeds(), map, mode);
  // Keep the selected strategy stable across rebuilds: pick the one most like the last selection
  if (state.planKey) {
    const prev = state.planKey.split(",");
    let best = 0, bestScore = -1;
    strategies.forEach((st, i) => {
      const mine = st.plan.chain.slice();
      let common = 0;
      prev.forEach(id => { const j = mine.indexOf(id); if (j >= 0) { common++; mine.splice(j, 1); } });
      const score = common / Math.max(prev.length, st.plan.chain.length);
      if (score > bestScore) { bestScore = score; best = i; }
    });
    state.planIdx = best;
  }
  state.planIdx = Math.min(state.planIdx || 0, strategies.length - 1);
  const plan = strategies[state.planIdx].plan;
  state.planKey = strategies[state.planIdx].key;
  currentPlan = plan;
  if (!plan.chain.length) { $("strategy-tabs").innerHTML = ""; return; }

  // Rounds when each step becomes affordable (fresh game, in plan order)
  const purchases = simulateRounds(planPurchases(plan, mode), mode);
  plan.phases.forEach(ph => ph.steps.forEach(st => {
    const mine = purchases.filter(pc => pc.st === st);
    st.round = mine.some(pc => pc.round == null) ? null : Math.max(...mine.map(pc => pc.round));
  }));
  renderNextStep(plan, mode);

  let running = 0;
  plan.phases.forEach(p => {
    p.steps.forEach(st => { st.cost = stepCost(st, mode); });
    p.spend = p.steps.reduce((s, st) => s + st.cost, 0);
    running += p.spend;
    p.runningTotal = running;
  });
  const total = running;
  const anyEst = plan.placements.some(pl => isEstimate(pl.u));
  const yours = plan.placements.filter(pl => pl.meta.placed).length;
  const extra = plan.placements.length - yours;
  const starter = getUnit(plan.chain[0]);
  const carry = plan.carry;
  const headline = planHeadline(plan);
  const intro = yours
    ? `Built from the ${yours} monkey${yours > 1 ? "s" : ""} in your defense, using the upgrade paths you chose${extra ? `, plus ${extra} suggested addition${extra > 1 ? "s" : ""} (dashed)` : ""}. Upgrades are timed to the rounds that need them.`
    : `A suggested plan to get you started. Drag monkeys into your defense and it rebuilds around them.`;
  const budget = mode.deflation ? 20000 : null;

  // One combined card: arrows to click through strategies, dots to jump, full plan summary in the middle
  const n = strategies.length, i = state.planIdx;
  $("strategy-tabs").innerHTML = `
    <button class="strat-arrow" data-strat="${(i - 1 + n) % n}" aria-label="Previous strategy" ${n < 2 ? "disabled" : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="plan-hero" aria-live="polite">
    <div>
      <div class="kicker">Strategy ${state.planIdx + 1} of ${strategies.length} • ${esc(map.name)} • ${esc(mode.name)}${challengeTags().map(t => ` • ${esc(t)}`).join("")}</div>
      <h2>${esc(headline)}</h2>
      <p>${esc(intro)}</p>
      <div class="team-row">${plan.placements.map(pl => avatar(pl.u, 58, pl.finalCode || pl.target, 20)).join("")}</div>
      <div class="plan-stats">
        <span class="plan-stat">Rounds ${plan.start}–${plan.end}</span>
        <span class="plan-stat">${plan.chain.length} towers</span>
        <span class="plan-stat">${plan.gaps.length ? `${plan.gaps.length} weak spot${plan.gaps.length > 1 ? "s" : ""}` : "All threats covered"}</span>
      </div>
      ${n > 1 ? `<div class="st-dots" role="tablist" aria-label="Choose a strategy">${strategies.map((st, k) =>
        `<button class="st-dot ${k === i ? "on" : ""}" data-strat="${k}" role="tab" aria-selected="${k === i}" aria-label="Strategy ${k + 1}: ${esc(planHeadline(st.plan))}" title="${esc(planHeadline(st.plan))}"></button>`).join("")}</div>` : ""}
    </div>
    <div class="plan-actions">
      <div class="kicker">Total cost</div>
      <div class="money-big">${money(total, anyEst)}</div>
      ${budget ? `<div class="kicker" style="color:${total > budget ? "var(--red)" : "var(--leaf-hi)"}">${total > budget ? "Over" : "Within"} the $20,000 budget</div>
        <div class="budget-bar"><span style="width:${Math.min(100, (total / budget) * 100)}%; ${total > budget ? "background:var(--red)" : ""}"></span></div>` : ""}
      <button class="btn btn-banana" id="btn-copy-plan">Copy plan</button>
      ${extra ? `<button class="btn" id="btn-place-all">Add suggestions</button>` : ""}
    </div>
    </div>
    <button class="strat-arrow" data-strat="${(i + 1) % n}" aria-label="Next strategy" ${n < 2 ? "disabled" : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  $("btn-copy-plan").addEventListener("click", copyPlan);
  $("btn-place-all")?.addEventListener("click", () => {
    pushHistory();
    plan.placements.filter(pl => !pl.meta.placed).forEach(pl => {
      state.placed.push({ uid: ++uidSeq, id: pl.id, path: pl.u.cat === "hero" ? null : "0-0-0", edited: false });
    });
    renderAll();
    toast("Suggested monkeys added to your defense");
  });

  renderTimeline(plan, mode);
  renderPhases(plan, mode);

  $("final-grid").innerHTML = plan.placements.map(pl => {
    const hero = pl.u.cat === "hero";
    const code = hero ? "Lv 20" : fmtCode(pl.finalCode || pl.target || [0, 0, 0]);
    const cost = hero ? baseCost(pl.u, mode) : totalCost(pl.u, pl.finalCode, mode);
    return `<div class="final-card" ${pl.meta.placed ? "" : 'style="opacity:.85"'}>${avatar(pl.u, 64, pl.finalCode || pl.target, 20)}
      <div><div class="f-name">${esc(pl.u.name)}</div>
      <div style="margin-top:4px; display:flex; gap:5px; flex-wrap:wrap; align-items:center;"><span class="code">${esc(code)}</span><span class="price">${money(cost, isEstimate(pl.u))}</span></div>
      <div class="f-role">${esc(codeName(pl.u, pl.finalCode))}${pl.meta.placed ? "" : " • suggested"}</div></div></div>`;
  }).join("");
  renderCoverage($("plan-coverage"), plan.chain);
  $("cost-note").textContent = `Prices are Medium base costs × ${priceMult(mode)} for ${mode.diff}, rounded to $5 like the game, with no Monkey Knowledge or village discounts. Base prices for the Dart, Boomerang, Bomb, Ice, Sniper, Ace, Heli, Wizard, Super, Druid, Banana Farm and Village plus Quincy and Churchill were checked against the Bloons wiki. Other prices are best-known values, and the newest towers are estimates. "Affordable by round" uses typical round income (pops plus the end-of-round bonus, and farm income where allowed), so treat it as a guide.`;
}

const SOLVE_LABEL = { early: "the early rounds", camo: "camo", lead: "lead", purple: "purples", moab: "MOABs", ceramic: "ceramic rushes", stall: "blimp control", ddt: "DDTs", bad: "the BAD" };

function stepHtml(st) {
  const u = st.pl.u;
  const est = isEstimate(u);
  let verb, title, why;
  if (st.kind === "hero") {
    verb = `<span class="verb verb-hero">Hero</span>`; title = `Place ${u.name}`;
    why = `${u.paths[0].role}. Levels up on its own, so place it early.`;
  } else if (st.kind === "econ") {
    verb = `<span class="verb verb-econ">Economy</span>`; title = `Place ${u.name}`;
    why = st.pl.meta.reason;
  } else if (st.kind === "place") {
    verb = `<span class="verb verb-place">Place</span>`; title = `Place ${u.name}`;
    const solves = st.pl.solves.length ? `Needed for ${st.pl.solves.map(k => SOLVE_LABEL[k]).join(", ")}. ` : "";
    why = solves + st.pl.meta.reason;
  } else {
    verb = st.done ? `<span class="verb verb-max">Finish</span>` : `<span class="verb verb-upgrade">Upgrade</span>`;
    title = u.name;
    const names = [0, 1, 2].flatMap(p => {
      const out = [];
      for (let t = st.from[p] + 1; t <= st.code[p]; t++) out.push(upgradeName(u.id, p, t));
      return out;
    });
    why = `Buy ${names.join(", ")}.${st.done ? ` Completes ${fmtCode(st.pl.target)} ${codeName(u, st.pl.target)}.` : ""}`;
  }
  const codeHtml = st.code
    ? (st.kind === "upgrade" && st.from
        ? `<span class="code" style="opacity:.55">${fmtCode(st.from)}</span><span class="step-arrow">→</span><span class="code">${fmtCode(st.code)}</span>`
        : `<span class="code">${fmtCode(st.code)}</span>`) : "";
  const sugg = st.pl.meta.placed ? "" : `<span class="sugg-tag">Suggested</span>`;
  return `<li class="step ${st.pl.meta.placed ? "" : "suggested"}">${avatar(u, 54, st.code, 1)}
    <div><div class="step-top">${verb}<span class="step-name">${esc(title)}</span>${codeHtml}${sugg}</div>
    <div class="step-why">${esc(why)}</div></div>
    <div class="step-cost"><span class="price">${st.kind === "upgrade" ? "+" : ""}${money(st.cost, est)}</span>
      <span class="round-chip ${st.round == null ? "late" : ""}" title="${esc(roundText(st.round, getMode()))}">${st.round == null ? "Too late" : "R" + st.round}</span></div></li>`;
}

function renderPhases(plan, mode) {
  $("phase-list").innerHTML = plan.phases.map(p => {
    const threats = p.milestones.map(k => `<span class="pill ${k.cls === "end" ? "ok" : "warn"}" title="${esc(k.tip)}">R${k.r} ${esc(k.label)}</span>`).join("");
    let tip = p.goal;
    if (p.id === "opening" && mode.chimps) tip = "No farming in CHIMPS. Every dollar goes into towers that pop bloons.";
    if (p.from === plan.start && mode.deflation) tip = "Deflation: you get no more cash, so spend the $20,000 on a tight core before round 31.";
    const steps = p.steps.length ? `<ul class="step-list">${p.steps.map(stepHtml).join("")}</ul>`
      : `<div class="phase-empty">No new purchases here. Save your cash, use abilities on the milestone rounds and keep an eye on leaks.</div>`;
    return `<article class="phase-card" style="--phase:${p.color}">
      <div class="phase-side"><span class="p-rounds">R${p.from}–${p.to}</span>
        <span class="p-cap">Up to Tier ${p.cap}</span><span class="p-spend">${money(p.spend)}</span>
        <span class="p-total">Total so far ${money(p.runningTotal)}</span></div>
      <div class="phase-body"><h3>${esc(p.name)}</h3><p class="phase-goal">${esc(tip)}</p>
        ${threats ? `<div class="threat-row">${threats}</div>` : ""}${steps}</div>
    </article>`;
  }).join("");
}

function validatePlaced() {
  const map = getMap(), mode = getMode();
  const before = state.placed.length;
  state.placed = state.placed.filter(p => !checkEligibility(getUnit(p.id), map, mode).blocked);
  const removed = before - state.placed.length;
  if (removed) toast(`${removed} monkey${removed > 1 ? "s" : ""} removed. Not allowed on this map or mode`);
}

function renderAll() {
  validatePlaced();
  currentRecs = recommendBranches(chainIds(), getMap(), getMode());
  renderRules();
  renderToggles();
  renderShop();
  renderZone();
  renderSpend();
  renderStrategy();
  renderPlan();
  $("btn-undo").disabled = !state.history.length;
  saveSession();
}

// =========================================================================
// 10. DRAG & DROP (pointer events: mouse, pen and touch)
// =========================================================================
let drag = null;
let ghost = null;
const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

document.addEventListener("dragstart", e => e.preventDefault());

// Where in the defense order a drop at (x, y) lands
function insertionPoint(x, y) {
  const cards = [...zoneEl.querySelectorAll(".def-card")];
  for (const c of cards) {
    const r = c.getBoundingClientRect();
    if (inside(r, x, y)) {
      const after = x > r.left + r.width / 2;
      const idx = state.placed.findIndex(p => p.uid === Number(c.dataset.uid));
      return { el: c, after, index: idx + (after ? 1 : 0) };
    }
  }
  return { el: null, after: false, index: state.placed.length };
}
const clearMarkers = () => zoneEl.querySelectorAll(".insert-before, .insert-after").forEach(c => c.classList.remove("insert-before", "insert-after"));

document.addEventListener("pointerdown", e => {
  if (e.button !== 0 || upDialog.open || pickerDialog.open) return;
  if (e.target.closest("select, input, .dc-x, .dc-sugg")) return;
  const src = e.target.closest("[data-drag]");
  if (!src) return;
  drag = {
    src, kind: src.dataset.drag,
    unit: src.dataset.unit || findPlaced(Number(src.dataset.uid))?.id,
    uid: src.dataset.uid ? Number(src.dataset.uid) : null,
    path: src.dataset.path || null,
    x0: e.clientX, y0: e.clientY, started: false
  };
  if (drag.kind === "card") e.preventDefault();
});

function startDrag() {
  drag.started = true;
  document.body.classList.add("dragging");
  ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  const dragPlaced = drag.uid ? findPlaced(drag.uid) : null;
  ghost.innerHTML = avatar(getUnit(drag.unit), 80, dragPlaced ? parseTarget(dragPlaced.path) : parseTarget(drag.path));
  document.body.appendChild(ghost);
  zoneEl.classList.add("drop-ready");
  if (drag.kind === "card") {
    document.body.classList.add("dragging-card");
    drag.src.classList.add("lifted");
  }
}

document.addEventListener("pointermove", e => {
  if (!drag) return;
  if (!drag.started) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    startDrag();
  }
  e.preventDefault();
  ghost.style.left = e.clientX + "px";
  ghost.style.top = e.clientY + "px";
  const overZone = inside(zoneEl.getBoundingClientRect(), e.clientX, e.clientY);
  zoneEl.classList.toggle("drop-over", overZone);
  ghost.classList.toggle("over-zone", overZone);
  clearMarkers();
  if (overZone) {
    const ip = insertionPoint(e.clientX, e.clientY);
    if (ip.el && ip.el !== drag.src) ip.el.classList.add(ip.after ? "insert-after" : "insert-before");
  }
  if (drag.kind === "card") {
    shopEl.classList.toggle("remove-over", inside(shopEl.getBoundingClientRect(), e.clientX, e.clientY));
    ghost.classList.toggle("over-remove", !overZone);
  }
}, { passive: false });

function endDrag(e, cancelled) {
  if (!drag) return;
  const d = drag;
  if (d.started && !cancelled) {
    const overZone = inside(zoneEl.getBoundingClientRect(), e.clientX, e.clientY);
    const ip = overZone ? insertionPoint(e.clientX, e.clientY) : null;
    if (d.kind === "card") {
      if (overZone) moveUnit(d.uid, ip.index);
      else removeUnit(d.uid);
    } else if (overZone) {
      addUnit(d.unit, ip.index, d.path);
    }
  } else if (!d.started && !cancelled) {
    if (d.kind === "card") openUpgrade(d.uid);
    else clickAdd(d.unit, d.path);
  }
  ghost?.remove();
  ghost = null;
  document.body.classList.remove("dragging", "dragging-card");
  zoneEl.classList.remove("drop-ready", "drop-over");
  shopEl.classList.remove("remove-over");
  clearMarkers();
  document.querySelectorAll(".def-card.lifted").forEach(c => c.classList.remove("lifted"));
  drag = null;
}
document.addEventListener("pointerup", e => endDrag(e, false));
document.addEventListener("pointercancel", e => endDrag(e, true));

// Keyboard support: Enter adds/opens, arrows reorder, Delete removes
document.addEventListener("keydown", e => {
  if (upDialog.open || pickerDialog.open) return;
  const src = e.target.closest?.("[data-drag]");
  if (!src) return;
  if (src.dataset.drag !== "card") {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); addUnit(src.dataset.unit, state.placed.length, src.dataset.path); }
    return;
  }
  const uid = Number(src.dataset.uid);
  const idx = state.placed.findIndex(p => p.uid === uid);
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openUpgrade(uid); }
  else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeUnit(uid); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    moveUnit(uid, e.key === "ArrowLeft" ? Math.max(0, idx - 1) : idx + 2);
    zoneEl.querySelector(`.def-card[data-uid="${uid}"]`)?.focus();
  }
});

// Click (or tap) to add a monkey to the end of your defense
function clickAdd(id, path) {
  const before = JSON.stringify(state.placed.map(p => p.id));
  addUnit(id, state.placed.length, path);
  if (JSON.stringify(state.placed.map(p => p.id)) !== before) toast(`✓ Added ${shortName(getUnit(id))}`);
}

// ---------------------------- Monkey picker ----------------------------
const pickerDialog = $("picker-dialog");
function openPicker() {
  const map = getMap(), mode = getMode();
  const recIds = new Set(currentRecs.map(r => r.unit.id));
  const groups = [["hero", "Heroes"], ["primary", "Primary"], ["military", "Military"], ["magic", "Magic"], ["support", "Support"]];
  $("picker-body").innerHTML = groups.map(([cat, title]) => `
    <div class="sub-title">${title}</div>
    <div class="picker-grid">${UNITS.filter(u => u.cat === cat).map(u => {
      const elig = checkEligibility(u, map, mode);
      const rec = recIds.has(u.id) && !elig.blocked;
      return `<button class="shop-tile ${elig.blocked ? "disabled" : ""} ${rec ? "recommended" : ""}" ${elig.blocked ? 'aria-disabled="true"' : `data-pick="${u.id}"`}
                title="${esc(elig.blocked ? elig.reasons.join(" • ") : (baseDesc(u.id) || u.paths[0]?.role || ""))}">
        ${rec ? '<span class="rec-flag">Next</span>' : ""}
        ${avatar(u, 66)}
        <span class="u-name">${esc(shortName(u))}</span>
        <span class="price">${money(baseCost(u, mode), isEstimate(u))}</span>
      </button>`;
    }).join("")}</div>`).join("");
  pickerDialog.showModal();
}
pickerDialog.addEventListener("click", e => {
  if (e.target === pickerDialog || e.target.closest('[data-picker="close"]')) { pickerDialog.close(); return; }
  const tile = e.target.closest("[data-pick]");
  if (tile) { pickerDialog.close(); clickAdd(tile.dataset.pick, null); }
});

// =========================================================================
// 11. OTHER EVENTS
// =========================================================================
zoneEl.addEventListener("click", e => {
  if (e.target.closest("#add-tile")) { openPicker(); return; }
  const sg = e.target.closest("[data-suggest]");
  if (sg) {
    e.stopPropagation();
    const p = findPlaced(Number(sg.dataset.suggest));
    const sugg = p && suggestedCode(p);
    if (sugg) {
      pushHistory();
      p.path = fmtCode(sugg);
      p.edited = false;
      renderAll();
      toast(`${shortName(getUnit(p.id))} set to ${fmtCode(sugg)} ${codeName(getUnit(p.id), sugg)}`);
    }
    return;
  }
  const rm = e.target.closest("[data-remove]");
  if (rm) { e.stopPropagation(); removeUnit(Number(rm.dataset.remove)); }
});
mapSelect.addEventListener("change", e => { pushHistory(); state.mapId = e.target.value; renderAll(); });
modeSelect.addEventListener("change", e => { pushHistory(); state.modeId = e.target.value; renderAll(); });
$("unit-search").addEventListener("input", e => { state.search = e.target.value; renderShop(); });
$("cat-tabs").addEventListener("click", e => {
  const btn = e.target.closest(".cat-tab");
  if (!btn) return;
  document.querySelectorAll(".cat-tab").forEach(b => b.classList.toggle("active", b === btn));
  state.filterCat = btn.dataset.filter;
  renderShop();
});
$("btn-undo").addEventListener("click", () => {
  const prev = state.history.pop();
  if (prev == null) return;
  const snap = JSON.parse(prev);
  state.placed = snap.placed;
  state.mapId = snap.mapId;
  state.modeId = snap.modeId;
  mapSelect.value = state.mapId;
  modeSelect.value = state.modeId;
  renderAll();
  toast("Undone");
});
$("btn-clear").addEventListener("click", () => {
  if (!state.placed.length) return;
  pushHistory();
  state.placed = [];
  renderAll();
  toast("Defense cleared. Undo brings it back");
});
const synDialog = $("synergy-dialog");
$("btn-synergies").addEventListener("click", () => synDialog.showModal());
$("btn-close-dialog").addEventListener("click", () => synDialog.close());
synDialog.addEventListener("click", e => { if (e.target === synDialog) synDialog.close(); });

$("strategy-tabs").addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const arrows = $("strategy-tabs").querySelectorAll(".strat-arrow");
  const btn = e.key === "ArrowLeft" ? arrows[0] : arrows[1];
  if (!btn || btn.disabled) return;
  e.preventDefault();
  btn.click();
  $("strategy-tabs").querySelectorAll(".strat-arrow")[e.key === "ArrowLeft" ? 0 : 1]?.focus();
});
$("strategy-tabs").addEventListener("click", e => {
  const t = e.target.closest("[data-strat]");
  if (!t) return;
  state.planIdx = Number(t.dataset.strat);
  state.planKey = null;
  renderAll();
});
let tlTimer;
window.addEventListener("resize", () => { clearTimeout(tlTimer); tlTimer = setTimeout(() => { if (currentPlan) renderTimeline(currentPlan, getMode()); }, 150); });

// ---------------------------- Playstyle toggles ----------------------------
const PREF_LABELS = { farm: "Farm for cash", afk: "Low micro", budget: "No Tier 5s", noHero: "No hero" };
function renderToggles() {
  const mode = getMode();
  $("limit-select").value = String(state.challenge.limit || 0);
  $("limit-select").closest(".mini-select").classList.toggle("on", !!state.challenge.limit);
  document.querySelectorAll(".toggle[data-ch]").forEach(b => {
    const on = !!state.challenge[b.dataset.ch];
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on);
  });
  const econOK = mode.incomeAllowed && !mode.chimps && !mode.deflation;
  document.querySelectorAll(".toggle[data-pref]").forEach(b => {
    const on = !!state.prefs[b.dataset.pref];
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on);
    const blocked = b.dataset.pref === "farm" && !econOK;
    b.classList.toggle("unavailable", blocked);
    if (blocked) b.title = "This mode doesn't allow income, so farming has no effect here.";
    else if (b.dataset.pref === "farm") b.title = "Add Banana Farms early and snowball money. Only in modes that allow income.";
  });
}
const saveChallenge = () => { try { localStorage.setItem("btd6-planner-challenge", JSON.stringify(state.challenge)); } catch {} };
$("limit-select").addEventListener("change", e => {
  state.challenge.limit = Number(e.target.value) || 0;
  saveChallenge();
  state.planKey = null; state.planIdx = 0;
  renderAll();
  toast(state.challenge.limit ? `Monkey limit: ${state.challenge.limit}` : "No monkey limit");
});
$("playstyle").addEventListener("click", e => {
  const c = e.target.closest(".toggle[data-ch]");
  if (c) {
    state.challenge[c.dataset.ch] = !state.challenge[c.dataset.ch];
    saveChallenge();
    state.planKey = null; state.planIdx = 0;
    renderAll();
    toast(`Least cash ${state.challenge.lcc ? "on" : "off"}`);
    return;
  }
  const b = e.target.closest(".toggle[data-pref]");
  if (!b) return;
  const k = b.dataset.pref;
  state.prefs[k] = !state.prefs[k];
  try { localStorage.setItem("btd6-planner-prefs", JSON.stringify(state.prefs)); } catch {}
  renderAll();
  toast(`${PREF_LABELS[k]} ${state.prefs[k] ? "on" : "off"}`);
});

// Boot: restore the last session, then draw everything
loadSession();
initSelectors();
renderAll();
