// BTD6 Overlay: page logic.
// Keeps one game state (see js/game-state.js), lets you edit it in edit mode, and shows
// the engine's advice for it. What each round sends comes from the round table. Cash, lives
// and round can be read from the game's HUD (hud-reader.js) or typed in.

const STORE_KEY = "btd6-overlay-state";
const CATS = [["hero", "Heroes"], ["primary", "Primary"], ["military", "Military"], ["magic", "Magic"], ["support", "Support"]];

// Quick toggles for what's coming, used only when there is no round table
const BLOON_CHIPS = [
  { key: "camo", label: "Camo", bloon: { type: "green", camo: true } },
  { key: "lead", label: "Lead", bloon: { type: "lead" } },
  { key: "purple", label: "Purple", bloon: { type: "purple" } },
  { key: "ceramic", label: "Ceramic", bloon: { type: "ceramic" } },
  { key: "moab", label: "MOAB", bloon: { type: "moab" } },
  { key: "bfb", label: "BFB", bloon: { type: "bfb" } },
  { key: "zomg", label: "ZOMG", bloon: { type: "zomg" } },
  { key: "ddt", label: "DDT", bloon: { type: "ddt", camo: true } },
  { key: "bad", label: "BAD", bloon: { type: "bad" } }
];
// Playstyle dropdowns (each one is on or off)
const PREF_KEYS = ["farm", "afk", "budget", "noHero"];

const $ = (id) => document.getElementById(id);
const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const currentMap = () => MAPS.find(m => m.id === gs.mapId);
const currentMode = () => modeForState(gs);   // includes the boss event, if any
const chipBloon = (chip) => gs.bloons.find(b => b.chip === chip.key);

// ---------------------------- State ----------------------------
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && saved.version === GAME_STATE_VERSION) {
      // Older saves can hold screen-reading leftovers: keep only what the current format uses
      const fresh = createGameState();
      return {
        ...fresh, ...saved,
        towers: (saved.towers || []).map(({ id, path, level }) => (level ? { id, path, level } : { id, path })),
        bloons: (saved.bloons || []).filter(b => BLOON_TYPES.includes(b.type)),
        settings: { ...fresh.settings, ...saved.settings }
      };
    }
  } catch { /* fall through to a fresh game */ }
  const mode = MODES.find(m => m.id === "chimps") || MODES[0];
  return createGameState({ modeId: mode.id, round: startRound(mode), cash: startCash(mode) });
}
let gs = loadState();

function changed(source = "manual") {
  gs.time = Date.now();
  gs.source = source;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(gs)); } catch { /* storage can be unavailable */ }
  renderAdvice();
}

// ---------------------------- Advice ----------------------------
function statusText(c) {
  if (c.affordableNow) return { text: "Affordable now", cls: "ok" };
  if (c.affordableByRound == null) return { text: "Not before the game ends", cls: "bad" };
  return { text: `By round ${c.affordableByRound}`, cls: "wait" };
}

// This round's bloons and the next few, from the round table
function renderRounds(advice) {
  const box = $("rounds");
  if (!advice.ok || !advice.thisRound) { box.innerHTML = ""; return; }
  const line = (r, text, cls) => `<div class="round-line ${cls}"><span class="round-no">R${r}</span><span>${escHtml(text)}</span></div>`;
  box.innerHTML = line(advice.round, advice.thisRound, "now")
    + advice.nextRounds.slice(0, 3).map(n => line(n.round, n.text, "next")).join("");
}

function renderAdvice() {
  const advice = adviseFromState(gs, { limit: ui.moves });   // Settings → Moves suggested
  lastAdvice = advice;
  $("stat-round").textContent = gs.round ?? "–";
  $("stat-cash").textContent = gs.cash != null ? money(gs.cash) : "–";
  $("stat-lives").textContent = gs.lives ?? "–";
  renderRounds(advice);

  if (!advice.ok) {
    $("warnings").innerHTML = advice.errors.map(e => `<div class="warn error">${escHtml(e)}</div>`).join("");
    $("moves").innerHTML = "";
    return;
  }
  const notes = [...advice.warnings];
  if (advice.cashIsEstimate) notes.push("Cash unknown, so a typical amount for this round is assumed");
  $("warnings").innerHTML = notes.map(w => `<div class="warn">${escHtml(w)}</div>`).join("");

  // The highlighted move is the coach's pick when it has answered for this exact situation, otherwise A
  const coachPick = coachResult && !coachResult.fallback && coachResult.sig === coachSignature(advice) ? coachResult.pick : null;
  const picked = coachPick || advice.candidates[0]?.id;
  $("moves").innerHTML = advice.candidates.length
    ? advice.candidates.map(c => {
        const st = statusText(c);
        return `<div class="move${c.id === picked ? " picked" : ""}" data-move="${c.id}" title="Click once you've bought this">
          <span class="letter">${c.id}</span>
          <div class="move-body">
            <div class="move-title">${escHtml(c.move)}${c.id === coachPick ? ` <span class="pick-badge">Coach pick</span>` : ""}</div>
            <div class="move-meta"><span class="cost">${money(c.cost)}</span><span class="status ${st.cls}">${st.text}</span></div>
            <div class="why">${escHtml(c.why)}</div>
            ${c.spot ? `<div class="spot">
              <canvas class="spot-mini" width="176" height="132" data-spot-for="${c.id}" role="img" aria-label="Where to place it"></canvas>
              <div class="where">${escHtml(c.spot.why)}</div></div>` : ""}
          </div>
        </div>`;
      }).join("")
    : `<div class="empty">Your defense matches the plan. Nothing more to buy right now.</div>`;
  // Draw each suggested spot on a small map (needs the locally built geometry, see the README)
  $("moves").querySelectorAll("canvas[data-spot-for]").forEach(cv => {
    const c = advice.candidates.find(x => x.id === cv.dataset.spotFor);
    if (c?.spot) drawMinimap(cv, gs.mapId, [{ ...c.spot, label: null, active: true }]);
  });
  renderCoach();
  scheduleCoach();
}

