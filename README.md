# BTD6 Strategy Planner

A fan-made strategy planner for **Bloons TD 6**. Pick a map and a game mode, drag monkeys into your defense, and the planner recommends your best next moves and builds a round-by-round game plan around the towers you chose.

It's a static web app: plain HTML, CSS and JavaScript with no build step, no framework, no backend and no API keys. A companion desktop overlay ([`overlay/`](overlay/README.md)) shows the same advice on top of the game while you play.

![Screenshot of the planner](docs/screenshot.png)

**Live demo:** https://samuellid.github.io/btd6-strategy/ (once GitHub Pages is turned on, see [Deploy to GitHub Pages](#deploy-to-github-pages))

## Features

- **All 90 maps and 14 game modes**, from Easy Standard to C.H.I.M.P.S., including Deflation, Half Cash, Double HP MOABs, Alternate Bloons Rounds and the single-class modes. Mode rules are enforced, so you can't place a Banana Farm in CHIMPS or a Sub on a map with no water.
- **45 towers and heroes** with upgrade names, notes and prices for all three paths. Prices scale with difficulty and round to the nearest $5, the way the game does.
- **Drag-and-drop defense builder** that works with mouse, touch and keyboard. Tap a tower to open an upgrade menu that enforces the crosspath rules (two paths at most, only one past Tier 2).
- **Next-move recommendations** scored on tower synergies, the threats your defense can't handle yet (camo, lead, purples, ceramic rushes, MOABs, DDTs, the BAD), map layout (lanes, water, line-of-sight blockers) and mode rules.
- **Exact round data**: every bloon group of rounds 1–140 for standard rounds and Alternate Bloons Rounds, from the Bloons Wiki. Threat timing comes from it, so ABR's early purples, DDTs and BAD are planned for on the right rounds.
- **Boss events**: pick Bloonarius, Lych, Vortex, Dreadbloon, Phayze, Blastapopoulos or Diamondback (Normal or Elite). The plan runs to tier 5 at round 120, shows each tier's health, uses the boss's changed rounds, and favours towers that counter it.
- **Spam strategies**: Plasma Fan Club spam (a fan club leader surrounded by up to 19 Dart Monkeys) and Ninja + Shinobi spam (a main Ninja surrounded by up to 20 Shinobi Tactics ninjas), shown as extra strategies with the members grouped as "×9".
- **Placement map**: where each tower of the selected strategy should go. Spots are scored on how much track a tower can reach and see from there (range, line of sight, every pass of a loop), spread out so towers don't all cover the same stretch, and kept clear of the track, obstacles, water and each other. Villages go where they buff the most towers, spikes go near the exit, and farms stay out of the good spots. Needs map geometry you build locally (see below).
- **Pin spots from strategy screenshots**: load a fullscreen screenshot of a defense, line it up with the map, and click where each tower stands. Pinned spots are used first, and can be exported and imported as JSON.
- **Full game plan**: up to five alternative strategies, each split into phases with what to place and upgrade, when you can afford it, and what it will cost.
- **Round timeline** showing key rounds (R24 camo, R28 lead, R40 MOAB, R63 ceramic rush, R98, R100 BAD, and so on) alongside your planned purchases.
- **Playstyle and challenge options**: farming, low micro, no Tier 5s, no hero, a monkey limit, and least cash.
- **Copy plan** to the clipboard, **undo**, and **automatic saving** of your map, mode and defense in the browser.

### Desktop overlay

[`overlay/`](overlay/README.md) is an Electron app that sits on top of the game and shows the engine's next moves while you play:

- Reads **cash, lives and round** straight off the game's HUD (it only reads pixels; it never touches the game).
- Shows what this round and the next ones send, and warns before a threat your defense can't handle.
- Shows **where to place** each new tower on a small map.
- Optional **AI coach** that picks between the engine's moves and explains why, using a local model through Ollama (free, no key) or an online API with your own key.
- Click-through play mode, global hotkeys you can rebind, and a settings panel.

<p>
  <img src="docs/placement-map.png" alt="Placement map with numbered tower spots on Monkey Meadow" width="560">
  <img src="docs/overlay.png" alt="The overlay in play mode showing round, cash, lives and three suggested moves" width="300">
</p>

## Run it locally

Download or clone the repo and open `index.html` in a browser. That's it.

```bash
git clone https://github.com/samuellid/btd6-strategy.git
cd btd6-strategy
# then open index.html, or serve the folder:
python3 -m http.server 8000   # visit http://localhost:8000
```

## Map geometry (for the placement map)

