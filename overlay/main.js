// BTD6 Overlay: Electron main process.
// Opens a small transparent window that stays on top of the game, and handles the
// global hotkeys (they work even while the game has focus).
//
// Two modes:
//   edit  the window takes mouse and keyboard input, so you can enter the game state
//   play  clicks pass straight through to the game; the overlay only shows advice
//
// macOS: a fullscreen game gets its own Space. Ordinary apps can't show windows there, so
// the overlay runs as an "accessory" app (no Dock icon, a BTD6 item in the menu bar instead)
// with its window set to appear on every Space, including fullscreen ones.

const { app, BrowserWindow, globalShortcut, ipcMain, screen, desktopCapturer, systemPreferences, shell, Tray, Menu, nativeImage, safeStorage } = require("electron");
const isMac = process.platform === "darwin";
const path = require("path");
const fs = require("fs");

// Global hotkeys. Defaults here; changes made in Settings are saved to hotkeys.json in the
// app's data folder and replace them.
const HOTKEYS = [
  { id: "toggle", accel: "CommandOrControl+Shift+O", label: "Show / hide (on the screen you're using)", action: () => toggleVisible() },
  { id: "mode", accel: "CommandOrControl+Shift+E", label: "Switch edit / play mode", action: () => setMode(mode === "edit" ? "play" : "edit") },
  { id: "next", accel: "CommandOrControl+Shift+Up", label: "Next round", action: () => send("round-step", 1) },
  { id: "prev", accel: "CommandOrControl+Shift+Down", label: "Previous round", action: () => send("round-step", -1) }
];

let win = null;
let mode = "edit";   // start in edit mode so the first run can be set up
let hotkeyStatus = [];

// ---------------------------- Window position ----------------------------
// Saved between runs in the app's own data folder
const boundsFile = () => path.join(app.getPath("userData"), "window-bounds.json");
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), "utf8"));
    // Only reuse the saved spot if it is still on a connected screen
    const onScreen = screen.getAllDisplays().some(d =>
      b.x >= d.bounds.x && b.y >= d.bounds.y && b.x < d.bounds.x + d.bounds.width && b.y < d.bounds.y + d.bounds.height);
    return onScreen ? b : null;
  } catch { return null; }
}
let saveTimer;
function saveBounds() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(boundsFile(), JSON.stringify(win.getBounds())); } catch { /* not critical */ }
  }, 400);
}

// ---------------------------- Window ----------------------------
function createWindow() {
  const work = screen.getPrimaryDisplay().workArea;
  const width = 380, height = 660;
  const saved = loadBounds();

  win = new BrowserWindow({
    width: saved?.width || width,
    height: saved?.height || height,
    x: saved?.x ?? work.x + work.width - width - 16,
    y: saved?.y ?? work.y + 16,
    minWidth: 300,
    minHeight: 260,
    transparent: true,
    frame: false,
    hasShadow: false,
    alwaysOnTop: true,
    resizable: true,
    fullscreenable: false,
    title: "BTD6 Overlay",
    backgroundColor: "#00000000",
    // macOS: the first click works even while the game is the active app
    // (otherwise it only switches apps, which feels like the click did nothing)
    acceptFirstMouse: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Keep reading the HUD while the overlay is hidden or in the background
      backgroundThrottling: false
    }
  });

  // The overlay only ever shows its own page: block navigation and new windows
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  keepOnTop();

  win.loadFile(path.join(__dirname, "index.html"));
  win.on("move", saveBounds);
  win.on("resize", saveBounds);
  win.on("closed", () => { win = null; });
}

// How high the window floats. Play mode uses "screen-saver" (the highest level) so the
// overlay stays above the game. Edit mode drops to "floating": on macOS, dropdown menus
// open at a lower level than "screen-saver" and would be hidden behind the overlay.
const levelFor = (m) => (m === "play" ? "screen-saver" : "floating");

