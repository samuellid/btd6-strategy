// BTD6 Overlay: reads lives, cash and round from the game's HUD.
// Works on plain RGBA pixels (an ImageData), so it has no page or Electron code and can be
// tested on screenshots.
//
// How: the HUD numbers are white with a dark outline. Keep only the white pixels, split them
// into separate shapes, keep the shapes that are digit-sized, and match each one against
// digit templates taken from a real screenshot (hud-templates.js). The shapes are grouped
// into numbers by position: lives and cash sit together top left ("$" starts the cash),
// the round number is the large text top right.
// Loaded after hud-templates.js.

// Where to look, as shares of the game frame. Generous, so a window title bar or a slightly
// different layout still fits.
const HUD_REGIONS = {
  livesCash: { x0: 0.00, x1: 0.38, y0: 0.00, y1: 0.17 },
  round:     { x0: 0.66, x1: 0.86, y0: 0.00, y1: 0.18 }
};
const HUD_MAX_DISTANCE = 0.2;    // worse matches than this make the whole reading unreliable

// ---------------------------- Shapes ----------------------------
// White fill: bright and grey (the green map and gold coins fail the grey test).
// mask marks pixels that belong to a white shape, including the soft grey edge where the
// white fill fades into the dark outline; white holds how white each pixel is (0-1), so a
// shrunk frame, where edges blur, still looks like the templates.
const HUD_WHITE_LOW = 150, HUD_WHITE_HIGH = 235;
function hudWhiteMask(img) {
  const { data, width, height } = img;
  const mask = new Uint8Array(width * height);
  const white = new Float32Array(width * height);
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mn > HUD_WHITE_LOW && mx - mn < 60) {
      mask[i] = 1;
      white[i] = Math.min(1, (mn - HUD_WHITE_LOW) / (HUD_WHITE_HIGH - HUD_WHITE_LOW));
    }
  }
  mask.white = white;
  return mask;
}

// Connected shapes (8-connected): [{ id, x, y, w, h, area }] plus the label image
function hudComponents(mask, width, height) {
  const labels = new Int32Array(width * height);
  const comps = [];
  const stack = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    const id = ++next;
    let x0 = width, y0 = height, x1 = -1, y1 = -1, area = 0;
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop();
      const x = i % width, y = (i - x) / width;
      area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width || (!dx && !dy)) continue;
          const j = ny * width + nx;
          if (mask[j] && !labels[j]) { labels[j] = id; stack.push(j); }
        }
      }
    }
    comps.push({ id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, area });
  }
  return { comps, labels, white: mask.white };
}

// The shape scaled to a 16 x 24 grid of how white each cell is (0-1), the same way the
// templates were made. Each cell averages the pixels under it (at least one), so small
// shapes, narrower than the grid, don't leave empty cells.
function hudGlyphVector(c, labels, width, white) {
  const GW = HUD_GLYPH_W, GH = HUD_GLYPH_H;
  const out = new Float32Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) {
    const y0 = Math.floor(gy * c.h / GH), y1 = Math.max(y0 + 1, Math.ceil((gy + 1) * c.h / GH));
    for (let gx = 0; gx < GW; gx++) {
      const x0 = Math.floor(gx * c.w / GW), x1 = Math.max(x0 + 1, Math.ceil((gx + 1) * c.w / GW));
      let sum = 0, n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (c.y + y) * width + c.x + x;
        if (labels[i] === c.id) sum += white[i];
        n++;
      }
      out[gy * GW + gx] = sum / n;
    }
  }
  return out;
}

// A slash leans: its top half sits clearly to the right of its bottom half
function hudIsSlash(c, labels, width) {
  let topX = 0, topN = 0, botX = 0, botN = 0;
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    if (labels[(c.y + y) * width + c.x + x] !== c.id) continue;
    if (y < c.h / 2) { topX += x; topN++; } else { botX += x; botN++; }
  }
  return topN && botN && (topX / topN - botX / botN) > 0.25 * c.w && c.w / c.h < 0.8;
}

function hudClassify(c, labels, width, white) {
  if (hudIsSlash(c, labels, width)) return { ch: "/", dist: 0 };
  const v = hudGlyphVector(c, labels, width, white);
  const aspect = c.w / c.h;
  let best = null;
  for (const t of HUD_TEMPLATES) {
    let d = 0;
    for (let i = 0; i < v.length; i++) d += Math.abs(t.v[i] / 255 - v[i]);
    d = d / v.length + 0.5 * Math.abs(t.aspect - aspect);
    if (!best || d < best.dist) best = { ch: t.ch, dist: d };
  }
  return best;
}