// ---------------------------- AI coach ----------------------------
// After the advice changes, the coach waits a moment (so typing doesn't fire a request per key),
// then asks a model to choose between A, B and C. The model runs in Ollama on this Mac, or
// online through an API with your own key (Settings → Coach). Older answers are thrown away
// if the situation changed while the model was thinking.
const COACH_KEY = "btd6-overlay-coach";
// Small models first: the coach runs next to the game, so memory is tight
const PREFERRED_MODELS = [/^llama3\.2:3b/, /^qwen3:4b/, /^qwen3:1\.7b/, /^llama3\.2/, /^gemma4:e2b/, /^qwen3/, /^gemma/, /^llama/];
const COACH_DEFAULTS = { source: "ollama", model: "", when: "change", length: "normal", api: { provider: "anthropic", model: "", baseUrl: "" } };
const coach = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(COACH_KEY) || "{}");
    const c = { ...COACH_DEFAULTS, ...saved, api: { ...COACH_DEFAULTS.api, ...saved.api } };
    if (saved.enabled === false && !saved.source) c.source = "off";   // saves from before the source dropdown
    delete c.enabled;
    return c;
  } catch { return { ...COACH_DEFAULTS, api: { ...COACH_DEFAULTS.api } }; }
})();
let coachState = "idle";   // idle | thinking | done | error | nomodel | unavailable | nokey
let coachError = "";
let coachResult = null;    // { pick, reason, fallback, note, ms, sig }
let coachTimer = null;
let coachSeq = 0;          // numbers each request, so late answers to old situations are ignored
let coachAskedSig = "";
let coachAskedRound = null;
let apiInfo = { providers: [], keys: {}, canEncrypt: true };

function saveCoach() {
  try { localStorage.setItem(COACH_KEY, JSON.stringify(coach)); } catch { /* not critical */ }
}
const coachModel = () => (coach.source === "api" ? coach.api.model : coach.model);
const providerName = () => apiInfo.providers.find(p => p.id === coach.api.provider)?.name || "the API";

function defaultModel(models) {
  const names = models.map(m => m.name).filter(n => !/embed/i.test(n));   // embedding models can't chat
  for (const re of PREFERRED_MODELS) { const hit = names.find(n => re.test(n)); if (hit) return hit; }
  return names[0] || "";
}

// Fills the model dropdown for the chosen source
async function loadModels() {
  const sel = $("in-model");
  sel.hidden = coach.source === "off";
  if (coach.source === "off") { coachState = "idle"; renderCoach(); return; }
  if (!bridge) {
    coachState = "unavailable";
    sel.innerHTML = `<option value="">Only in the app</option>`;
    renderCoach();
    return;
  }
  if (coach.source === "api") {
    apiInfo = await bridge.apiProviders();
    const p = apiInfo.providers.find(x => x.id === coach.api.provider);
    if (!apiInfo.keys[coach.api.provider] && !p?.keyOptional) {
      coachState = "nokey";
      sel.innerHTML = `<option value="">Add an API key in Settings</option>`;
      renderCoach();
      return;
    }
    sel.innerHTML = `<option value="">Loading models…</option>`;
    const r = await bridge.apiModels(coach.api.provider, coach.api.baseUrl);
    if (!r.ok) {
      coachState = "error"; coachError = r.error;
      sel.innerHTML = coach.api.model ? `<option value="${escHtml(coach.api.model)}">${escHtml(coach.api.model)}</option>` : `<option value="">No models</option>`;
    } else {
      if (!r.models.includes(coach.api.model)) { coach.api.model = r.suggested; saveCoach(); }
      sel.innerHTML = r.models.map(m => `<option value="${escHtml(m)}"${m === coach.api.model ? " selected" : ""}>${escHtml(m)}</option>`).join("")
        || `<option value="">No chat models found</option>`;
      coachState = r.models.length ? "idle" : "error";
      if (!r.models.length) coachError = `${providerName()} didn't list any chat models for this key.`;
      else scheduleCoach(true);
    }
    renderCoach();
    return;
  }
  const r = await bridge.coachModels();
  if (!r.ok) {
    coachState = "error"; coachError = r.error;
    sel.innerHTML = `<option value="">Ollama not found</option>`;
  } else if (!r.models.length) {
    coachState = "nomodel";
    sel.innerHTML = `<option value="">No models yet</option>`;
  } else {
    if (!r.models.some(m => m.name === coach.model)) { coach.model = defaultModel(r.models); saveCoach(); }
    sel.innerHTML = r.models.map(m =>
      `<option value="${escHtml(m.name)}"${m.name === coach.model ? " selected" : ""}>${escHtml(m.name)}${m.params ? ` (${escHtml(m.params)})` : ""}</option>`).join("");
    coachState = "idle";
    scheduleCoach(true);
  }
  renderCoach();
}

function scheduleCoach(force = false) {
  if (coach.source === "off" || !coachModel() || !bridge || ["nomodel", "unavailable", "nokey"].includes(coachState)) return;
  if (coachState === "error" && !force) return;
  if (!lastAdvice?.ok || !lastAdvice.candidates.length) return;
  const sig = coachSignature(lastAdvice);
  if (!force) {
    if (sig === coachAskedSig) return;
    if (coach.when === "manual") return;                                          // only the Ask button
    if (coach.when === "round" && lastAdvice.round === coachAskedRound) return;   // once per round
  }
  clearTimeout(coachTimer);
  coachTimer = setTimeout(askCoach, force ? 0 : 900);
}

