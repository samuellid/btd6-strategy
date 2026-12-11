// BTD6 Strategy Planner: round lookups.
// Answers "what comes on round N?" from the round table (js/rounds-data.js), including the
// changes a boss event makes (js/bosses.js). Loaded after both, before js/engine.js.

const BLOON_NAME = {
  red: "Red", blue: "Blue", green: "Green", yellow: "Yellow", pink: "Pink", black: "Black", white: "White",
  purple: "Purple", lead: "Lead", zebra: "Zebra", rainbow: "Rainbow", ceramic: "Ceramic",
  moab: "MOAB", bfb: "BFB", zomg: "ZOMG", ddt: "DDT", bad: "BAD"
};
const MOAB_CLASS = ["moab", "bfb", "zomg", "ddt", "bad"];
const LAST_SET_ROUND = 140;   // after this the game generates rounds randomly

// Which round set a mode uses, or null when its rounds are random (Apopalypse)
function roundSetName(mode) {
  if (!mode || mode.id === "apopalypse") return null;
  return mode.abr ? "abr" : "standard";
}
const hasRoundTable = (mode) => !!roundSetName(mode);

// [{ n, type, fortified, camo, regrow }] for round r, or null if it isn't predetermined
function roundGroups(mode, r) {
  const set = ROUND_SETS[roundSetName(mode)];
  if (!set || !Number.isInteger(r) || r < 1 || r >= set.length) return null;
  let groups = set[r].map(([n, type, m = ""]) => ({ n, type, fortified: m.includes("f"), camo: m.includes("c"), regrow: m.includes("r") }));
  if (mode.boss) groups = bossRoundGroups(mode.boss, r, groups);
  return groups;
}

const groupName = (g) => [g.fortified && "Fortified", g.camo && "Camo", g.regrow && "Regrow", BLOON_NAME[g.type]].filter(Boolean).join(" ");

// "60 Black, 60 Zebra": identical groups are added together, in order of first appearance
function describeGroups(groups) {
  const merged = [];
  for (const g of groups) {
    const name = groupName(g);
    const hit = merged.find(m => m.name === name);
    if (hit) hit.n += g.n; else merged.push({ name, n: g.n });
  }
  return merged.map(m => `${m.n} ${m.name}`).join(", ");
}

// Coverage keys (as in UNITS.covers) a round tests
function groupThreats(groups) {
  const has = (fn) => groups.some(fn);
  const ceramics = groups.filter(g => g.type === "ceramic").reduce((s, g) => s + g.n, 0);
  const keys = [];
  if (has(g => g.camo || g.type === "ddt")) keys.push("camo");          // DDTs are camo
  if (has(g => g.type === "lead" || g.type === "ddt")) keys.push("lead"); // ...and lead
  if (has(g => g.type === "purple")) keys.push("purple");
  if (ceramics >= 30) keys.push("ceramic");
  if (has(g => MOAB_CLASS.includes(g.type))) keys.push("moab");
  if (has(g => g.type === "ddt")) keys.push("ddt");
  if (has(g => g.type === "bad")) keys.push("bad");
  return { keys, ceramics, fortified: has(g => g.fortified), regrow: has(g => g.regrow) };
}

// Everything about one round, or null outside the table
function roundInfo(mode, r) {
  const groups = roundGroups(mode, r);
  if (!groups) return null;
  const t = groupThreats(groups);
  const tier = bossTierAt(mode, r);
  const info = { round: r, groups, text: describeGroups(groups), keys: t.keys, ceramics: t.ceramics, fortified: t.fortified, regrow: t.regrow };
  if (tier) {
    info.boss = { tier, name: mode.boss.name, hp: bossHp(mode.boss, tier), label: bossLabel(mode.boss, tier) };
    info.text += ` + ${info.boss.label} (${info.boss.hp.toLocaleString("en-US")} HP)`;
  }
  return info;
}

// First round at or after `from` whose bloons test this coverage key, or null
function firstRoundWith(mode, key, from = 1, to = Math.min(mode.endRound, LAST_SET_ROUND)) {
  for (let r = Math.max(1, from); r <= to; r++) {
    const g = roundGroups(mode, r);
    if (!g) return null;
    if (groupThreats(g).keys.includes(key)) return r;
  }
  return null;
}

// The next few rounds after (and including) `from`
function upcomingRounds(mode, from, count = 3) {
  const out = [];
  for (let r = from; r < from + count && r <= Math.min(mode.endRound, LAST_SET_ROUND); r++) {
    const info = roundInfo(mode, r);
    if (info) out.push(info);
  }
  return out;
}
