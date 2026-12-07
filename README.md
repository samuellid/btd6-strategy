# BTD6 Strategy Planner

A fan-made strategy planner for **Bloons TD 6**. Pick a map and a game mode, drag monkeys into your defense, and the planner recommends your best next moves and builds a round-by-round game plan around the towers you chose.

It's a static web app: plain HTML, CSS and JavaScript with no build step, no framework, no backend and no API keys.

![Screenshot of the planner](docs/screenshot.png)

**Live demo:** `https://<your-username>.github.io/btd6-strategy-planner/` (see [Deploy to GitHub Pages](#deploy-to-github-pages))

## Features

- **32 maps and 14 game modes**, from Easy Standard to C.H.I.M.P.S., including Deflation, Half Cash, Double HP MOABs, Alternate Bloons Rounds and the single-class modes. Mode rules are enforced, so you can't place a Banana Farm in CHIMPS or a Sub on a map with no water.
- **45 towers and heroes** with upgrade names, notes and prices for all three paths. Prices scale with difficulty and round to the nearest $5, the way the game does.
- **Drag-and-drop defense builder** that works with mouse, touch and keyboard. Tap a tower to open an upgrade menu that enforces the crosspath rules (two paths at most, only one past Tier 2).
- **Next-move recommendations** scored on tower synergies, the threats your defense can't handle yet (camo, lead, purples, ceramic rushes, MOABs, DDTs, the BAD), map layout (lanes, water, line-of-sight blockers) and mode rules.
- **Full game plan**: up to five alternative strategies, each split into phases with what to place and upgrade, when you can afford it, and what it will cost.
- **Round timeline** showing key rounds (R24 camo, R28 lead, R40 MOAB, R63 ceramic rush, R98, R100 BAD, and so on) alongside your planned purchases.
- **Playstyle and challenge options**: farming, low micro, no Tier 5s, no hero, a monkey limit, and least cash.
- **Copy plan** to the clipboard, **undo**, and **automatic saving** of your map, mode and defense in the browser.

## Run it locally

Download or clone the repo and open `index.html` in a browser. That's it.

```bash
git clone https://github.com/<your-username>/btd6-strategy-planner.git
cd btd6-strategy-planner
# then open index.html, or serve the folder:
python3 -m http.server 8000   # visit http://localhost:8000
```

## Deploy to GitHub Pages

1. Push this folder to a new GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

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
js/engine.js        Strategy engine: recommendations, game-plan builder, cash model (no page code)
js/app.js           Page state, rendering, drag and drop
images/             Tower and hero portraits, plus manifest.js mapping each one
tools/              build-portraits.py: rebuilds images/ from saved wiki PNGs
docs/screenshot.png Screenshot for this README
```

## Updating the game data

Balance patches change prices and add towers. All of that lives in `js/data.js`:

- `TOWER_COSTS` and `HERO_COSTS` hold Medium-difficulty prices. Mark a tower `est: true` (or add a hero to `HERO_EST`) to show its prices with a `~`.
- `UNITS` holds each tower's coverage ratings, weaknesses, suggested paths and synergies.
- `UPGRADE_NAMES` and `UPGRADE_DESC` hold the upgrade names and short notes.

## Accuracy

The data is hand-maintained and some of it is approximate. Base prices for about a dozen towers and two heroes were checked against the Bloons wiki. Other prices are best-known values, the newest towers and heroes use estimates, and the "affordable by round" numbers come from a rough income model. Treat the planner as a guide, not a guarantee. Corrections are welcome as issues or pull requests.

## Portraits

Every tower has its base art plus all 15 single-path upgrade portraits, and every hero has its level-up portraits. The art is © Ninja Kiwi, via the Bloons Wiki. Images are trimmed and compressed to keep the folder at about 7.5 MB; see [images/README.md](images/README.md) to rebuild them after a game update.

## Ideas for later

- A desktop companion that sits beside the game and pops up the next step of your plan as your cash and round change, using screen capture and OCR (no game modification).
- Shareable plans through a URL.
- Per-round bloon data for more accurate income and threat timing.

## License

The source code is released under the [MIT License](LICENSE).

Bloons TD 6, its names and its artwork are the property of Ninja Kiwi. This is an unofficial fan project and is not affiliated with or endorsed by Ninja Kiwi.