async function askCoach() {
  const advice = lastAdvice;
  if (!advice?.ok || !advice.candidates.length) return;
  const sig = coachSignature(advice);
  coachAskedSig = sig;
  coachAskedRound = advice.round;
  const seq = ++coachSeq;
  coachState = "thinking";
  renderCoach();
  const messages = buildCoachMessages(advice, { length: coach.length });
  const r = coach.source === "api"
    ? await bridge.coachApiChat({ provider: coach.api.provider, model: coach.api.model, baseUrl: coach.api.baseUrl, messages, schema: coachSchema(advice), length: coach.length })
    : await bridge.coachChat({ model: coach.model, messages, format: coachSchema(advice), length: coach.length });
  if (seq !== coachSeq) return;   // a newer request has started since
  if (!r.ok) {
    coachState = "error"; coachError = r.error; coachResult = null;
  } else {
    coachState = "done";
    coachResult = { ...parseCoachReply(r.content, advice), ms: r.ms, sig };
  }
  renderAdvice();   // re-draw so the coach's pick is highlighted
}

function renderCoach() {
  const box = $("coach"), status = $("coach-status");
  $("in-coach-source").value = coach.source;
  $("btn-coach-ask").hidden = coach.source === "off";
  const fresh = coachResult && lastAdvice?.ok && coachResult.sig === coachSignature(lastAdvice);
  const who = coach.source === "api" ? `${coachModel()} (${providerName()})` : coachModel();
  let html = "", note = "";
  if (coach.source === "off" || coachState === "unavailable") {
    note = coachState === "unavailable" && coach.source !== "off" ? "The coach works in the overlay app, not in a browser." : "Coach is off.";
  } else if (coachState === "nokey") {
    html = `<div class="coach-msg">No API key for ${escHtml(providerName())} yet. Open Settings (⚙) → Coach to add one.</div>`;
    note = "Add a key in Settings.";
  } else if (coachState === "nomodel") {
    html = `<div class="coach-msg">No AI model yet. In Terminal, run <code>ollama pull llama3.2:3b</code>, then press Ask.</div>`;
    note = "Download a model with ollama pull.";
  } else if (coachState === "error") {
    html = `<div class="coach-msg error">Coach: ${escHtml(coachError)}</div>`;
    note = "Press Ask to try again.";
  } else if (coachState === "thinking") {
    html = fresh && !coachResult.fallback
      ? `<div class="coach-msg stale"><b>Coach:</b> ${escHtml(coachResult.reason)}</div><div class="coach-thinking">Thinking…</div>`
      : `<div class="coach-thinking">Coach is thinking…</div>`;
    note = `Asking ${who}…`;
  } else if (coachState === "done" && fresh) {
    html = coachResult.fallback
      ? `<div class="coach-msg">Coach couldn't give a usable answer, so A (the engine's pick) stands.</div>`
      : `<div class="coach-msg"><b>Coach picks ${coachResult.pick}:</b> ${escHtml(coachResult.reason)}</div>`;
    note = coachResult.fallback ? coachResult.note : `${who} answered in ${(coachResult.ms / 1000).toFixed(1)}s.`;
  } else if (coach.when === "manual") {
    note = "Press Ask when you want the coach's pick.";
  }
  box.innerHTML = html;
  status.textContent = note;
}

// Forget the last answer and ask again (after the source, model or provider changes)
function restartCoach() {
  clearTimeout(coachTimer);
  coachSeq++;   // ignore any answer still on its way
  coachResult = null; coachAskedSig = ""; coachAskedRound = null;
  if (coachState === "thinking") coachState = "idle";
  renderAdvice();
  loadModels();
}

function bindCoach() {
  $("in-coach-source").addEventListener("change", e => { coach.source = e.target.value; saveCoach(); restartCoach(); });
  $("in-model").addEventListener("change", e => {
    if (coach.source === "api") coach.api.model = e.target.value; else coach.model = e.target.value;
    saveCoach();
    coachResult = null; coachAskedSig = "";
    scheduleCoach(true);
  });
  $("btn-coach-ask").addEventListener("click", () => {
    if (["error", "nomodel", "nokey"].includes(coachState) || !coachModel()) loadModels();
    else scheduleCoach(true);
  });
}

// Clicking a move (edit mode) records it as bought: the tower is added or upgraded
// and its cost comes off your cash, so the next advice is up to date.
let lastAdvice = null;
function applyMove(c) {
  const u = getUnit(c.unitId);
  if (!u) return;
  if (c.kind === "upgrade") {
    const t = gs.towers[c.towerIndex];
    if (!t || t.id !== c.unitId) return;
    t.path = c.path;
  } else if (u.cat === "hero") {
    gs.towers = gs.towers.filter(t => getUnit(t.id).cat !== "hero");
    gs.towers.push({ id: u.id, path: null, level: 1 });
  } else {
    gs.towers.push({ id: u.id, path: "0-0-0" });   // new towers start un-upgraded
  }
  if (gs.cash != null) {
    gs.cash = Math.max(0, gs.cash - c.cost);
    $("in-cash").value = gs.cash;
  }
  renderTowers();
  changed();
}

// ---------------------------- Edit form ----------------------------
function fillSelect(el, items, selected) {
  el.innerHTML = items.map(i => `<option value="${escHtml(i.id)}"${i.id === selected ? " selected" : ""}>${escHtml(i.name)}</option>`).join("");
}

function renderTowerPicker() {
  const map = currentMap(), mode = currentMode();
  $("in-tower").innerHTML = CATS.map(([cat, label]) => {
    const opts = UNITS.filter(u => u.cat === cat && !checkEligibility(u, map, mode).blocked)
      .map(u => `<option value="${u.id}">${escHtml(u.name)}</option>`).join("");
    return opts ? `<optgroup label="${label}">${opts}</optgroup>` : "";
  }).join("");
}

