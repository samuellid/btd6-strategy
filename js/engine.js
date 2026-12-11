// BTD6 Strategy Planner: strategy engine.
// Pure game logic with no page or DOM access, so the web planner and the
// overlay app can share it. Loaded after js/data.js (MAPS, MODES, UNITS,
// TOWER_COSTS, HERO_COSTS, UPGRADE_NAMES, UPGRADE_DESC) and before js/app.js.
//
// Also needs js/rounds-data.js, js/bosses.js and js/rounds.js (loaded before this file).
//
// Main entry points:
//   recommendBranches(chainIds, map, mode)    next-move suggestions for a defense
//   buildGamePlan(seeds, map, mode, arch)     full round-by-round plan (optionally a set strategy)
//   simulateRounds(purchases, mode)           round each purchase becomes affordable
//   buildStrategies(seeds, map, mode)         alternative plans, plus the set strategies in ARCHETYPES
//
// A boss event is a mode with a .boss (see withBoss in js/bosses.js).

// =========================================================================
// ENGINE SETTINGS
// Playstyle preferences and challenge rules the engine reads. The web app
// passes its own state object with useEngineSettings(state); the overlay can
// pass a plain object such as { prefs: { farm: true }, challenge: { limit: 0 } }.
// =========================================================================
let engineSettings = { prefs: {}, challenge: {} };
function useEngineSettings(settings) { engineSettings = settings; }

