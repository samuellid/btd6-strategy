// =========================================================================
// MINIMAP — draws a map's geometry and planned spots on a canvas.
// Shared by the planner and the overlay. No game art: just the shapes from
// the local geometry file (land, water, track, obstacles).
// =========================================================================
const MINIMAP_COLORS = {
  bg: "#1d2b1a", land: "#5a9443", roof: "#7ea45e", water: "#3d76d1", track: "#d9cba3", blocked: "#5b3030",
  spot: "#ffc82c", spotEdge: "#2a1c05", range: "rgba(255,255,255,.28)", pin: "#3fe0d0", hud: "rgba(0,0,0,.25)"
};
const MAP_SPAN = { x0: -160, x1: 160, y0: -120, y1: 120 };
const baseLayers = new Map();

function minimapTransform(w, h) {
  const s = Math.min(w / (MAP_SPAN.x1 - MAP_SPAN.x0), h / (MAP_SPAN.y1 - MAP_SPAN.y0));
  const ox = w / 2, oy = h / 2;
  return {
    s,
    to: (x, y) => [ox + x * s, oy + y * s],
    from: (cx, cy) => [(cx - ox) / s, (cy - oy) / s]
  };
}

// The map's shapes, drawn once per map and size
function minimapBase(mapId, w, h) {
  const key = `${mapId}|${w}x${h}`;
  if (baseLayers.has(key)) return baseLayers.get(key);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = MINIMAP_COLORS.bg;
  ctx.fillRect(0, 0, w, h);
  const g = prepareMap(mapId);
  if (g) {
    const T = minimapTransform(w, h);
    const fill = (poly, color) => {
      const p = poly.p;
      ctx.beginPath();
      for (let i = 0; i < p.length; i += 2) {
        const [x, y] = T.to(p[i], p[i + 1]);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    for (const a of g.areas) {   // lowest layer first, so rooftops and bridges end up on top
      const color = a.kind === 0 ? MINIMAP_COLORS.track : a.kind === 1 ? MINIMAP_COLORS.water
        : a.kind === 2 ? MINIMAP_COLORS.land : a.allow ? MINIMAP_COLORS.roof : MINIMAP_COLORS.blocked;
      fill(a.poly, color);
    }
    // Shade the strips hidden under the game's HUD
    ctx.fillStyle = MINIMAP_COLORS.hud;
    for (const z of HUD_ZONES) {
      const [x0, y0] = T.to(z.x0, z.y0), [x1, y1] = T.to(z.x1, z.y1);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
  baseLayers.set(key, c);
  return c;
}

// spots: [{ x, y, r, range, label, active }], pins: [{ x, y }]
// opts.image: { img, k, dx, dy } draws a screenshot underneath, aligned with SCREEN_FIT
function drawMinimap(canvas, mapId, spots = [], opts = {}) {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext("2d");
  const T = minimapTransform(w, h);
  ctx.clearRect(0, 0, w, h);
  if (opts.image?.img) {
    const { img, k = 1, dx = 0, dy = 0 } = opts.image;
    const aspect = img.naturalWidth / img.naturalHeight;
    const a = frameToSpot(0, 0, aspect), b = frameToSpot(1, 1, aspect);
    const [x0, y0] = T.to(a.x * k + dx, a.y * k + dy), [x1, y1] = T.to(b.x * k + dx, b.y * k + dy);
    ctx.fillStyle = MINIMAP_COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0);
    // Track outline on top so the screenshot can be lined up with the map
    const g = prepareMap(mapId);
    ctx.strokeStyle = "rgba(255,0,200,.8)";
    ctx.lineWidth = 1.5;
    for (const p of g?.paths || []) {
      ctx.beginPath();
      for (let i = 0; i < p.length; i += 2) { const [x, y] = T.to(p[i], p[i + 1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  } else {
    ctx.drawImage(minimapBase(mapId, w, h), 0, 0);
  }
  const active = spots.filter(s => s.active);
  for (const s of active) {
    if (!(s.range > 0) || s.range === Infinity) continue;
    const [x, y] = T.to(s.x, s.y);
    ctx.beginPath();
    ctx.arc(x, y, s.range * T.s, 0, Math.PI * 2);
    ctx.fillStyle = MINIMAP_COLORS.range;
    ctx.fill();
  }
  for (const s of spots) {
    const [x, y] = T.to(s.x, s.y);
    const r = Math.max(3, s.r * T.s);
    ctx.globalAlpha = opts.dimOthers && !s.active ? 0.45 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = s.color || MINIMAP_COLORS.spot;
    ctx.fill();
    ctx.lineWidth = s.active ? 2.5 : 1.5;
    ctx.strokeStyle = s.active ? "#fff" : MINIMAP_COLORS.spotEdge;
    ctx.stroke();
    if (s.label != null && r >= 5) {
      ctx.fillStyle = MINIMAP_COLORS.spotEdge;
      ctx.font = `700 ${Math.round(Math.min(14, r * 1.3))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(s.label), x, y + 0.5);
    }
  }
  ctx.globalAlpha = 1;
  for (const p of opts.pins || []) {
    const [x, y] = T.to(p.x, p.y);
    const r = Math.max(4, 6 * T.s);
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
    ctx.fillStyle = MINIMAP_COLORS.pin;
    ctx.fill();
    ctx.strokeStyle = "#062b28";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return T;
}