// A tower's three upgrade paths as dropdowns. Tiers that would break the crosspath rules
// (only one path past tier 2, at most two paths upgraded) are greyed out.
const PATH_NAMES = ["Top path", "Middle path", "Bottom path"];
function pathSelects(t, i) {
  const code = (t.path || "0-0-0").split("-").map(Number);
  return `<span class="t-path">${code.map((v, p) => `<select class="t-tier" data-i="${i}" data-p="${p}" title="${PATH_NAMES[p]}">${
    [0, 1, 2, 3, 4, 5].map(n => {
      const next = code.slice(); next[p] = n;
      const bad = n !== v && crosspathProblem(next);
      return `<option value="${n}"${n === v ? " selected" : ""}${bad ? " disabled" : ""}>${n}</option>`;
    }).join("")}</select>`).join("")}</span>`;
}
function renderTowers() {
  $("tower-list").innerHTML = gs.towers.map((t, i) => {
    const u = getUnit(t.id);
    const field = u.cat === "hero"
      ? `<select class="t-level" data-i="${i}" title="Hero level">${Array.from({ length: 20 }, (_, n) => n + 1)
          .map(n => `<option value="${n}"${n === (t.level || 1) ? " selected" : ""}>Lv ${n}</option>`).join("")}</select>`
      : pathSelects(t, i);
    return `<li><span class="t-name">${escHtml(u.name)}</span>${field}<button class="btn icon t-remove" data-i="${i}" title="Remove">✕</button></li>`;
  }).join("") || `<li class="empty">No monkeys yet. Add the ones you've placed.</li>`;
}

// Bloons are only entered by hand when the round table can't say what's coming
// (Apopalypse, or freeplay after round 140)
const tableCoversRound = () => !!roundInfo(currentMode(), gs.round ?? startRound(currentMode()));
function renderChips() {
  $("bloon-section").hidden = tableCoversRound();
  $("bloon-chips").innerHTML = BLOON_CHIPS.map(c => `<button class="chip${chipBloon(c) ? " on" : ""}" data-bloon="${c.key}">${c.label}</button>`).join("");
  for (const k of PREF_KEYS) $(`pref-${k}`).value = gs.settings.prefs?.[k] ? "1" : "";
}

function renderEditor() {
  // Maps grouped by difficulty, in the game's own order
  $("in-map").innerHTML = ["Beginner", "Intermediate", "Advanced", "Expert"].map(d =>
    `<optgroup label="${d}">${MAPS.filter(m => m.diff === d).map(m =>
      `<option value="${escHtml(m.id)}"${m.id === gs.mapId ? " selected" : ""}>${escHtml(m.name)}</option>`).join("")}</optgroup>`).join("");
  fillSelect($("in-mode"), MODES, gs.modeId);
  fillSelect($("in-strategy"), [{ id: "", name: "Engine's pick" }, ...ARCHETYPES], gs.settings.archetype || "");
  const boss = gs.settings.boss;
  $("in-boss").innerHTML = `<option value="">None</option>` + [["Normal", ""], ["Elite", ":elite"]].map(([label, suffix]) =>
    `<optgroup label="${label}">${BOSSES.map(b => `<option value="${b.id}${suffix}">${escHtml(b.name)}${suffix ? " (Elite)" : ""}</option>`).join("")}</optgroup>`).join("");
  $("in-boss").value = boss ? boss.id + (boss.elite ? ":elite" : "") : "";
  $("in-round").value = gs.round ?? "";
  $("in-cash").value = gs.cash ?? "";
  $("in-lives").value = gs.lives ?? "";
  renderTowerPicker();
  renderTowers();
  renderChips();
}

const numOrNull = (v) => (v === "" || !Number.isFinite(Number(v)) || Number(v) < 0) ? null : Math.round(Number(v));

function bindEditor() {
  $("in-map").addEventListener("change", e => { gs.mapId = e.target.value; renderTowerPicker(); changed(); });
  $("in-mode").addEventListener("change", e => {
    gs.modeId = e.target.value;
    const mode = currentMode();
    if (gs.round == null || gs.round < startRound(mode) || gs.round > mode.endRound) {
      gs.round = startRound(mode);
      gs.cash = startCash(mode);
      $("in-round").value = gs.round;
      $("in-cash").value = gs.cash;
    }
    renderTowerPicker();
    renderChips();
    changed();
  });
  $("in-strategy").addEventListener("change", e => {
    gs.settings = { ...gs.settings, archetype: e.target.value || null };
    changed();
  });
  $("in-boss").addEventListener("change", e => {
    const [id, elite] = e.target.value.split(":");
    gs.settings = { ...gs.settings, boss: id ? { id, elite: elite === "elite" } : null };
    renderChips();
    changed();
  });
  $("in-round").addEventListener("input", e => { gs.round = numOrNull(e.target.value); renderChips(); changed(); });
  $("in-cash").addEventListener("input", e => { gs.cash = numOrNull(e.target.value); changed(); });
  $("in-lives").addEventListener("input", e => { gs.lives = numOrNull(e.target.value); changed(); });

  $("btn-add").addEventListener("click", () => {
    const u = getUnit($("in-tower").value);
    if (!u) return;
    if (u.cat === "hero") gs.towers = gs.towers.filter(t => getUnit(t.id).cat !== "hero");   // one hero at a time
    gs.towers.push(u.cat === "hero" ? { id: u.id, path: null, level: 1 } : { id: u.id, path: "0-0-0" });
    renderTowers();
    changed();
  });

  // Tower rows are re-drawn, so listen on the list itself
  $("tower-list").addEventListener("click", e => {
    const btn = e.target.closest(".t-remove");
    if (!btn) return;
    gs.towers.splice(Number(btn.dataset.i), 1);
    renderTowers();
    changed();
  });
  $("tower-list").addEventListener("change", e => {
    const i = Number(e.target.dataset.i);
    const t = gs.towers[i];
    if (!t) return;
    if (e.target.classList.contains("t-level")) {
      t.level = Math.min(20, Math.max(1, Number(e.target.value) || 1));
    } else if (e.target.classList.contains("t-tier")) {
      const code = (t.path || "0-0-0").split("-").map(Number);
      code[Number(e.target.dataset.p)] = Number(e.target.value);
      if (crosspathProblem(code)) { renderTowers(); return; }   // greyed-out tiers can't be picked, but just in case
      t.path = code.join("-");
      renderTowers();   // re-grey the tiers that are now out of reach
    } else return;
    changed();
  });

  $("bloon-chips").addEventListener("click", e => {
    const chip = BLOON_CHIPS.find(c => c.key === e.target.dataset.bloon);
    if (!chip) return;
    if (chipBloon(chip)) gs.bloons = gs.bloons.filter(b => b.chip !== chip.key);
    else gs.bloons.push({ ...chip.bloon, chip: chip.key });
    renderChips();
    changed();
  });
  for (const k of PREF_KEYS) $(`pref-${k}`).addEventListener("change", e => {
    gs.settings = { ...gs.settings, prefs: { ...gs.settings.prefs, [k]: e.target.value === "1" } };
    changed();
  });
}

