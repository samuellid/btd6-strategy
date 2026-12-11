// BTD6 Overlay: preload script.
// The page has no access to Node or Electron. This exposes only the few messages it needs
// as window.overlay.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("overlay", {
  onMode: (cb) => ipcRenderer.on("mode", (_e, mode) => cb(mode)),
  onRoundStep: (cb) => ipcRenderer.on("round-step", (_e, step) => cb(step)),
  onHotkeys: (cb) => ipcRenderer.on("hotkeys", (_e, list) => cb(list)),
  setMode: (mode) => ipcRenderer.send("set-mode", mode),
  quit: () => ipcRenderer.send("quit"),
  setWidth: (width) => ipcRenderer.send("set-width", width),
  ready: () => ipcRenderer.send("ready"),
  coachModels: () => ipcRenderer.invoke("coach-models"),
  coachChat: (req) => ipcRenderer.invoke("coach-chat", req),
  // Online API coach: the key goes in but never comes back out
  apiProviders: () => ipcRenderer.invoke("api-providers"),
  apiKeySet: (provider, key) => ipcRenderer.invoke("api-key-set", { provider, key }),
  apiModels: (provider, baseUrl) => ipcRenderer.invoke("api-models", { provider, baseUrl }),
  coachApiChat: (req) => ipcRenderer.invoke("coach-api-chat", req),
  hudSource: () => ipcRenderer.invoke("hud-source"),
  screenPermission: () => ipcRenderer.invoke("screen-permission"),
  openPrivacySettings: () => ipcRenderer.send("open-privacy-settings"),
  setHotkey: (id, accel) => ipcRenderer.invoke("set-hotkey", { id, accel }),
  resetHotkeys: () => ipcRenderer.invoke("reset-hotkeys"),
  pauseHotkeys: () => ipcRenderer.send("pause-hotkeys"),
  resumeHotkeys: () => ipcRenderer.send("resume-hotkeys")
});
