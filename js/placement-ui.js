// BTD6 Strategy Planner: the Placement Map panel.
// Shows where each tower of the selected strategy should go, and lets you pin spots from
// strategy screenshots. Loaded after js/app.js (uses its $, esc, toast, getMap and currentPlan).

const PINS_KEY = "btd6-planner-pins";
const spotsUi = { active: null, pinning: false, shot: null, numbered: [] };

function loadPins() {
  try { return JSON.parse(localStorage.getItem(PINS_KEY) || "{}") || {}; } catch { return {}; }
}
function savePins(pins) {
  try { localStorage.setItem(PINS_KEY, JSON.stringify(pins)); } catch {}
  setCuratedSpots(pins);
}
setCuratedSpots(loadPins());

// Placements in the order they're bought, numbered 1, 2, 3...
function numberedPlacements(plan) {
  return plan.placements.slice().sort((a, b) => a.need - b.need || a.order - b.order);
}

function renderSpots(plan = currentPlan) {
  const map = getMap();
  const canvas = $("spots-canvas");
  if (!plan || !canvas) return;
  const ready = hasMapGeometry(map.id);
  $("pin-tools").hidden = !ready;
  if (!ready) {
    canvas.hidden = true;
    $("spots-nudge").hidden = true;
    $("spots-note").textContent = "";
    $("spots-list").innerHTML = `<li class="spots-empty">No map geometry on this computer yet. The spot finder uses the data-mined
      map shapes, which aren't included in this repo. To build them once, from the project folder:<br>
      <code>git clone https://github.com/ixenderous/MapModels ../MapModels</code><br>
      <code>node tools/build-geometry.mjs ../MapModels</code><br>then reload the page.</li>`;
    return;
  }
  canvas.hidden = false;
  assignSpots(plan, map.id);
  spotsUi.numbered = numberedPlacements(plan);
  const pins = curatedSpots[map.id] || [];
  $("spots-note").textContent = `${map.name} • spots are worked out from range, line of sight and track length`;

  $("spots-list").innerHTML = spotsUi.numbered.map((pl, i) => {
    const want = pl.meta.count || 1, got = pl.spots.length;
    const why = got ? pl.spots[0].why : "No free spot left that fits this tower.";
    const miss = got && got < want ? ` <span class="spot-miss">Only ${got} of ${want} fit.</span>` : "";
    return `<li data-spot="${i}" class="${spotsUi.active === i ? "on" : ""}"><span class="spot-num">${i + 1}</span>
      <div><b>${esc(pl.u.name)}${want > 1 ? ` ×${want}` : ""}</b> ${esc(why)}${miss}</div></li>`;
  }).join("");
  drawSpots();

  const sel = $("pin-unit");
  const prev = sel.value;
  const ids = [...new Set(spotsUi.numbered.map(pl => pl.id))];
  const rest = UNITS.filter(u => !ids.includes(u.id)).sort((a, b) => a.name.localeCompare(b.name));
  sel.innerHTML = `<optgroup label="In this strategy">${ids.map(id => `<option value="${id}">${esc(getUnit(id).name)}</option>`).join("")}</optgroup>
    <optgroup label="Other monkeys">${rest.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join("")}</optgroup>`;
  if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
  $("pin-clear").disabled = !pins.length;
}

function drawSpots() {
  const map = getMap();
  const spots = [];
  spotsUi.numbered.forEach((pl, i) => pl.spots.forEach(s => spots.push({ ...s, label: i + 1, active: spotsUi.active === i })));
  const shot = spotsUi.shot && spotsUi.shot.mapId === map.id ? spotsUi.shot : null;
  drawMinimap($("spots-canvas"), map.id, spots, { pins: curatedSpots[map.id] || [], image: shot, dimOthers: spotsUi.active != null });
  $("spots-nudge").hidden = !shot;
}

function canvasPoint(e) {
  const c = $("spots-canvas");
  const box = c.getBoundingClientRect();
  const cx = ((e.clientX - box.left) / box.width) * c.width, cy = ((e.clientY - box.top) / box.height) * c.height;
  const [x, y] = minimapTransform(c.width, c.height).from(cx, cy);
  return { x: Math.round(x), y: Math.round(y) };
}

