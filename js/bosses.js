// BTD6 Strategy Planner: Boss Bloon events.
// The boss appears at round 40 (tier 1) and returns stronger every 20 rounds, up to tier 5 at
// round 120. Tier 5 has to be beaten before round 140. Health is for one player; it goes up
// with more players and with event modifiers, so treat it as a guide.
//
// Source: Bloons Wiki (bloonswiki.com) boss pages. Lych's health is from a strategy guide
// (its wiki page couldn't be read), and Ninja Kiwi rebalances bosses now and then.
//
//   needs  extra coverage the boss calls for from round 40 (keys as in UNITS.covers)
//   favor  towers that do well against it (bigger number = stronger preference)
//   avoid  towers that do poorly against it

const BOSS_TIER_ROUNDS = [40, 60, 80, 100, 120];

const BOSSES = [
  {
    id: "bloonarius", name: "Bloonarius", title: "the Inflator",
    hp: { normal: [20000, 75000, 350000, 750000, 3000000], elite: [50000, 300000, 2000000, 8000000, 40000000] },
    rounds: "boss",
    mechanics: [
      "Scatters bloons along the track as it loses health, and spawns a dense pack in front of it at each skull (ceramics at tier 1, up to a BAD at tier 5)."
    ],
    tips: [
      "Split your defense between damage on the boss and area damage for its spawns.",
      "M.A.D. rockets can get used up on spawns before they reach the boss."
    ],
    needs: [{ key: "ceramic", req: 3 }],
    favor: { tack: 1 },
    avoid: {}
  },
  {
    id: "lych", name: "Lych", title: "the Gravelord",
    hp: { normal: [14000, 52500, 245000, 525000, 2100000], elite: [30000, 180000, 1200000, 4800000, 24000000] },
    rounds: "boss",
    mechanics: [
      "Regenerates health and periodically steals temporary buffs from nearby towers to heal itself.",
      "At each skull it turns ethereal and summons Lych-souls; it can't be damaged until they are popped."
    ],
    tips: [
      "Don't rely on buffs it can steal, like Alchemist brews and ability buffs.",
      "Keep strong single-target damage along the track for the fast Lych-souls."
    ],
    needs: [],
    favor: { sniper: 1 },
    avoid: { alchemist: 2 }
  },
  {
    id: "vortex", name: "Vortex", title: "Deadly Master of Air",
    hp: { normal: [20000, 62800, 294000, 628000, 2512000], elite: [41800, 251000, 1675000, 6700000, 33500000] },
    rounds: "vortex",
    mechanics: [
      "Speeds up all bloons until they reach it.",
      "Stuns nearby towers at each skull and destroys projectiles near it every few seconds, including spikes and bananas."
    ],
    tips: [
      "Spread your defense along the track so one stun can't hit everything.",
      "Long-range towers (Monkey Ace, Heli Pilot, Sniper) can attack from outside the stun."
    ],
    needs: [],
    favor: { ace: 2, heli: 2, sniper: 1 },
    avoid: { spike: 2 }
  },
  {
    id: "dreadbloon", name: "Dreadbloon", title: "Armored Behemoth",
    hp: { normal: [7500, 25000, 120000, 260000, 1000000], elite: [15000, 90000, 650000, 2625000, 12500000] },
    rounds: "dreadbloon",
    mechanics: [
      "Starts each tier inside a ceramic armor shell that regrows at every skull.",
      "Immune to one tower category at a time, switching at each skull: Primary, then Military, Magic and Support.",
      "Sends fast Dreadrock bloons while shielded, and its rounds have extra Fortified leads and ceramics."
    ],
    tips: [
      "Spread boss damage across at least three tower categories.",
      "Once the shell breaks, every hit does 1 less damage, so favour strong hits over many weak ones."
    ],
    needs: [{ key: "lead", req: 3 }, { key: "ceramic", req: 3 }],
    favor: {},
    avoid: {}
  },
  {
    id: "phayze", name: "Phayze", title: "the Reality Warper",
    hp: { normal: [9500, 35000, 160000, 350000, 1450000], elite: [19000, 110000, 770000, 3100000, 15000000] },
    rounds: "boss",
    mechanics: [
      "Is camo, and every 24 seconds switches off camo detection that comes from support (like Radar Scanner) for 12 seconds.",
      "Warps at each skull, sending bloons out of a portal, and slows every tower's attack speed a little more after each skull."
    ],
    tips: [
      "Use towers with their own camo detection, not camo from support.",
      "Spread your defense out: the warps hurt defenses packed into one spot."
    ],
    needs: [{ key: "camo", req: 3 }],
    favor: { ninja: 1, sniper: 1 },
    avoid: { village: 1 }
  },
  {
    id: "blastapopoulos", name: "Blastapopoulos", title: "Demon of the Core",
    hp: { normal: [17500, 65000, 300000, 650000, 3000000], elite: [43000, 270000, 1700000, 7000000, 35000000] },
    rounds: "boss",
    mechanics: [
      "Has purple-bloon immunities: attacks that can't hurt purple bloons can't hurt it.",
      "Builds heat from hits and abilities; at full heat it stuns towers and burns projectiles. Ice attacks cool it down."
    ],
    tips: [
      "Ice Monkeys cool it down and are immune to its overheat stun.",
      "Sticky Bomb and Master Bomber do poorly: it burns off damage over time.",
      "Place damage close to its path; its rocks block line of sight from far away."
    ],
    needs: [{ key: "purple", req: 3 }],
    favor: { ice: 2 },
    avoid: {}
  },
  {
    id: "diamondback", name: "Diamondback", title: "",
    hp: { normal: [20000, 95000, 444000, 900000, 3800000], elite: [95000, 550000, 4000000, 15000000, 65000000] },
    rounds: "boss",
    mechanics: [
      "A segmented snake: its head cancels most pierce and each body segment reduces it.",
      "Scatters bloons as it loses health and sends Diamond bloons, which take only 1 damage per hit, at each skull."
    ],
    tips: [
      "Hit its sides or back with high-pierce towers; Master Bomber is strong.",
      "For Diamond bloons, fast-attacking area towers like The Tack Zone, Glue or Dragon's Breath help."
    ],
    needs: [{ key: "ceramic", req: 3 }],
    favor: { bomb: 2, tack: 1, glue: 1 },
    avoid: { spike: 1 }
  }
];