function send(channel, value) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, value);
}

function setMode(next) {
  mode = next === "play" ? "play" : "edit";
  if (!win) return;
  const play = mode === "play";
  // forward: true keeps hover events coming, so the page can still react to the mouse
  win.setIgnoreMouseEvents(play, { forward: true });
  // In play mode the overlay must never take focus away from the game
  win.setFocusable(!play);
  keepOnTop();
  if (!play) {
    win.show();
    // macOS: bring the overlay's app to the front too, so typing goes into the form
    if (process.platform === "darwin") app.focus({ steal: true });
    win.focus();
  }
  send("mode", mode);
}

// Above everything at the current mode's level, on every Space (macOS: fullscreen ones too).
// Re-applied whenever the window is shown or the mode changes, because macOS can drop it.
function keepOnTop() {
  if (!win) return;
  win.setAlwaysOnTop(true, levelFor(mode));
  // skipTransformProcessType: the app is already an accessory (see app startup), so there's
  // no need for Electron to briefly hide the window to switch it over
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
}

// Shows the overlay on the screen the mouse is on (where you're playing), keeping its spot
// relative to the screen's top-right corner
function summon() {
  if (!win) return;
  const target = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const current = screen.getDisplayMatching(win.getBounds());
  if (target.id !== current.id) {
    const b = win.getBounds(), from = current.workArea, to = target.workArea;
    const right = Math.max(0, from.x + from.width - (b.x + b.width)), top = Math.max(0, b.y - from.y);
    win.setBounds({
      x: Math.max(to.x, to.x + to.width - b.width - right),
      y: Math.min(to.y + top, to.y + to.height - b.height),
      width: b.width, height: Math.min(b.height, to.height)
    });
  }
  win.showInactive();
  keepOnTop();
}

// The hotkey: brings the overlay to your screen, or hides it if it's already there
function toggleVisible() {
  if (!win) return;
  const onMyScreen = screen.getDisplayMatching(win.getBounds()).id === screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
  if (win.isVisible() && onMyScreen) win.hide();
  else summon();
}

// macOS menu bar item (the overlay has no Dock icon there)
let tray = null;
function createTray() {
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("BTD6");
  tray.setToolTip("BTD6 Overlay");
  const menu = () => Menu.buildFromTemplate([
    { label: "Show overlay", accelerator: accelFor(HOTKEYS[0]), click: summon },
    { label: "Edit mode", type: "radio", checked: mode === "edit", click: () => { summon(); setMode("edit"); } },
    { label: "Play mode", type: "radio", checked: mode === "play", click: () => setMode("play") },
    { type: "separator" },
    { label: "Quit BTD6 Overlay", click: () => app.quit() }
  ]);
  tray.on("click", () => tray.popUpContextMenu(menu()));
  tray.on("right-click", () => tray.popUpContextMenu(menu()));
}

const hotkeysFile = () => path.join(app.getPath("userData"), "hotkeys.json");
let hotkeyOverrides = {};
function loadHotkeyOverrides() {
  try { hotkeyOverrides = JSON.parse(fs.readFileSync(hotkeysFile(), "utf8")) || {}; } catch { hotkeyOverrides = {}; }
}
const accelFor = (h) => hotkeyOverrides[h.id] || h.accel;

function registerHotkeys() {
  globalShortcut.unregisterAll();
  hotkeyStatus = HOTKEYS.map(h => {
    const accel = accelFor(h);
    let ok = false;
    try { ok = globalShortcut.register(accel, h.action); } catch { ok = false; }
    if (!ok) console.warn(`Hotkey ${accel} is in use by another app, so it won't work.`);
    return { id: h.id, accel, label: h.label, ok, isDefault: accel === h.accel };
  });
  send("hotkeys", hotkeyStatus);
}