// Digit-sized shapes in a region, classified, left to right. frameH is the full frame's
// height, so sizes mean the same at any window size.
function hudGlyphs(img, frameH) {
  const mask = hudWhiteMask(img);
  const { comps, labels, white } = hudComponents(mask, img.width, img.height);
  const minH = 0.016 * frameH, maxH = 0.045 * frameH;
  return comps
    .filter(c => c.h >= minH && c.h <= maxH && c.w >= 0.15 * c.h && c.w <= 1.2 * c.h && c.area >= 0.2 * c.w * c.h)
    .map(c => ({ ...c, ...hudClassify(c, labels, img.width, white) }))
    .sort((a, b) => a.x - b.x);
}

// Glyphs on the same line as each other, as groups split at wide gaps
function hudGroups(glyphs) {
  const rows = [];
  for (const g of glyphs) {
    const cy = g.y + g.h / 2;
    const row = rows.find(r => Math.abs(r.cy - cy) < 0.35 * r.h);
    if (row) row.items.push(g); else rows.push({ cy, h: g.h, items: [g] });
  }
  const groups = [];
  for (const row of rows) {
    let cur = [];
    for (const g of row.items) {
      const prev = cur[cur.length - 1];
      if (prev && g.x - (prev.x + prev.w) > 0.9 * Math.max(prev.h, g.h)) { groups.push(cur); cur = []; }
      cur.push(g);
    }
    if (cur.length) groups.push(cur);
  }
  return groups;
}

const hudReliable = (gs) => gs.length > 0 && gs.every(g => g.dist <= HUD_MAX_DISTANCE);
const hudIsDigit = (g) => /\d/.test(g.ch) && g.dist <= HUD_MAX_DISTANCE;
const hudNumber = (gs) => (gs.length && gs.every(g => /\d/.test(g.ch)) ? Number(gs.map(g => g.ch).join("")) : null);

// ---------------------------- Readings ----------------------------
// img: the livesCash region. Returns { lives, cash } (null where unreadable).
// Found by position: on the HUD's line of text, lives is the first run of digits and cash the
// next one. Cash's "$" is dropped, and doesn't need to be recognised (it can break up
// in small windows).
function hudReadLivesCash(img, frameH) {
  const glyphs = hudGlyphs(img, frameH);
  const groups = hudGroups(glyphs)
    .map(g => {
      // drop a leading "$" or broken bits of it, then keep the group only if the rest are digits
      let k = 0;
      while (k < g.length && !hudIsDigit(g[k])) k++;
      const digits = g.slice(k);
      return digits.length && digits.every(hudIsDigit) ? { digits, hadDollar: k > 0, x: digits[0].x, cy: digits[0].y + digits[0].h / 2, h: digits[0].h } : null;
    })
    .filter(Boolean);
  // The HUD line: the line with a "$"-led group (cash), else the line with the most digits
  const cashG = groups.filter(g => g.hadDollar).sort((a, b) => b.digits.length - a.digits.length)[0];
  if (!cashG) return { lives: null, cash: null };
  const line = groups.filter(g => Math.abs(g.cy - cashG.cy) < 0.5 * cashG.h).sort((a, b) => a.x - b.x);
  const livesG = line.filter(g => g.x < cashG.x).pop();
  return { lives: livesG ? hudNumber(livesG.digits) : null, cash: hudNumber(cashG.digits) };
}

// img: the round region. The number is the tallest text there (the "ROUND" label is smaller).
// In modes with an end round it shows "38/100": only the part before the slash counts.
function hudReadRound(img, frameH) {
  // Only shapes that look like digits or a slash count (the settings gear is white too)
  const glyphs = hudGlyphs(img, frameH).filter(g => hudIsDigit(g) || g.ch === "/");
  if (!glyphs.length) return null;
  const maxH = Math.max(...glyphs.map(g => g.h));
  const groups = hudGroups(glyphs.filter(g => g.h >= 0.8 * maxH));
  // The group with the most digits wins (stray white bits rarely form a run of digits)
  const best = groups.filter(hudReliable).sort((a, b) => b.length - a.length)[0];
  if (!best) return null;
  const slash = best.findIndex(g => g.ch === "/");
  return hudNumber(slash >= 0 ? best.slice(0, slash) : best);
}

// Pixel rectangle of a region inside a frame of this size
function hudRegionRect(region, frameW, frameH) {
  const x = Math.round(region.x0 * frameW), y = Math.round(region.y0 * frameH);
  return { x, y, w: Math.round(region.x1 * frameW) - x, h: Math.round(region.y1 * frameH) - y };
}