function spotAt(p) {
  let best = null, bestD = Infinity;
  spotsUi.numbered.forEach((pl, i) => pl.spots.forEach(s => {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d <= s.r + 3 && d < bestD) { best = i; bestD = d; }
  }));
  return best;
}

function setActiveSpot(i) {
  if (spotsUi.active === i) return;
  spotsUi.active = i;
  document.querySelectorAll("#spots-list li[data-spot]").forEach(li => li.classList.toggle("on", Number(li.dataset.spot) === i));
  drawSpots();
}

function togglePin(p) {
  const map = getMap();
  const pins = loadPins();
  const list = pins[map.id] || [];
  const hit = list.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) <= 6);
  if (hit >= 0) {
    list.splice(hit, 1);
    toast("Pin removed");
  } else {
    const u = getUnit($("pin-unit").value);
    if (!u) return;
    const g = prepareMap(map.id);
    if (!spotLegal(g, p.x, p.y, towerGeometry(u))) {
      toast(`${u.name} doesn't fit there on this map. If the screenshot is off, line up the pink track first`);
      return;
    }
    list.push({ unit: u.id, x: p.x, y: p.y, note: spotsUi.shot ? "from a screenshot" : "pinned by hand" });
    toast(`Pinned ${u.name}`);
  }
  if (list.length) pins[map.id] = list; else delete pins[map.id];
  savePins(pins);
  renderSpots();
}

function bindSpots() {
  const canvas = $("spots-canvas");
  canvas.addEventListener("mousemove", e => { if (!spotsUi.pinning) setActiveSpot(spotAt(canvasPoint(e))); });
  canvas.addEventListener("mouseleave", () => setActiveSpot(null));
  canvas.addEventListener("click", e => { if (spotsUi.pinning) togglePin(canvasPoint(e)); });
  $("spots-list").addEventListener("mouseover", e => {
    const li = e.target.closest("li[data-spot]");
    if (li) setActiveSpot(Number(li.dataset.spot));
  });
  $("spots-list").addEventListener("mouseleave", () => setActiveSpot(null));

  $("pin-toggle").addEventListener("click", () => {
    spotsUi.pinning = !spotsUi.pinning;
    $("pin-toggle").setAttribute("aria-pressed", String(spotsUi.pinning));
    canvas.classList.toggle("pinning", spotsUi.pinning);
    if (spotsUi.pinning) toast("Click the map to pin the chosen monkey there");
  });
  $("pin-file").addEventListener("change", e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      spotsUi.shot = { img, k: 1, dx: 0, dy: 0, mapId: getMap().id };
      drawSpots();
      toast("Screenshot loaded. Line up the pink track, then pin the towers you see");
    };
    img.onerror = () => toast("That file isn't an image the browser can open");
    img.src = URL.createObjectURL(file);
  });
  $("spots-nudge").addEventListener("click", e => {
    const b = e.target.closest("[data-nudge]");
    const s = spotsUi.shot;
    if (!b || !s) return;
    const step = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[b.dataset.nudge];
    if (step) { s.dx += step[0]; s.dy += step[1]; }
    if (b.dataset.nudge === "in") s.k *= 1.01;
    if (b.dataset.nudge === "out") s.k /= 1.01;
    if (b.dataset.nudge === "close") spotsUi.shot = null;
    drawSpots();
  });
  $("pin-clear").addEventListener("click", () => {
    const pins = loadPins();
    delete pins[getMap().id];
    savePins(pins);
    renderSpots();
    toast("Pins cleared for this map");
  });
  $("pin-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(loadPins(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "btd6-pins.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("pin-import").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      const pins = loadPins();
      let added = 0;
      for (const [mapId, list] of Object.entries(incoming || {})) {
        if (!MAPS.some(m => m.id === mapId) || !Array.isArray(list)) continue;
        const ok = list.filter(q => getUnit(q?.unit) && Number.isFinite(q.x) && Number.isFinite(q.y))
          .map(q => ({ unit: q.unit, x: Math.round(q.x), y: Math.round(q.y), note: String(q.note || "imported").slice(0, 60) }));
        pins[mapId] = [...(pins[mapId] || []), ...ok];
        added += ok.length;
      }
      savePins(pins);
      renderSpots();
      toast(`Imported ${added} pin${added === 1 ? "" : "s"}`);
    } catch {
      toast("That file isn't a pins export");
    }
  });
}

bindSpots();
renderSpots();
