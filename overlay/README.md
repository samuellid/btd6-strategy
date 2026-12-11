# BTD6 Overlay

A small always-on-top window that shows the strategy engine's next moves while you play Bloons TD 6. It uses the same engine as the web planner (`../js/engine.js`) and the shared game-state format (`../js/game-state.js`). It was built for macOS (Apple Silicon) and also runs on Windows and Linux.

It reads your **cash, lives and round** straight off the game's HUD, and every round's bloons come from the round table (rounds 1–140, standard and Alternate Bloons Rounds). So the advice always uses your real cash, and the overlay shows what this round and the next three send, warning you before a threat your defense can't handle.

An optional AI coach picks the best of the engine's moves for the current situation and explains why. By default it runs a language model on your own computer with [Ollama](https://ollama.com), free and with no API key. If you'd rather use an online model, it can also use an API with your own key (Anthropic, OpenAI, Google Gemini, OpenRouter, Groq or any OpenAI-compatible server).

![The overlay in play mode](../docs/overlay.png)

## Run it

You need [Node.js](https://nodejs.org/) (the LTS version).

```bash
cd overlay
npm install
npm start
```

## AI coach setup (optional)

1. Install Ollama from [ollama.com/download](https://ollama.com/download) and open it.
2. Download a small model in Terminal:
   ```bash
   ollama pull llama3.2:3b
   ```
   It's about 2 GB, small enough to run next to the game. Bigger models give better reasons but need more free memory; if Ollama says a model needs more memory than is available, use a smaller one or close other apps.
3. Start the overlay. It finds your models automatically: under **AI coach** in edit mode, set the first dropdown to **Ollama (on this Mac)** and pick a model.

### Using an online API instead (optional)

1. Open **⚙ Settings → Coach**, pick the **API provider** and paste your **API key**, then press **Save**. The overlay checks the key by loading the provider's model list.
2. In the editor, set the coach dropdown to **Online API (your key)** and pick a model. Smaller, cheaper models (Claude Haiku, a GPT "mini", Gemini Flash) are plenty for this.

The key is encrypted with your system's keychain (the Keychain on macOS, through Electron's `safeStorage`) and saved in the app's data folder. It stays in the main process: the page can save or remove a key but never read it back. Requests go straight from your Mac to the provider. Each answer costs a little on your provider's bill, so **When the coach answers → Once per round** or **Only when I press Ask** keeps the number of requests low. For a local server such as LM Studio, pick **Other (OpenAI-compatible)** and enter its address (http://localhost works; anything else must be https).

### How the coach works

The engine still makes every decision. The overlay sends the model the game state and the engine's candidate moves (A, B, C), and the reply must match a JSON schema whose `pick` can only be one of those letters. If the reply is unusable or the model can't be reached, move A (the engine's pick) stands. By default the coach is asked again about a second after the situation changes (new round, towers, bloons or affordability); Settings can make that once per round or only when you press Ask. Answers to old situations are thrown away.

## Reading cash, lives and round

In edit mode, set **Cash, lives and round** to **Read from the screen**. Twice a second the overlay captures the BTD6 window and reads the numbers in the HUD; the status line under the dropdown shows what it sees.

- It only reads the screen; it never touches the game.
- A new number only counts once it has been read the same way twice in a row (three times for a round that isn't the next one), so a single bad frame can't change the advice. When a menu covers the HUD, it keeps the last numbers.
- While you're typing in the cash, lives or round box, that box is left alone.
- On macOS, the first capture asks for **Screen Recording** permission. If you said no, press **Permission**, turn on Electron, and restart the overlay.
- If it ever reads the wrong round, `Ctrl + Shift + ↑` / `↓` still corrects it by hand.

How it works: the HUD numbers are white with a dark outline, so the reader keeps only the white pixels, splits them into shapes, and matches each digit-sized shape against templates made from a real BTD6 screenshot (`hud-templates.js`). Cash is the run of digits after the `$`, lives the run before it, and round the large number in the top right. It was tested on a real screenshot at window sizes from 1280 to 2816 pixels wide, with a title bar, as a JPEG, and on made-up HUDs with every digit, a slash and seven-digit cash.

## Settings

Press **⚙** in edit mode.

- **Reading the screen:** whether it stays on between launches, how often cash, lives and round update (from 4 times a second to every 2 seconds), and how many identical readings a new number needs before it counts.
- **Look:** background opacity, accent colour (Gold, Ice, Ember, Mint, Violet, Mono), text size, panel width, how many upcoming rounds play mode shows, and whether play mode shows the reason under each move, where to place the picked move, and the round/cash/lives bar. You can also hide the shortcut list.
- **Advice:** how many moves to suggest (1 to 3), and whether play mode shows all of them or only the picked one.
- **Coach:** when it answers (whenever the situation changes, once per round, or only when you press Ask), answer length (short, normal, detailed), and the online API provider, key and server address.
- **Reset:** puts look, advice and coach settings back to the defaults. Keybinds and API keys are kept.
- **Keybinds:** click a shortcut and press the new keys. Shortcuts need ⌘, Ctrl or ⌥ so they don't steal the game's own keys; the overlay refuses one that's already used for another action or taken by another app. Changes are saved in the app's data folder.

To start a new game, press **Reset** next to **Add** (click twice to confirm). It removes all your monkeys; cash, lives and round update from the screen.

## Strategies and boss events

In edit mode:

- **Strategy** picks what move A follows: the engine's own best plan, **Plasma Fan Club spam** or **Ninja + Shinobi spam**. In the spam strategies, the first Dart Monkey (or Ninja) you place is the leader and the rest count as members.
- **Boss event** plans for a Boss Bloon event, Normal or Elite. The boss comes at rounds 40, 60, 80, 100 and 120; the overlay warns you about the next tier and its health, and uses the rounds the boss changes.

## Where to place

If you've built the map geometry (see "Map geometry" in the main README), each "Place" move shows a small map with the suggested spot and a line on why it's good, such as how much track it sees. Spots you pinned in the web planner aren't shared with the overlay yet. The overlay doesn't know where your existing towers stand, so if the spot is taken, use the next-best open ground near it.

## Using it

The overlay has two modes:

- **Edit mode:** the window takes your mouse and keyboard. Pick the map, mode, strategy and boss event, enter round, cash and lives, and add the monkeys you've placed. Set each monkey's upgrades with its three tier dropdowns (tiers that would break the crosspath rules are greyed out) and each hero's level from its dropdown. In Apopalypse (random rounds) you can mark which bloons are coming instead. Drag the title bar to move the window.
- **Play mode:** clicks go straight through to the game, and only the advice is shown.

| Hotkey | Does |
| --- | --- |
| `Ctrl + Shift + E` (`⌘ + Shift + E` on Mac) | Switch between edit and play mode |
| `Ctrl + Shift + O` | Bring the overlay to the screen you're using, or hide it |
| `Ctrl + Shift + ↑` / `↓` | Next / previous round |

These are the defaults; change them in **⚙ Settings**. If another app already uses one, it's crossed out at the bottom of the overlay.

Each suggestion is lettered: **A** is the next step of the engine's best full plan, and **B** and **C** are the best new towers to add. Each shows its cost and whether you can afford it now or by which round.

## Tips

- **macOS:** fullscreen BTD6 works. The game gets its own Space, and the overlay shows up on it too (it's set to appear on every Space). On a Mac the overlay has no Dock icon; use the **BTD6** item in the menu bar to show it, switch modes or quit. With more than one display, `⌘ + Shift + O` brings it to the screen your mouse is on.
- **Windows:** use borderless windowed mode. An overlay can't draw on top of exclusive fullscreen.
- On Linux, the see-through background needs a compositor (most desktops have one).
- Your game state and the window position are saved between runs.

## Files

```
main.js       Window, modes, global hotkeys, Ollama and API requests, encrypted API keys, finding the window to capture (Electron main process)
hud-reader.js Reads lives, cash and round from a frame of the game
hud-templates.js  Digit templates for hud-reader.js
preload.js    The few messages the page may send to main.js
index.html    Overlay layout; loads the shared files from ../js/
overlay.css   Styles
overlay.js    Edit form, advice display and the coach
../js/coach.js       Coach prompt, reply schema and reply checks (shared)
../js/rounds.js      Round table lookups (shared with the web planner)
../js/placement.js   Spot finder, with ../js/tower-geometry.js and ../js/minimap.js (shared)
```