// ---------------------------- Modes and hotkeys ----------------------------
const bridge = window.overlay;   // missing when the page is opened in a normal browser for testing

let editHint = "";
function showMode(mode) {
  document.body.dataset.mode = mode;
  $("mode-pill").textContent = mode === "play" ? `Play${editHint ? ` · ${editHint} to edit` : ""}` : "Edit";
}

function stepRound(step) {
  const mode = currentMode();
  const base = gs.round ?? startRound(mode);
  gs.round = Math.min(mode.endRound, Math.max(startRound(mode), base + step));
  $("in-round").value = gs.round;
  renderChips();
  changed();
  const el = $("stat-round");
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

// "CommandOrControl+Shift+Up" → "⌘ + Shift + ↑" (Ctrl on Windows and Linux)
const IS_MAC = navigator.platform.includes("Mac");
const pretty = (a) => a.split("+").map(k => ({ CommandOrControl: IS_MAC ? "⌘" : "Ctrl", Control: "Ctrl", Alt: IS_MAC ? "⌥" : "Alt",
  Up: "↑", Down: "↓", Left: "←", Right: "→" }[k] || k)).join(" + ");
let hotkeyList = [];
function renderHotkeys(list) {
  hotkeyList = list;
  renderKeySettings();
  const edit = list.find(h => h.id === "mode" && h.ok);
  editHint = edit ? pretty(edit.accel).replace(/ /g, "") : "";
  showMode(document.body.dataset.mode);
  $("hotkeys").innerHTML = list.map(h =>
    `<span class="hk${h.ok ? "" : " taken"}" title="${h.ok ? "" : "Another app is using this hotkey"}"><kbd>${pretty(h.accel)}</kbd> ${escHtml(h.label)}</span>`).join("");
}

$("moves").addEventListener("click", e => {
  if (document.body.dataset.mode !== "edit") return;
  const id = e.target.closest(".move")?.dataset.move;
  const c = lastAdvice?.candidates?.find(x => x.id === id);
  if (c) applyMove(c);
});

$("btn-mode").addEventListener("click", () => bridge ? bridge.setMode("play") : showMode("play"));
$("btn-quit").addEventListener("click", () => bridge ? bridge.quit() : window.close());

if (bridge) {
  bridge.onMode(showMode);
  bridge.onRoundStep(stepRound);
  bridge.onHotkeys(renderHotkeys);
  bridge.ready();
} else {
  // Browser preview: no global hotkeys, so press Escape to get back to edit mode
  document.addEventListener("keydown", e => { if (e.key === "Escape") showMode("edit"); });
}

// ---------------------------- Reading the HUD ----------------------------
// Captures the BTD6 window as a video stream and, twice a second, reads cash, lives and
// round from its HUD. A new value only counts once it's been read the same way twice in a row
// (three times for a round that isn't the next one), so one bad frame can't change the advice.
const HUD_KEY = "btd6-overlay-hud";
const HUD_FIELDS = { cash: "in-cash", lives: "in-lives", round: "in-round" };
const hud = (() => { try { return { enabled: false, ...JSON.parse(localStorage.getItem(HUD_KEY) || "{}") }; } catch { return { enabled: false }; } })();
let hStream = null, hVideo = null, hSource = null, hStarting = null, hTimer = null, hBusy = false;
let hInfo = "", hLast = null, hMisses = 0, hPermission = null;
const hPending = {};   // field -> { value, count }
const hCanvas = document.createElement("canvas");

const saveHud = () => { try { localStorage.setItem(HUD_KEY, JSON.stringify(hud)); } catch { /* not critical */ } };
// Screen capture can stall (for example while macOS shows a permission prompt), so every
// step gives up after a few seconds and the next tick tries again
const withTimeout = (promise, ms, what) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error(`${what} didn't respond`)), ms))
]);

async function ensureStream() {
  if (hStream?.active && hVideo) return true;
  if (hStarting) return hStarting;
  hStarting = (async () => {
    let src;
    try { src = await withTimeout(bridge.hudSource(), 8000, "Finding the game window"); }
    catch (e) { hInfo = `${e.message}. Trying again…`; return false; }
    hPermission = src.permission || hPermission;
    if (!src.ok) { hInfo = src.error; return false; }
    try {
      hStream = await withTimeout(navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: src.id, maxWidth: 3840, maxHeight: 2400, maxFrameRate: 5 } }
      }), 8000, "Screen capture");
    } catch (e) {
      hInfo = /respond/.test(e.message) ? `${e.message}. Trying again…` : `Couldn't capture the screen (${e.name}). Check Screen Recording permission.`;
      return false;
    }
    hSource = src;
    hVideo = document.createElement("video");
    hVideo.muted = true;
    hVideo.srcObject = hStream;
    try { await withTimeout(hVideo.play(), 5000, "The capture"); }
    catch (e) { stopStream(); hInfo = `${e.message}. Trying again…`; return false; }
    hStream.getVideoTracks()[0].addEventListener("ended", () => {
      stopStream();
      hInfo = "Capture stopped (was the game closed?). Trying again…";
      renderHud();
    });
    hInfo = "";
    return true;
  })();
  try { return await hStarting; } finally { hStarting = null; }
}