// =========================================================================
// PRICES, UPGRADE NAMES AND ELIGIBILITY
// =========================================================================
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
  const prefs = engineSettings.prefs || {};
  const econOK = mode.incomeAllowed && !mode.chimps && !mode.deflation;
  if (prefs.farm) directives.push(econOK
    ? "Farming: build Banana Farms early (Monkey Banks first), defend cheaply, then turn the extra cash into Tier 5s."
    : "Farming is on, but this mode doesn't allow income, so no farms are suggested.");
  if (prefs.afk) directives.push("Low micro: favouring towers that work on their own and avoiding ones that need constant ability use or manual aiming.");
  if (prefs.budget) directives.push("No Tier 5s: suggestions stop at Tier 4. Cheaper and steadier, but late rounds will be tougher.");
  if (prefs.noHero) directives.push("No hero: heroes aren't recommended. You can still add one yourself.");
  const ch = engineSettings.challenge || {};
  if (ch.limit) {
    directives.push(`${ch.limit}-monkey challenge: strategies use at most ${ch.limit} monkey${ch.limit > 1 ? "s" : ""}, counting the hero. Each one has to carry, so expect some weak spots.`);
    if (chainIds.length > ch.limit) directives.push(`You have ${chainIds.length} monkeys, which is over the ${ch.limit}-monkey limit.`);
  }
  if (ch.lcc) directives.push("Least cash: favours cheap towers and stops at Tier 4, adding only what's needed to cover each threat. Strategies are sorted cheapest first.");

  if (mode.boss) {
    const b = mode.boss;
    const hp = BOSS_TIER_ROUNDS.map((r, i) => `r${r} ${bossHp(b, i + 1).toLocaleString("en-US")}`).join(", ");
    directives.push(`${b.name}${b.elite ? " (Elite)" : ""} event: the boss comes at rounds 40, 60, 80, 100 and 120 (${hp} HP). Beat tier 5 before round 140.`);
    b.mechanics.forEach(m => directives.push(`${b.name}: ${m}`));
    b.tips.forEach(t => directives.push(`Tip: ${t}`));
    if (cov.bad < 3) gaps.push(`Needs heavy single-target damage for tier 2 ${b.name} (r60)`);
    const label = { camo: "camo detection of its own", lead: "lead popping", purple: "damage that hurts purple bloons", ceramic: "area damage for its spawns" };
    b.needs.forEach(n => { if ((cov[n.key] || 0) < n.req) gaps.push(`${b.name} needs more ${label[n.key] || n.key}`); });
  }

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
    if (cand.cat === "hero" && engineSettings.prefs?.noHero) continue;
    if (BAN.has(cand.id)) continue;

    const count = alreadyCounts[cand.id] || 0;
    const farmStyle = engineSettings.prefs?.farm && mode.incomeAllowed && !mode.chimps && !mode.deflation;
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

    // 4b. Boss event: towers that do well or badly against this boss
    if (mode.boss) {
      const fav = mode.boss.favor[cand.id] || 0, bad = mode.boss.avoid[cand.id] || 0;
      if (fav) { score += fav * 14; reasons.push(`Good against ${mode.boss.name}`); }
      if (bad) score -= bad * 18;
      for (const n of mode.boss.needs) {
        if ((cov[n.key] || 0) < n.req && (cand.covers[n.key] || 0) >= 2) score += 10;
      }
    }

    // 5. Playstyle toggles
    if (farmStyle) {
      if (cand.id === "banana_farm") { score += 90; reasons.push("Farming playstyle"); suggestedPath = count ? "4-2-0" : "2-3-0"; }
      if (cand.id === "benjamin") { score += 45; reasons.push("Boosts your farms"); }
      if (cand.id === "buccaneer" && map.water) { score += 30; suggestedPath = "0-0-4"; reasons.push("Merchantman income"); }
    }
    if (engineSettings.prefs?.afk) {
      const MICRO = { corvus: 60, geraldo: 50, mortar: 30, dartling: 30, ace: 15, heli: 10 };
      score -= MICRO[cand.id] || 0;
      if (["sub", "sniper", "ninja", "tack", "spike", "druid", "village", "alchemist", "ice", "glue"].includes(cand.id)) score += 8;
    }
    if (engineSettings.prefs?.budget) {
      if (cand.id === "super") score -= 25;
      const t = parseTarget(suggestedPath);
      if (t) suggestedPath = fmtCode(t.map(d => Math.min(d, 4)));
    }

    // 6. Challenges
    const ch = engineSettings.challenge || {};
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
  if (mode.incomeAllowed && !mode.chimps && !mode.deflation && (!hasFarm || engineSettings.prefs?.farm)) {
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
  { id: "end",     name: "Endgame",    from: 86, to: 100, cap: 5, color: "#8f3b4a", icon: "", goal: "Lock down the DDT rounds and finish the boss blimps." },
  // Only reached in boss events, which run to tier 5 at round 120
  { id: "boss",    name: "Boss Tiers 4–5", from: 101, to: 120, cap: 5, color: "#5b3a7a", icon: "", goal: "Stack damage for the last two boss tiers while still clearing the regular rounds." }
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

// Rounds a tower must be ready for (used to decide WHEN to place it).
// When the mode has a round table, the first camo, lead, purple, MOAB-class, DDT and BAD
// rounds come straight from it; otherwise (Apopalypse) the usual standard rounds are used.
function threatSchedule(mode) {
  const s = startRound(mode);
  const end = mode.endRound;
  const first = (key, fallback) => (hasRoundTable(mode) ? firstRoundWith(mode, key) : null) ?? fallback;
  const list = [
    { key: "early",   round: s,                                req: 2 },
    { key: "camo",    round: first("camo", mode.abr ? 5 : 24),   req: 2 },
    { key: "purple",  round: first("purple", 25),              req: 2 },
    { key: "lead",    round: first("lead", mode.abr ? 10 : 28),  req: 2 },
    { key: "moab",    round: first("moab", 40),                req: mode.doubleMoab ? 3 : 2 },
    { key: "ceramic", round: end >= 63 ? 63 : 50,              req: 3, need: end >= 60 },
    { key: "stall",   round: 80,                               req: 2, need: end >= 80 },
    { key: "ddt",     round: first("ddt", 90),                 req: 3, need: end >= 90 },
    { key: "bad",     round: first("bad", 100),                req: 3, need: end >= 100 }
  ];
  if (mode.boss) {
    // Tier 1 at 40 is a MOAB-sized check; tier 2 at 60 already needs real single-target damage
    list.push({ key: "moab", round: 40, req: 2 }, { key: "bad", round: 60, req: 3 });
    mode.boss.needs.forEach(n => list.push({ key: n.key, round: 40, req: n.req }));
  }
  return list.filter(t => t.need !== false && t.round <= end)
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
  if (mode.boss) {
    const b = mode.boss;
    list = list.filter(k => !BOSS_TIER_ROUNDS.includes(k.r));
    BOSS_TIER_ROUNDS.forEach((r, i) => list.push({
      r, label: `${b.name} T${i + 1}`, cls: "bad",
      tip: `${bossLabel(b, i + 1)}: ${bossHp(b, i + 1).toLocaleString("en-US")} HP.${i === 4 ? " Beat it before round 140 to win." : ""}`
    }));
    list.sort((a, b2) => a.r - b2.r);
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

// =========================================================================
// SET STRATEGIES ("spam" builds)
// A leader tower plus groups of cheap copies of the same tower placed around it.
// setup(mode) returns the leader's and members' paths and when each group goes down.
// Monkeys of that type you've already placed count: the first is the leader, the rest
// are members and come off the groups.
// =========================================================================
const noTier5 = () => !!(engineSettings.prefs?.budget || engineSettings.challenge?.lcc);
const ARCHETYPES = [
  {
    id: "fan_club",
    name: "Plasma Fan Club spam",
    unit: "dart",
    blurb: "One Dart Monkey becomes the fan club leader; its ability turns the Dart Monkeys around it into Super or Plasma Monkeys for 15 seconds.",
    setup(mode) {
      const t5 = mode.endRound >= 64 && !noTier5();
      const member = {
        path: "0-2-2",
        label: "Fan club member",
        reason: "Keep its top and bottom paths at tier 2 or lower so the fan club ability can transform it. Enhanced Eyesight (x-x-2) gives camo detection. Place it close to the club leader."
      };
      return t5
        ? {
            leader: { path: "0-5-2", label: "Club leader", reason: "Plasma Monkey Fan Club's ability turns it and up to 20 nearby Dart Monkeys into Plasma Monkeys for 15 seconds. Save it for the big rounds." },
            member, groups: [{ count: 9, round: 30 }, { count: 10, round: 66 }]
          }
        : {
            leader: { path: "0-4-2", label: "Club leader", reason: "Super Monkey Fan Club's ability turns it and up to 9 nearby Dart Monkeys into Super Monkeys for 15 seconds. Save it for the big rounds." },
            member, groups: [{ count: 9, round: 30 }]
          };
    }
  },
  {
    id: "ninja_army",
    name: "Ninja + Shinobi spam",
    unit: "ninja",
    blurb: "One main Ninja does the damage, surrounded by Shinobi Tactics ninjas whose buff stacks up to 20 times.",
    setup(mode) {
      const t5 = mode.endRound >= 64 && !noTier5();
      const groups = mode.endRound >= 80 ? [{ count: 6, round: 35 }, { count: 7, round: 52 }, { count: 7, round: 70 }]
        : mode.endRound >= 60 ? [{ count: 6, round: 35 }, { count: 7, round: 50 }]
        : [{ count: 4, round: 30 }];
      return {
        leader: {
          path: t5 ? "5-0-2" : "4-0-2", label: "Main ninja",
          reason: `${t5 ? "Grandmaster Ninja" : "Bloonjitsu"} does the damage. Every Shinobi Tactics ninja in range makes it attack faster and pierce more.`
        },
        member: {
          path: "2-3-0", label: "Shinobi",
          reason: "Shinobi Tactics stacks up to 20 times, raising the attack speed and pierce of every ninja in range. Place it around your main ninja."
        },
        groups
      };
    }
  }
];
const archetypeAvailable = (arch, map, mode) => {
  const u = getUnit(arch.unit);
  return !!u && !checkEligibility(u, map, mode).blocked && !engineSettings.challenge?.limit;
};

// seeds: [{ id, path, uid }] — towers the player has placed, in placement order
// arch: one of ARCHETYPES to build that set strategy, or null for the engine's own choice
function buildGamePlan(seeds, map, mode, arch = null) {
  const setup = arch ? arch.setup(mode) : null;
  let leaderSeen = false, membersPlaced = 0;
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
    // In a set strategy, the first monkey of its type is the leader and the rest are members
    let role = null;
    if (setup && seed.id === arch.unit) {
      role = leaderSeen ? "member" : "leader";
      leaderSeen = true;
      if (role === "member") membersPlaced++;
    }
    const cur = parseTarget(seed.path) || [0, 0, 0];
    let goal = cur;
    if (!seed.edited && u.cat !== "hero") {
      let sg = (role && parseTarget(setup[role].path)) || parseTarget(def.path) || parseTarget(u.paths[0]?.code) || cur;
      if (engineSettings.prefs?.budget || engineSettings.challenge?.lcc) sg = sg.map(d => Math.min(d, 4));
      const merged = cur.map((d, k) => Math.max(d, sg[k]));
      if (!crosspathProblem(merged)) goal = merged;
    }
    add(seed.id, {
      path: fmtCode(goal),
      current: cur,
      reason: role ? setup[role].reason : def.reason || u.paths[0].role,
      source: role ? setup[role].label : i === 0 ? "Your starter" : "On your map",
      placed: true,
      uid: seed.uid
    });
  });
  const placedCount = chain.length;

  // Set strategy: add its leader if you haven't placed one, and work out the member groups
  // still to place (members you've already placed come off the earliest groups)
  let groups = [];
  if (setup) {
    if (!leaderSeen && !checkEligibility(getUnit(arch.unit), map, mode).blocked) {
      add(arch.unit, { path: setup.leader.path, reason: setup.leader.reason, source: setup.leader.label });
    }
    let have = membersPlaced;
    groups = setup.groups
      .map(g => { const used = Math.min(have, g.count); have -= used; return { ...g, count: g.count - used }; })
      .filter(g => g.count > 0 && g.round <= mode.endRound);
  }

  // 1b. Every plan must start with a tower you can afford on the first round that holds the early game.
  // Move one you already have to the front, or add the best affordable one.
  {
    let idx = chain.findIndex(id => isOpener(getUnit(id), mode));
    if (idx < 0 && !(engineSettings.challenge?.limit && chain.length >= engineSettings.challenge.limit)) {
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
  let maxTowers = Math.max(placedCount + 1, (mode.endRound >= 90 ? 7 : mode.endRound >= 60 ? 6 : 5) + (engineSettings.prefs?.farm ? 2 : 0));
  if (engineSettings.challenge?.limit) maxTowers = Math.max(placedCount, engineSettings.challenge.limit);

  for (let guard = 0; chain.length < maxTowers && guard < 20; guard++) {
    const farmsWanted = engineSettings.prefs?.farm ? (mode.endRound >= 80 ? 3 : 2) : 1;
    const farmsHave = chain.filter(id => id === "banana_farm").length;
    const noFarms = engineSettings.challenge?.limit || engineSettings.challenge?.lcc;
    if (!noFarms && farmAllowed && farmsHave < farmsWanted && chain.length >= (engineSettings.prefs?.farm ? 1 : 2)) {
      add("banana_farm", {
        path: farmsHave && mode.endRound >= 60 ? (engineSettings.prefs?.budget ? "4-2-0" : "4-2-0") : "2-3-0",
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
    if (engineSettings.challenge?.lcc && !engineSettings.challenge?.limit && gaps.length === 0 && chain.length >= Math.max(2, placedCount)) break;
    if (!engineSettings.challenge?.limit && gaps.length === 0 && chain.length >= Math.max(4, placedCount) && poppers >= 2) break;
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
    if ((engineSettings.prefs?.budget || engineSettings.challenge?.lcc) && !m.placed && target) target = target.map(d => Math.min(d, 4));
    return { id, u, meta: m, need, solves, phaseIdx: phaseIndexFor(need), target, order: i };
  });
  // Member groups of a set strategy: one placement standing for `count` identical monkeys
  groups.forEach((g, k) => {
    const u = getUnit(arch.unit);
    const need = Math.max(s, g.round);
    placements.push({
      id: u.id, u,
      meta: { path: setup.member.path, reason: setup.member.reason, source: setup.member.label, count: g.count, group: true },
      need, solves: [], phaseIdx: phaseIndexFor(need), target: parseTarget(setup.member.path), order: chain.length + k
    });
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
    archetype: arch ? { id: arch.id, name: arch.name, blurb: arch.blurb } : null,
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
    // A member group stands for several identical monkeys: buy each one in turn
    const copies = pl.meta.count || 1;
    for (let copy = 1; copy <= copies; copy++) {
      const tag = copies > 1 ? { copy, copies } : {};
      let cur = [0, 0, 0];
      if (st.kind === "upgrade") cur = st.from.slice();
      else out.push({ type: "place", pl, st, phaseIdx, cost: baseCost(u, mode), to: [0, 0, 0], ...tag });
      const to = st.code || [0, 0, 0];
      for (let lvl = 1; lvl <= 5; lvl++) for (let p = 0; p < 3; p++) {
        if (to[p] >= lvl && cur[p] < lvl) {
          const prev = cur.slice();
          cur[p] = lvl;
          out.push({ type: "up", pl, st, phaseIdx, from: prev, to: cur.slice(), path: p, tier: lvl, cost: upgradeCostBetween(u, prev, cur, mode), ...tag });
        }
      }
    }
  }));
  return out;
}
const purchaseDone = (pc) => pc.pl.meta.placed && (pc.type === "place" || pc.to.every((d, k) => d <= pc.pl.meta.current[k]));

// Walk through purchases in order, saving up between them; tags each with the round it becomes affordable.
// By default it starts from the mode's starting cash and round; pass start = { cash, round } to
// simulate from a live game instead (the overlay does this with the cash and round it reads).
function simulateRounds(purchases, mode, start = {}) {
  let cash = start.cash ?? startCash(mode), r = start.round ?? startRound(mode);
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
  if (engineSettings.challenge?.lcc) {
    const cost = (pl) => pl.phases.reduce((sum, ph) => sum + ph.steps.reduce((t, x) => t + stepCost(x, mode), 0), 0);
    out.sort((a, b) => cost(a.plan) - cost(b.plan));
  }
  // The set strategies come after the engine's own picks
  for (const arch of ARCHETYPES) {
    if (!archetypeAvailable(arch, map, mode)) continue;
    const plan = buildGamePlan(seedList, map, mode, arch);
    out.push({ plan, key: `arch:${arch.id}`, archetype: plan.archetype });
  }
  return out;
}

function stepCost(st, mode) {
  const u = st.pl.u;
  const n = st.pl.meta.count || 1;   // member groups cost one monkey's worth per copy
  if (st.kind === "hero") return baseCost(u, mode);
  if (st.kind === "upgrade") return upgradeCostBetween(u, st.from, st.code, mode) * n;
  return totalCost(u, st.code, mode) * n;
}