// Settings: change one hotkey (accel null puts the default back). Returns the new list,
// or an error and the old list if the shortcut is taken.
ipcMain.handle("set-hotkey", (_e, { id, accel } = {}) => {
  const h = HOTKEYS.find(k => k.id === id);
  if (!h) return { ok: false, error: "Unknown hotkey.", list: hotkeyStatus };
  const next = accel || h.accel;
  const clash = HOTKEYS.find(k => k.id !== id && accelFor(k) === next);
  if (clash) { registerHotkeys(); return { ok: false, error: `Already used for "${clash.label}".`, list: hotkeyStatus }; }
  const before = { ...hotkeyOverrides };
  if (next === h.accel) delete hotkeyOverrides[id]; else hotkeyOverrides[id] = next;
  registerHotkeys();
  if (!hotkeyStatus.find(k => k.id === id).ok) {
    hotkeyOverrides = before;
    registerHotkeys();
    return { ok: false, error: "That shortcut is taken by macOS or another app. Try another.", list: hotkeyStatus };
  }
  try { fs.writeFileSync(hotkeysFile(), JSON.stringify(hotkeyOverrides)); } catch { /* not critical */ }
  return { ok: true, list: hotkeyStatus };
});
ipcMain.handle("reset-hotkeys", () => {
  hotkeyOverrides = {};
  try { fs.writeFileSync(hotkeysFile(), "{}"); } catch { /* not critical */ }
  registerHotkeys();
  return { ok: true, list: hotkeyStatus };
});
// While a new shortcut is being recorded, the old ones are switched off so pressing them
// doesn't fire their action
ipcMain.on("pause-hotkeys", () => globalShortcut.unregisterAll());
ipcMain.on("resume-hotkeys", () => registerHotkeys());

// ---------------------------- Ollama (AI coach) ----------------------------
// Requests go from here rather than from the page, so the page needs no network access.
// Ollama only listens on this computer.
const OLLAMA_URL = "http://127.0.0.1:11434";