function stopStream() {
  hStream?.getTracks().forEach(t => t.stop());
  hStream = hVideo = hSource = null;
}

// One HUD region of the current frame, at full resolution
function grabRegion(region) {
  const W = hVideo.videoWidth, H = hVideo.videoHeight;
  const r = hudRegionRect(region, W, H);
  hCanvas.width = r.w;
  hCanvas.height = r.h;
  const ctx = hCanvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(hVideo, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return ctx.getImageData(0, 0, r.w, r.h);
}

// Decides whether a reading is trustworthy enough to replace the current value
function confirmReading(field, value) {
  if (value == null) { delete hPending[field]; return null; }
  const p = hPending[field];
  hPending[field] = p && p.value === value ? { value, count: p.count + 1 } : { value, count: 1 };
  let need = ui.confirm;   // Settings → "Before a new number counts"
  if (field === "round") {
    const mode = currentMode();
    if (value < startRound(mode) || value > mode.endRound) return null;   // not a round of this mode
    if (gs.round != null && value !== gs.round + 1) need = ui.confirm + 1; // anything but the next round needs more proof
  }
  return hPending[field].count >= need ? value : null;
}

async function hudTick() {
  if (!hud.enabled || hBusy || !bridge) return;
  hBusy = true;
  try {
    if (!(await ensureStream())) return;
    const W = hVideo.videoWidth, H = hVideo.videoHeight;
    if (!W || !H) return;
    const started = performance.now();
    const read = { ...hudReadLivesCash(grabRegion(HUD_REGIONS.livesCash), H), round: hudReadRound(grabRegion(HUD_REGIONS.round), H) };
    hLast = { ...read, ms: Math.round(performance.now() - started) };
    hMisses = read.cash == null && read.lives == null && read.round == null ? hMisses + 1 : 0;

    let any = false, roundChanged = false;
    for (const [field, inputId] of Object.entries(HUD_FIELDS)) {
      const input = $(inputId);
      if (document.activeElement === input) continue;   // you're typing in this box: leave it alone
      const value = confirmReading(field, read[field]);
      if (value == null || value === gs[field]) continue;
      gs[field] = value;
      input.value = value;
      any = true;
      if (field === "round") roundChanged = true;
    }
    if (roundChanged) renderChips();
    if (any) changed("ocr");
  } catch (e) {
    hInfo = e.message;
  } finally {
    hBusy = false;
    renderHud();
  }
}

function syncHud() {
  clearInterval(hTimer);
  hTimer = null;
  if (hud.enabled && bridge) hTimer = setInterval(hudTick, ui.interval);   // Settings → update speed
  else stopStream();
  renderHud();
}

function renderHud() {
  $("in-hud").value = hud.enabled ? "on" : "off";
  $("btn-privacy").hidden = !(bridge && navigator.platform.includes("Mac"));
  let msg;
  if (!bridge) msg = "Reading the screen works in the overlay app, not in a browser.";
  else if (!hud.enabled) msg = "Type cash, lives and round below, or pick \"Read from the screen\" to read them from the game.";
  else if (hPermission === "denied" || hPermission === "restricted") msg = "Allow Screen Recording for Electron (press Permission), then restart the overlay.";
  else if (hInfo) msg = hInfo;
  else if (!hLast) msg = "Starting…";
  else if (hMisses >= 4) msg = "Can't see the HUD right now (a menu may be open). Keeping the last numbers.";
  else {
    const where = hSource?.isGame ? "the BTD6 window" : "the whole screen (BTD6 window not found)";
    const bits = [hLast.lives != null && `lives ${hLast.lives}`, hLast.cash != null && money(hLast.cash), hLast.round != null && `round ${hLast.round}`].filter(Boolean);
    msg = `Reading ${where}: ${bits.join(" · ") || "nothing yet"} (${hLast.ms} ms)`;
  }
  $("hud-status").textContent = msg;
}

function bindHud() {
  $("in-hud").addEventListener("change", e => {
    hud.enabled = e.target.value === "on";
    hInfo = ""; hLast = null; hMisses = 0;
    Object.keys(hPending).forEach(k => delete hPending[k]);
    saveHud();
    syncHud();
  });
  $("btn-privacy").addEventListener("click", () => bridge?.openPrivacySettings());
}

async function initHud() {
  if (ui.hudStart === "off" && hud.enabled) { hud.enabled = false; saveHud(); }   // Settings → When the overlay opens
  if (bridge) hPermission = await bridge.screenPermission();
  syncHud();
}

// ---------------------------- Settings ----------------------------
// Reading speed and look are saved here; keybinds are saved by the main process, which
// registers them.
const UI_KEY = "btd6-overlay-settings";
const UI_DEFAULTS = {
  interval: 500, confirm: 2, hudStart: "last",                       // reading the screen
  opacity: 88, accent: "gold", zoom: 1, width: 380,                  // look
  playRounds: 1, playWhy: false, playSpot: true, playStats: true, hotbar: true,
  moves: 3, playMoves: 0                                             // advice
};
const ACCENTS = {
  gold: { name: "Gold", color: "#ffd23f" },
  ice: { name: "Ice", color: "#8fd3ff" },
  ember: { name: "Ember", color: "#ff8a5b" },
  mint: { name: "Mint", color: "#7be0a6" },
  violet: { name: "Violet", color: "#c3a6ff" },
  mono: { name: "Mono", color: "#e8e8e8" }
};
let ui = (() => { try { return { ...UI_DEFAULTS, ...JSON.parse(localStorage.getItem(UI_KEY) || "{}") }; } catch { return { ...UI_DEFAULTS }; } })();
const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* not critical */ } };

