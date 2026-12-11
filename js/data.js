// BTD6 Strategy Planner: game data (maps, modes, towers, heroes, prices, upgrade names and notes).
// Edit this file when a game update changes prices or adds towers.

// =========================================================================
// 1. MAPS DATABASE (Traits affect tower viability & range requirements)
// =========================================================================
const MAPS = [
  // Beginner
  { id: "monkey_meadow", name: "Monkey Meadow", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Classic single-lane, no water. Great for close-range clusters." },
  { id: "in_the_loop", name: "In the Loop", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, a little water." },
  { id: "tree_stump", name: "Tree Stump", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "town_center", name: "Town Center", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Central bend + water pond; roofs block line of sight until removed." },
  { id: "cubism", name: "Cubism", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Many intersections and pools; superb for pierce & Sub/Boat." },
  { id: "four_circles", name: "Four Circles", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, a little water." },
  { id: "hedge", name: "Hedge", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, no water." },
  { id: "end_of_the_road", name: "End of the Road", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: false, note: "Single lane, medium-length track, a little water." },
  { id: "logs", name: "Logs", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Longest map in BTD6 with small water pool and removable logs." },
  { id: "frozen_over", name: "Frozen Over", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, some water for Subs/Boats." },
  { id: "alpine_run", name: "Alpine Run", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "medium", obstacles: false, note: "Single lane, medium-length track, no water." },
  { id: "park_path", name: "Park Path", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, a little water." },
  { id: "carved", name: "Carved", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, a little water." },
  { id: "winter_park", name: "Winter Park", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, a little water." },
  { id: "candy_falls", name: "Candy Falls", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, some water for Subs/Boats." },
  { id: "lotus_island", name: "Lotus Island", diff: "Beginner", water: true, waterOnly: true, lanes: 1, length: "medium", obstacles: false, note: "Single lane, medium-length track, mostly water." },
  { id: "skates", name: "Skates", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "43 RBS track looping around a central rink & water." },
  { id: "resort", name: "Resort", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Massive loop around central water; Tack/Sauda/Boat shine." },
  { id: "the_cabin", name: "The Cabin", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Single lane, medium-length track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "scrapyard", name: "Scrapyard", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks; tight on land space." },
  { id: "one_two_tree", name: "One Two Tree", diff: "Beginner", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, no water. Tight on land space." },
  { id: "middle_of_the_road", name: "Middle of the Road", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "tinkerton", name: "Tinkerton", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "spa_pits", name: "Spa Pits", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Loops & water pools; very friendly for close-range DPS." },
  { id: "three_mines_round", name: "Three Mines 'Round", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "skull_tweak", name: "Skull Tweak", diff: "Beginner", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  // Intermediate
  { id: "cracked", name: "Cracked", diff: "Intermediate", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, no water." },
  { id: "streambed", name: "Streambed", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: false, note: "Single lane, medium-length track, some water for Subs/Boats." },
  { id: "chutes", name: "Chutes", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "Alternating two lanes crossing mid; statues block placement." },
  { id: "rake", name: "Rake", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "Two alternating paths crossing near middle with water below." },
  { id: "spice_islands", name: "Spice Islands", diff: "Intermediate", water: true, waterOnly: true, lanes: 1, length: "medium", obstacles: false, note: "Mostly water with tiny islands; Sub/Boat/Brickell/Arctic Wind rule." },
  { id: "firing_range", name: "Firing Range", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Center water + LOS blockers; global/long-range towers excel." },
  { id: "downstream", name: "Downstream", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: false, note: "Water splits the track; Sub/Buccaneer + central Village works well." },
  { id: "haunted", name: "Haunted", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "2 entrances, short track, a little water." },
  { id: "moon_landing", name: "Moon Landing", diff: "Intermediate", water: false, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Craters block LOS; Mortar, Wizard (Guided Magic), Ace, Heli, Psi excel." },
  { id: "karts_n_darts", name: "KartsNDarts", diff: "Intermediate", water: false, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, no water." },
  { id: "spring_spring", name: "Spring Spring", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: false, note: "Single lane, long track, some water for Subs/Boats." },
  { id: "adoras_temple", name: "Adora's Temple", diff: "Intermediate", water: true, waterOnly: false, lanes: 4, length: "long", obstacles: true, note: "4 entrances, long track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "bazaar", name: "Bazaar", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "medium", obstacles: true, note: "2 entrances, medium-length track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks; tight on land space." },
  { id: "encrypted", name: "Encrypted", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "balance", name: "Balance", diff: "Intermediate", water: true, waterOnly: false, lanes: 4, length: "medium", obstacles: true, note: "All paths cross the center circle; Sauda/Tack/Ice/Glaive Lord dominate." },
  { id: "bloonarius_prime", name: "Bloonarius Prime", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: false, note: "Single lane, medium-length track, some water for Subs/Boats." },
  { id: "quiet_street", name: "Quiet Street", diff: "Intermediate", water: false, waterOnly: false, lanes: 2, length: "medium", obstacles: false, note: "2 entrances, medium-length track, no water." },
  { id: "quarry", name: "Quarry", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "covered_garden", name: "Covered Garden", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Single lane, medium-length track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "polyphemus", name: "Polyphemus", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "medium", obstacles: true, note: "2 entrances, medium-length track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "water_park", name: "Water Park", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "sulfur_springs", name: "Sulfur Springs", diff: "Intermediate", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Single lane, medium-length track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "luminous_cove", name: "Luminous Cove", diff: "Intermediate", water: true, waterOnly: true, lanes: 2, length: "medium", obstacles: true, note: "Mostly water, with a strategic water spot inside the central loop." },
  { id: "ancient_portal", name: "Ancient Portal", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "lost_crevasse", name: "Lost Crevasse", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "protect_the_yacht", name: "Protect The Yacht", diff: "Intermediate", water: true, waterOnly: false, lanes: 2, length: "medium", obstacles: true, note: "Unlocked through its Quest, not in the normal map list. Two lanes along shipping containers that block sight; the lower half is water." },
  // Advanced
  { id: "off_the_coast", name: "Off The Coast", diff: "Advanced", water: true, waterOnly: false, lanes: 1, length: "short", obstacles: false, note: "Large water bay + short land strip; Sub/Boat/Carrier Flagship thrive." },
  { id: "cornfield", name: "Cornfield", diff: "Advanced", water: false, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "No water; tight spots unless corn is harvested; Juggernaut/Mortar/Ace shine." },
  { id: "underground", name: "Underground", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "2 entrances, short track, no water." },
  { id: "high_finance", name: "High Finance", diff: "Advanced", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "Tiny initial buildable rooftops; cash-efficient start or Ace/Heli helps." },
  { id: "another_brick", name: "Another Brick", diff: "Advanced", water: true, waterOnly: false, lanes: 1, length: "medium", obstacles: true, note: "Straight wall segments + water below; great for straight-line pierce." },
  { id: "peninsula", name: "Peninsula", diff: "Advanced", water: true, waterOnly: true, lanes: 1, length: "short", obstacles: true, note: "Over 80% of the space is water-only: anchor on Sub/Buccaneer/Brickell." },
  { id: "pats_pond", name: "Pat's Pond", diff: "Advanced", water: true, waterOnly: true, lanes: 2, length: "medium", obstacles: true, note: "2 entrances, medium-length track, mostly water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "cargo", name: "Cargo", diff: "Advanced", water: true, waterOnly: true, lanes: 1, length: "short", obstacles: true, note: "Single lane, short track, mostly water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "spillway", name: "Spillway", diff: "Advanced", water: true, waterOnly: false, lanes: 4, length: "medium", obstacles: true, note: "Toxic barrel center spot + water moat; Wizard/Ninja/Mortar/Sub excel." },
  { id: "geared", name: "Geared", diff: "Advanced", water: false, waterOnly: false, lanes: 1, length: "short", obstacles: false, note: "Rotating gear moves towers out of range! Global towers (Sniper/Ace/Heli/Psi) shine." },
  { id: "mesa", name: "Mesa", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "Alternating short lanes with LOS mesas; Ace/Heli/Sniper/Wizard shine." },
  { id: "x_factor", name: "X Factor", diff: "Advanced", water: false, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "Central blocker & 4 lanes; global range & Sniper/Heli/Ace/Psi thrive." },
  { id: "sunken_columns", name: "Sunken Columns", diff: "Advanced", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, some water for Subs/Boats. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "midnight_mansion", name: "Midnight Mansion", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "medium", obstacles: true, note: "2 entrances, medium-length track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "erosion", name: "Erosion", diff: "Advanced", water: true, waterOnly: false, lanes: 6, length: "short", obstacles: false, note: "Ice floe melts as the rounds go, ending on a very short lane after round 90." },
  { id: "dark_path", name: "Dark Path", diff: "Advanced", water: false, waterOnly: false, lanes: 1, length: "short", obstacles: true, note: "Single lane, short track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "castle_revenge", name: "Castle Revenge", diff: "Advanced", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "A moving fortress with several lanes and lots of walls blocking sight." },
  { id: "last_resort", name: "Last Resort", diff: "Advanced", water: true, waterOnly: false, lanes: 1, length: "long", obstacles: true, note: "Single lane, long track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks; tight on land space." },
  { id: "enchanted_glade", name: "Enchanted Glade", diff: "Advanced", water: true, waterOnly: false, lanes: 2, length: "medium", obstacles: true, note: "Multi-lane forest with water; global/seeking & Ice/Druid combos work well." },
  { id: "sunset_gulch", name: "Sunset Gulch", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "2 entrances, short track, no water." },
  { id: "party_parade", name: "Party Parade", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "mushroom_grotto", name: "Mushroom Grotto", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: true, note: "2 entrances, short track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks; tight on land space." },
  { id: "ascent", name: "Ascent", diff: "Advanced", water: true, waterOnly: false, lanes: 2, length: "medium", obstacles: false, note: "Two long lanes and few line-of-sight blockers; one of the easier Advanced maps." },
  { id: "ship_capture", name: "Ship Capture", diff: "Advanced", water: false, waterOnly: false, lanes: 2, length: "medium", obstacles: false, note: "Two alternating lanes that approach the back of a ship. Newer than the map geometry, so no spot finder yet." },
  // Expert
  { id: "tricky_tracks", name: "Tricky Tracks", diff: "Expert", water: false, waterOnly: false, lanes: 6, length: "short", obstacles: true, note: "6 entrances, short track, no water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "glacial_trail", name: "Glacial Trail", diff: "Expert", water: true, waterOnly: false, lanes: 1, length: "short", obstacles: true, note: "Cold freezes towers near the trail; Ice Monkeys are immune. Heavy line-of-sight blockers." },
  { id: "dark_dungeons", name: "Dark Dungeons", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "4 entrances, short track, a little water. Line-of-sight blockers favour Mortar/Ace/Heli/seeking attacks." },
  { id: "sanctuary", name: "Sanctuary", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "Moving platforms; global towers (Sniper/Ace/Heli/Psi) & Perma-Spike shine." },
  { id: "ravine", name: "Ravine", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "4 simultaneous lanes & LOS cliffs; Sniper/Sub/Ace/Psi/Geraldo shine." },
  { id: "flooded_valley", name: "Flooded Valley", diff: "Expert", water: true, waterOnly: true, lanes: 2, length: "short", obstacles: true, note: "Dam blocks land towers' view! Use Sub/Boat/Brickell/Pat/Silas/Mermonkey/Ice." },
  { id: "infernal", name: "Infernal", diff: "Expert", water: true, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "Tiny islands + small water pools; Quincy/Sniper/Sub/Ace/Heli/Wizard shine." },
  { id: "bloody_puddles", name: "Bloody Puddles", diff: "Expert", water: true, waterOnly: false, lanes: 5, length: "short", obstacles: true, note: "Simultaneous multi-lane Expert map; Sub/Sniper/Mauler/Geraldo/Brickell/Psi." },
  { id: "workshop", name: "Workshop", diff: "Expert", water: false, waterOnly: false, lanes: 2, length: "short", obstacles: false, note: "Fast straight track + MOAB lane; Perma-Spike/Ice/Glue/Spike Storm are clutch." },
  { id: "quad", name: "Quad", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: false, note: "4 entrances, short track, a little water." },
  { id: "dark_castle", name: "Dark Castle", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: true, note: "4 paths merge at the castle bridge; Perma-Spike, Sub, Avatar of Wrath/Apache shine." },
  { id: "muddy_puddles", name: "Muddy Puddles", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: false, note: "4 alternating lanes with puddles; Sub/Sniper/Heli/Ace/Psi dominate." },
  { id: "ouch", name: "#Ouch", diff: "Expert", water: true, waterOnly: false, lanes: 4, length: "short", obstacles: false, note: "4 ultra-short lanes around central water; Sub/Ninja/Shinobi/Geraldo shine." },
  { id: "blons", name: "Blons", diff: "Expert", water: true, waterOnly: false, lanes: 1, length: "short", obstacles: false, note: "Secret map with a very short path." }
];

// =========================================================================
// 2. GAME MODES DATABASE (Enforces BTD6 Rules)
// =========================================================================
const MODES = [
  { id: "easy_std", name: "Easy — Standard (r1–40)", diff: "Easy", endRound: 40, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Cheapest prices, 200 lives, ends at r40 MOAB." },
  { id: "primary_only", name: "Easy — Primary Only (r1–40)", diff: "Easy", endRound: 40, incomeAllowed: true, allowedClasses: ["primary"], halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Only Primary Monkeys + Heroes allowed." },
  { id: "deflation", name: "Easy — Deflation (r31–60, $20k)", diff: "Easy", endRound: 60, incomeAllowed: false, allowedClasses: null, halfCash: false, deflation: true, abr: false, doubleMoab: false, chimps: false, note: "Fixed $20,000 budget, no income! Build a self-sufficient r31–60 setup." },
  { id: "med_std", name: "Medium — Standard (r1–60)", diff: "Medium", endRound: 60, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Normal prices, ends at r60 BFB." },
  { id: "military_only", name: "Medium — Military Only (r1–60)", diff: "Medium", endRound: 60, incomeAllowed: true, allowedClasses: ["military"], halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Only Military Monkeys + Heroes allowed (Merchantman farming works!)." },
  { id: "apopalypse", name: "Medium — Apopalypse (r1–60)", diff: "Medium", endRound: 60, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Continuous random rounds, no end-of-round cash. Early camo/lead hits sooner!" },
  { id: "reverse", name: "Medium — Reverse (r1–60)", diff: "Medium", endRound: 60, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Tracks run backwards; place cleanup/Spike Factory at the new exit." },
  { id: "hard_std", name: "Hard — Standard (r3–80)", diff: "Hard", endRound: 80, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Higher prices, ends at r80 ZOMG. Farming optional but strong." },
  { id: "magic_only", name: "Hard — Magic Monkeys Only (r3–80)", diff: "Hard", endRound: 80, incomeAllowed: true, allowedClasses: ["magic"], halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Only Magic Monkeys + Heroes allowed. Use Alchemist/Wizard/Ninja/Mermonkey!" },
  { id: "double_moab", name: "Hard — Double HP MOABs (r3–80)", diff: "Hard", endRound: 80, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: true, chimps: false, note: "MOAB-class blimps have 2x health! Prioritize MOAB shred, stall & % damage." },
  { id: "half_cash", name: "Hard — Half Cash (r3–80)", diff: "Hard", endRound: 80, incomeAllowed: true, allowedClasses: null, halfCash: true, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "Half cash earned! Favor cheap, high-efficiency T3/T4 carries over greedy T5s." },
  { id: "abr", name: "Hard — Alternate Bloons Rounds (r3–80)", diff: "Hard", endRound: 80, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: true, doubleMoab: false, chimps: false, note: "Early Camo (r5), Lead (r10), Camo Lead (r24), Fortified MOAB (r40)!" },
  { id: "impoppable", name: "Impoppable (r6–100)", diff: "Impoppable", endRound: 100, incomeAllowed: true, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: false, note: "1 life & highest prices, but Farming IS allowed! Snowball economy for r90–100." },
  { id: "chimps", name: "C.H.I.M.P.S. (r6–100)", diff: "CHIMPS", endRound: 100, incomeAllowed: false, allowedClasses: null, halfCash: false, deflation: false, abr: false, doubleMoab: false, chimps: true, note: "No Continues, Hearts, Income, MK, Powers, or Selling! No Banana Farms or cash gen." }
];

// =========================================================================
// 3. TOWERS & HEROES DATABASE (Wiki-grounded BTD6 Roster & Synergies)
// =========================================================================
const UNITS = [
  // --- HEROES ---
  {
    id: "quincy", name: "Quincy", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 3, camo: 2, lead: 1, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 1, stall: 0, buff: 0, cleanup: 2 },
    weaknesses: ["Needs Lead help r28+ without Lv7/ability", "Falls off vs dense r98 ceramics"],
    paths: [{ code: "Lv1–20", name: "Relentless Archer", role: "Cheap r6 CHIMPS opener + decent single-target MOAB arrows" }],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 45, reason: "Stronger Stimulant boosts Quincy's rapid multi-arrow & ricochet damage, helping his midgame & MOAB DPS." },
      { target: "village", path: "2-2-0", score: 30, reason: "Jungle Drums + MIB/Primary buffs boost his attack speed." }
    ]
  },
  {
    id: "gwendolin", name: "Gwendolin", cat: "hero", water: "none", range: "medium", income: false,
    covers: { early: 2, camo: 0, lead: 3, purple: 0, ceramic: 3, moab: 1, ddt: 1, bad: 0, stall: 0, buff: 2, cleanup: 3 },
    weaknesses: ["No innate Camo detection", "Cannot pop Purple Bloons", "Weak vs r100 BAD"],
    paths: [{ code: "Lv1–20", name: "Heat It Up!", role: "Lead popping, Firestorm cleanup, and +1 damage/+1 pierce aura" }],
    synergies: [
      { target: "tack", path: "2-0-5 / 5-0-2", score: 52, reason: "Wiki classic: Heat It Up grants Lead popping & +1/+2 damage to Tack Zone's huge projectile count; Inferno Ring also gets boosted." },
      { target: "wizard", path: "0-3-2 / 0-5-2", score: 44, reason: "Synergizes with Dragon's Breath / Wizard Lord Phoenix fire comps & buffs ring/flame attacks." },
      { target: "village", path: "2-2-0", score: 35, reason: "Provides essential Camo detection (Radar Scanner) and Jungle Drums." }
    ]
  },
  {
    id: "striker", name: "Striker Jones", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 0, lead: 3, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 0, stall: 2, buff: 3, cleanup: 1 },
    weaknesses: ["No innate Camo", "Needs Bomb/Mortar partners to shine"],
    paths: [{ code: "Lv1–20", name: "Artillery Commander", role: "Removes Black immunity + buffs Bomb Shooters & Mortars" }],
    synergies: [
      { target: "bomb", path: "2-0-4 / 0-3-2", score: 60, reason: "Signature synergy: Striker lets Bomb Shooters pop Black/Zebra Bloons, boosts attack speed/pierce, and resets abilities at Lv10." },
      { target: "mortar", path: "2-4-0 / 0-2-4", score: 56, reason: "Boosts Mortar reload speed & pierce while Artillery Command resets Pop & Awe cooldown." },
      { target: "village", path: "4-2-0", score: 42, reason: "Primary Mentoring + Radar Scanner gives Bomb Shooters Camo and free/cheaper upgrades." }
    ]
  },
  {
    id: "obyn", name: "Obyn Greenfoot", cat: "hero", water: "none", range: "medium", income: false,
    covers: { early: 2, camo: 0, lead: 3, purple: 1, ceramic: 2, moab: 1, ddt: 1, bad: 0, stall: 1, buff: 3, cleanup: 2 },
    weaknesses: ["No Camo detection", "Needs Magic Monkeys to maximize aura"],
    paths: [{ code: "Lv1–20", name: "Nature's Guardian", role: "Leads early, Wall of Trees cleanup, huge pierce/range buff for Druids & Magic" }],
    synergies: [
      { target: "druid", path: "0-1-5 + 5x 0-1-4", score: 65, reason: "Top wiki combo: Obyn gives Druids extra pierce, range, and Wrath buffs—fueling Avatar of Wrath + Poplust army." },
      { target: "ninja", path: "4-0-2", score: 42, reason: "Magic Monkey pierce buff makes Bloonjitsu shurikens shred early/midgame." },
      { target: "super", path: "3-0-2", score: 40, reason: "Sun Avatar benefits hugely from Obyn's +pierce aura." }
    ]
  },
  {
    id: "churchill", name: "Captain Churchill", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 2, lead: 3, purple: 1, ceramic: 3, moab: 3, ddt: 2, bad: 2, stall: 0, buff: 0, cleanup: 2 },
    weaknesses: ["Expensive ($2000+)", "Slow leveling", "Needs straight lines for shell explosions"],
    paths: [{ code: "Lv1–20", name: "Armored Tank", role: "Heavy mid/lategame carry; shreds Ceramics & MOABs on straight paths" }],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 48, reason: "Stronger Stimulant boosts machine gun & shell DPS dramatically." },
      { target: "glue", path: "0-1-3", score: 40, reason: "MOAB Glue keeps blimps lined up for Churchill's Armor Piercing Shells." },
      { target: "village", path: "2-2-0", score: 36, reason: "Jungle Drums & Radar Scanner ensure consistent early camo & attack speed." }
    ]
  },
  {
    id: "benjamin", name: "Benjamin", cat: "hero", water: "none", range: "global", income: true,
    covers: { early: 0, camo: 0, lead: 0, purple: 0, ceramic: 1, moab: 1, ddt: 0, bad: 0, stall: 0, buff: 1, cleanup: 0 },
    weaknesses: ["Zero direct popping power", "Terrible in CHIMPS/Deflation (income disabled!)"],
    paths: [{ code: "Lv1–20", name: "Code Monkey", role: "Generates cash, boosts Banks, Trojan downgrades MOAB insides" }],
    synergies: [
      { target: "banana_farm", path: "2-3-0 / 2-0-3", score: 62, reason: "Bank Hack increases Monkey Bank income by +5%/+12%, making Ben + Farms the premier non-CHIMPS snowball." },
      { target: "ninja", path: "4-0-1", score: 40, reason: "Cheap early carry to survive while Ben generates your early economy." },
      { target: "sub", path: "2-0-3", score: 38, reason: "Efficient water defense so you can rush Farms safely." }
    ]
  },
  {
    id: "ezili", name: "Ezili", cat: "hero", water: "none", range: "medium", income: false,
    covers: { early: 1, camo: 3, lead: 3, purple: 2, ceramic: 1, moab: 3, ddt: 2, bad: 3, stall: 0, buff: 1, cleanup: 1 },
    weaknesses: ["Weak early grouped bloon DPS", "Needs cleanup for r63/76/78"],
    paths: [{ code: "Lv1–20", name: "Voodoo Hex", role: "Innate Camo+Lead; MOAB Hex % melts ZOMGs & the r100 BAD" }],
    synergies: [
      { target: "wizard", path: "0-2-4 / 0-2-5", score: 50, reason: "Prince of Darkness cleans up Ceramics/DDTs while Sacrificial Totem buffs PoD & Magic towers." },
      { target: "glue", path: "0-1-3 / 5-2-0", score: 42, reason: "Handles Ezili's grouped ceramic weakness while MOAB Hex deletes big blimps." },
      { target: "sub", path: "4-0-2", score: 36, reason: "Energizer reduces MOAB Hex cooldown for lategame/freeplay." }
    ]
  },
  {
    id: "pat", name: "Pat Fusty", cat: "hero", water: "amphibious", range: "short", income: false,
    covers: { early: 2, camo: 0, lead: 2, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 0, stall: 3, buff: 3, cleanup: 1 },
    weaknesses: ["Short melee range", "No Camo detection"],
    paths: [{ code: "Lv1–20", name: "Rallying Roar", role: "Water-placeable; knocks back & stuns MOABs + massive +damage roar" }],
    synergies: [
      { target: "tack", path: "2-0-5", score: 62, reason: "Iconic 'PatZone' combo: Rallying Roar adds flat +damage to all 32 Tack Zone tacks!" },
      { target: "ninja", path: "5-0-2", score: 54, reason: "Grandmaster Ninja + Shinobis + Pat Roar multiplies shuriken DPS massively." },
      { target: "super", path: "3-0-2", score: 50, reason: "Sun Avatar fires 3 beams rapidly, scaling heavily with Pat's flat damage buff." }
    ]
  },
  {
    id: "adora", name: "Adora", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 0, lead: 3, purple: 0, ceramic: 2, moab: 2, ddt: 2, bad: 2, stall: 0, buff: 2, cleanup: 2 },
    weaknesses: ["Cannot hit Purples without MIB", "No Camo", "Expensive to hit Lv20 without Blood Sacrifice"],
    paths: [{ code: "Lv1–20", name: "Blood Sacrifice", role: "Seeking bolts + Long Arm of Light; Lv7 Blood Sacrifice powers Sun Avatars/Temples" }],
    synergies: [
      { target: "super", path: "3-0-2 / 4-0-2", score: 60, reason: "Adora's Blood Sacrifice boosts attack speed of Sun Avatars & Sun Temples across the map." },
      { target: "alchemist", path: "4-2-0", score: 48, reason: "Buffs Adora's multi-bolt throws and gives extra midgame power." },
      { target: "village", path: "2-3-0", score: 46, reason: "MIB lets Adora pop Purple Bloons and grants Camo detection." }
    ]
  },
  {
    id: "brickell", name: "Admiral Brickell", cat: "hero", water: "water", range: "medium", income: false,
    covers: { early: 2, camo: 1, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 2, bad: 2, stall: 0, buff: 3, cleanup: 1 },
    weaknesses: ["Water-only placement!", "Needs water towers to maximize Naval Tactics"],
    paths: [{ code: "Lv1–20", name: "Naval Tactics", role: "Mega Mine nukes ZOMGs/BADs; doubles attack speed of nearby Water Monkeys" }],
    synergies: [
      { target: "sub", path: "2-0-4 / 2-0-5", score: 65, reason: "Signature Naval Tactics + Sub Commander army destroys CHIMPS on water maps." },
      { target: "buccaneer", path: "5-2-0 / 0-5-2", score: 58, reason: "Carrier Flagship & Pirate Lord gain huge attack speed & camo/lead boost from Naval Tactics." },
      { target: "mermonkey", path: "5-0-2", score: 48, reason: "Lord of the Abyss placed in water gets Naval Tactics + allows land towers in water!" }
    ]
  },
  {
    id: "etienne", name: "Etienne", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 1, camo: 3, lead: 1, purple: 2, ceramic: 3, moab: 2, ddt: 2, bad: 1, stall: 0, buff: 2, cleanup: 2 },
    weaknesses: ["Weak rounds 6–20 early game", "Needs Lead/r28 answer before UCAV"],
    paths: [{ code: "Lv1–20", name: "UAV Global Camo", role: "Lv8 grants Camo to ALL towers; UCAV obliterates r63/76/78/90s" }],
    synergies: [
      { target: "tack", path: "2-0-5", score: 50, reason: "Global Camo frees you from needing a 0-2-0 Village just for camo DDTs." },
      { target: "bomb", path: "2-0-4", score: 46, reason: "Recursive Cluster + Etienne global camo solves midgame easily." },
      { target: "alchemist", path: "4-2-0", score: 42, reason: "Pairs with your primary carry; note Etienne's drones aren't Alch-buffed, so buff your carry." }
    ]
  },
  {
    id: "sauda", name: "Sauda", cat: "hero", water: "none", range: "short", income: false,
    covers: { early: 3, camo: 3, lead: 1, purple: 2, ceramic: 3, moab: 2, ddt: 1, bad: 0, stall: 0, buff: 0, cleanup: 3 },
    weaknesses: ["Very short melee range (struggles on multi-lane maps)", "Needs Lead help for r28+ & DDTs"],
    paths: [{ code: "Lv1–20", name: "Dual Blades", role: "Solo-carries early game on 1-lane curves; deals bonus damage to stunned/slowed bloons" }],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 55, reason: "AMD lets Sauda pop Leads reliably and Stronger Stim scales her super-fast melee attacks." },
      { target: "glue", path: "0-2-3 / 5-2-0", score: 52, reason: "Sauda's Lv7+ passive deals extra damage to slowed/stunned Bloons — Glue & Ice trigger it!" },
      { target: "ice", path: "0-2-4 / 4-2-0", score: 48, reason: "Frozen/Embrittled Bloons take massive bonus damage from Sauda's slashes." }
    ]
  },
  {
    id: "psi", name: "Psi", cat: "hero", water: "none", range: "global", income: false,
    covers: { early: 1, camo: 3, lead: 3, purple: 2, ceramic: 3, moab: 3, ddt: 3, bad: 0, stall: 2, buff: 0, cleanup: 2 },
    weaknesses: ["Slow early attack speed", "Cannot target the r100 BAD!"],
    paths: [{ code: "Lv1–20", name: "Psychic Scream", role: "Global LOS-ignoring instakills; deletes r98 fortified BFBs/MOABs at Lv16+" }],
    synergies: [
      { target: "sniper", path: "0-5-2 / 2-0-5", score: 54, reason: "Global sniper DPS covers Psi's slow early game & pops the r100 BAD that Psi can't touch." },
      { target: "spike", path: "2-4-0 / 0-2-5", score: 50, reason: "Spike Storm shreds the r100 BAD while Psi clears everything underneath." },
      { target: "sub", path: "0-4-0", score: 48, reason: "First Strike Capability cleanly solves the r100 BAD." }
    ]
  },
  {
    id: "geraldo", name: "Geraldo", cat: "hero", water: "none", range: "medium", income: false,
    covers: { early: 3, camo: 3, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 3, bad: 2, stall: 2, buff: 3, cleanup: 3 },
    weaknesses: ["Requires active shop micro", "Items have restock cooldowns"],
    paths: [{ code: "Lv1–20", name: "Mystic Shopkeeper", role: "Pickles, Sharpening Stone, Camo Potion, Gerry's Fire & Genie Bottle carry CHIMPS" }],
    synergies: [
      { target: "sniper", path: "0-5-2 / 0-2-4", score: 58, reason: "Sharpening Stone (+1 sharp damage) & Jar of Pickles supercharge Bouncing Bullet shrapnel." },
      { target: "ninja", path: "5-0-2", score: 54, reason: "Sharpening Stone + Gerry's Fire turns Grandmaster Ninja into an absolute shredder." },
      { target: "ace", path: "5-0-2", score: 50, reason: "Sharpening Stone + Overdrive/Genie makes Sky Shredder breezes through Expert CHIMPS." }
    ]
  },
  {
    id: "corvus", name: "Corvus", cat: "hero", water: "none", range: "global", income: false,
    covers: { early: 3, camo: 2, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 2, bad: 2, stall: 2, buff: 0, cleanup: 3 },
    weaknesses: ["Heavy active spell micro", "Expensive opener ($925)"],
    paths: [{ code: "Lv1–20", name: "Spirit Weaver", role: "Mana spells (Spear, Trample, Ancestral Might, Overload) solo huge portions of CHIMPS" }],
    synergies: [
      { target: "spike", path: "0-2-5 / 2-4-0", score: 50, reason: "Reliable passive safety net for rounds when Corvus's mana/cooldowns are recovering." },
      { target: "glue", path: "0-1-3", score: 45, reason: "Stalls MOABs so Corvus farms more mana and Trample/Overload hits denser clumps." },
      { target: "alchemist", path: "4-2-0", score: 38, reason: "Supports your secondary carry alongside Corvus." }
    ]
  },
  {
    id: "rosalia", name: "Rosalia", cat: "hero", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 1, lead: 2, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 1, stall: 1, buff: 2, cleanup: 2 },
    weaknesses: ["Limited innate Camo until Lv5/abilities", "Excels specifically with Aviation"],
    paths: [{ code: "Lv1–20", name: "Flight Workshop", role: "Repositionable jetpack hero; discounts & buffs Monkey Ace and Heli Pilot" }],
    synergies: [
      { target: "ace", path: "2-0-5 / 5-0-2", score: 62, reason: "Wiki synergy: Rosalia discounts Ace upgrades and boosts aviation flight speed/damage!" },
      { target: "heli", path: "5-0-2 / 2-0-5", score: 58, reason: "Discounted Apache Prime / Comanche Commander saves thousands in CHIMPS." },
      { target: "village", path: "2-3-0", score: 42, reason: "MIB covers DDTs & gives Camo + attack speed." }
    ]
  },
  {
    id: "silas", name: "Silas", cat: "hero", water: "amphibious", range: "medium", income: false,
    covers: { early: 2, camo: 1, lead: 1, purple: 2, ceramic: 3, moab: 2, ddt: 2, bad: 1, stall: 3, buff: 3, cleanup: 3 },
    weaknesses: ["Struggles vs r40 MOAB outer layer & r100 BAD single-target", "Needs White/Lead handling"],
    paths: [{ code: "Lv1–20", name: "Ice Shaper", role: "Water-placeable; boosts Ice XP & T5 discounts, Rime +damage debuff to Frozen/Shatter" }],
    synergies: [
      { target: "ice", path: "0-2-4 / 0-2-5 / 4-2-0", score: 66, reason: "Signature Silas combo: Ice Monkeys level Silas faster, get Lv13 T5 discounts (Icicle Impale!), and trigger Rime debuffs." },
      { target: "skywarden", path: "2-0-3 / 2-0-5", score: 56, reason: "Bottom-path Skywarden uses Ice/Shatter combos that directly synergize with Silas's freezing aura." },
      { target: "desperado", path: "2-3-0 / 5-2-0", score: 50, reason: "High single-target MOAB/BAD DPS covers Silas's main weakness while Ice cleans up insides." },
      { target: "tack", path: "2-0-5", score: 48, reason: "Pair with 4-2-0 Embrittlement + Silas for massive brittle damage multiplication." }
    ]
  },
  {
    id: "dan_dmonke", name: "Dan D'Monke (Prince Adam)", cat: "hero", water: "none", range: "short", income: false,
    covers: { early: 3, camo: 0, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 1, bad: 2, stall: 0, buff: 0, cleanup: 2 },
    weaknesses: ["Melee range", "No Camo detection", "Trades speed for heavy swings on transform"],
    paths: [{ code: "Lv1–20", name: "Power Transformation", role: "Fast melee swordsman who transforms at Lv3+ for massive heavy damage" }],
    synergies: [
      { target: "village", path: "2-3-0", score: 50, reason: "Grants essential Camo detection & attack speed to maximize both forms." },
      { target: "alchemist", path: "4-2-0", score: 46, reason: "Stronger Stimulant amplifies his rapid base sword strikes and Lead damage." },
      { target: "glue", path: "0-1-3", score: 40, reason: "Keeps MOABs inside his melee swing radius." }
    ]
  },

  // --- PRIMARY MONKEYS ---
  {
    id: "dart", name: "Dart Monkey", cat: "primary", water: "none", range: "medium", income: false,
    covers: { early: 3, camo: 1, lead: 1, purple: 2, ceramic: 2, moab: 1, ddt: 0, bad: 1, stall: 0, buff: 0, cleanup: 2 },
    weaknesses: ["Falls off mid/lategame unless PMFC/XBM/Ultra-Jugg on walled maps"],
    paths: [
      { code: "0-2-5", name: "Crossbow Master", role: "Cheap midgame camo/lead crit carry on straightaways" },
      { code: "5-2-0", name: "Ultra-Juggernaut", role: "Absurd ceramic/MOAB shred on obstacle maps (Cornfield/Encrypted)" }
    ],
    synergies: [
      { target: "village", path: "4-2-0", score: 48, reason: "Primary Mentoring gives free T1 upgrades, pierce, range & camo." },
      { target: "sub", path: "2-0-4", score: 44, reason: "0-0-2 Dart Monkey acts as ultra-cheap Advanced Intel camo spotter for Subs!" },
      { target: "alchemist", path: "4-2-0", score: 40, reason: "Helps Crossbow Master/Spike-o-pult handle Leads & midgame." }
    ]
  },
  {
    id: "boomerang", name: "Boomerang Monkey", cat: "primary", water: "none", range: "medium", income: false,
    covers: { early: 2, camo: 0, lead: 2, purple: 2, ceramic: 3, moab: 2, ddt: 1, bad: 1, stall: 3, buff: 0, cleanup: 3 },
    weaknesses: ["No Camo detection (except Glaive Lord ring)", "Needs support vs r100 BAD"],
    paths: [
      { code: "2-0-4", name: "MOAB Press", role: "One of BTD6's best CHIMPS MOAB stallers (r98 MVP)" },
      { code: "5-0-2 / 4-0-2", name: "Glaive Lord / Ricochet", role: "Deletes r63/76/78 ceramic rushes" }
    ],
    synergies: [
      { target: "village", path: "4-2-0 / 2-3-0", score: 52, reason: "Primary Mentoring + Radar Scanner solves Boomerang's zero-camo flaw & boosts pierce/cooldowns." },
      { target: "glue", path: "0-1-3", score: 46, reason: "MOAB Glue + MOAB Press creates near-infinite blimp pushback stall." },
      { target: "alchemist", path: "4-2-0", score: 42, reason: "Makes Glaive Ricochet / Permacharge shred midgame." }
    ]
  },
  {
    id: "bomb", name: "Bomb Shooter", cat: "primary", water: "none", range: "medium", income: false,
    covers: { early: 1, camo: 0, lead: 3, purple: 2, ceramic: 3, moab: 3, ddt: 0, bad: 1, stall: 2, buff: 0, cleanup: 2 },
    weaknesses: ["Black/Zebra immunity without Striker/MIB!", "Zero Camo detection"],
    paths: [
      { code: "2-0-4 / 2-0-5", name: "Recursive Cluster / Blitz", role: "Destroys grouped Bloons & r63/76/78" },
      { code: "0-3-2 / 0-4-2", name: "MOAB Mauler / Assassin", role: "Cheap high MOAB damage (great in Double HP MOABs)" }
    ],
    synergies: [
      { target: "striker", path: "Lv1–20", score: 62, reason: "Essential wiki pairing: Striker removes Black Bloon immunity and buffs reload & pierce." },
      { target: "village", path: "4-2-0 / 2-3-0", score: 54, reason: "Primary Expertise + MIB allows Bombs to hit Camo & Blacks/DDTs." },
      { target: "alchemist", path: "4-2-0", score: 44, reason: "Boosts Recursive Cluster cluster-bomb damage massively." }
    ]
  },
  {
    id: "tack", name: "Tack Shooter", cat: "primary", water: "none", range: "short", income: false,
    covers: { early: 3, camo: 0, lead: 2, purple: 1, ceramic: 3, moab: 2, ddt: 0, bad: 2, stall: 0, buff: 0, cleanup: 3 },
    weaknesses: ["Very short range", "Zero Camo", "Needs Lead/DDT help on bottom path"],
    paths: [
      { code: "2-0-5", name: "The Tack Zone", role: "32-tack hypercarry when stacked with damage buffs & MIB" },
      { code: "4-0-2 / 5-0-2", name: "Ring of Fire / Inferno Ring", role: "Melts Ceramics & meteor slams MOABs" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 62, reason: "32 low-damage projectiles scale exponentially with Stronger Stimulant (+damage/pierce/AMD)." },
      { target: "ice", path: "4-2-0 / 5-2-0", score: 60, reason: "Super Brittle (+4 damage taken) + Tack Zone = legendary BAD & boss shredder." },
      { target: "village", path: "3-2-0 / 2-3-0", score: 58, reason: "Primary Training range + MIB is mandatory so Tack Zone shreds DDTs." },
      { target: "pat", path: "Lv3+", score: 56, reason: "Pat Fusty's Rallying Roar multiplies Tack Zone damage dramatically." }
    ]
  },
  {
    id: "ice", name: "Ice Monkey", cat: "primary", water: "amphibious", range: "short", income: false,
    covers: { early: 1, camo: 1, lead: 1, purple: 2, ceramic: 3, moab: 2, ddt: 3, bad: 0, stall: 3, buff: 3, cleanup: 3 },
    weaknesses: ["Cannot hit White/Zebra without MIB/top-crosspath", "Frozen bloons resist sharp attacks unless crosspathed/buffed"],
    paths: [
      { code: "0-2-5 / 2-0-5", name: "Icicle Impale", role: "Stops DDTs dead in their tracks (needs 2-0-5 or MIB for DDT Lead)" },
      { code: "4-2-0 / 5-2-0", name: "Embrittlement / Super Brittle", role: "De-camos, strips Lead, & adds +1/+4 damage taken from all towers" },
      { code: "0-3-2", name: "Arctic Wind", role: "Creates ice platform on water so land towers can sit over water!" }
    ],
    synergies: [
      { target: "silas", path: "Lv1–20", score: 65, reason: "Silas boosts Ice XP, discounts T5s (cheap Impale!), and stacks Rime debuffs." },
      { target: "tack", path: "2-0-5", score: 58, reason: "4-2-0/5-2-0 Embrittlement multiplies every tack by +1 to +4 damage." },
      { target: "village", path: "2-3-0", score: 50, reason: "MIB lets 0-2-5 Impale freeze/pop DDTs while keeping faster attack speed." },
      { target: "skywarden", path: "2-0-4", score: 48, reason: "Coldchain/Ice synergy interacts cleanly with frozen targets." }
    ]
  },
  {
    id: "glue", name: "Glue Gunner", cat: "primary", water: "none", range: "medium", income: false,
    covers: { early: 1, camo: 0, lead: 2, purple: 2, ceramic: 3, moab: 1, ddt: 1, bad: 0, stall: 3, buff: 3, cleanup: 3 },
    weaknesses: ["No Camo detection", "Low single-target BAD damage"],
    paths: [
      { code: "0-1-3 / 0-2-4", name: "MOAB Glue / Relentless", role: "Top-tier CHIMPS staller; slows MOABs/DDTs & stuns nearby Bloons" },
      { code: "2-5-0", name: "Glue Storm", role: "Global +2 damage debuff & Lead de-property to all Bloons" },
      { code: "5-2-0", name: "The Bloon Solver", role: "Deletes r63/76/78/98 super-ceramics effortlessly" }
    ],
    synergies: [
      { target: "boomerang", path: "2-0-4", score: 54, reason: "MOAB Glue + MOAB Press stalls entire r98 ZOMG/BFB waves indefinitely." },
      { target: "tack", path: "2-0-5", score: 50, reason: "Glue Storm adds +2 damage per tack globally across the screen." },
      { target: "sauda", path: "Lv7+", score: 48, reason: "Slowed bloons trigger Sauda's bonus damage passive." },
      { target: "village", path: "2-2-0", score: 42, reason: "Radar Scanner lets MOAB Glue slow DDTs on r90–99!" }
    ]
  },
  {
    id: "desperado", name: "Desperado", cat: "primary", water: "none", range: "long", income: false,
    covers: { early: 3, camo: 1, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 2, bad: 3, stall: 1, buff: 1, cleanup: 2 },
    weaknesses: ["Bottom-path Wanderer loses stacks if crowded near other towers", "Low shrapnel pierce without buffs"],
    paths: [
      { code: "5-2-0", name: "The Blazing Sun", role: "High single-target DPS that accelerates when fewer bloons exist" },
      { code: "0-5-2 / 0-4-2", name: "Golden Justice / Bounty Hunter", role: "Long-range rifle crits, Lead/DDT/BAD shred & Take Aim buff" },
      { code: "0-2-5", name: "The Desert Phantom", role: "Close-range shotgun knockback + shrapnel explosions + burn" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 56, reason: "Stronger Stimulant massively boosts Desperado's low shrapnel pierce and rapid pistol/rifle shots." },
      { target: "village", path: "4-2-0 / 2-3-0", score: 50, reason: "Primary Mentoring boosts range/pierce/cooldowns; MIB covers Purples/Leads." },
      { target: "ice", path: "0-2-4", score: 46, reason: "Icicles handles grouped ceramic cleanup while Desperado melts MOABs/BADs." }
    ]
  },

  // --- MILITARY MONKEYS ---
  {
    id: "sniper", name: "Sniper Monkey", cat: "military", water: "none", range: "global", income: false,
    covers: { early: 2, camo: 2, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 2, bad: 2, stall: 3, buff: 1, cleanup: 2 },
    weaknesses: ["Blocked by LOS obstacles", "2-0-5 lacks camo without Village/Etienne", "0-2-5 struggles vs Leads without Alch/MIB"],
    paths: [
      { code: "0-5-2 / 0-4-2", name: "Elite Sniper / Supply Drop", role: "Global grouped shrapnel carry + buffs all Snipers (cash ability disabled in CHIMPS)" },
      { code: "4-2-0 / 5-2-0", name: "Maim / Cripple MOAB", role: "Stuns ZOMGs/DDTs globally & adds +5 damage debuff" },
      { code: "0-2-5 / 2-0-5", name: "Elite Defender", role: "Rapid global single-target; shredder with Alch/Shrapnel" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 58, reason: "Stronger Stimulant + AMD lets 0-2-5/0-5-2 Snipers pop Leads & double shrapnel DPS." },
      { target: "geraldo", path: "Lv5+", score: 54, reason: "Sharpening Stone + Jar of Pickles makes Bouncing Bullet shrapnel wipe midgame." },
      { target: "sniper", path: "4-2-0 + 0-5-2", score: 50, reason: "Elite Sniper buffs attack speed of all other Snipers (pair with Maim MOAB!)." }
    ]
  },
  {
    id: "sub", name: "Monkey Sub", cat: "military", water: "water", range: "global", income: false,
    covers: { early: 3, camo: 2, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 2, bad: 3, stall: 0, buff: 2, cleanup: 2 },
    weaknesses: ["Requires water!", "2-0-4 needs Camo/Lead spotters in range of other towers for Advanced Intel"],
    paths: [
      { code: "2-0-4 / 2-0-5", name: "AP Darts + Sub Commander", role: "Map-wide homing darts; Sub Commander buffs all Subs in range" },
      { code: "4-0-2", name: "Bloontonium Reactor", role: "Reliable decamo + early/mid cleanup + Hero XP/cooldown buff (5-0-2)" },
      { code: "0-4-0", name: "First Strike Capability", role: "One-shots the r100 BAD layer cleanly!" }
    ],
    synergies: [
      { target: "brickell", path: "Lv3+", score: 65, reason: "Naval Tactics + Sub Commander army is one of the strongest water CHIMPS strats." },
      { target: "dart", path: "0-0-2", score: 52, reason: "Cheap Camo Dart Monkeys placed near tracks give 2-0-x Subs global Camo vision via Advanced Intel!" },
      { target: "alchemist", path: "4-2-0", score: 50, reason: "Buffs Sub Commander & AP Darts pierce/damage/Lead popping." }
    ]
  },
  {
    id: "buccaneer", name: "Monkey Buccaneer", cat: "military", water: "water", range: "medium", income: true,
    covers: { early: 3, camo: 2, lead: 2, purple: 2, ceramic: 2, moab: 3, ddt: 2, bad: 2, stall: 0, buff: 2, cleanup: 2 },
    weaknesses: ["Requires water!", "Merchantman farming is useless in CHIMPS"],
    paths: [
      { code: "5-2-0", name: "Carrier Flagship", role: "Global mini-aces, buffs Ace/Water tower speed + holds 2 land towers on deck!" },
      { code: "0-5-2", name: "Pirate Lord", role: "Grapples multiple BFBs/ZOMGs/DDTs instantly for bonus cash (great outside CHIMPS too)" },
      { code: "0-0-4 / 0-0-5", name: "Merchantman / Trade Empire", role: "Water-based farming powerhouse (non-CHIMPS)" }
    ],
    synergies: [
      { target: "brickell", path: "Lv3+", score: 60, reason: "Naval Tactics supercharges Carrier Flagship planes & Pirate Lord cannons." },
      { target: "ace", path: "5-0-2 / 2-0-5", score: 56, reason: "Carrier Flagship grants +18% attack speed to all Monkey Aces globally!" },
      { target: "banana_farm", path: "0-2-4", score: 55, reason: "Central Markets stack extra income on all Merchantmen (Non-CHIMPS)." },
      { target: "alchemist", path: "4-2-0", score: 48, reason: "Buffs Destroyer/Aircraft Carrier darts & grapes heavily." }
    ]
  },
  {
    id: "ace", name: "Monkey Ace", cat: "military", water: "none", range: "global", income: false,
    covers: { early: 1, camo: 2, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 3, bad: 3, stall: 0, buff: 0, cleanup: 3 },
    weaknesses: ["Awkward flight path early without Wingmonkey/micro", "Expensive T5s"],
    paths: [
      { code: "5-0-2", name: "Sky Shredder", role: "Expert CHIMPS staple; melts MOABs, DDTs & BAD with micro" },
      { code: "2-0-4 / 2-0-5", name: "Spectre / Flying Fortress", role: "Zero-micro global homing neva-miss devastation" },
      { code: "0-4-0 / 0-5-0", name: "Ground Zero / Tsar Bomba", role: "Screen-clearing nuke for dense r98/99 waves" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 56, reason: "Stronger Stimulant + AMD on Neva-Miss / Sky Shredder gives insane global value." },
      { target: "rosalia", path: "Lv6+", score: 56, reason: "Rosalia's workshop discounts Ace upgrades and boosts aviation performance." },
      { target: "buccaneer", path: "5-2-0", score: 50, reason: "Carrier Flagship gives Aces a global attack speed buff." },
      { target: "village", path: "2-2-0", score: 45, reason: "Jungle Drums + Radar Scanner lets 5-0-2 Shredder hit DDTs reliably." }
    ]
  },
  {
    id: "heli", name: "Heli Pilot", cat: "military", water: "none", range: "global", income: false,
    covers: { early: 1, camo: 2, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 2, bad: 2, stall: 3, buff: 0, cleanup: 3 },
    weaknesses: ["Large footprint", "Apache Prime struggles vs Purples/DDTs without MIB"],
    paths: [
      { code: "5-0-2", name: "Apache Prime", role: "Global carry on single/alternating lane maps (needs MIB for DDTs)" },
      { code: "0-3-2 / 0-5-2", name: "Downdraft / Special Poperations", role: "Blowback ceramic stall + Marine/Door Gunner utility" },
      { code: "2-0-5", name: "Comanche Commander", role: "Strong midgame save-up & lategame DPS with Geraldo/MIB" }
    ],
    synergies: [
      { target: "village", path: "2-3-0", score: 58, reason: "MIB is mandatory for Apache Prime to pop DDTs & Purples, plus grants Camo." },
      { target: "rosalia", path: "Lv6+", score: 54, reason: "Discounted Heli upgrades help afford the pricey Apache Prime save-up." },
      { target: "alchemist", path: "4-2-0", score: 44, reason: "Buffs Razor Rotors / Apache Dartship cleanly (sub-helis on Comanche get partial value)." }
    ]
  },
  {
    id: "mortar", name: "Mortar Monkey", cat: "military", water: "none", range: "global", income: false,
    covers: { early: 1, camo: 2, lead: 3, purple: 2, ceramic: 3, moab: 2, ddt: 2, bad: 1, stall: 2, buff: 0, cleanup: 2 },
    weaknesses: ["Fixed target zone (needs micro on multi-lane)", "Blacks resist base shells without Striker/T3+"],
    paths: [
      { code: "0-2-4", name: "Shattering Shells", role: "Strips Fortified off MOABs/BFBs/Ceramics — destroys round 98!" },
      { code: "2-4-0 / 2-5-0", name: "Artillery Battery / Pop & Awe", role: "Global stun + heavy fortified/ceramic damage" },
      { code: "5-2-0", name: "The Biggest One", role: "Massive blast radius erases r63/76/78 & ignores walls" }
    ],
    synergies: [
      { target: "striker", path: "Lv1–20", score: 62, reason: "Striker boosts Mortar reload speed, removes Black immunity, and resets Pop & Awe." },
      { target: "glue", path: "0-1-3", score: 46, reason: "Keeps bloons inside the Mortar's target reticle longer." },
      { target: "ice", path: "4-2-0", score: 42, reason: "Holds Bloons in place under Biggest One / Artillery Battery blasts." }
    ]
  },
  {
    id: "dartling", name: "Dartling Gunner", cat: "military", water: "none", range: "global", income: false,
    covers: { early: 2, camo: 2, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 3, bad: 3, stall: 2, buff: 0, cleanup: 2 },
    weaknesses: ["Expensive T5s", "Needs targeting micro or Locked placement", "Plasma Accelerator struggles vs Purples"],
    paths: [
      { code: "1-5-0", name: "M.A.D", role: "Annihilates MOABs, BFBs, ZOMGs, DDTs & BADs — weak vs ceramic insides" },
      { code: "0-2-5", name: "Bloon Exclusion Zone", role: "6-barrel Lead-popping shredder when given Alch/Village/Silas support" },
      { code: "4-2-0 / 5-2-0", name: "Plasma Accelerator / Ray of Doom", role: "Melts straightaway lanes & super ceramics" }
    ],
    synergies: [
      { target: "ice", path: "0-2-4 / 5-2-0", score: 56, reason: "M.A.D destroys blimp outer layers while Icicles/Solver cleans up ceramics; Super Brittle multiplies BEZ." },
      { target: "alchemist", path: "4-2-0", score: 54, reason: "AMD + Stronger Stimulant lets Buckshot/BEZ pop Leads & double projectile DPS." },
      { target: "village", path: "2-3-0", score: 48, reason: "Jungle Drums + MIB/Camo makes BEZ & Ray of Doom unstoppable." }
    ]
  },

  // --- MAGIC MONKEYS ---
  {
    id: "wizard", name: "Wizard Monkey", cat: "magic", water: "none", range: "medium", income: false,
    covers: { early: 2, camo: 3, lead: 3, purple: 0, ceramic: 3, moab: 2, ddt: 3, bad: 1, stall: 0, buff: 0, cleanup: 3 },
    weaknesses: ["Cannot pop Purple Bloons on fire/arcane paths!", "Low r100 BAD damage without WLP/Archmage"],
    paths: [
      { code: "0-2-5", name: "Prince of Darkness", role: "Decamos & spawns zombie BFBs/bloons that eat DDTs & Ceramics" },
      { code: "0-3-2 / 0-5-2", name: "Dragon's Breath / WLP", role: "Great midgame DPS + Wizard Lord Phoenix obliterates lategame" },
      { code: "5-0-2", name: "Archmage", role: "High single-target MOAB/DDT damage + Shimmer decamo" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 50, reason: "Stronger Stimulant doubles Dragon's Breath & Arcane Spike output." },
      { target: "ezili", path: "Lv7+", score: 48, reason: "Sacrificial Totem buffs PoD/Archmage; Ezili handles Purples & r100 BAD." },
      { target: "village", path: "2-3-0", score: 44, reason: "MIB lets Wizard fire/arcane bolts pop Purple Bloons." }
    ]
  },
  {
    id: "super", name: "Super Monkey", cat: "magic", water: "none", range: "long", income: false,
    covers: { early: 0, camo: 2, lead: 2, purple: 1, ceramic: 3, moab: 3, ddt: 3, bad: 3, stall: 1, buff: 0, cleanup: 3 },
    weaknesses: ["Very expensive early game", "3-0-2 cannot pop Purples without MIB"],
    paths: [
      { code: "3-0-2", name: "Sun Avatar", role: "3 plasma beams shred r80–99 with Knockback + Alch/Pat/Obyn buffs" },
      { code: "2-0-4 / 2-0-5", name: "Dark Champion / LotN", role: "Global teleporting Lead+Camo MOAB/DDT destroyer" },
      { code: "0-4-2 / 2-4-0", name: "Tech Terror", role: "Massive ability nuke & twin-arm DPS" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 58, reason: "Sun Avatar's 3 rapid beams gain huge value from Stronger Stimulant (note: consumes brew fast!)." },
      { target: "pat", path: "Lv3+", score: 54, reason: "Rallying Roar adds flat damage to all 3 Sun Avatar beams." },
      { target: "village", path: "2-3-0", score: 50, reason: "Discount villages save thousands on Super Monkey + MIB handles Purples/Camo." },
      { target: "adora", path: "Lv7+", score: 52, reason: "Blood Sacrifice permanently accelerates Sun Avatars & Temples." }
    ]
  },
  {
    id: "ninja", name: "Ninja Monkey", cat: "magic", water: "none", range: "medium", income: false,
    covers: { early: 3, camo: 3, lead: 1, purple: 2, ceramic: 2, moab: 2, ddt: 2, bad: 2, stall: 3, buff: 1, cleanup: 2 },
    weaknesses: ["Cannot pop Lead without Flash Bomb / Alchemist AMD / MIB"],
    paths: [
      { code: "4-0-1 / 5-0-2", name: "Bloonjitsu / Grandmaster", role: "Classic early/lategame carry when paired with Alch + Shinobi stack" },
      { code: "0-4-0", name: "Bloon Sabotage", role: "Halves speed of all Bloons/DDTs for 15s (CHIMPS staple for r95/99)" },
      { code: "1-0-4 / 1-0-5", name: "Sticky Bomb / Master Bomber", role: "Global-ish MOAB/BAD single-target bomb DPS" }
    ],
    synergies: [
      { target: "alchemist", path: "4-2-0", score: 66, reason: "The most iconic BTD6 wiki duo: 4-0-1 Ninja + 4-2-0 Alch gives Lead popping & triples 5-shuriken output!" },
      { target: "ninja", path: "20x 0-3-0", score: 62, reason: "Shinobi Army (+8% attack speed stacking up to 20x) turns Grandmaster / Master Bomber into monsters." },
      { target: "village", path: "2-3-0", score: 48, reason: "MIB guarantees DDT damage & Jungle Drums stacks speed." },
      { target: "obyn", path: "Lv2+", score: 45, reason: "Obyn's Magic pierce aura boosts Bloonjitsu through midgame." }
    ]
  },
  {
    id: "alchemist", name: "Alchemist", cat: "magic", water: "none", range: "medium", income: true,
    covers: { early: 1, camo: 0, lead: 3, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 0, stall: 0, buff: 3, cleanup: 1 },
    weaknesses: ["Weak solo DPS", "Zero Camo detection", "Lead/Rubber to Gold disabled/pointless in CHIMPS"],
    paths: [
      { code: "4-2-0 / 5-0-1", name: "Stronger Stimulant / Permabrew", role: "Best buff tower in BTD6: +damage, +pierce, +speed & Lead/Ceramic bonus" },
      { code: "0-3-2", name: "Unstable Concoction", role: "MOAB explosions shred clumped r96/98 blimps" },
      { code: "1-0-4", name: "Rubber to Gold", role: "Double/triple cash per bloon in non-CHIMPS modes" }
    ],
    synergies: [
      { target: "ninja", path: "4-0-1 / 5-0-2", score: 65, reason: "Classic Ninja-Alch opening clears through round 40+ effortlessly." },
      { target: "tack", path: "2-0-5", score: 62, reason: "Multiplies Tack Zone's 32 tacks with AMD Lead popping & +damage." },
      { target: "sub", path: "2-0-4", score: 56, reason: "Boosts AP Darts pierce & damage across the whole map." },
      { target: "sniper", path: "0-5-2 / 0-2-5", score: 55, reason: "Lets middle/bottom Snipers pop Leads & double shrapnel damage." }
    ]
  },
  {
    id: "druid", name: "Druid", cat: "magic", water: "none", range: "medium", income: true,
    covers: { early: 2, camo: 0, lead: 2, purple: 2, ceramic: 3, moab: 2, ddt: 2, bad: 2, stall: 2, buff: 1, cleanup: 3 },
    weaknesses: ["No Camo (except 5-x-x / 0-5-0 vines)", "Jungle's Bounty cash ability disabled in CHIMPS"],
    paths: [
      { code: "0-1-5 + 5x 0-1-4", name: "Avatar of Wrath + Poplusts", role: "Scales with RBE on screen; destroys r98 & r100 BAD with Obyn + MIB" },
      { code: "1-5-0 / 1-3-0", name: "Spirit of the Forest", role: "Global track vines eat all Ceramics & generate cash outside CHIMPS" },
      { code: "4-0-2", name: "Ball Lightning", role: "Global ceramic/super-ceramic stall & freeze synergy" }
    ],
    synergies: [
      { target: "obyn", path: "Lv1–20", score: 66, reason: "Obyn grants Druids extra pierce, range, and Wrath speed!" },
      { target: "village", path: "2-3-0", score: 56, reason: "MIB is required for Avatar of Wrath to shred Camo & Lead DDTs." },
      { target: "alchemist", path: "4-2-0", score: 50, reason: "AMD + Stronger Stimulant amplifies Poplust & AoW thorn volleys." }
    ]
  },
  {
    id: "mermonkey", name: "Mermonkey", cat: "magic", water: "amphibious", range: "medium", income: false,
    covers: { early: 2, camo: 2, lead: 1, purple: 2, ceramic: 3, moab: 2, ddt: 2, bad: 1, stall: 3, buff: 3, cleanup: 3 },
    weaknesses: ["Needs Lead/BAD DPS partner", "Thrives best in water (buffs range)"],
    paths: [
      { code: "5-0-2 / 4-0-2", name: "Lord of the Abyss", role: "Lets land towers be placed on water around it & gives massive pierce buffs!" },
      { code: "0-2-5 / 0-2-4", name: "The Final Harmonic", role: "Lures/stalls Bloons & reduces nearby Hero ability cooldowns!" },
      { code: "2-4-0 / 2-5-0", name: "Arctic Knight / Popseidon", role: "Ice jet abilities + bouncy cryo tridents" }
    ],
    synergies: [
      { target: "brickell", path: "Lv3+", score: 58, reason: "Lord of the Abyss in water gets Naval Tactics AND lets you place Villages/Alchs on water next to Brickell!" },
      { target: "silas", path: "Lv1–20", score: 54, reason: "Final Harmonic cuts Silas cooldowns while Popseidon/Tidal Chill synergize with Ice." },
      { target: "ice", path: "4-2-0 / 0-2-5", score: 48, reason: "Riptide/Popseidon & Arctic Knight pair naturally with Ice stalling." }
    ]
  },
  {
    id: "skywarden", name: "Skywarden", cat: "magic", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 1, lead: 2, purple: 1, ceramic: 3, moab: 2, ddt: 2, bad: 2, stall: 2, buff: 1, cleanup: 2 },
    weaknesses: ["Needs early Camo help unless crosspathed", "Lightning/Ice interactions face Purple/White immunities without MIB"],
    paths: [
      { code: "2-0-4 / 2-0-5", name: "Frozen Verdict / Winter's Mercy", role: "Ice-infused bow attacks; melts frozen targets & clusters" },
      { code: "0-4-2 / 0-5-2", name: "Thunder's Decree / Stormwrath", role: "High-speed lightning arcs & storm synergy" },
      { code: "5-0-2", name: "Farwind Seer", role: "Long-range wind knockback + multi-elemental arrows" }
    ],
    synergies: [
      { target: "silas", path: "Lv1–20", score: 60, reason: "Bottom-path Skywarden (2-0-3/2-0-5) synergizes directly with Silas's Ice aura & frozen debuffs." },
      { target: "ice", path: "4-2-0 / 0-2-4", score: 55, reason: "Frozen Bloons trigger enhanced Shatter/Icebow combos." },
      { target: "alchemist", path: "4-2-0", score: 50, reason: "Stronger Stimulant boosts Skywarden's ramping attack speed." },
      { target: "village", path: "2-3-0", score: 44, reason: "MIB covers Purples/Whites/DDTs cleanly." }
    ]
  },

  // --- SUPPORT MONKEYS ---
  {
    id: "banana_farm", name: "Banana Farm", cat: "support", water: "none", range: "none", income: true,
    covers: { early: 0, camo: 0, lead: 0, purple: 0, ceramic: 0, moab: 0, ddt: 0, bad: 0, stall: 0, buff: 0, cleanup: 0 },
    weaknesses: ["ZERO popping power!", "COMPLETELY BANNED in C.H.I.M.P.S. & pointless in Deflation!"],
    paths: [
      { code: "2-0-3 / 0-2-4", name: "Marketplace / Central Market", role: "Auto-collects cash & boosts Merchantmen Boats" },
      { code: "2-3-0", name: "Monkey Bank", role: "Highest ROI early/midgame (especially with Benjamin)" },
      { code: "4-2-0 / 5-2-0", name: "BRF / Banana Central", role: "Lategame Boss/Impoppable farming engine" }
    ],
    synergies: [
      { target: "benjamin", path: "Lv5+", score: 65, reason: "Bank Hack boosts Monkey Bank income significantly while Trojan covers r40 insides." },
      { target: "buccaneer", path: "0-0-4 / 0-0-5", score: 58, reason: "0-2-4 Central Markets boost all Merchantmen income & vice versa!" },
      { target: "village", path: "1-0-4 / 1-0-5", score: 56, reason: "Monkeyopolis absorbs surrounding Farms into massive condensed income." },
      { target: "engineer", path: "0-4-0", score: 52, reason: "Overclocking a 4-2-0/5-2-0 BRF dramatically accelerates farming!" }
    ]
  },
  {
    id: "spike", name: "Spike Factory", cat: "support", water: "none", range: "short", income: false,
    covers: { early: 0, camo: 3, lead: 2, purple: 3, ceramic: 3, moab: 3, ddt: 3, bad: 3, stall: 0, buff: 0, cleanup: 3 },
    weaknesses: ["Place near track EXIT!", "0-2-5 needs 2-0-0 Alch or MIB to pop Lead/DDTs"],
    paths: [
      { code: "0-2-5", name: "Perma-Spike", role: "Legendary CHIMPS safety net at track exit (must pair with Alch 4-0-0/2-0-0!)" },
      { code: "2-4-0 / 2-5-0", name: "Spike Storm / Carpet of Spikes", role: "Deletes r100 BAD & emergency DDTs across all lanes" },
      { code: "3-2-0 / 4-2-0", name: "Spiked Balls / Mines", role: "Crushes r63/76/78 Ceramics" }
    ],
    synergies: [
      { target: "alchemist", path: "4-0-0 / 2-0-0", score: 64, reason: "Mandatory wiki combo: Acidic Mixture Dip gives 0-2-5 Perma-Spike Lead/DDT popping + bonus damage!" },
      { target: "glue", path: "0-1-3", score: 52, reason: "Slowing rounds lets Perma-Spike build a huge pile at the end of every wave." },
      { target: "village", path: "2-0-0", score: 44, reason: "Jungle Drums makes Spike Factory lay 18% more spikes." }
    ]
  },
  {
    id: "village", name: "Monkey Village", cat: "support", water: "none", range: "medium", income: true,
    covers: { early: 0, camo: 3, lead: 2, purple: 2, ceramic: 1, moab: 1, ddt: 2, bad: 0, stall: 0, buff: 3, cleanup: 0 },
    weaknesses: ["No attack until 5-0-0 Primary Expertise", "1-0-4/1-0-5 income useless in CHIMPS"],
    paths: [
      { code: "2-3-0", name: "MIB + Jungle Drums", role: "Grants Camo, +18% speed & lets ANY tower pop Lead/Purple/DDTs" },
      { code: "4-2-0 / 5-2-0", name: "Primary Mentoring / Expertise", role: "Free T1s, massive pierce/cooldown buffs + mega-ballista for Primary" },
      { code: "2-0-2", name: "Double Discount", role: "Saves huge cash when buying pricey T3/T4/Super Monkeys in CHIMPS" }
    ],
    synergies: [
      { target: "tack", path: "2-0-5", score: 62, reason: "Tack Zone needs 2-3-0 MIB for DDTs and loves 4-2-0 Primary Mentoring." },
      { target: "druid", path: "0-1-5", score: 58, reason: "Avatar of Wrath requires MIB (or AMD spam) to shred Camo/Lead DDTs." },
      { target: "heli", path: "5-0-2", score: 56, reason: "MIB enables Apache Prime to solo DDTs & Purples." },
      { target: "bomb", path: "2-0-4 / 0-3-2", score: 52, reason: "Primary Mentoring + Radar Scanner unlocks Bomb Shooters' full potential." }
    ]
  },
  {
    id: "engineer", name: "Engineer Monkey", cat: "support", water: "none", range: "medium", income: true,
    covers: { early: 2, camo: 2, lead: 2, purple: 2, ceramic: 2, moab: 2, ddt: 1, bad: 1, stall: 1, buff: 3, cleanup: 2 },
    weaknesses: ["Bloon Trap cash disabled in CHIMPS", "Overclock works best on a single expensive T5 carry"],
    paths: [
      { code: "0-4-0 / 0-5-0", name: "Overclock / Ultraboost", role: "+66% attack speed buff on your primary T5 carry or BRF Farm!" },
      { code: "0-3-2", name: "Cleansing Foam", role: "Cheap decamo + de-lead + regrow strip at track entrance" },
      { code: "5-2-0", name: "Sentry Champion", role: "High-DPS plasma sentry carry with Alch/Village/Overclock" }
    ],
    synergies: [
      { target: "banana_farm", path: "4-2-0 / 5-2-0", score: 56, reason: "Overclocking Banana Research Facilities generates massive extra crates!" },
      { target: "super", path: "3-0-2 / 2-0-4", score: 52, reason: "Overclock turns Sun Avatar / Dark Champion into a hypercarry." },
      { target: "tack", path: "2-0-5", score: 48, reason: "Overclocking Tack Zone boosts its output dramatically." }
    ]
  },
  {
    id: "beast_handler", name: "Beast Handler", cat: "support", water: "none", range: "long", income: false,
    covers: { early: 2, camo: 1, lead: 2, purple: 2, ceramic: 3, moab: 3, ddt: 2, bad: 3, stall: 3, buff: 0, cleanup: 3 },
    weaknesses: ["High degree merges require space/cash", "T-Rex/Megalodon need Camo Village or Bird/Geraldo"],
    paths: [
      { code: "0-4-0 / 0-5-0", name: "Velociraptor / Giganotosaurus", role: "Massive ceramic/MOAB stomp & chomp (benefits from merges)" },
      { code: "0-0-4 / 0-0-5", name: "Condor / Pouākai", role: "Grabs & stalls BFBs/DDTs/ZOMGs back along the track!" },
      { code: "4-0-0 / 5-0-0", name: "Great White / Megalodon", role: "Requires water; drags entire MOABs/ZOMGs/BADs (at high power)" }
    ],
    synergies: [
      { target: "village", path: "2-2-0", score: 50, reason: "Jungle Drums & Radar Scanner gives Dino/Condor Camo & faster chomps." },
      { target: "spike", path: "0-2-5", score: 46, reason: "Condor stalls blimps endlessly while Perma-Spike stacks up." },
      { target: "ice", path: "4-2-0", score: 42, reason: "Embrittlement increases chomp/wing damage against blimps." }
    ]
  },
  {
    // Added in Update 58.0 (Dec 2026). Ratings are early estimates until the tower has been played more.
    id: "bloonscrapper", name: "Bloonscrapper", cat: "support", water: "none", range: "medium", income: true,
    covers: { early: 2, camo: 1, lead: 2, purple: 1, ceramic: 2, moab: 2, ddt: 2, bad: 1, stall: 3, buff: 0, cleanup: 2 },
    weaknesses: ["New tower: base price, camo detection and lead popping not yet confirmed", "Holds a limited number of Bloons at once, so dense rushes can slip past", "Scrap cash may not work in CHIMPS"],
    paths: [
      { code: "5-2-0", name: "Xenofitted / Omni-Scrapper", role: "Sucks in and holds blimps (several at once at T5, including ZOMGs) while shredding them" },
      { code: "0-3-2 / 0-4-2", name: "Scrap Chomper / Scrap Belcher", role: "Strips Camo, Regrow & Lead in range and turns scrap into cash or wastecube blasts" },
      { code: "2-0-4 / 2-0-5", name: "Red-Activated Grind Engine / R.I.O.T.", role: "Roams the whole map, speeding up as it pops; T5 becomes a giant air sawblade" }
    ],
    synergies: [
      { target: "village", path: "2-2-0", score: 46, reason: "Radar Scanner gives camo detection and Jungle Drums makes it shred faster." },
      { target: "spike", path: "0-2-5", score: 44, reason: "Holding blimps in place lets Perma-Spike stacks finish them off." },
      { target: "glue", path: "0-2-4", score: 40, reason: "Extra slows keep more Bloons in range while the vacuum is full." }
    ]
  }
];

const WIKI_SYNERGY_CARDS = [
  { title: "Ninja (4-0-1/5-0-2) + Alchemist (4-2-0) + Shinobi Army (0-3-0)", text: "Stronger Stimulant solves Ninja's Lead weakness and scales multi-shuriken volleys. Stacking up to 20 Shinobi Tactics makes Grandmaster Ninja shred CHIMPS." },
  { title: "Obyn Greenfoot + Avatar of Wrath (0-1-5) + 5x Poplust (0-1-4) + MIB", text: "Obyn's Magic/Druid buffs stack with 5 Poplust Druids; a 2-3-0 MIB lets AoW destroy DDTs." },
  { title: "The Tack Zone (2-0-5) + Super Brittle (5-2-0) + Alch (4-2-0) + Pat/MIB", text: "Every flat +damage buff (+1 from Alch, +4 from Super Brittle, +3 from Pat's Roar) multiplies across 32 tacks per volley." },
  { title: "Admiral Brickell + Sub Commander (2-0-5) + AP Darts (2-0-4) + 0-0-2 Dart", text: "Cheap 0-0-2 Darts spot Camo globally for Advanced Intel Subs while Brickell's Naval Tactics doubles water tower speed." },
  { title: "Silas + Icicle Impale (0-2-5) + Skywarden (2-0-4) / Desperado", text: "Ice Monkeys level Silas faster, gain Lv13 Tier-5 discounts, and trigger Silas's Rime debuff—pair with a MOAB/BAD single-target closer." },
  { title: "Perma-Spike (0-2-5) + Alchemist (4-0-0/2-0-0) + MOAB Glue (0-1-3)", text: "Acidic Mixture Dip lets Perma-Spike pop Lead/DDTs at the exit while MOAB Glue & MOAB Press stall rounds to regrow spike piles." },
  { title: "Striker Jones + Bomb Shooter (2-0-4 / 0-3-2) / Mortar (2-4-0)", text: "Striker removes Black/Zebra explosive immunity, boosts reload speed & pierce, and resets Bomb/Mortar abilities at Lv10." },
  { title: "Rosalia + Monkey Ace (5-0-2 / 2-0-5) / Heli Pilot (5-0-2)", text: "Rosalia discounts Ace and Heli upgrades and boosts aviation flight effectiveness—clutch for expensive T5 save-ups." },
  { title: "Lord of the Abyss (5-0-2 Mermonkey) / Arctic Wind (0-3-2 Ice)", text: "Allows land towers (like Villages, Alchemists, or Sun Avatars) to be placed on water—enabling Brickell Naval Tactics combos or Flooded Valley builds." },
  { title: "Benjamin + Monkey Banks (2-3-0) / Central Market + Trade Empire", text: "In non-CHIMPS modes, Ben boosts Bank income while 0-2-4 Farms and 0-0-4/0-0-5 Buccaneers amplify each other." }
];


// =========================================================================
// 3b. CASH COSTS (Medium prices — scaled by difficulty below)
// -------------------------------------------------------------------------
// base   = placement cost
// top/mid/bot = cost of each upgrade, tiers 1 → 5
// checked: base price confirmed against the Bloons wiki price lists
// est:     newer tower/hero — prices are rough estimates, shown with "~"
// Everything else is best-known Medium pricing; edit here if a patch changes it.
// =========================================================================
const TOWER_COSTS = {
  dart:          { base: 200,  checked: true, top: [140, 220, 300, 1800, 15000],  mid: [100, 190, 400, 8000, 45000],   bot: [90, 200, 575, 2050, 21500] },
  boomerang:     { base: 315,  checked: true, top: [200, 280, 600, 2000, 32400],  mid: [175, 250, 1250, 4200, 35000],  bot: [100, 300, 1300, 2200, 60000] },
  bomb:          { base: 375,  checked: true, top: [250, 650, 1100, 2800, 55000], mid: [250, 400, 1000, 3450, 28000],  bot: [200, 300, 800, 2800, 35000] },
  tack:          { base: 260,  top: [150, 300, 600, 3500, 45500],  mid: [100, 225, 680, 2500, 23000],   bot: [110, 110, 450, 3200, 20000] },
  ice:           { base: 400,  checked: true, top: [150, 350, 1500, 2200, 28000], mid: [225, 450, 2800, 3200, 35000],  bot: [175, 225, 1950, 2000, 30000] },
  glue:          { base: 225,  top: [200, 300, 2500, 5000, 22500], mid: [100, 970, 1950, 4000, 16000],   bot: [280, 400, 3600, 4000, 24000] },
  desperado:     { base: 300,  est: true, top: [250, 400, 1200, 3600, 40000], mid: [200, 450, 1500, 5000, 38000], bot: [250, 400, 1400, 4200, 36000] },
  sniper:        { base: 350,  checked: true, top: [350, 1300, 2500, 6000, 32000], mid: [300, 450, 2100, 7600, 14000], bot: [400, 400, 3500, 4750, 14000] },
  sub:           { base: 325,  top: [130, 500, 500, 2500, 25000],  mid: [450, 300, 1350, 13000, 29000],  bot: [450, 1000, 1100, 3000, 25000] },
  buccaneer:     { base: 500,  top: [275, 425, 3050, 8000, 24500], mid: [550, 500, 900, 3900, 27000],    bot: [180, 400, 2300, 5500, 23000] },
  ace:           { base: 800,  checked: true, top: [650, 650, 1000, 3000, 42500], mid: [200, 350, 900, 18000, 26000], bot: [500, 550, 2550, 23400, 85000] },
  heli:          { base: 1500, checked: true, top: [800, 500, 1850, 19600, 45000], mid: [300, 600, 3500, 9500, 30000], bot: [250, 350, 3400, 8500, 35000] },
  mortar:        { base: 750,  top: [500, 500, 825, 7200, 36000],  mid: [300, 500, 900, 6500, 38000],    bot: [200, 500, 900, 9500, 40000] },
  dartling:      { base: 850,  top: [300, 900, 3000, 11750, 75000], mid: [250, 950, 4500, 5850, 65000],  bot: [150, 1200, 3400, 12000, 58000] },
  wizard:        { base: 250,  checked: true, top: [150, 600, 1300, 10900, 32000], mid: [300, 900, 3000, 4000, 54000], bot: [300, 300, 1500, 2800, 26500] },
  super:         { base: 2500, checked: true, top: [2000, 3500, 5000, 16500, 100000], mid: [1000, 1500, 7500, 25000, 70000], bot: [3000, 1200, 5600, 55555, 165650] },
  ninja:         { base: 400,  top: [300, 350, 850, 2750, 35000],  mid: [250, 400, 1200, 5200, 22000],   bot: [300, 450, 2250, 5000, 40000] },
  alchemist:     { base: 550,  top: [250, 350, 1400, 2850, 48000], mid: [250, 475, 2800, 4200, 45000],   bot: [650, 450, 1000, 2750, 40000] },
  druid:         { base: 400,  checked: true, top: [250, 1000, 1350, 4900, 45000], mid: [250, 350, 950, 5000, 35000], bot: [100, 300, 600, 2350, 45000] },
  mermonkey:     { base: 500,  est: true, top: [250, 600, 1600, 6000, 40000], mid: [200, 550, 1800, 5500, 42000], bot: [300, 500, 1500, 4500, 38000] },
  skywarden:     { base: 700,  est: true, top: [300, 700, 2200, 7500, 45000], mid: [350, 600, 2400, 6500, 42000], bot: [300, 650, 2000, 6000, 40000] },
  banana_farm:   { base: 1250, checked: true, top: [500, 600, 3000, 19000, 115000], mid: [300, 800, 3650, 7200, 100000], bot: [250, 400, 2700, 15000, 70000] },
  spike:         { base: 1000, top: [800, 600, 2300, 9500, 125000], mid: [600, 800, 2500, 5000, 40000],  bot: [150, 400, 1300, 3600, 30000] },
  village:       { base: 1200, checked: true, top: [400, 1500, 800, 2500, 25000], mid: [250, 2000, 7500, 20000, 40000], bot: [500, 500, 10000, 3000, 5000] },
  engineer:      { base: 400,  top: [500, 400, 525, 2500, 32000],  mid: [250, 350, 900, 13500, 72000],   bot: [450, 220, 450, 3600, 45000] },
  beast_handler: { base: 250,  est: true, top: [160, 810, 2010, 12500, 45000], mid: [175, 830, 2065, 9500, 40000], bot: [190, 860, 2100, 12000, 50000] },
  // Upgrade prices from Update 58 notes; base price not published yet (estimate)
  bloonscrapper: { base: 500,  est: true, top: [350, 450, 2500, 9500, 43210], mid: [200, 500, 1200, 7200, 50000], bot: [150, 650, 1100, 3000, 48000] }
};

const HERO_COSTS = {
  quincy: 540, churchill: 2000,                       // checked
  gwendolin: 725, striker: 750, obyn: 650, benjamin: 1200, ezili: 600, pat: 800, adora: 1000,
  brickell: 750, etienne: 850, sauda: 600, psi: 800, geraldo: 750, corvus: 925, rosalia: 875,
  silas: 750, dan_dmonke: 800                         // newest heroes: estimates
};
const HERO_EST = new Set(["silas", "dan_dmonke"]);

// =========================================================================
// 3c. UPGRADE NAMES — [top, middle, bottom] × tiers 1–5
// null = name not known; shown as "Tier N"
// =========================================================================
const UPGRADE_NAMES = {
  dart: [["Sharp Shots", "Razor Sharp Shots", "Spike-o-pult", "Juggernaut", "Ultra-Juggernaut"],
         ["Quick Shots", "Very Quick Shots", "Triple Shot", "Super Monkey Fan Club", "Plasma Monkey Fan Club"],
         ["Long Range Darts", "Enhanced Eyesight", "Crossbow", "Sharp Shooter", "Crossbow Master"]],
  boomerang: [["Improved Rangs", "Glaives", "Glaive Ricochet", "M.O.A.R. Glaives", "Glaive Lord"],
              ["Faster Throwing", "Faster Rangs", "Bionic Boomerang", "Turbo Charge", "Perma Charge"],
              ["Long Range Rangs", "Red Hot Rangs", "Kylie Boomerang", "MOAB Press", "MOAB Domination"]],
  bomb: [["Bigger Bombs", "Heavy Bombs", "Really Big Bombs", "Bloon Impact", "Bloon Crush"],
         ["Faster Reload", "Missile Launcher", "MOAB Mauler", "MOAB Assassin", "MOAB Eliminator"],
         ["Extra Range", "Frag Bombs", "Cluster Bombs", "Recursive Cluster", "Bomb Blitz"]],
  tack: [["Faster Shooting", "Even Faster Shooting", "Hot Shots", "Ring of Fire", "Inferno Ring"],
         ["Long Range Tacks", "Super Range Tacks", "Blade Shooter", "Blade Maelstrom", "Super Maelstrom"],
         ["More Tacks", "Even More Tacks", "Tack Sprayer", "Overdrive", "The Tack Zone"]],
  ice: [["Permafrost", "Cold Snap", "Ice Shards", "Embrittlement", "Super Brittle"],
        ["Enhanced Freeze", "Deep Freeze", "Arctic Wind", "Snowstorm", "Absolute Zero"],
        ["Larger Radius", "Re-Freeze", "Cryo Cannon", "Icicles", "Icicle Impale"]],
  glue: [["Glue Soak", "Corrosive Glue", "Bloon Dissolver", "Bloon Liquefier", "The Bloon Solver"],
         ["Bigger Globs", "Glue Splatter", "Glue Hose", "Glue Strike", "Glue Storm"],
         ["Stickier Glue", "Stronger Glue", "MOAB Glue", "Relentless Glue", "Super Glue"]],
  desperado: [[null, null, null, null, "The Blazing Sun"],
              [null, null, null, "Bounty Hunter", "Golden Justice"],
              [null, null, null, null, "The Desert Phantom"]],
  sniper: [["Full Metal Jacket", "Large Calibre", "Deadly Precision", "Maim MOAB", "Cripple MOAB"],
           ["Night Vision Goggles", "Shrapnel Shot", "Bouncing Bullet", "Supply Drop", "Elite Sniper"],
           ["Fast Firing", "Even Faster Firing", "Semi-Automatic", "Full Auto Rifle", "Elite Defender"]],
  sub: [["Longer Range", "Advanced Intel", "Submerge and Support", "Bloontonium Reactor", "Energizer"],
        ["Barbed Darts", "Heat-tipped Darts", "Ballistic Missile", "First Strike Capability", "Pre-emptive Strike"],
        ["Twin Guns", "Airburst Darts", "Triple Guns", "Armor Piercing Darts", "Sub Commander"]],
  buccaneer: [["Faster Shooting", "Double Shot", "Destroyer", "Aircraft Carrier", "Carrier Flagship"],
              ["Grape Shot", "Hot Shot", "Cannon Ship", "Monkey Pirates", "Pirate Lord"],
              ["Long Range", "Crow's Nest", "Merchantman", "Favored Trades", "Trade Empire"]],
  ace: [["Rapid Fire", "Lots More Darts", "Fighter Plane", "Operation: Dart Storm", "Sky Shredder"],
        ["Exploding Pineapple", "Spy Plane", "Bomber Ace", "Ground Zero", "Tsar Bomba"],
        ["Sharper Darts", "Centered Path", "Neva-Miss Targeting", "Spectre", "Flying Fortress"]],
  heli: [["Quad Darts", "Pursuit", "Razor Rotors", "Apache Dartship", "Apache Prime"],
         ["Bigger Jets", "IFR", "Downdraft", "Support Chinook", "Special Poperations"],
         ["Faster Darts", "Faster Firing", "MOAB Shove", "Comanche Defense", "Comanche Commander"]],
  mortar: [["Bigger Blast", "Bloon Buster", "Shell Shock", "The Big One", "The Biggest One"],
           ["Faster Reload", "Rapid Reload", "Heavy Shells", "Artillery Battery", "Pop and Awe"],
           ["Increased Accuracy", "Burny Stuff", "Signal Flare", "Shattering Shells", "Blooncineration"]],
  dartling: [["Focused Firing", "Laser Shock", "Laser Cannon", "Plasma Accelerator", "Ray of Doom"],
             ["Advanced Targeting", "Faster Barrel Spin", "Hydra Rocket Pods", "Rocket Storm", "M.A.D"],
             ["Faster Swivel", "Powerful Darts", "Buckshot", "Bloon Area Denial System", "Bloon Exclusion Zone"]],
  wizard: [["Guided Magic", "Arcane Blast", "Arcane Mastery", "Arcane Spike", "Archmage"],
           ["Fireball", "Wall of Fire", "Dragon's Breath", "Summon Phoenix", "Wizard Lord Phoenix"],
           ["Intense Magic", "Monkey Sense", "Shimmer", "Necromancer: Unpopped Army", "Prince of Darkness"]],
  super: [["Laser Blasts", "Plasma Blasts", "Sun Avatar", "Sun Temple", "True Sun God"],
          ["Super Range", "Epic Range", "Robo Monkey", "Tech Terror", "The Anti-Bloon"],
          ["Knockback", "Ultravision", "Dark Knight", "Dark Champion", "Legend of the Night"]],
  ninja: [["Ninja Discipline", "Sharp Shurikens", "Double Shot", "Bloonjitsu", "Grandmaster Ninja"],
          ["Distraction", "Counter-Espionage", "Shinobi Tactics", "Bloon Sabotage", "Grand Saboteur"],
          ["Seeking Shuriken", "Caltrops", "Flash Bomb", "Sticky Bomb", "Master Bomber"]],
  alchemist: [["Larger Potions", "Acidic Mixture Dip", "Berserker Brew", "Stronger Stimulant", "Permanent Brew"],
              ["Stronger Acid", "Perishing Potions", "Unstable Concoction", "Transforming Tonic", "Total Transformation"],
              ["Faster Throwing", "Acid Pool", "Lead to Gold", "Rubber to Gold", "Bloon Master Alchemist"]],
  druid: [["Hard Thorns", "Heart of Thunder", "Druid of the Storm", "Ball Lightning", "Superstorm"],
          ["Thorn Swarm", "Heart of Oak", "Druid of the Jungle", "Jungle's Bounty", "Spirit of the Forest"],
          ["Druidic Reach", "Heart of Vengeance", "Druid of Wrath", "Poplust", "Avatar of Wrath"]],
  mermonkey: [[null, null, null, null, "Lord of the Abyss"],
              [null, null, null, "Arctic Knight", "Popseidon"],
              [null, null, null, null, "The Final Harmonic"]],
  skywarden: [[null, null, null, null, "Farwind Seer"],
              [null, null, null, "Thunder's Decree", "Stormwrath"],
              [null, null, null, "Frozen Verdict", "Winter's Mercy"]],
  banana_farm: [["Increased Production", "Greater Production", "Banana Plantation", "Banana Research Facility", "Banana Central"],
                ["Long Life Bananas", "Valuable Bananas", "Monkey Bank", "IMF Loan", "Monkey-Nomics"],
                ["EZ Collect", "Banana Salvage", "Marketplace", "Central Market", "Monkey Wall Street"]],
  spike: [["Bigger Stacks", "White Hot Spikes", "Spiked Balls", "Spiked Mines", "Super Mines"],
          ["Faster Production", "Even Faster Production", "MOAB SHREDR", "Spike Storm", "Carpet of Spikes"],
          ["Long Reach", "Smart Spikes", "Long Life Spikes", "Deadly Spikes", "Perma-Spike"]],
  village: [["Bigger Radius", "Jungle Drums", "Primary Training", "Primary Mentoring", "Primary Expertise"],
            ["Grow Blocker", "Radar Scanner", "Monkey Intelligence Bureau", "Call to Arms", "Homeland Defense"],
            ["Monkey Business", "Monkey Commerce", "Monkey Town", "Monkey City", "Monkeyopolis"]],
  engineer: [["Sentry Gun", "Faster Engineering", "Sprockets", "Sentry Expert", "Sentry Champion"],
             ["Larger Service Area", "Deconstruction", "Cleansing Foam", "Overclock", "Ultraboost"],
             ["Oversize Nails", "Pin", "Double Gun", "Bloon Trap", "XXXL Trap"]],
  beast_handler: [[null, null, null, "Great White", "Megalodon"],
                  [null, null, null, "Velociraptor", "Giganotosaurus"],
                  [null, null, null, "Condor", "Pouākai"]],
  bloonscrapper: [["Suckier", "Heavy Duty Suction", "Xenofitted", "Super Warp Funnel", "Omni-Scrapper"],
                  ["Wider Maw", "Metal Muncher", "Scrap Chomper", "Scrap Belcher", "Molten Maw"],
                  ["Long Range Suck", "Larger Capacity", "All-Terrain Vac", "Red-Activated Grind Engine", "Roving Instrument of Termination"]]
};

// =========================================================================
// 3d. UPGRADE NOTES — a short plain-language summary of what each tower and upgrade does
// base: the tower's own note; tiers: [top, middle, bottom] × tiers 1–5
// Summaries are written in this project's own words. Edit here to refine wording.
// =========================================================================
const UPGRADE_DESC = {
  dart: { base: "Throws a single dart at nearby Bloons. Short range and low pierce, but cheap.", tiers: [
    ["Can pop 1 extra Bloon per shot.", "Can pop 2 extra Bloons per shot.", "Converts the Dart Monkey into a Spike-o-pult that hurls large spiked balls, popping lots of Bloons.", "Hurls a giant unstoppable spiked ball that can pop Lead and excels at crushing Ceramic Bloons.", "Gigantic spiked ball splits into smaller Juggernaut balls for even more destruction."],
    ["Shoots 15% faster.", "Shoots 33% faster!", "Throws 3 darts at a time instead of 1.", "Ability: turns up to 10 nearby Dart Monkeys into Super Monkeys for 15 seconds.", "Ability: turns up to 20 nearby Dart Monkeys into powerful Plasma Monkeys for 15 seconds."],
    ["Makes the Dart Monkey shoot further than normal.", "Further increases range and lets the Dart Monkey see Camo Bloons.", "Shoots a powerful crossbow that pops 3 layers of Bloon per hit and has more range.", "Fires powerful bolts at a fast pace and lands critical hits every few shots.", "Shoots really fast and devastates most Bloon types with ease."]] },
  boomerang: { base: "Throws a boomerang that curves out and back, popping Bloons along the way.", tiers: [
    ["Boomerangs can pop 4 more Bloons each.", "Glaives are sharper and pop even more Bloons.", "Glaives ricochet from Bloon to Bloon automatically.", "Glaives fly further and bounce many more times.", "Two glaives orbit the tower and thrown glaives ricochet endlessly through Bloons."],
    ["Throws boomerangs faster.", "Throws boomerangs even faster.", "A bionic arm throws boomerangs much faster.", "Ability: Turbo Charge makes the Boomerang throw incredibly fast for a short time.", "Permanently throws at full Turbo speed with extra damage."],
    ["Boomerangs fly further and faster.", "Hot boomerangs pop Lead and Frozen Bloons and deal extra damage.", "Throws a heavy Kylie that flies in a straight line and returns.", "Kylie pushes MOAB-class Bloons back along the track and damages them.", "A massive Kylie that hammers MOAB-class Bloons and knocks them far back."]] },
  bomb: { base: "Launches a bomb that explodes on impact. Can't pop Black Bloons.", tiers: [
    ["Bigger bombs have a larger blast and pop more Bloons.", "Heavy bombs pop more layers per hit.", "Really big bombs blast an even wider area.", "Bombs stun Bloons caught in the blast.", "Devastating bombs that crush and stun even MOAB-class Bloons."],
    ["Reloads 25% faster.", "Missiles fly faster, reach further and reload faster.", "Missiles deal extra damage to MOAB-class Bloons.", "Ability: fires a homing missile that deals massive damage to a MOAB-class Bloon.", "Huge MOAB damage, and the MOAB missile ability recharges much faster."],
    ["Increases range.", "Explosions throw out sharp fragments.", "Bombs split into a cluster of smaller bombs.", "Cluster bombs split again for even more explosions.", "Cluster bombs are stronger, and when Bloons leak, bombs rain down on every Bloon on screen."]] },
  tack: { base: "Shoots a volley of tacks in 8 directions.", tiers: [
    ["Shoots tacks faster.", "Shoots tacks even faster.", "Hot tacks melt through Lead and Frozen Bloons.", "Emits a burning ring of fire that pops all Bloons nearby.", "A blazing Inferno Ring that also hurls meteors at strong Bloons."],
    ["Tacks fly further.", "Tacks fly even further and pop more Bloons.", "Shoots razor-sharp blades that pop more Bloons.", "Ability: fires a storm of blades in all directions for a short time.", "Blades pierce much more, and the Maelstrom ability lasts longer."],
    ["Shoots 10 tacks per volley instead of 8.", "Shoots 12 tacks per volley.", "Sprays out 16 tacks per volley.", "Shoots tacks incredibly fast.", "Shoots a huge number of tacks super fast, creating a zone of destruction."]] },
  ice: { base: "Freezes nearby Bloons. Frozen Bloons can't be hurt by sharp attacks. Can't freeze White or MOAB-class Bloons.", tiers: [
    ["Bloons move slower after being frozen.", "Can freeze and pop White, Zebra and Camo Bloons.", "Frozen Bloons shatter into sharp ice shards when popped.", "Bloons become brittle, take extra damage and lose their Camo and Lead protection.", "Super brittle Bloons take massive extra damage, even MOAB-class Bloons."],
    ["Freezes Bloons for longer and attacks faster.", "Freezes through 2 layers of Bloon.", "Super-cold aura slows Bloons in range and freezes water so towers can be placed on it.", "Ability: freezes every Bloon on screen for a short time.", "The freeze ability lasts longer and speeds up all Ice Monkeys."],
    ["Larger freeze radius.", "Re-freezes Bloons before they thaw.", "Fires an ice bomb that freezes Bloons in a wider area from range.", "Frozen Bloons grow sharp icicles that pop other Bloons.", "Fires huge icicles that impale and freeze MOAB-class Bloons solid."]] },
  glue: { base: "Shoots glue that slows Bloons down.", tiers: [
    ["Glue soaks through all layers of a Bloon.", "Corrosive glue pops Bloons over time.", "Dissolves glued Bloons quickly.", "Glue liquefies Bloons even faster.", "Glue melts through any Bloon at incredible speed."],
    ["Glue globs splash and hit more Bloons.", "Glue splatters onto up to 6 Bloons at once.", "Shoots glue so fast it's like a hose.", "Ability: glues every Bloon on screen and makes them take extra damage.", "The glue ability lasts longer and makes Bloons take even more damage."],
    ["Glue lasts longer.", "Glue slows Bloons even more.", "Glue can stick to MOAB-class Bloons.", "Glue stays on until the Bloon is fully popped and spreads to nearby Bloons.", "Super Glue stops Bloons completely for a short time, even MOAB-class."]] },
  sniper: { base: "Shoots one powerful bullet that can hit Bloons anywhere on the map.", tiers: [
    ["Shots pop 4 layers and can pop Lead Bloons.", "Shots pop 7 layers of Bloon.", "Shots pop 20 layers and deal bonus damage to Ceramic Bloons.", "Stuns MOAB-class Bloons for a few seconds.", "Stuns MOAB-class Bloons longer and makes them take more damage."],
    ["Can see and deal extra damage to Camo Bloons.", "Shots burst into shrapnel that pops nearby Bloons.", "Bullets bounce between up to 3 Bloons.", "Ability: drops a crate full of cash.", "Fires faster, boosts all other Snipers, and Supply Drop gives more cash."],
    ["Shoots faster.", "Shoots even faster.", "Fires three times as fast.", "Fully automatic rifle fires twice as fast again.", "Fires incredibly fast, and even faster when Bloons get close to the exit."]] },
  sub: { base: "Must be placed in water. Shoots darts at nearby Bloons.", tiers: [
    ["Increases range.", "Can shoot Bloons in range of any of your other towers.", "Submerges and stops attacking, but removes Camo from nearby Bloons.", "A Bloontonium reactor damages all Bloons nearby and charges up nearby heroes.", "Radiation is stronger and reduces the cooldowns of all your abilities."],
    ["Darts can pop 3 extra Bloons.", "Heat-tipped darts pop Lead and Frozen Bloons.", "Launches a missile that can hit Bloons anywhere on the map.", "Ability: launches a missile that deals massive damage to a MOAB-class Bloon.", "Automatically fires a First Strike missile at every strong Bloon that appears."],
    ["Shoots 2 darts at a time.", "Darts split into 3 on impact.", "Shoots 3 darts at a time.", "Darts pierce armor and deal extra damage to MOAB-class Bloons.", "Buffs every Sub in range, making them much more powerful."]] },
  buccaneer: { base: "Must be placed in water. Shoots darts and grapes at Bloons.", tiers: [
    ["Shoots faster.", "Shoots 2 darts at a time.", "Shoots extremely fast.", "Launches planes that attack Bloons anywhere on the map.", "Launches better planes, boosts all water towers and can carry land towers on its deck."],
    ["Fires 5 grapes in a spread instead of 3.", "Hot grapes pop Lead and Frozen Bloons.", "Adds a powerful cannon that can damage MOAB-class Bloons.", "Fires cannonballs and can hook and take down a MOAB.", "Fires more cannonballs and can hook up to 3 MOAB-class Bloons, even BFBs."],
    ["Increases range.", "Can see Camo Bloons.", "Earns extra cash at the end of each round.", "Earns more cash and raises the sell value of nearby towers.", "Earns lots of cash and boosts all your other Merchantmen."]] },
  ace: { base: "Flies in a loop and fires 8 darts in all directions.", tiers: [
    ["Shoots faster.", "Shoots 12 darts per volley.", "Fires homing missiles that can pop any Bloon.", "Ability: fires darts incredibly fast for a short time.", "Shreds Bloons with massive volleys of darts at insane speed."],
    ["Drops a pineapple bomb every few seconds.", "Can see Camo Bloons.", "Drops bombs along its flight path.", "Ability: drops a huge bomb that damages every Bloon on screen.", "The bomb ability deals devastating damage to every Bloon on screen and stuns them."],
    ["Darts pop more Bloons.", "Flies in a path centred on a point you choose.", "Darts seek out Bloons and never miss.", "Drops darts and bombs on Bloons all over the map.", "A huge flying fortress armed with more guns and missiles."]] },
  heli: { base: "Flies to a point you choose and fires darts at nearby Bloons.", tiers: [
    ["Shoots 4 darts at a time.", "Pursuit mode chases down Bloons automatically.", "Razor-sharp rotors pop Bloons it flies over.", "Fires darts, a machine gun and missiles.", "Fires plasma, lasers and powerful missiles that devastate all Bloon types."],
    ["Bigger engines let the Heli fly faster.", "Can see Camo Bloons.", "Blows Bloons back along the track.", "Ability: drops cash or lives, and can pick up and move a tower.", "Ability: drops a Monkey Marine that fights Bloons for a short time."],
    ["Darts fly faster and pop more Bloons.", "Shoots faster.", "Shoves MOAB-class Bloons back along the track.", "Calls in mini helicopters when Bloons get close.", "Permanently commands mini helicopters that fire powerful attacks."]] },
  mortar: { base: "Launches explosive shells at a target area you choose, anywhere on the map.", tiers: [
    ["Larger blast radius.", "Shells pop 2 layers and deal more damage.", "Shells stun Bloons caught in the blast.", "Fires massive shells that pop huge numbers of Bloons.", "Fires gigantic shells with an enormous blast radius."],
    ["Reloads faster.", "Reloads even faster.", "Shells pop more layers and can pop Black Bloons.", "Fires 3 shells at once.", "Ability: blasts and stuns every Bloon on screen."],
    ["Shells land more accurately.", "Shells set Bloons on fire.", "Removes Camo from Bloons in the blast.", "Shells strip Fortified from Bloons and hit Ceramics harder.", "Burns Bloons fiercely and strips away most Bloon properties."]] },
  dartling: { base: "Fires a stream of darts towards your cursor or a target you set.", tiers: [
    ["Darts spread less, so more of them hit.", "Darts shock Bloons, popping them over time.", "Fires powerful lasers that pop more Bloons, including Frozen.", "Fires a constant plasma beam that pops everything in its path.", "Fires a huge, never-ending beam that destroys everything it touches."],
    ["Improves targeting accuracy.", "Barrels spin faster, increasing attack speed.", "Fires explosive rockets.", "Ability: unleashes a barrage of missiles at many Bloons.", "Fires anti-MOAB missiles that deal massive damage to MOAB-class Bloons."],
    ["Turns faster.", "Darts fly faster and pop more Bloons.", "Fires a spread of heavy shots that knock Bloons back.", "Adds extra guns that auto-target Bloons.", "Adds even more guns with huge firepower."]] },
  wizard: { base: "Shoots bolts of magic that pop Bloons.", tiers: [
    ["Magic bolts seek out Bloons and pass through walls.", "Bolts pop more layers of Bloon.", "Bolts are faster, pierce more and reach further.", "Bolts deal extra damage to MOAB-class Bloons.", "Fires powerful bolts, fireballs and Shimmer, and can see Camo Bloons."],
    ["Adds a fireball attack.", "Creates walls of fire on the track.", "Breathes a constant stream of fire at Bloons.", "Ability: summons a Phoenix that attacks Bloons for a short time.", "Becomes a powerful permanent Phoenix."],
    ["Bolts are larger and pop more Bloons.", "Can see Camo Bloons.", "Removes Camo from nearby Bloons every few seconds.", "Raises popped Bloons as undead Bloons that fight for you.", "Raises more powerful undead Bloons, including BFBs."]] },
  super: { base: "Fires a rapid stream of darts that pops huge numbers of Bloons.", tiers: [
    ["Laser blasts pop 2 layers and can pop Frozen Bloons.", "Plasma blasts pop Lead and more layers.", "Fires three powerful sun beams.", "Sacrifices nearby towers to become extremely powerful.", "The ultimate Sun Temple. Nothing survives."],
    ["Increases range.", "Increases range even further.", "Fires from two arms at two different targets.", "Ability: annihilates every Bloon around it.", "The annihilation ability is bigger and recharges faster."],
    ["Pushes Bloons back.", "Can see Camo Bloons, with more range.", "Dark blades deal extra damage to MOAB-class Bloons.", "Dark blades pierce through everything.", "A legendary dark hero with the power to send Bloons back to the start."]] },
  ninja: { base: "Throws sharp shurikens. Can see Camo Bloons.", tiers: [
    ["Attacks faster and has more range.", "Shurikens pop 4 Bloons each.", "Throws 2 shurikens at a time.", "Throws 5 shurikens at once.", "Throws 8 shurikens at a time, really fast."],
    ["Sometimes knocks Bloons back along the track.", "Shurikens remove Camo from Bloons.", "Boosts the attack speed and pierce of nearby Ninjas.", "Ability: slows every Bloon on screen to half speed.", "Sabotage also weakens MOAB-class Bloons as they appear."],
    ["Shurikens seek out Bloons.", "Drops spiky caltrops on the track.", "Throws a flash bomb that stuns Bloons.", "Sticks a powerful bomb onto MOAB-class Bloons.", "Throws powerful sticky bombs that deal massive damage."]] },
  alchemist: { base: "Throws acid potions that pop Bloons.", tiers: [
    ["Larger potions affect more Bloons.", "Coats nearby towers' attacks in acid so they can pop Lead and deal extra damage.", "Brews a potion that boosts nearby towers' damage, pierce, range and speed.", "The brew is stronger and lasts longer.", "The brew's boost is permanent and even stronger."],
    ["Stronger acid pops Bloons faster.", "Potions deal extra damage to MOAB-class Bloons.", "MOAB-class Bloons explode when popped, damaging Bloons nearby.", "Ability: turns the Alchemist into a laser-shooting monster for a short time.", "The ability transforms nearby Monkeys into monsters too."],
    ["Throws potions faster.", "Leaves pools of acid on the track.", "Turns Lead Bloons into gold for extra cash.", "Bloons hit by potions give extra cash when popped.", "Shrinks Bloons down to Red Bloons."]] },
  druid: { base: "Throws spiky thorns at Bloons.", tiers: [
    ["Thorns pop more Bloons and can pop Frozen.", "Adds a lightning bolt attack.", "Adds a tornado that blows Bloons back.", "Launches balls of lightning that zap Bloons.", "Unleashes a massive storm that blows back even MOAB-class Bloons."],
    ["Throws 5 thorns at a time.", "Thorns stop Regrow Bloons from regrowing.", "Grows vines that grab and pop Bloons on the track.", "Gives extra cash each round and has a cash ability.", "Grows thorny vines along the track that damage every Bloon."],
    ["Increases range.", "Attacks faster when you lose lives.", "Attacks faster the more Bloons are in range.", "Boosts other Poplust Druids nearby.", "Grows stronger the more Bloons there are on screen."]] },
  banana_farm: { base: "Grows bananas you can collect for cash.", tiers: [
    ["Grows 2 more bananas per round.", "Grows even more bananas per round.", "Grows a whole plantation's worth of bananas per round.", "Produces crates worth lots of cash.", "Produces more valuable crates and boosts all Banana Research Facilities."],
    ["Bananas last longer before rotting.", "Bananas are worth 25% more.", "Stores cash in a bank that earns interest each round. Withdraw any time.", "Ability: takes out a cash loan you pay back over time.", "Ability: a big cash grant with nothing to pay back."],
    ["Collect bananas from further away.", "Increases the farm's sell value.", "Bananas are collected automatically.", "Earns more and boosts Merchantmen.", "Earns huge income every round."]] },
  spike: { base: "Puts piles of spikes on the track. Place near the end of the track.", tiers: [
    ["Spike piles pop more Bloons.", "White-hot spikes pop Lead and Frozen Bloons.", "Spiked balls deal extra damage to Ceramic Bloons.", "Spiked mines explode when used up, damaging nearby Bloons.", "Super mines explode with huge damage."],
    ["Makes spikes faster.", "Makes spikes even faster.", "Spikes deal extra damage to MOAB-class Bloons.", "Ability: covers the whole track in spikes.", "Regularly carpets the track in spikes."],
    ["Places spikes further away.", "Choose where the spikes land.", "Spikes last longer on the track.", "Spikes deal more damage.", "Spikes last a very long time and pop a huge number of Bloons."]] },
  village: { base: "Increases the range of all towers in its radius by 10%.", tiers: [
    ["Larger radius.", "Towers in range attack faster.", "Gives Primary towers extra pierce and range.", "Primary towers get free Tier 1 upgrades and faster abilities.", "Launches a giant ballista and gives Primary towers even bigger boosts."],
    ["Removes Regrow from Bloons in range.", "Towers in range can see Camo Bloons.", "Towers in range can pop all Bloon types.", "Ability: boosts the attack speed and pierce of nearby towers.", "The ability boosts every tower on screen."],
    ["Upgrades for towers in range cost 10% less.", "Upgrades for towers in range cost even less.", "Bloons popped in range give extra cash.", "Earns extra cash each round.", "Absorbs nearby Banana Farms and produces crates of cash."]] },
  engineer: { base: "Shoots nails and can build sentry guns.", tiers: [
    ["Builds sentry guns that shoot Bloons.", "Builds sentries faster.", "Sentries and the Engineer attack faster.", "Builds specialist sentries.", "Builds powerful champion sentries."],
    ["Increases range.", "Nails deal extra damage to MOAB-class and Fortified Bloons.", "Sprays foam that removes Regrow and Camo and pops Lead.", "Ability: greatly boosts another tower's attack speed.", "Permanently boosts a tower with stacking power."],
    ["Nails pop more Bloons.", "Nails pin Bloons in place.", "Shoots twice as fast.", "Builds a trap that captures Bloons for cash.", "A giant trap that can capture MOAB-class Bloons too."]] },
  bloonscrapper: { base: "Vacuums up nearby Bloons, slowing them, holding up to 6 at a time and shredding them one by one.", tiers: [
    [null, null, "Alien tech lets it shred MOAB-class Bloons from a distance.", "Pulls an entire MOAB inside to shred it.", "Holds several blimps at once, even ZOMGs, while still sucking in smaller Bloons."],
    [null, null, "Stronger slowing field strips layers and removes Camo, Regrow and Lead. Stores scrap that turns into cash each round.", "Two abilities on a shared cooldown: launch a heavy wastecube, or turn all stored scrap into cash.", "Molten wastecubes leave slowing puddles and burn badly damaged MOAB-class Bloons."],
    [null, null, "Hovers after its targets and slows Bloons around it.", "Roams the whole map, getting faster each time it destroys a Bloon.", "Stops holding Bloons and becomes a huge flying sawblade that shreds everything in its path."]] }
};