const getBoss = (id) => BOSSES.find(b => b.id === id) || null;

// A boss event plays the normal mode up to tier 5 at round 120. setting: { id, elite }
function withBoss(mode, setting) {
  const boss = getBoss(setting?.id);
  if (!mode || !boss) return mode;
  const elite = !!setting.elite;
  return {
    ...mode,
    endRound: Math.max(mode.endRound, BOSS_TIER_ROUNDS[BOSS_TIER_ROUNDS.length - 1]),
    // "Medium — Standard (r1–60)" becomes "Medium — Standard + Bloonarius (r1–120)"
    name: `${mode.name.replace(/\s*\(r[^)]*\)/, "")} + ${boss.name}${elite ? " Elite" : ""} (r${mode.deflation ? 31 : 1}–120)`,
    boss: { ...boss, elite, tierRounds: BOSS_TIER_ROUNDS }
  };
}

// Tier (1-5) that spawns on this round, or 0
const bossTierAt = (mode, r) => (mode?.boss ? BOSS_TIER_ROUNDS.indexOf(r) + 1 : 0);
const bossHp = (boss, tier) => (boss.elite ? boss.hp.elite : boss.hp.normal)[tier - 1];
const bossLabel = (boss, tier) => `Tier ${tier} ${boss.name}${boss.elite ? " (Elite)" : ""}`;

// ---- How each boss changes the rounds ----
// Most bosses replace the blimp on the four boss rounds with smaller blimps.
const BOSS_ROUND_SWAPS = {
  40: [[6, "ceramic"]],
  60: [[6, "moab"]],
  80: [[6, "bfb"]],
  100: [[2, "zomg"], [3, "ddt"], [2, "zomg"], [3, "ddt"]]
};
// Vortex also changes a few early rounds
const VORTEX_SWAPS = {
  12: [[10, "yellow"], [15, "green"], [5, "pink"]],
  24: [[1, "yellow", "c"], [20, "pink"]]
};
const VORTEX_ADDS = {
  5: [[6, "yellow"]],
  30: [[4, "yellow"], [5, "pink"]],
  41: [[60, "pink"]]
};
const toGroups = (list) => list.map(([n, type, m = ""]) => ({ n, type, fortified: m.includes("f"), camo: m.includes("c"), regrow: m.includes("r") }));

// groups: this round's groups from the normal round set. Returns the boss version.
// Dreadbloon is an approximation of the wiki's rules (fortified leads and ceramics, zebras
// become leads, rainbows become ceramics, more fortified blimps); Lych changes a few more
// rounds than the shared swaps, which aren't listed here.
function bossRoundGroups(boss, r, groups) {
  if (boss.rounds === "dreadbloon") {
    let blimp = 0;
    return groups.map(g => {
      const out = { ...g };
      if (g.type === "zebra") out.type = "lead";
      if (g.type === "rainbow") out.type = "ceramic";
      if (out.type === "lead" || out.type === "ceramic") out.fortified = true;
      if (["moab", "bfb", "zomg", "ddt", "bad"].includes(g.type) && r > 40) {
        out.fortified = r > 70 || out.fortified || (blimp++ % 2 === 1);
      }
      return out;
    });
  }
  if (BOSS_ROUND_SWAPS[r]) return toGroups(BOSS_ROUND_SWAPS[r]);
  if (boss.rounds === "vortex") {
    if (VORTEX_SWAPS[r]) return toGroups(VORTEX_SWAPS[r]);
    if (VORTEX_ADDS[r]) return [...groups, ...toGroups(VORTEX_ADDS[r])];
  }
  return groups;
}