function applyUi() {
  const root = document.documentElement.style;
  root.setProperty("--bg-alpha", String(ui.opacity / 100));
  root.setProperty("--gold", (ACCENTS[ui.accent] || ACCENTS.gold).color);
  root.setProperty("--zoom", String(ui.zoom));
  document.body.dataset.playRounds = String(ui.playRounds);
  document.body.dataset.playWhy = ui.playWhy ? "1" : "0";
  document.body.dataset.playSpot = ui.playSpot ? "1" : "0";
  document.body.dataset.playStats = ui.playStats ? "1" : "0";
  document.body.dataset.hotbar = ui.hotbar ? "1" : "0";
  document.body.dataset.playMoves = String(ui.playMoves);
}

function renderSettings() {
  $("set-interval").value = String(ui.interval);
  $("set-confirm").value = String(ui.confirm);
  $("set-opacity").value = String(ui.opacity);
  $("set-opacity-val").textContent = `${ui.opacity}%`;
  $("set-hud-start").value = ui.hudStart;
  $("set-accent").innerHTML = Object.entries(ACCENTS).map(([id, a]) => `<option value="${id}">${a.name}</option>`).join("");
  $("set-accent").value = ui.accent;
  $("set-width").value = String(ui.width);
  $("set-size").value = String(ui.zoom);
  $("set-rounds").value = String(ui.playRounds);
  $("set-why").checked = !!ui.playWhy;
  $("set-spot").checked = !!ui.playSpot;
  $("set-stats").checked = !!ui.playStats;
  $("set-hotbar").checked = !!ui.hotbar;
  $("set-moves").value = String(ui.moves);
  $("set-play-moves").value = String(ui.playMoves);
  $("set-coach-when").value = coach.when;
  $("set-coach-length").value = coach.length;
  renderKeySettings();
  renderApiSettings();
}

// ---- Coach: online API ----
let apiMsg = "";
async function renderApiSettings() {
  const box = $("api-settings");
  if (!bridge) { box.hidden = true; return; }
  box.hidden = false;
  apiInfo = await bridge.apiProviders();
  const sel = $("set-api-provider");
  sel.innerHTML = apiInfo.providers.map(p => `<option value="${p.id}">${escHtml(p.name)}${apiInfo.keys[p.id] ? " ✓" : ""}</option>`).join("");
  sel.value = coach.api.provider;
  const p = apiInfo.providers.find(x => x.id === coach.api.provider);
  $("set-api-base-row").hidden = !p?.custom;
  $("set-api-base").value = coach.api.baseUrl || "";
  const has = !!apiInfo.keys[coach.api.provider];
  $("set-api-key").value = "";
  $("set-api-key").placeholder = has ? "Key saved (paste a new one to replace it)" : p?.keyOptional ? "Key (if your server needs one)" : "Paste your key";
  $("set-api-remove").disabled = !has;
  $("set-api-msg").textContent = apiMsg || (!apiInfo.canEncrypt ? "This computer can't encrypt keys, so the API can't be used." : has
    ? `Key saved for ${p.name}.${coach.source === "api" ? "" : " Pick \"Online API\" in the coach dropdown to use it."}` : "");
}

// ---- Keybinds ----
let recording = null;   // id of the hotkey being recorded
let keyMsg = "";
const KEY_NAMES = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Space: "Space", Enter: "Enter", Tab: "Tab",
  Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  Backslash: "\\", Backquote: "`", Backspace: "Backspace", Delete: "Delete", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown" };

// A key press as an Electron shortcut ("CommandOrControl+Shift+E"), or null for modifiers alone
function accelFromEvent(e) {
  let key = null;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  else if (/^F\d{1,2}$/.test(e.code)) key = e.code;
  else if (/^Numpad\d$/.test(e.code)) key = "num" + e.code.slice(6);
  else key = KEY_NAMES[e.code] || null;
  if (!key) return null;
  const mods = [];
  if (IS_MAC ? e.metaKey : e.ctrlKey) mods.push("CommandOrControl");
  if (IS_MAC && e.ctrlKey) mods.push("Control");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  return { accel: [...mods, key].join("+"), safe: mods.some(m => m !== "Shift") };
}

function renderKeySettings() {
  const list = $("set-keys");
  if (!list) return;
  if (!bridge) { list.innerHTML = `<li class="hint">Keybinds can be changed in the overlay app.</li>`; return; }
  list.innerHTML = hotkeyList.map(h => `<li>
      <span>${escHtml(h.label)}${h.ok ? "" : ` <span class="taken" title="Another app is using this shortcut">(not working)</span>`}</span>
      <button class="btn key-btn${recording === h.id ? " recording" : ""}" data-key="${h.id}">${recording === h.id ? "Press keys…" : escHtml(pretty(h.accel))}</button>
      <button class="btn icon" data-key-reset="${h.id}" title="Back to the default"${h.isDefault ? " disabled" : ""}>↺</button>
    </li>`).join("");
  $("set-keys-msg").textContent = keyMsg;
}

function stopRecording(msg = "") {
  if (recording) bridge.resumeHotkeys();
  recording = null;
  keyMsg = msg;
  renderKeySettings();
}

async function saveHotkey(id, accel) {
  const r = await bridge.setHotkey(id, accel);
  recording = null;
  keyMsg = r.ok ? "Saved." : r.error;
  renderHotkeys(r.list);
}