The placement map works from the data-mined shapes of every map: land, water, track, obstacles, rooftops and line-of-sight blockers, from [ixenderous/MapModels](https://github.com/ixenderous/MapModels). That data comes from the game files, so it isn't in this repo. Build it on your own computer once, from inside the project folder:

```bash
git clone https://github.com/ixenderous/MapModels ../MapModels
node tools/build-geometry.mjs ../MapModels
```

This writes `js/map-geometry.local.js` (about 1.1 MB, gitignored), covering 87 of the 90 maps (Ascent, Ship Capture and Protect The Yacht aren't in the map models yet). Reload the planner or the overlay and the spots appear. Without the file, everything else works as before and the placement panel shows these steps instead. Because the file isn't committed, the GitHub Pages version has no placement map.

## Deploy to GitHub Pages

1. Push this folder to a new GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/` (for this repo, https://samuellid.github.io/btd6-strategy/).

## How the recommendations work

Each tower in `js/data.js` has a coverage rating from 0 to 3 for every threat type (early game, camo, lead, purple, ceramic, MOAB, DDT, BAD, stall, buffs and cleanup), plus a list of known synergies with other towers.

For each candidate tower, `recommendBranches()` in `js/engine.js` adds up:

1. **Synergy** with towers already in your defense, in both directions.
2. **Gap filling**: how much it covers threats your defense is still weak against, weighted by the mode (for example, camo and lead count for more in ABR, where they arrive on rounds 5 and 10).
3. **Map fit**: global range on multi-lane maps, wall-ignoring towers on line-of-sight maps, water towers on water maps.
4. **Mode and playstyle modifiers**, such as no income in CHIMPS or cheap carries in Half Cash.
5. **Affordability**: a penalty if you can't afford the tower at the tier it needs before the round it's needed for, based on a simple income model.

It then picks three different kinds of move: the best synergy, the best gap-filler, and an economy or late-game pick.

`buildGamePlan()` keeps adding the top recommendation until every threat is covered, times each placement a few rounds before the first threat it solves, and caps upgrade tiers by game phase. `simulateRounds()` walks through the purchases in order, saving up between them, to estimate the round each one becomes affordable.

## Project structure

```
index.html          Page layout
css/styles.css      Jungle-workshop theme and responsive layout
js/data.js          Game data: maps, modes, towers, heroes, prices, upgrade names and notes
js/rounds-data.js   Every bloon group of rounds 1-140 (standard and ABR), from the Bloons Wiki
js/bosses.js        Boss events: health per tier, mechanics, counters and the rounds they change
js/rounds.js        Round lookups: what a round sends, which threats it tests, first appearances
js/engine.js        Strategy engine: recommendations, game-plan builder, spam strategies, cash model (no page code)
js/game-state.js    Shared live-game format for the overlay and adviseFromState()
js/coach.js         AI coach: prompt, reply schema and checks (local Ollama model or an online API)
js/tower-geometry.js  Tower footprints, base ranges and how each kind of tower picks a spot
js/placement.js     Spot finder: legal spots, track coverage, line of sight, curated pins
js/minimap.js       Draws a map's shapes and the planned spots on a canvas (planner and overlay)
js/map-geometry.local.js  Built locally by tools/build-geometry.mjs; never committed
js/app.js           Page state, rendering, drag and drop
js/placement-ui.js  The Placement Map panel and screenshot pinning
overlay/            Electron app that shows next moves on top of the game (see overlay/README.md)
images/             Tower and hero portraits, plus manifest.js mapping each one
tools/              build-portraits.py: rebuilds images/ from saved wiki PNGs
                    build-geometry.mjs: builds the local map geometry from the data-mined map models
docs/               Screenshots for this README
```

## Updating the game data

Balance patches change prices and add towers. All of that lives in `js/data.js`:

- `TOWER_COSTS` and `HERO_COSTS` hold Medium-difficulty prices. Mark a tower `est: true` (or add a hero to `HERO_EST`) to show its prices with a `~`.
- `UNITS` holds each tower's coverage ratings, weaknesses, suggested paths and synergies.
- `UPGRADE_NAMES` and `UPGRADE_DESC` hold the upgrade names and short notes.

## Accuracy

The data is hand-maintained and some of it is approximate. The placement map uses base ranges (upgrades that add range aren't counted yet) and approximate footprints, and its screen alignment was fitted to one fullscreen 16:10 screenshot, so other aspect ratios may need the nudge buttons. Base prices for about a dozen towers and two heroes were checked against the Bloons wiki. Other prices are best-known values, the newest towers and heroes use estimates, and the "affordable by round" numbers come from a rough income model. Lanes, track length and water for the newer maps were measured from the map geometry, with a few corrected against the wiki. Treat the planner as a guide, not a guarantee. Corrections are welcome as issues or pull requests.

## Portraits

Every tower has its base art plus all 15 single-path upgrade portraits, and every hero has its level-up portraits. The art is © Ninja Kiwi, via the Bloons Wiki. Images are trimmed and compressed to keep the folder at about 7.5 MB; see [images/README.md](images/README.md) to rebuild them after a game update.

## Ideas for later

- Shareable plans through a URL.
- Upgrade-aware ranges and threat coverage per upgrade path (coverage is currently rated per tower type).
- Sharing pinned placement spots between the planner and the overlay.

## License

The source code is released under the [MIT License](LICENSE). The map geometry used by the placement map is built locally from [ixenderous/MapModels](https://github.com/ixenderous/MapModels) and isn't distributed here.

Bloons TD 6, its names and its artwork are the property of Ninja Kiwi. This is an unofficial fan project and is not affiliated with or endorsed by Ninja Kiwi.