async function ollama(pathname, body, timeoutMs) {
  const res = await fetch(OLLAMA_URL + pathname, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ollama answered ${res.status}`);
  return data;
}

const friendlyError = (e) => {
  if (e.name === "TimeoutError") return "Ollama took too long to answer.";
  if (/fetch failed|ECONNREFUSED/i.test(e.message + (e.cause?.code || ""))) return "Ollama isn't running. Open the Ollama app.";
  return e.message;
};

// Models you've downloaded with "ollama pull"
ipcMain.handle("coach-models", async () => {
  try {
    const data = await ollama("/api/tags", null, 3000);
    return { ok: true, models: (data.models || []).map(m => ({ name: m.name, params: m.details?.parameter_size || "" })) };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
});

const REPLY_TOKENS = { short: 150, normal: 250, detailed: 400 };

ipcMain.handle("coach-chat", async (_e, req) => {
  if (!req || typeof req.model !== "string" || !Array.isArray(req.messages)) return { ok: false, error: "Bad request." };
  const body = {
    model: req.model,
    messages: req.messages,
    format: req.format,          // JSON schema: the reply must match it
    stream: false,
    think: false,                // thinking models answer much faster without it
    keep_alive: "15m",           // keep the model loaded between rounds
    // Short, steady answers. num_ctx keeps the memory for the conversation small: the coach's
    // prompt is only about a thousand tokens, and some models default to a huge context.
    options: { temperature: 0.2, num_predict: REPLY_TOKENS[req.length] || 250, num_ctx: 4096 }
  };
  const started = Date.now();
  try {
    let data;
    try {
      data = await ollama("/api/chat", body, 60000);   // the first answer also loads the model, so allow time
    } catch (e) {
      // Models without a thinking mode reject the "think" option: ask again without it
      if (!/think/i.test(e.message)) throw e;
      delete body.think;
      data = await ollama("/api/chat", body, 60000);
    }
    return { ok: true, content: data.message?.content || "", ms: Date.now() - started };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
});

// ---------------------------- Online API (AI coach, optional) ----------------------------
// Instead of Ollama, the coach can use an online model with your own API key. The key is
// encrypted with the system keychain (Electron's safeStorage) and stays in this process:
// the page can save or remove a key, and ask whether one is saved, but never reads it back.
// Each request costs a little on the provider's bill.
const API_PROVIDERS = {
  anthropic:  { name: "Anthropic (Claude)", base: "https://api.anthropic.com/v1", kind: "anthropic", prefer: [/haiku/i, /sonnet/i] },
  openai:     { name: "OpenAI", base: "https://api.openai.com/v1", kind: "openai", prefer: [/mini/i], only: /^(gpt|o\d|chatgpt)/i },
  gemini:     { name: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai", kind: "openai", prefer: [/flash/i], only: /gemini/i },
  openrouter: { name: "OpenRouter", base: "https://openrouter.ai/api/v1", kind: "openai", prefer: [/haiku/i, /mini/i, /flash/i] },
  groq:       { name: "Groq", base: "https://api.groq.com/openai/v1", kind: "openai", prefer: [/llama/i] },
  custom:     { name: "Other (OpenAI-compatible)", base: null, kind: "openai", prefer: [], keyOptional: true }
};
// Models that can't chat (speech, images, embeddings...) are left out of the list
const NOT_CHAT = /embed|tts|whisper|dall-?e|image|audio|realtime|transcribe|moderation|search|guard|vision-preview|imagen|veo|aqa/i;

const keyFile = () => path.join(app.getPath("userData"), "api-keys.json");
function readKeys() {
  try { return JSON.parse(fs.readFileSync(keyFile(), "utf8")) || {}; } catch { return {}; }
}
function getKey(provider) {
  const enc = readKeys()[provider];
  if (!enc || !safeStorage.isEncryptionAvailable()) return null;
  try { return safeStorage.decryptString(Buffer.from(enc, "base64")); } catch { return null; }
}
function writeKey(provider, key) {
  const keys = readKeys();
  if (key) keys[provider] = safeStorage.encryptString(key).toString("base64");
  else delete keys[provider];
  fs.writeFileSync(keyFile(), JSON.stringify(keys), { mode: 0o600 });
}
const keyStatus = () => Object.fromEntries(Object.keys(API_PROVIDERS).map(id => [id, !!readKeys()[id]]));

// Where to send requests. A custom address must be https, or plain http on this computer
// (for local servers such as LM Studio).
function apiBase(provider, baseUrl) {
  const p = API_PROVIDERS[provider];
  if (!p) throw new Error("Unknown provider.");
  if (p.base) return p.base;
  let u;
  try { u = new URL(String(baseUrl || "")); } catch { throw new Error("Enter the server address, like https://example.com/v1"); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) throw new Error("The address must start with https:// (or http://localhost).");
  return u.toString().replace(/\/+$/, "");
}

async function apiFetch(url, { headers = {}, body, timeoutMs = 30000 } = {}) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error?.message || data.error || data.message || "";
    const err = new Error(typeof msg === "string" && msg ? msg : `The server answered ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function apiError(e, provider) {
  const name = API_PROVIDERS[provider]?.name || "the API";
  if (e.name === "TimeoutError") return `${name} took too long to answer.`;
  if (e.status === 401 || e.status === 403) return `${name} rejected the API key. Check it in Settings → Coach.`;
  if (e.status === 429) return `${name} says too many requests, or the account is out of credit.`;
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(e.message + (e.cause?.code || ""))) return `Couldn't reach ${name}. Check your internet connection.`;
  return e.message;
}

function authHeaders(provider, key) {
  if (API_PROVIDERS[provider].kind === "anthropic") return { "x-api-key": key, "anthropic-version": "2023-06-01" };
  return key ? { Authorization: `Bearer ${key}` } : {};
}
function needKey(provider) {
  const key = getKey(provider);
  if (!key && !API_PROVIDERS[provider].keyOptional) throw Object.assign(new Error("No API key saved yet. Add one in Settings → Coach."), { status: 0 });
  return key;
}

ipcMain.handle("api-providers", () => ({
  providers: Object.entries(API_PROVIDERS).map(([id, p]) => ({ id, name: p.name, custom: !p.base, keyOptional: !!p.keyOptional })),
  keys: keyStatus(),
  canEncrypt: safeStorage.isEncryptionAvailable()
}));

ipcMain.handle("api-key-set", (_e, { provider, key } = {}) => {
  if (!API_PROVIDERS[provider]) return { ok: false, error: "Unknown provider." };
  const clean = typeof key === "string" ? key.trim() : "";
  if (clean && !safeStorage.isEncryptionAvailable()) return { ok: false, error: "This computer can't encrypt the key, so it wasn't saved." };
  if (clean.length > 400 || /\s/.test(clean)) return { ok: false, error: "That doesn't look like an API key." };
  try { writeKey(provider, clean || null); } catch (e) { return { ok: false, error: e.message }; }
  return { ok: true, keys: keyStatus() };
});

// The provider's model list, so you pick from what your key can use
ipcMain.handle("api-models", async (_e, { provider, baseUrl } = {}) => {
  try {
    const p = API_PROVIDERS[provider];
    const base = apiBase(provider, baseUrl);
    const key = needKey(provider);
    const data = await apiFetch(`${base}/models${p.kind === "anthropic" ? "?limit=100" : ""}`, { headers: authHeaders(provider, key), timeoutMs: 10000 });
    let ids = (data.data || data.models || []).map(m => String(m.id || m.name || "").replace(/^models\//, "")).filter(Boolean);
    ids = ids.filter(id => !NOT_CHAT.test(id) && (!p.only || p.only.test(id)));
    ids = [...new Set(ids)].sort();
    let suggested = ids[0] || "";
    for (const re of p.prefer || []) { const hit = ids.find(id => re.test(id)); if (hit) { suggested = hit; break; } }
    return { ok: true, models: ids, suggested };
  } catch (e) {
    return { ok: false, error: apiError(e, provider) };
  }
});

ipcMain.handle("coach-api-chat", async (_e, req) => {
  const provider = req?.provider;
  const p = API_PROVIDERS[provider];
  if (!p || typeof req.model !== "string" || !req.model || !Array.isArray(req.messages)) return { ok: false, error: "Pick a provider and a model first." };
  const started = Date.now();
  const maxTokens = REPLY_TOKENS[req.length] || 250;
  try {
    const base = apiBase(provider, req.baseUrl);
    const key = needKey(provider);
    const headers = authHeaders(provider, key);
    if (p.kind === "anthropic") {
      // A forced tool call makes Claude answer with JSON that matches the schema
      const system = req.messages.filter(m => m.role === "system").map(m => m.content).join("\n");
      const data = await apiFetch(`${base}/messages`, {
        headers,
        body: {
          model: req.model, max_tokens: maxTokens + 200, system,
          messages: req.messages.filter(m => m.role !== "system"),
          tools: [{ name: "coach_pick", description: "Give the chosen move and the reason.", input_schema: req.schema }],
          tool_choice: { type: "tool", name: "coach_pick" }
        }
      });
      const tool = (data.content || []).find(b => b.type === "tool_use");
      const text = tool ? JSON.stringify(tool.input) : (data.content || []).map(b => b.text || "").join("");
      return { ok: true, content: text, ms: Date.now() - started };
    }
    // OpenAI-style chat completions. Not every server accepts a JSON schema, so step down:
    // schema → any JSON → plain text (the prompt still asks for JSON, and the reply is checked)
    const formats = [
      { type: "json_schema", json_schema: { name: "coach_pick", schema: req.schema, strict: provider === "openai" } },
      { type: "json_object" },
      null
    ];
    let lastErr;
    for (const format of formats) {
      const body = { model: req.model, messages: req.messages };
      if (provider === "openai") body.max_completion_tokens = maxTokens + 600;   // newer models count reasoning tokens here
      else { body.max_tokens = maxTokens; body.temperature = 0.2; }
      if (format) body.response_format = format;
      try {
        const data = await apiFetch(`${base}/chat/completions`, { headers, body });
        return { ok: true, content: data.choices?.[0]?.message?.content || "", ms: Date.now() - started };
      } catch (e) {
        lastErr = e;
        if (e.status !== 400 || !/response_format|json|schema|format/i.test(e.message)) throw e;
      }
    }
    throw lastErr;
  } catch (e) {
    return { ok: false, error: apiError(e, provider) };
  }
});

// ---------------------------- Screen capture (for reading the HUD) ----------------------------
// The page captures the game as a video stream and reads cash, lives and round from it
// (hud-reader.js). This finds what to capture: the BTD6 window if it's open, otherwise the
// main screen. Windows and screens are listed separately, each with a time limit, because
// listing windows can stall on some systems.
const screenPermission = () => process.platform === "darwin" ? systemPreferences.getMediaAccessStatus("screen") : "granted";
const listSources = (types) => Promise.race([
  desktopCapturer.getSources({ types, thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false }),
  new Promise(res => setTimeout(() => res([]), 4000))
]).catch(() => []);

let findingSource = null;   // one search at a time
async function findSource() {
  const windows = await listSources(["window"]);
  const game = windows.find(s => /bloons/i.test(s.name));
  let src = game;
  for (let i = 0; i < 3 && !src; i++) {
    if (i) await new Promise(r => setTimeout(r, 400));   // the list is sometimes empty on the first try
    src = (await listSources(["screen"]))[0];
  }
  if (!src) return { ok: false, error: "Nothing to capture. Check Screen Recording permission.", permission: screenPermission() };
  // When reading the whole screen, keep the overlay itself out of the picture
  if (win) win.setContentProtection(!game);
  return { ok: true, id: src.id, name: src.name, isGame: !!game, permission: screenPermission() };
}
ipcMain.handle("hud-source", async () => {
  findingSource = findingSource || findSource().finally(() => { findingSource = null; });
  try { return await findingSource; } catch (e) { return { ok: false, error: e.message, permission: screenPermission() }; }
});
ipcMain.handle("screen-permission", () => screenPermission());
ipcMain.on("open-privacy-settings", () => {
  if (process.platform === "darwin") shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture");
});

// ---------------------------- Messages from the page ----------------------------
ipcMain.on("ready", () => { send("mode", mode); send("hotkeys", hotkeyStatus); });
ipcMain.on("set-mode", (_e, next) => setMode(next));
ipcMain.on("quit", () => app.quit());
// Settings → Panel width (height stays as it is)
ipcMain.on("set-width", (_e, width) => {
  const w = Math.round(Number(width));
  if (!win || !Number.isFinite(w) || w < 300 || w > 800) return;
  const b = win.getBounds();
  win.setBounds({ ...b, width: w });
});

// ---------------------------- App lifecycle ----------------------------
// Only one overlay at a time; starting it again brings the first one back
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => { if (win) { summon(); setMode("edit"); } });

  // Transparent windows on Linux need this on some drivers
  if (process.platform === "linux") app.commandLine.appendSwitch("enable-transparent-visuals");

  app.whenReady().then(() => {
    if (isMac) {
      // Accessory apps can put windows over other apps' fullscreen Spaces
      app.setActivationPolicy("accessory");
      createTray();
    }
    createWindow();
    loadHotkeyOverrides();
    registerHotkeys();
    setMode("edit");
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("will-quit", () => globalShortcut.unregisterAll());
  app.on("window-all-closed", () => app.quit());
}