function bindSettings() {
  $("btn-settings").addEventListener("click", () => {
    const open = document.body.dataset.view === "settings";
    if (open) stopRecording();
    document.body.dataset.view = open ? "" : "settings";
    if (!open) renderSettings();
  });
  $("btn-settings-done").addEventListener("click", () => { stopRecording(); document.body.dataset.view = ""; });

  $("set-interval").addEventListener("change", e => { ui.interval = Number(e.target.value); saveUi(); syncHud(); });
  $("set-confirm").addEventListener("change", e => { ui.confirm = Number(e.target.value); saveUi(); });
  $("set-opacity").addEventListener("input", e => { ui.opacity = Number(e.target.value); $("set-opacity-val").textContent = `${ui.opacity}%`; saveUi(); applyUi(); });
  $("set-accent").addEventListener("change", e => { ui.accent = e.target.value; saveUi(); applyUi(); });
  $("set-hud-start").addEventListener("change", e => { ui.hudStart = e.target.value; saveUi(); });
  $("set-width").addEventListener("change", e => { ui.width = Number(e.target.value); saveUi(); bridge?.setWidth(ui.width); });
  $("set-stats").addEventListener("change", e => { ui.playStats = e.target.checked; saveUi(); applyUi(); });
  $("set-hotbar").addEventListener("change", e => { ui.hotbar = e.target.checked; saveUi(); applyUi(); });
  $("set-moves").addEventListener("change", e => { ui.moves = Number(e.target.value); saveUi(); renderAdvice(); });
  $("set-play-moves").addEventListener("change", e => { ui.playMoves = Number(e.target.value); saveUi(); applyUi(); });
  $("set-coach-when").addEventListener("change", e => { coach.when = e.target.value; saveCoach(); renderCoach(); scheduleCoach(); });
  $("set-coach-length").addEventListener("change", e => { coach.length = e.target.value; saveCoach(); coachAskedSig = ""; scheduleCoach(); });
  $("set-api-provider").addEventListener("change", e => {
    coach.api = { ...coach.api, provider: e.target.value, model: "" };
    saveCoach(); apiMsg = "";
    renderApiSettings();
    if (coach.source === "api") restartCoach();
  });
  $("set-api-base").addEventListener("change", e => {
    coach.api.baseUrl = e.target.value.trim(); saveCoach();
    if (coach.source === "api") restartCoach();
  });
  $("set-api-save").addEventListener("click", async () => {
    const key = $("set-api-key").value.trim();
    if (!key) { apiMsg = "Paste a key first."; renderApiSettings(); return; }
    const r = await bridge.apiKeySet(coach.api.provider, key);
    apiMsg = r.ok ? "Key saved. Checking it…" : r.error;
    await renderApiSettings();
    if (!r.ok) return;
    const m = await bridge.apiModels(coach.api.provider, coach.api.baseUrl);
    apiMsg = m.ok ? `Key works: ${m.models.length} model${m.models.length === 1 ? "" : "s"} available.` : `Key saved, but: ${m.error}`;
    if (m.ok && coach.source !== "api") { coach.source = "api"; saveCoach(); }   // saving a key means you want to use it
    renderApiSettings();
    restartCoach();
  });
  $("set-api-remove").addEventListener("click", async () => {
    await bridge.apiKeySet(coach.api.provider, "");
    apiMsg = "Key removed.";
    renderApiSettings();
    if (coach.source === "api") restartCoach();
  });
  $("set-reset-all").addEventListener("click", () => {
    ui = { ...UI_DEFAULTS };
    saveUi(); applyUi();
    bridge?.setWidth(ui.width);
    Object.assign(coach, { when: COACH_DEFAULTS.when, length: COACH_DEFAULTS.length });
    saveCoach();
    syncHud();
    renderSettings();
    renderAdvice();
    $("set-reset-msg").textContent = "Back to the defaults. Keybinds and API keys are kept.";
  });
  $("set-size").addEventListener("change", e => { ui.zoom = Number(e.target.value); saveUi(); applyUi(); });
  $("set-rounds").addEventListener("change", e => { ui.playRounds = Number(e.target.value); saveUi(); applyUi(); });
  $("set-why").addEventListener("change", e => { ui.playWhy = e.target.checked; saveUi(); applyUi(); });
  $("set-spot").addEventListener("change", e => { ui.playSpot = e.target.checked; saveUi(); applyUi(); });

  $("set-keys").addEventListener("click", e => {
    const reset = e.target.closest("[data-key-reset]")?.dataset.keyReset;
    if (reset) { saveHotkey(reset, null); return; }
    const id = e.target.closest("[data-key]")?.dataset.key;
    if (!id || !bridge) return;
    if (recording === id) { stopRecording(); return; }
    if (recording) bridge.resumeHotkeys();
    recording = id;
    keyMsg = "";
    bridge.pauseHotkeys();   // so pressing the old shortcut doesn't trigger it
    renderKeySettings();
  });
  // Capture keys while recording, before anything else on the page sees them
  window.addEventListener("keydown", e => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") { stopRecording(); return; }
    const k = accelFromEvent(e);
    if (!k) return;   // just a modifier so far
    if (!k.safe) { keyMsg = `${pretty(k.accel)} needs ${IS_MAC ? "⌘, Ctrl or ⌥" : "Ctrl or Alt"} too, so it doesn't steal the game's keys.`; renderKeySettings(); return; }
    saveHotkey(recording, k.accel);
  }, true);
  $("set-keys-reset").addEventListener("click", async () => {
    if (!bridge) return;
    if (recording) stopRecording();
    const r = await bridge.resetHotkeys();
    keyMsg = "Keybinds back to the defaults.";
    renderHotkeys(r.list);
  });
}

// ---------------------------- Reset ----------------------------
// Removes all your monkeys for a new game. The first click asks, a second click within
// 3 seconds does it.
let resetTimer = null;
function bindReset() {
  const btn = $("btn-reset");
  btn.addEventListener("click", () => {
    if (!gs.towers.length) return;
    if (!btn.classList.contains("confirm")) {
      btn.classList.add("confirm");
      btn.textContent = "Sure?";
      resetTimer = setTimeout(() => { btn.classList.remove("confirm"); btn.textContent = "Reset"; }, 3000);
      return;
    }
    clearTimeout(resetTimer);
    btn.classList.remove("confirm");
    btn.textContent = "Reset";
    gs.towers = [];
    gs.bloons = [];
    renderTowers();
    renderChips();
    changed();
  });
}

applyUi();
renderEditor();
bindEditor();
bindCoach();
bindHud();
bindSettings();
bindReset();
renderAdvice();
loadModels();
initHud();
