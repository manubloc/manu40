// Vorderseite der Postkarte: handgezeichnete Szene + Ski-Sprung-Spiel.
// Welt-Koordinaten in Metern, x nach rechts, y nach oben.
(function () {
  "use strict";
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  const INK = "#161616";
  const PAPER = "#fdfcf8";
  const VIEW_W = 84;            // sichtbare Breite in Metern
  const EDGE = 88;              // Absprungkante (x)
  const HUT_X = 612;
  // Hütten-Maße in Metern (für Zeichnung und Kollision)
  const HS = 1.0, HW2 = 6.5, HWH = 4.6, HROOF = 3.4;
  const WALL_HALF = HW2 * HS, EAVE_HALF = (HW2 + 1.5) * HS, EAVE_H = (HWH - 0.3) * HS, PEAK_H = (HWH + HROOF) * HS;
  function roofTop(x) { const r = Math.abs(x - HUT_X); return r > EAVE_HALF ? null : EAVE_H + (PEAK_H - EAVE_H) * (1 - r / EAVE_HALF); }            // Après-Ski-Hütte am Ende des Auslaufs
  const G = 9.81;

  let W = 0, H = 0, DPR = 1, S = 4; // S = Pixel pro Meter
  let paperTex = null, PAPER_P = PAPER; // Papierstruktur (Bild + Muster zum Verdecken)
  let boil = 0;                      // wechselt alle ~140 ms -> "wackelnde" Striche

  // ---------- Hilfsfunktionen
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash3(a, b, c) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function catmull(p, n) {
    const o = [];
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
      for (let s = 0; s < n; s++) {
        const t = s / n, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        o.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    o.push(p[p.length - 1]);
    return o;
  }

  // ---------- Gelände
  const INRUN = catmull([[-60, 58], [0, 58], [6, 58], [12, 54.5], [60, 20], [72, 11.5], [80, 9.6], [EDGE, 11.2]], 16);
  const LAND = catmull([[EDGE, 11.2], [EDGE + 0.6, 6], [92, 5], [100, 2], [115, -6], [140, -22], [170, -41], [200, -60],
    [240, -85], [280, -110], [320, -133], [360, -152], [400, -171], [440, -189], [480, -204], [520, -214], [555, -219], [590, -220], [1000, -220]], 16);

  function sampleY(path, x) {
    let lo = 0, hi = path.length - 1;
    if (x <= path[0][0]) return path[0][1];
    if (x >= path[hi][0]) return path[hi][1];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m][0] <= x) lo = m; else hi = m; }
    const a = path[lo], b = path[hi];
    return a[1] + (x - a[0]) / ((b[0] - a[0]) || 1e-6) * (b[1] - a[1]);
  }
  const inrunY = x => sampleY(INRUN, x);
  const landY = x => sampleY(LAND, x);
  const groundY = x => (x <= EDGE ? inrunY(x) : landY(x));
  const ridgeY = x => groundY(x) * 0.55 + 22 + Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13 + 1) * 1.5;
  const frontY = x => groundY(x) - 11 + Math.sin(x * 0.07 + 2) * 4.5 + Math.sin(x * 0.19) * 1.6;
  const slopeAt = (f, x) => Math.atan2(f(x + 0.25) - f(x - 0.25), 0.5);

  // ---------- Kulisse (deterministisch)
  const rnd = mulberry32(4040);
  function genRange(r, minPk, maxPk, minRun, maxRun) {
    const m = []; let x = -200, y = 44; m.push([x, y]);
    while (x < 760) {
      const peak = minPk + r() * (maxPk - minPk), run = minRun + r() * (maxRun - minRun);
      m.push([x + run * 0.45, y + (peak - y) * (0.42 + r() * 0.2)]);
      if (r() < 0.6) m.push([x + run * 0.65, y + (peak - y) * (0.6 + r() * 0.12)]);
      x += run; m.push([x, peak, 1]);
      const ny = 44 + r() * 14, run2 = minRun * 0.8 + r() * (maxRun - minRun);
      m.push([x + run2 * 0.4, peak - (peak - ny) * (0.35 + r() * 0.2)]);
      x += run2; y = ny; m.push([x, y]);
    }
    return m;
  }
  const farRange = genRange(mulberry32(77), 70, 108, 10, 22);
  const nearRange = genRange(mulberry32(12), 60, 92, 18, 34);
  const trees = [];
  function addTree(x, layer, size) { trees.push({ x, layer, size, seed: (rnd() * 1e6) | 0 }); }
  // hinter der Piste (Tiefe)
  for (let x = -20; x < 900; x += 3 + rnd() * 6) {
    if (x > EDGE - 4 && x < EDGE + 6) continue;
    const layer = rnd() < 0.5 ? 2 : 1;
    addTree(x + rnd() * 2, layer, 0.8 + rnd() * 0.5);
  }
  // ferner bewaldeter Rücken
  for (let x = -40; x < 920; x += 2 + rnd() * 3.5) addTree(x, 3, 0.8 + rnd() * 0.5);
  // Vordergrund (vor der Piste)
  for (let x = -30; x < 920; x += 9 + rnd() * 14) addTree(x, -1, 0.75 + rnd() * 0.45);
  // direkt neben der Spur
  [-8, -3, 20, 33, 47, 70, 112, 150, 178, 236, 258, 290, 318, 352, 377, 404, 432, 462, 495, 528, 560, 700, 725].forEach(x => addTree(x + rnd() * 3, 0, 0.9 + rnd() * 0.4));
  for (let i = trees.length - 1; i >= 0; i--) if (trees[i].layer <= 0 && Math.abs(trees[i].x - HUT_X) < 34) trees.splice(i, 1);
  trees.sort((a, b) => b.layer - a.layer);

  const flakes = Array.from({ length: 34 }, () => ({ x: rnd(), y: rnd(), s: 0.4 + rnd() * 0.8, p: rnd() * 6.28 }));

  // ---------- Postkarten-Papier: vergilbt, fleckig, geknickt
  function makePaper(w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), r = mulberry32(1983), m = Math.min(w, h);
    g.fillStyle = "#f6f1e5"; g.fillRect(0, 0, w, h);
    // Wolkige Vergilbung
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = m * (0.12 + r() * 0.35);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(150,118,62,${0.025 + r() * 0.035})`); gr.addColorStop(1, "rgba(150,118,62,0)");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    // Karton-Struktur: feine Körnung + leichte Leinenprägung
    const id = g.getImageData(0, 0, w, h), px = id.data;
    for (let y = 0; y < h; y++) {
      const ly = (y % 4 === 0 ? -5 : 0);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, n = (r() - 0.5) * 16 + ly + (x % 5 === 0 ? -3 : 0);
        px[i] += n; px[i + 1] += n; px[i + 2] += n * 0.9;
      }
    }
    g.putImageData(id, 0, 0);
    // Kaffeefleck-Ring (oben rechts, halb über den Rand)
    const ring = (x, y, rad, a) => {
      g.save(); g.translate(x, y);
      g.fillStyle = `rgba(150,112,58,${a * 0.35})`; g.beginPath();
      for (let i = 0; i <= 40; i++) { const t = i / 40 * 6.283, rr = rad * (1 + Math.sin(t * 3 + 1) * 0.03 + (r() - 0.5) * 0.02); i ? g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) : g.moveTo(Math.cos(t) * rr, Math.sin(t) * rr); }
      g.fill();
      g.strokeStyle = `rgba(130,92,40,${a})`; g.lineWidth = m * 0.006; g.stroke();
      g.restore();
    };
    ring(w * 0.9, h * 0.07, m * 0.12, 0.13);
    ring(w * 0.08, h * 0.93, m * 0.07, 0.08);
    // Sprenkel und Fasern
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(70,52,25,${0.05 + r() * 0.16})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 1.4, 1 + r() * 1.4);
    }
    g.lineWidth = 1;
    for (let i = 0; i < 140; i++) {
      const x = r() * w, y = r() * h, l = m * (0.01 + r() * 0.025), a = r() * 6.28;
      g.strokeStyle = `rgba(90,70,40,${0.05 + r() * 0.07})`;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l, y + Math.sin(a + 0.6) * l, x + Math.cos(a) * l * 1.6, y + Math.sin(a) * l * 1.6); g.stroke();
    }
    // Knickfalte quer
    const fy = h * 0.47;
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, fy); g.bezierCurveTo(w * 0.3, fy - 3, w * 0.7, fy + 4, w, fy + 1); g.stroke();
    g.strokeStyle = "rgba(90,70,40,.10)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, fy + 2.5); g.bezierCurveTo(w * 0.3, fy - 0.5, w * 0.7, fy + 6.5, w, fy + 3.5); g.stroke();
    // Ecken-Knick unten rechts
    g.strokeStyle = "rgba(90,70,40,.12)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w * 0.86, h); g.lineTo(w, h * 0.92); g.stroke();
    // Abgegriffene Ränder
    const v = g.createRadialGradient(w / 2, h / 2, m * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    v.addColorStop(0, "rgba(120,90,45,0)"); v.addColorStop(1, "rgba(120,90,45,.16)");
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(110,82,40,.18)"; g.lineWidth = m * 0.012; g.strokeRect(0, 0, w, h);
    return c;
  }

  // ---------- Kamera
  const cam = { x: 45, y: 50 };
  const w2s = (x, y) => [(x - cam.x) * S + W / 2, H / 2 - (y - cam.y) * S];
  function homeCam() { return { x: 45, y: 58 - Math.max(0, (H / S) * 0.5 - 68) }; }

  // ---------- Zeichnen im Skizzen-Stil
  function stroke(P, o) {
    const amp = (o.amp ?? 1.1) * DPR, n = P.length;
    if (n < 2) return;
    const J = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = P[i];
      J[i] = [p[0] + (hash3(p[2], 17, boil) - 0.5) * amp * 2, p[1] + (hash3(p[2], 29, boil) - 0.5) * amp * 2];
    }
    ctx.beginPath();
    ctx.moveTo(J[0][0], J[0][1]);
    if (n === 2 || o.sharp) for (let i = 1; i < n; i++) ctx.lineTo(J[i][0], J[i][1]);
    else {
      for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(J[i][0], J[i][1], (J[i][0] + J[i + 1][0]) / 2, (J[i][1] + J[i + 1][1]) / 2);
      ctx.lineTo(J[n - 1][0], J[n - 1][1]);
    }
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.strokeStyle = o.color || INK;
    ctx.lineWidth = (o.w ?? 1.6) * DPR;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Weltlinie: unterteilt in feste Meter-Schritte, Zitter-Schlüssel hängt an der Weltposition
  function wline(pts, o = {}) {
    const step = o.step ?? 2, out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const k = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
      for (let j = 0; j < k; j++) { const t = j / k; out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); }
    }
    out.push(pts[pts.length - 1]);
    const seed = o.seed || 0;
    const P = out.map(([x, y]) => { const s = w2s(x, y); return [s[0], s[1], Math.round(x * 5) * 92821 + Math.round(y * 5) * 7 + seed]; });
    stroke(P, o);
    if (o.double) stroke(P.map(p => [p[0], p[1], p[2] + 999]), { ...o, alpha: (o.alpha ?? 1) * 0.35, w: (o.w ?? 1.6) * 0.8 });
  }
  // Bildschirmlinie mit festen Schlüsseln (für bewegte Figuren)
  function sline(pts, key, o = {}) { stroke(pts.map((p, i) => [p[0], p[1], key * 131 + i]), o); }
  const slineRaw = sline;
  const scircle = (...a) => scircleRaw(...a);
  function scircleRaw(cx, cy, r, key, o = {}) {
    const pts = []; const n = 12;
    for (let i = 0; i <= n + 1; i++) { const a = i / n * Math.PI * 2 + 0.3; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    stroke(pts.map((p, i) => [p[0], p[1], key * 131 + (i % n)]), { amp: 0.5, ...o });
  }
  function text(str, x, y, size, o = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(o.rot ?? -0.02);
    ctx.font = `400 ${size * DPR * 1.3}px Reenie, "Segoe Print", cursive`;
    ctx.textAlign = o.align || "center";
    ctx.textBaseline = "middle";
    const fitW = ctx.measureText(str).width, maxW = W * 0.9;
    if (fitW > maxW) ctx.font = `400 ${size * DPR * 1.3 * maxW / fitW}px Reenie, "Segoe Print", cursive`;
    const p = o.progress ?? 1;
    if (p <= 0) { ctx.restore(); return; }
    if (p < 1) {
      // "wird geschrieben": von links nach rechts freilegen
      const w = ctx.measureText(str).width, x0 = ctx.textAlign === "center" ? -w / 2 : ctx.textAlign === "right" ? -w : 0;
      ctx.beginPath(); ctx.rect(x0 - 10 * DPR, -size * DPR, (w + 20 * DPR) * p, size * DPR * 2); ctx.clip();
    }
    ctx.globalAlpha = o.alpha ?? 1;
    if (o.halo) { ctx.lineWidth = 6 * DPR; ctx.strokeStyle = PAPER_P; ctx.lineJoin = "round"; ctx.strokeText(str, 0, 0); }
    ctx.fillStyle = o.color || INK;
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  // ---------- Szene
  function viewRange() { const half = W / 2 / S; return [cam.x - half - 20, cam.x + half + 20]; }

  function drawRange(range, px, sc, color, w, caps) {
    const home = homeCam();
    const base = H / 2 - (50 - home.y) * S + (cam.y - home.y) * S * px;
    const tx = (x, y) => [W / 2 + (x - cam.x * px) * S * sc, base - (y - 40) * S * sc];
    const pts = [];
    for (const m of range) { const s = tx(m[0], m[1]); if (s[0] > -300 && s[0] < W + 300) pts.push([s[0], s[1], Math.round(m[0] * 3 + px * 1000)]); }
    // Fläche unter der Kette mit Papier füllen, damit die hintere Kette verdeckt wird
    ctx.fillStyle = PAPER_P; ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    if (pts.length) { ctx.lineTo(pts[pts.length - 1][0], H); ctx.lineTo(pts[0][0], H); ctx.closePath(); ctx.fill(); }
    stroke(pts, { color, w, amp: 0.7, sharp: true });
    if (!caps) return;
    for (const m of range) {
      if (!m[2]) continue;
      const s = tx(m[0], m[1]); if (s[0] < -60 || s[0] > W + 60) continue;
      const d = 5 * S * sc;
      sline([[s[0] - d * 0.9, s[1] + d * 1.5], [s[0] - d * 0.45, s[1] + d * 1.0], [s[0] - d * 0.15, s[1] + d * 1.45], [s[0] + d * 0.3, s[1] + d * 0.95], [s[0] + d * 0.75, s[1] + d * 1.4]],
        Math.round(m[0] + px * 100), { color, w: w * 0.8, amp: 0.5, sharp: true });
    }
  }
  function drawMountains() {
    drawRange(farRange, 0.12, 0.46, "#b9b7b1", 1.1, false);
    drawRange(nearRange, 0.22, 0.68, "#86847f", 1.4, true);
  }

  function treeBase(t) {
    return t.layer === -1 ? frontY(t.x) : t.layer === 3 ? ridgeY(t.x) : groundY(t.x) + [0, 3.2, 6.5][t.layer];
  }
  const bx0 = t => w2s(t.x, treeBase(t));
  // kahler Laubbaum im Winter: Stamm + verzweigte Äste
  function drawBareTree(t, base, shade, scl, L) {
    const [bx, by] = base, r = mulberry32(t.seed + 3);
    const h = 5.6 * S * scl, o = { color: shade, amp: 0.4 };
    let key = t.seed;
    const branch = (x, y, ang, len, w, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y - Math.sin(ang) * len;
      const mx = (x + x2) / 2 + (r() - 0.5) * len * 0.15, my = (y + y2) / 2 + (r() - 0.5) * len * 0.15;
      sline([[x, y], [mx, my], [x2, y2]], key++, { ...o, w });
      if (depth <= 0) return;
      const n = depth > 2 ? 2 : 2 + (r() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) branch(x2, y2, ang + (i - (n - 1) / 2) * (0.5 + r() * 0.35) + (r() - 0.5) * 0.2, len * (0.62 + r() * 0.12), Math.max(0.8, w * 0.7), depth - 1);
    };
    branch(bx, by + 1, Math.PI / 2 + (r() - 0.5) * 0.1, h * 0.38, [2.2, 1.8, 1.4][L] || 1.2, L <= 1 ? 4 : 3);
  }
  function drawTree(t) {
    const L = t.layer + 1; // -1..3 -> 0..4
    const shade = ["#161616", "#161616", "#5f5d59", "#9a9893", "#bcbab4"][L];
    const scl = [1.65, 1, 0.72, 0.52, 0.38][L] * t.size;
    const gy = t.layer === -1 ? frontY(t.x) : t.layer === 3 ? ridgeY(t.x) : groundY(t.x) + [0, 3.2, 6.5][t.layer];
    const [bx, by] = w2s(t.x, gy);
    const r = mulberry32(t.seed);
    if (t.seed % 6 === 5 && L <= 2) return drawBareTree(t, bx0(t), shade, scl, L);
    const kind = t.seed % 3;                 // 0 = klassische Tanne, 1 = schlanke Fichte, 2 = breite, kleine Tanne
    const hMul = [1, 1.25, 0.8][kind], wMul = [1, 0.7, 1.25][kind];
    const h = 6.2 * S * scl * hMul, wdt = 2.6 * S * scl * wMul;
    const lean = (r() - 0.5) * 0.06 * h;
    const k = t.seed;
    const o = { color: shade, w: [2, 1.5, 1.2, 1.1, 1][L], amp: 0.5 };
    const simple = L >= 3 || h < 14 * DPR;
    sline([[bx, by + 1], [bx + lean * 0.1, by - h * 0.16]], k, o);
    const tiers = simple ? 3 : (kind === 1 ? 5 : 4);
    const topY = by - h, baseY = by - h * 0.12;
    for (let i = 0; i < tiers; i++) {
      const f0 = i / tiers;                              // 0 = unterste Etage
      const yb = lerp(baseY, topY, f0 * 0.82);
      const yt = lerp(baseY, topY, Math.min(1, f0 * 0.82 + 0.42));
      const ww = wdt * (1 - f0 * 0.72) * (0.92 + r() * 0.16);
      const cx = bx + lean * (1 - yb / by + 1) * 0.5 * f0 * 2;
      const tipX = bx + lean * f0 * 1.5 + lean;
      if (simple) {
        sline([[cx - ww, yb], [cx - ww * 0.3, yb - h * 0.05], [tipX, yt], [cx + ww * 0.3, yb - h * 0.05], [cx + ww, yb]], k + i + 1, o);
        continue;
      }
      // Etage mit hängenden Zweigspitzen und gezackter Unterkante
      const droop = h * 0.035;
      const pts = [[cx - ww, yb + droop], [cx - ww * 0.62, yb - h * 0.06], [cx - ww * 0.72, yb - h * 0.04], [cx - ww * 0.3, yb - h * 0.16],
        [cx - ww * 0.38, yb - h * 0.14], [tipX, yt], [cx + ww * 0.38, yb - h * 0.14], [cx + ww * 0.3, yb - h * 0.16],
        [cx + ww * 0.72, yb - h * 0.04], [cx + ww * 0.62, yb - h * 0.06], [cx + ww, yb + droop]];
      sline(pts, k + i * 7 + 1, { ...o, sharp: true });
      const teeth = 4 + (r() * 2 | 0), bot = [];
      for (let j = 0; j <= teeth * 2; j++) {
        const tx = lerp(cx + ww, cx - ww, j / (teeth * 2));
        bot.push([tx, yb + (j % 2 ? -h * 0.025 : droop * (0.4 + 0.6 * Math.sin(Math.PI * j / (teeth * 2))))]);
      }
      sline(bot, k + i * 7 + 3, { ...o, w: o.w * 0.8, sharp: true });
      // ein paar Zweig-Striche
      if (L <= 1) for (let j = 0; j < 2; j++) {
        const sx = cx + (j ? 1 : -1) * ww * (0.25 + r() * 0.2), sy = yb - h * (0.03 + r() * 0.04);
        sline([[sx, sy], [sx + (j ? 1 : -1) * ww * 0.25, sy + h * 0.02]], k + i * 7 + 5 + j, { ...o, w: o.w * 0.6, alpha: 0.75 });
      }
    }
  }

  function drawGround() {
    const [x0, x1] = viewRange();
    // ferner Waldrücken
    const rid = []; for (let x = x0; x <= x1; x += 2) rid.push([x, ridgeY(x)]);
    ctx.fillStyle = PAPER_P; ctx.beginPath();
    rid.forEach((p, i) => { const s2 = w2s(p[0], p[1]); i ? ctx.lineTo(s2[0], s2[1]) : ctx.moveTo(s2[0], s2[1]); });
    ctx.lineTo(W + 10, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.fill();
    for (const t of trees) if (t.layer === 3 && t.x > x0 - 6 && t.x < x1 + 6) drawTree(t);
    wline(rid, { color: "#bcbab4", w: 1, step: 3 });
    // hintere Hangkante (Tiefe)
    const back = [];
    for (let x = x0; x <= x1; x += 2) if (x < EDGE - 2 || x > EDGE + 5) back.push([x, groundY(x) + 3.2]); else if (back.length) { wline(back, { color: "#b3b1ab", w: 1, step: 3 }); back.length = 0; }
    if (back.length > 1) wline(back, { color: "#b3b1ab", w: 1, step: 3 });

    for (const t of trees) if ((t.layer === 1 || t.layer === 2) && t.x > x0 - 6 && t.x < x1 + 6) drawTree(t);

    // Fläche unter dem Profil mit Papier füllen (verdeckt Berge)
    ctx.fillStyle = PAPER_P;
    ctx.beginPath();
    let first = true;
    for (let x = x0; x <= x1; x += 1) { const s = w2s(x, x <= EDGE ? inrunY(x) : landY(x)); if (first) { ctx.moveTo(s[0], s[1]); first = false; } else ctx.lineTo(s[0], s[1]); }
    ctx.lineTo(W + 10, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.fill();

    // Profil
    const a = INRUN.filter(p => p[0] >= x0 - 2 && p[0] <= Math.min(x1 + 2, EDGE));
    if (a.length > 1) wline(a, { w: 2, double: true });
    const b = LAND.filter(p => p[0] >= Math.max(x0 - 2, EDGE) && p[0] <= x1 + 2);
    if (b.length > 1) wline(b, { w: 2, double: true });

    // Schraffur
    for (let x = Math.ceil(x0 / 5) * 5; x < x1; x += 5) {
      if (x > EDGE - 3 && x < EDGE + 3) continue;
      const y = groundY(x), d = 1.2 + (hash3(x, 3, 1) * 1.5);
      wline([[x, y - 1.2], [x - d, y - 1.2 - d * 1.2]], { w: 1, color: "#9a9893", step: 5, seed: 7 });
    }

    // Schanzentisch-Gerüst
    const e = w2s(EDGE, inrunY(EDGE));
    if (e[0] > -50 && e[0] < W + 50) {
      wline([[EDGE, inrunY(EDGE)], [EDGE, landY(EDGE + 0.7) - 0.3]], { w: 1.6 });
      wline([[EDGE - 3, inrunY(EDGE - 3) - 0.2], [EDGE - 3, landY(EDGE + 0.7) - 0.6]], { w: 1.3 });
      wline([[EDGE - 3, inrunY(EDGE - 3) - 0.4], [EDGE, landY(EDGE + 0.7)]], { w: 1, color: "#5f5d59" });
      wline([[EDGE - 6, inrunY(EDGE - 6) - 0.3], [EDGE - 6, inrunY(EDGE - 6) - 2.5]], { w: 1.1, color: "#5f5d59" });
    }

    // Weitenmarken
    for (const d of [50, 100, 150, 200, 250, 300, 350, 400, 450, 500]) {
      const x = EDGE + d; if (x < x0 || x > x1) continue;
      const y = landY(x);
      wline([[x, y], [x, y + 2.8]], { w: 1.2 });
      wline([[x, y + 2.8], [x + 1.6, y + 2.3], [x, y + 1.9]], { w: 1.1 });
      const s = w2s(x + 0.4, y - 2.6);
      text(String(d), s[0], s[1], 14, { weight: 600, color: "#5f5d59", rot: 0 });
    }

    for (const t of trees) if (t.layer === 0 && t.x > x0 - 6 && t.x < x1 + 6) drawTree(t);
    if (x1 > HUT_X - 30 && x0 < HUT_X + 30) drawHut();
  }

  // ---------- Après-Ski-Hütte mit Party
  function drawHut() {
    const gy = landY(HUT_X), t = performance.now() / 1000;
    const X = v => HUT_X + v * HS, Y = v => gy + v * HS;
    const L = (pts, o) => wline(pts.map(([x, y]) => [X(x), Y(y)]), { step: 1.2, ...o });
    // Hütte (Wände, Balken, Dach mit Schnee, Tür, Fenster, Kamin)
    const W2 = HW2, WH = HWH, R = HROOF;
    ctx.fillStyle = PAPER_P; ctx.beginPath();
    [[-W2 - 1.5, WH], [0, WH + R], [W2 + 1.5, WH], [W2, WH], [W2, 0], [-W2, 0], [-W2, WH]].forEach(([x, y], i) => { const s = w2s(X(x), Y(y)); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
    ctx.closePath(); ctx.fill();
    L([[-W2, 0], [-W2, WH]], { w: 1.7 }); L([[W2, 0], [W2, WH]], { w: 1.7 });
    for (let i = 1; i < 5; i++) L([[-W2, i * 1.25], [W2, i * 1.25 + 0.05]], { w: 0.9, color: "#5f5d59" });
    L([[-W2 - 1.5, WH - 0.3], [0, WH + R], [W2 + 1.5, WH - 0.3]], { w: 2 });
    L([[-W2 - 1.3, WH + 0.25], [-3, WH + R * 0.68], [0, WH + R + 0.35], [3, WH + R * 0.7], [W2 + 1.3, WH + 0.25]], { w: 1.2, color: "#5f5d59" });
    L([[3.2, WH + R * 0.62], [3.2, WH + R + 2.2], [4.6, WH + R + 2.2], [4.6, WH + R * 0.45]], { w: 1.5 });
    for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; const s = w2s(X(3.9 + Math.sin(k * 6 + i) * 0.8 + k * 2), Y(WH + R + 3 + k * 6)); ctx.globalAlpha = 1 - k; ctx.strokeStyle = "#8d8b86"; ctx.lineWidth = 1.1 * DPR; ctx.beginPath(); ctx.arc(s[0], s[1], (0.5 + k * 1.2) * S, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
    L([[-1.4, 0], [-1.4, 3.6], [1.4, 3.6], [1.4, 0]], { w: 1.5 });
    L([[-5, 2.4], [-5, 4.6], [-2.6, 4.6], [-2.6, 2.4], [-5, 2.4]], { w: 1.2 }); L([[-3.8, 2.4], [-3.8, 4.6]], { w: 0.9 }); L([[-5, 3.5], [-2.6, 3.5]], { w: 0.9 });
    L([[3, 2.4], [3, 4.6], [5.2, 4.6], [5.2, 2.4], [3, 2.4]], { w: 1.2 }); L([[4.1, 2.4], [4.1, 4.6]], { w: 0.9 });
    // Skier stecken hochkant im Schnee
    [[-11, -0.12], [-10.1, 0.08], [-8.6, -0.05], [-7.8, 0.15], [9.4, 0.1], [10.3, -0.1]].forEach(([x, a], i) => {
      const top = [x + Math.sin(a) * 5.2, 5.2 * Math.cos(a)];
      L([[x, -0.4], top, [top[0] + 0.5, top[1] - 0.35]], { w: 1.4, seed: i });
    });
    L([[-9.3, -0.3], [-9.1, 3.8]], { w: 0.9 }); L([[-9.5, 3.6], [-8.7, 3.6]], { w: 0.8 });
    // Musikanlage mit Noten
    const bx = 12.5;
    L([[bx - 1.4, 0], [bx - 1.4, 3.4], [bx + 1.4, 3.4], [bx + 1.4, 0], [bx - 1.4, 0]], { w: 1.4 });
    const c1 = w2s(X(bx), Y(2.4)), c2 = w2s(X(bx), Y(0.9));
    const pump = 1 + Math.abs(Math.sin(t * 7.5)) * 0.15;
    scircle(c1[0], c1[1], 0.75 * S * HS * pump, 401, { w: 1.2 }); scircle(c2[0], c2[1], 0.45 * S * HS * pump, 402, { w: 1.1 });
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.32 + i / 4) % 1, nx = X(bx + Math.sin(k * 5 + i * 2) * 1.6 + k * 1.5), ny = Y(4.5 + k * 7);
      const s = w2s(nx, ny), r = 0.32 * S;
      ctx.globalAlpha = 1 - k; ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 1.3 * DPR;
      ctx.beginPath(); ctx.ellipse(s[0], s[1], r * 1.2, r * 0.85, -0.4, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s[0] + r * 1.1, s[1]); ctx.lineTo(s[0] + r * 1.1, s[1] - r * 4); if (i % 2) ctx.lineTo(s[0] + r * 2.4, s[1] - r * 3.2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // tanzende Strichmännchen
    [[-7.2, 0], [-4.6, 1.7], [4.6, 3.1], [7.2, 4.4], [15.2, 2.2], [17.6, 0.9]].forEach(([x, ph], i) => dancer(X(x), landY(X(x)), t * 6.5 + ph, i));
  }
  function dancer(x, y, p, i) {
    const b = Math.abs(Math.sin(p)) * 0.12, sw = Math.sin(p) * 0.18, up = (Math.sin(p * 0.5 + i) + 1) / 2;
    const P = {
      A: [-0.22, 0.02], A2: [0.22 + sw * 0.4, 0.04 + (i % 2 ? b * 2 : 0)], K: [-0.16, 0.5 + b], K2: [0.2 + sw * 0.3, 0.52 + b],
      Hp: [sw * 0.3, 0.98 + b], Sh: [sw * 0.5, 1.6 + b], Hd: [sw * 0.55, 1.8 + b],
      El: [-0.45, 1.6 + b + up * 0.25], Hn: [-0.55 - up * 0.1, 1.85 + b + up * 0.5],
      E2: [0.45, 1.45 + b + (1 - up) * 0.3], H2: [0.6, 1.75 + b + (1 - up) * 0.6], Pt: [0, 0], skiA: 0, skiSplit: 0,
    };
    drawSkierAt(x, y, 0, P, { noSkis: true, poles: false, big: 0.62, scarf: false, hat: i % 2 === 0 });
  }

  function drawForeground() {
    const [x0, x1] = viewRange();
    const fr = []; for (let x = x0; x <= x1; x += 2) fr.push([x, frontY(x)]);
    ctx.fillStyle = PAPER_P; ctx.beginPath();
    fr.forEach((p, i) => { const s2 = w2s(p[0], p[1]); i ? ctx.lineTo(s2[0], s2[1]) : ctx.moveTo(s2[0], s2[1]); });
    ctx.lineTo(W + 10, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.fill();
    wline(fr, { w: 1.3, step: 2.5, color: "#4a4946", seed: 3 });
    // Schneehügel-Bögen
    for (let x = Math.ceil(x0 / 7) * 7; x < x1; x += 7) {
      const h = hash3(x, 9, 2); if (h < 0.45) continue;
      const y = frontY(x) - 2.5 - h * 3, r = 2 + h * 2;
      wline([[x - r, y], [x - r * 0.5, y + r * 0.35], [x, y + r * 0.45], [x + r * 0.5, y + r * 0.35], [x + r, y]], { w: 1.1, color: "#5f5d59", step: 1.2, seed: 5 });
    }
    for (const t of trees) if (t.layer === -1 && t.x > x0 - 10 && t.x < x1 + 10) drawTree(t);
  }

  function drawFlakes(dt) {
    ctx.fillStyle = "#a8a6a0";
    for (const f of flakes) {
      f.y += dt * 0.035 * f.s; f.p += dt * 1.2;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = (f.x + Math.sin(f.p) * 0.01) * W, y = f.y * H;
      ctx.beginPath(); ctx.arc(x, y, (0.9 + f.s) * DPR, 0, 6.283); ctx.fill();
    }
  }

  // ---------- Partikel (Schneestaub)
  const parts = [];
  function puff(x, y, n, spread, vx = 0, vy = 2) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: vx + (Math.random() - 0.5) * spread, vy: vy * Math.random() + Math.random() * spread * 0.4, life: 0.6 + Math.random() * 0.7, t: 0, r: 0.2 + Math.random() * 0.35 });
  }
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.vy -= 4 * dt; p.vx *= 0.97; p.x += p.vx * dt; p.y += p.vy * dt;
      const g = groundY(p.x); if (p.y < g) { p.y = g; p.vy = 0; }
      const s = w2s(p.x, p.y);
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.strokeStyle = INK; ctx.lineWidth = 1 * DPR;
      ctx.beginPath(); ctx.arc(s[0], s[1], p.r * S, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Skifahrer
  // Posen in lokalen Koordinaten (Meter, x = vorwärts, y = hoch, Ursprung = Füße)
  function poseSki(c) {
    const A = [0, 0.08], K = [0.22 + 0.14 * c, 0.52 - 0.2 * c], Hp = [-0.1 - 0.2 * c, 0.97 - 0.45 * c];
    const Sh = [Hp[0] + 0.15 + 0.55 * c, Hp[1] + 0.62 - 0.32 * c];
    const Hd = [Sh[0] + 0.1 + 0.1 * c, Sh[1] + 0.2 - 0.04 * c];
    const El = [lerp(Sh[0] + 0.14, Sh[0] + 0.2, c), lerp(Sh[1] - 0.3, Sh[1] - 0.22, c)];
    const Hn = [lerp(Sh[0] + 0.32, K[0] + 0.28, c), lerp(Sh[1] - 0.45, K[1] + 0.12, c)];
    const Pt = [lerp(Hn[0] - 0.75, Hn[0] - 1.25, c), lerp(0.04, Hn[1] + 0.32, c)];
    return { A, K, Hp, Sh, Hd, El, Hn, Pt, A2: [A[0] - 0.06, A[1]], K2: [K[0] - 0.08, K[1] + 0.02], skiA: 0, skiSplit: 0 };
  }
  function poseFly() {
    return { A: [0, 0.05], K: [0.35, 0.36], Hp: [0.72, 0.62], Sh: [1.26, 0.9], Hd: [1.46, 1.0], El: [0.98, 0.62], Hn: [0.62, 0.5], Pt: [0.62, 0.5],
      A2: [-0.05, 0.05], K2: [0.3, 0.38], skiA: 0.2, skiSplit: 0.12 };
  }
  function poseLand() {
    return { A: [0.32, 0.06], K: [0.42, 0.44], Hp: [0.02, 0.74], Sh: [0.1, 1.34], Hd: [0.16, 1.54], El: [0.42, 1.38], Hn: [0.7, 1.46], Pt: [-0.45, 1.42],
      A2: [-0.38, 0.12], K2: [-0.32, 0.36], skiA: 0, skiSplit: 0.35 };
  }
  // Bauchklatscher: flach, Kopf voraus, Arme gespreizt, Beine in der Luft
  function poseFlat(w) {
    const s = Math.sin(w) * 0.06;
    return { A: [-1.25, 0.62 + s], K: [-0.85, 0.16], Hp: [-0.35, 0.2], Sh: [0.4, 0.2], Hd: [0.66, 0.2], El: [0.85, 0.42], Hn: [1.15, 0.62 - s],
      Pt: [1.15, 0.62], A2: [-1.4, 0.45 - s], K2: [-0.9, 0.14], E2: [0.45, 0.62], H2: [0.62, 1.0 + s], skiA: 0, skiSplit: 0, capFwd: 1 };
  }
  function mix(a, b, t) {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[k] ?? b[k], y = b[k] ?? a[k];
      o[k] = Array.isArray(x) ? [lerp(x[0], y[0], t), lerp(x[1], y[1], t)] : lerp(x, y, t);
    }
    return o;
  }

  function drawSkierAt(x, y, ang, P, opt = {}) {
    const sc = S * 3.6 * (opt.big || 1);
    const [ox, oy] = w2s(x, y);
    const c = Math.cos(ang), s = Math.sin(ang);
    const T = p => [ox + (p[0] * c - p[1] * s) * sc, oy - (p[0] * s + p[1] * c) * sc];
    const o = { w: 1.8, amp: 0.45 };
    // Ski(s)
    if (!opt.noSkis) {
      const sa = P.skiA, ca = Math.cos(sa), sn = Math.sin(sa);
      const ski = (dx, key) => {
        const r = q => [q[0] * ca - q[1] * sn + dx, q[0] * sn + q[1] * ca];
        sline([r([-0.95, 0]), r([1.0, 0]), r([1.16, 0.08]), r([1.22, 0.16])].map(T), key, { w: 1.7, amp: 0.35 });
      };
      ski(0, 1);
      if (P.skiSplit > 0.02) ski(-P.skiSplit, 2);
    }
    // Beine
    sline([P.A2, P.K2, P.Hp].map(T), 3, { ...o, color: "#4a4946" });
    sline([P.A, P.K, P.Hp].map(T), 4, o);
    // Körper
    sline([P.Hp, P.Sh].map(T), 5, { ...o, w: 2.1 });
    // Arme + Stock
    sline([P.Sh, P.El, P.Hn].map(T), 6, o);
    if (P.E2) sline([P.Sh, P.E2, P.H2].map(T), 11, o);
    if (opt.poles !== false) sline([P.Hn, P.Pt].map(T), 7, { w: 1.1, amp: 0.3 });
    // Kopf + Bommelmütze
    const hd = T(P.Hd), r = 0.17 * sc;
    scircle(hd[0], hd[1], r, 8, { w: 1.6 });
    const up = [-(s) , -(c)]; // Bildschirmrichtung "oben" relativ zum Körper ~ rotiert
    const cf = P.capFwd || 0; // 0 = Mütze oben, 1 = Mütze nach vorne (liegend)
    const C = (dx, dy) => T([P.Hd[0] + lerp(dx, dy, cf), P.Hd[1] + lerp(dy, -dx, cf)]);
    if (opt.hat !== false) {
      sline([C(-0.16, 0.05), C(-0.05, 0.2), C(0.06, 0.21), C(0.15, 0.07)], 9, { w: 1.6, amp: 0.3 });
      const bob = C(-0.08, 0.32);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(bob[0], bob[1], 0.06 * sc, 0, 6.283); ctx.fill();
    }
    // Schal weht
    if (opt.scarf) {
      const n = T([P.Hd[0] - 0.05, P.Hd[1] - 0.2]);
      const fl = Math.sin(performance.now() / 90) * 0.06;
      sline([n, T([P.Hd[0] - 0.4, P.Hd[1] - 0.12 + fl]), T([P.Hd[0] - 0.62, P.Hd[1] - 0.2 - fl])], 10, { w: 1.4, amp: 0.3 });
    }
    void up;
  }

  // ---------- Spielzustand
  const sk = { x: 6.5, y: 58, v: 0, vx: 0, vy: 0, ang: 0, crouch: 0, flyMix: 0, landMix: 0, spin: 0 };
  let state = "intro"; // intro | teaser | ready | inrun | air | landed | crashed | result
  let introT = 0;
  const INTRO_END = 4.6;
  let pressed = false, pressAt = 0, now = 0;
  let releaseX = null, popQuality = "", popShowUntil = 0;
  let result = null, resultAt = 0, firstPlay = true, attempts = 0;
  let skiParts = null; // beim Sturz fliegende Ski
  let crashAt = 0;
  let hintPulse = 0;

  function resetRun() {
    Object.assign(sk, { x: 8, y: inrunY(8), v: 0, vx: 0, vy: 0, ang: 0, crouch: 0, flyMix: 0, landMix: 0, spin: 0 });
    releaseX = null; popQuality = ""; result = null; skiParts = null; parts.length = 0;
  }

  function start() {
    resetRun();
    state = "inrun"; sk.v = 2.2; attempts++;
  }

  function launch() {
    const ang = slopeAt(inrunY, EDGE - 0.2);
    // Absprung-Qualität: ganz knapp vor der Kante loslassen = perfekt
    let q;
    if (pressed || releaseX == null) { q = 0; popQuality = "zu spät abgesprungen!"; sk.v *= 0.7; } // stolpert über die Kante
    else {
      const d = EDGE - releaseX;
      q = d <= 3 ? 1 - d * 0.008 : d <= 8 ? 0.976 - (d - 3) / 5 * 0.146 : d <= 15 ? 0.83 - (d - 8) / 7 * 0.43 : Math.max(0, 0.4 - (d - 15) / 18 * 0.4);
      popQuality = d <= 3 ? "perfekter Absprung!" : d <= 8 ? "guter Absprung" : d <= 15 ? "etwas früh" : "viel zu früh aufgerichtet";
    }
    if (sk.v < 14) popQuality = "viel zu langsam – in die Hocke!";
    sk.ft = 0; sk.q = q; sk.dEdge = (pressed || releaseX == null) ? 99 : EDGE - releaseX;
    popShowUntil = now + 1.6;
    const P = 8 * q;
    sk.vx = sk.v * Math.cos(ang) - Math.sin(ang) * P;
    sk.vy = sk.v * Math.sin(ang) + Math.cos(ang) * P;
    sk.x = EDGE; sk.y = inrunY(EDGE) + 0.05;
    state = "air";
  }

  function touchdown() {
    const dist = Math.round((sk.x - EDGE) * 10) / 10;
    if (pressed) {
      result = { landed: true, distance: dist, telemark: false, points: dist };
      const ga = slopeAt(landY, sk.x), va = Math.atan2(sk.vy, sk.vx);
      sk.v = Math.hypot(sk.vx, sk.vy) * Math.max(0.55, Math.cos(va - ga));
      sk.y = landY(sk.x);
      state = "landed";
      puff(sk.x, sk.y, 26, 8, sk.v * 0.3, 3);
      vibrate(30);
    } else {
      result = { landed: false, distance: dist, telemark: false, points: 0 };
      crashAt = now;
      sk.v = Math.hypot(sk.vx, sk.vy) * 0.7;
      sk.y = landY(sk.x);
      state = "crashed";
      skiParts = [0, 1].map(i => ({ x: sk.x, y: sk.y + 0.3, vx: sk.vx * (0.6 + i * 0.25), vy: 6 + i * 3, a: 0, va: 7 + i * 5, rest: false }));
      puff(sk.x, sk.y, 40, 10, sk.v * 0.3, 5);
      vibrate([40, 40, 80]);
    }
  }

  // Bester Sprung überhaupt: voll in die Hütte
  function hutHit() {
    const wall = HUT_X - 10.3, dist = Math.round((wall - EDGE) * 10) / 10;
    result = { landed: true, hut: true, distance: dist, telemark: false, points: dist };
    crashAt = now; state = "hut"; sk.downAt = 0;
    sk.x = wall - 0.3; sk.vy = Math.min(0, sk.vy) * 0.2; sk.v = 0;
    skiParts = [0, 1].map(i => ({ x: sk.x, y: sk.y, vx: -4 - i * 3, vy: 5 + i * 2, a: 0, va: -6 - i * 4, rest: false }));
    puff(wall, sk.y, 50, 9, -3, 4);
    vibrate([60, 30, 120]);
  }

  // Landung auf dem Dach: mit Drücken schlittert man drüber, ohne Bruchlandung
  function roofContact() {
    const dist = Math.round((sk.x - EDGE) * 10) / 10;
    sk.roofOk = pressed;
    result = pressed ? { landed: true, roof: true, distance: dist, telemark: false, points: dist }
                     : { landed: false, roof: true, distance: dist, telemark: false, points: 0 };
    crashAt = now; state = "roof";
    sk.v = Math.max(5, Math.hypot(sk.vx, sk.vy) * 0.55);
    sk.y = landY(HUT_X) + roofTop(sk.x);
    puff(sk.x, sk.y, 24, 6, sk.v * 0.3, 3);
    vibrate(pressed ? 40 : [40, 40, 80]);
  }

  function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }

  const DT = 1 / 240;
  function physics(dt) {
    if (state === "inrun") {
      const a = slopeAt(inrunY, sk.x);
      const late = releaseX != null && EDGE - releaseX <= 7; // Absprungbewegung kurz vor der Kante bremst kaum
      const k = pressed || late ? 0.0009 : 0.03;   // aufrecht bremst stark
      sk.v += (-G * Math.sin(a) - 0.03 * G * Math.cos(a) - k * sk.v * sk.v) * dt;
      sk.v = Math.max(sk.v, 1.5);
      sk.x += sk.v * Math.cos(a) * dt;
      sk.y = inrunY(sk.x);
      sk.ang = a;
      if (Game._releaseAt && sk.x >= Game._releaseAt) { pressed = false; releaseX = sk.x; Game._releaseAt = null; } // nur für Tests
      if (sk.x >= EDGE) launch();
    } else if (state === "air") {
      const sp = Math.hypot(sk.vx, sk.vy);
      const q = sk.q || 0, kL = pressed ? 0 : 0.00522 * Math.min(1, q + 0.1) * Math.exp(-(sk.ft = (sk.ft || 0) + dt) * (1 - q) * 0.36), kD = pressed ? 0.008 : 0.0013 + 0.0045 * (1 - q);
      sk.vx += (-kD * sp * sk.vx - kL * sp * sk.vy) * dt;
      sk.vy += (-G - kD * sp * sk.vy + kL * sp * sk.vx) * dt;
      sk.x += sk.vx * dt; sk.y += sk.vy * dt;
      const hgy = landY(HUT_X), xr = sk.x - HUT_X, top = roofTop(sk.x);
      if (xr >= -WALL_HALF && xr <= WALL_HALF && sk.y <= hgy + EAVE_H - 0.6) hutHit();
      else if (top !== null && sk.y <= hgy + top && sk.y >= hgy + EAVE_H - 0.6) roofContact();
      else if (sk.x > EDGE + 0.8 && sk.y <= landY(sk.x)) touchdown();
    } else if (state === "roof") {
      sk.v = Math.max(4, sk.v - 0.15 * G * dt);
      sk.x += sk.v * dt;
      const top = roofTop(sk.x);
      if (top === null) { state = "drop"; sk.vx = sk.v; sk.vy = 0; }
      else { const ny = landY(HUT_X) + top; sk.ang = Math.atan2(ny - sk.y, sk.v * dt); sk.y = ny; if (Math.random() < dt * 30) puff(sk.x, sk.y, 1, 2, -1, 1); }
    } else if (state === "drop") {
      sk.vy -= G * dt; sk.x += sk.vx * dt; sk.y += sk.vy * dt; sk.ang = Math.atan2(sk.vy, sk.vx) * 0.5;
      if (sk.y <= landY(sk.x)) {
        sk.y = landY(sk.x); sk.v = sk.vx * 0.6;
        if (sk.roofOk) { state = "landed"; puff(sk.x, sk.y, 20, 6, 2, 3); }
        else { state = "crashed"; crashAt = now; skiParts = [0, 1].map(i => ({ x: sk.x, y: sk.y + 0.3, vx: sk.vx * (0.5 + i * 0.2), vy: 4 + i * 2, a: 0, va: 6 + i * 4, rest: false })); puff(sk.x, sk.y, 30, 8, 2, 4); }
      }
    } else if (state === "hut") {
      // klebt kurz an der Wand und rutscht dann runter
      const floor = landY(sk.x);
      if (now - crashAt > 0.5) { sk.vy -= G * 0.6 * dt; sk.y = Math.max(floor, sk.y + sk.vy * dt); }
      if (skiParts) for (const p of skiParts) {
        if (p.rest) continue;
        p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y < landY(p.x)) { p.y = landY(p.x); p.vy = -p.vy * 0.35; p.vx *= 0.6; p.va *= 0.5; if (Math.abs(p.vy) < 1.2) { p.rest = true; p.a = slopeAt(landY, p.x); } }
      }
      if (sk.y <= floor + 0.01 && !sk.downAt) sk.downAt = now;          // liegt im Schnee …
      if (sk.downAt && now - sk.downAt > 2.0 && (!skiParts || skiParts.every(p => p.rest))) finish(); // … und steht wieder auf
    } else if (state === "landed" || state === "crashed") {
      const a = slopeAt(landY, sk.x);
      const brake = state === "crashed" ? 0.35 * G : sk.x > HUT_X ? 1.6 * G : (sk.x > HUT_X - 60 ? (sk.x > HUT_X - 30 ? 3.5 * G : 0.7 * G) : 0.03 * G);
      sk.v += (-G * Math.sin(a) - brake * Math.cos(a) - 0.002 * sk.v * sk.v) * dt;
      if (sk.v < 0.05) sk.v = 0;
      if (sk.x < HUT_X && sk.x > HUT_X - 17) { sk.x = HUT_X - 17; sk.v = 0; } // bleibt vor der Hütte stehen
      sk.x += sk.v * Math.cos(a) * dt; sk.y = landY(sk.x); sk.ang = a;
      if (state === "crashed" && Math.random() < dt * 25 && sk.v > 3) puff(sk.x + 1.5, sk.y, 2, 4, sk.v * 0.3, 2);
      if (skiParts) for (const p of skiParts) {
        if (p.rest) continue;
        p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y < landY(p.x)) { p.y = landY(p.x); p.vy = -p.vy * 0.35; p.vx *= 0.6; p.va *= 0.5; if (Math.abs(p.vy) < 1.2) { p.rest = true; p.a = slopeAt(landY, p.x); } }
      }
      if (sk.v === 0 && (!skiParts || skiParts.every(p => p.rest))) finish();
    }
  }

  function finish() {
    state = "result"; resultAt = now; firstPlay = false;
    // "umdrehen" erst, wenn gelandet und Name eingetragen (invite.js schaltet frei)
    if (Game.onResult) Game.onResult(result);
  }

  // ---------- Darstellung pro Frame
  function render(dt) {
    if (paperTex) ctx.drawImage(paperTex, 0, 0); else { ctx.fillStyle = PAPER_P; ctx.fillRect(0, 0, W, H); }

    // Kamera nachführen
    let tx, ty;
    if (state === "intro" || state === "teaser" || state === "ready") { const h = homeCam(); tx = h.x; ty = h.y; }
    else {
      const lead = state === "air" ? 16 : state === "inrun" ? 8 : 0;
      tx = Math.max(homeCam().x, sk.x + lead);
      const viewH = H / S;
      ty = clamp(cam.y, sk.y - viewH * 0.12, sk.y + viewH * 0.2);
      if (["crashed", "landed", "result", "hut", "roof", "drop"].includes(state)) ty = sk.y - viewH * 0.1; // über der Ergebnis-Karte
      if (["landed", "result", "hut", "roof", "drop", "crashed"].includes(state) && result && sk.x > HUT_X - 60) tx = Math.min((sk.x + HUT_X + 6) / 2, sk.x + W / S / 2 - 8);
      if (state === "inrun") ty = Math.min(ty, homeCam().y);
    }
    const f = 1 - Math.exp(-dt * (state === "air" ? 3.2 : 2.4));
    cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f;

    let reveal = 1;
    if (state === "intro") {
      introT += dt;
      reveal = clamp((introT - 2.3) / 1.3, 0, 1);
      if (introT >= INTRO_END) state = "teaser";
    }
    ctx.save();
    if (reveal < 1) {
      // Szene zeichnet sich von links nach rechts ein
      const ex = reveal * (W + 80 * DPR) - 40 * DPR;
      ctx.beginPath(); ctx.moveTo(-10, -10);
      for (let y = -10; y <= H + 10; y += 24 * DPR) ctx.lineTo(ex + Math.sin(y * 0.02 + introT * 3) * 18 * DPR, y);
      ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.clip();
    }
    drawMountains();
    drawGround();
    drawForeground();

    // Skifahrer
    const flying = state === "air";
    const targetCrouch = (state === "inrun" && pressed) || state === "ready" && pressed ? 1 : 0;
    sk.crouch += (targetCrouch - sk.crouch) * Math.min(1, dt * 10);
    sk.flyMix += ((flying && !pressed ? 1 : 0) - sk.flyMix) * Math.min(1, dt * 7);
    sk.landMix += (((flying && pressed) || state === "landed" ? 1 : 0) - sk.landMix) * Math.min(1, dt * (state === "landed" ? 3 : 9));
    if (state === "landed" && sk.v < 4) sk.landMix += (0 - sk.landMix) * Math.min(1, dt * 3);

    if (state === "hut" || (state === "result" && result && result.hut)) {
      const big = 1.35, gy0 = landY(sk.x);
      if (!sk.downAt) {
        // platt an der Hüttenwand, Kopf oben, Arme gespreizt – rutscht runter
        const h = 1.4 * 3.6 * big;
        drawSkierAt(sk.x, Math.max(sk.y, gy0) + Math.min(h, Math.max(0, sk.y - gy0) + h * 0.15), Math.PI / 2, poseFlat(now * 9), { noSkis: true, poles: false, big });
      } else {
        const tt = now - sk.downAt;
        const up = clamp((tt - 0.9) / 0.7, 0, 1);            // erst liegen, dann aufrappeln
        const P = mix(poseFlat(now * 9), poseSki(up < 1 ? 0.9 - up * 0.9 : 0), up);
        const shake = up > 0 && up < 1 ? Math.sin(now * 30) * 0.03 : 0;
        drawSkierAt(sk.x - 2.2, gy0, shake, P, { noSkis: up < 0.5, poles: false, big: lerp(big, 1, up) });
      }
      if (skiParts) for (const p of skiParts) {
        const s0 = w2s(p.x - Math.cos(p.a) * 1.0, p.y + 0.1 - Math.sin(p.a) * 1.0), s1 = w2s(p.x + Math.cos(p.a) * 1.0, p.y + 0.1 + Math.sin(p.a) * 1.0);
        sline([s0, s1], 20, { w: 1.7, amp: 0.4 });
      }
    } else if (state === "crashed" || ((state === "roof" || state === "drop") && !sk.roofOk) || (state === "result" && result && !result.landed)) {
      const ct = now - crashAt, k = clamp(ct / 0.22, 0, 1);
      const P = mix(poseFly(), poseFlat(now * 9), k);
      const bounce = Math.abs(Math.sin(ct * 9)) * Math.exp(-ct * 4) * 1.2;
      drawSkierAt(sk.x, sk.y + bounce, (state === "roof" || state === "drop") ? sk.ang : slopeAt(landY, sk.x), P, { noSkis: true, poles: false, big: 1.35 });
      if (skiParts) for (const p of skiParts) {
        const s0 = w2s(p.x - Math.cos(p.a) * 1.0, p.y + 0.1 - Math.sin(p.a) * 1.0), s1 = w2s(p.x + Math.cos(p.a) * 1.0, p.y + 0.1 + Math.sin(p.a) * 1.0);
        sline([s0, s1], 20, { w: 1.7, amp: 0.4 });
      }
    } else {
      let P = poseSki(sk.crouch);
      let ang = sk.ang;
      if (flying || sk.flyMix > 0.01 || sk.landMix > 0.01) {
        const va = Math.atan2(sk.vy, sk.vx);
        if (flying) ang = lerp(va, va * 0.4, sk.landMix);
        P = mix(P, poseFly(), sk.flyMix);
        P = mix(P, poseLand(), sk.landMix);
      }
      drawSkierAt(sk.x, sk.y, ang, P, { scarf: state !== "teaser" && state !== "ready", poles: true });
      if (state === "inrun" && pressed && sk.v > 12 && Math.random() < dt * 20) puff(sk.x - 1, sk.y, 1, 2, -2, 1);
      if (state === "landed" && sk.x > HUT_X - 60 && sk.v > 2 && Math.random() < dt * 40) puff(sk.x + 0.8, sk.y, 2, 4, sk.v * 0.4, 2);
    }

    drawParts(dt);
    drawFlakes(dt);
    ctx.restore();
    drawHud();
  }

  function drawHud() {
    const B = Math.min(W, H * 0.66), cx = W / 2, u = B / 100;
    const sz = px => px * (B / DPR) / 360; // auf 360px Breite ausgelegte Schriftgrößen
    const top = k => (k + 2) * u;              // von oben
    const bot = k => H - (k + 4) * u;          // von unten (Hinweise)
    hintPulse += 0.05;
    const pulse = 0.55 + 0.45 * Math.sin(hintPulse * 1.6);
    const hint = (t, k, o = {}) => text(t, cx, bot(k), sz(o.size || 25), { halo: true, rot: 0, color: "#3a3936", ...o });

    if (state === "intro" || state === "teaser") {
      const T = state === "intro" ? introT : 99;
      const p1 = clamp((T - 0.5) / 1.2, 0, 1), p2 = clamp((T - 1.6) / 0.8, 0, 1), p3 = clamp((T - 3.4) / 1.1, 0, 1);
      text("Post für dich!", cx, top(10), sz(46), { rot: -0.035, halo: true, progress: p1 });
      text("Du bist eingeladen …", cx, top(19), sz(28), { rot: -0.02, halo: true, progress: p2 });
      hint("tippe, um mehr zu erfahren", 2, { size: 28, alpha: state === "intro" ? 1 : 0.45 + 0.55 * pulse, progress: p3, color: INK });
      return;
    }
    if (state === "ready") {
      text("Nochmal?", cx, top(10), sz(40), { halo: true });
      rules(sz, hint);
      hint("tippen & gedrückt halten", 2, { size: 27, alpha: pulse, color: INK });
      return;
    }
    if (state === "inrun") {
      const toEdge = EDGE - sk.x;
      text(Math.round(sk.v * 3.6) + " km/h", cx, top(10), sz(38), { halo: true });
      if (attempts === 1 && toEdge >= 20) rules(sz, hint);
      if (toEdge < 20) hint(pressed ? "…und jetzt LOSLASSEN!" : "Absprung!", 2, { size: 32, color: INK });
      else hint(pressed ? "Hocke – schneller!" : "gedrückt halten = Schuss!", 2, { size: 30, color: INK, alpha: pressed ? 1 : pulse });
      return;
    }
    if (state === "air") {
      const dist = Math.max(0, sk.x - EDGE);
      text(dist.toFixed(1).replace(".", ",") + " m", cx, top(10), sz(42), { halo: true });
      if (now < popShowUntil) text(popQuality, cx, top(19), sz(24), { halo: true, color: "#4a4946" });
      hint(pressed ? "Landung …" : "fliegen lassen – zur Landung drücken!", 2, { size: 28, color: INK, alpha: pressed ? 1 : pulse });
      return;
    }
    if (["landed", "crashed", "result", "hut", "roof", "drop"].includes(state)) {
      if (!result) return;
      if (result.landed) {
        text(result.distance.toFixed(1).replace(".", ",") + " m", cx, top(10), sz(48), { halo: true });
        const d = result.distance;
        const say = result.hut ? "VOLL IN DIE HÜTTE GEBRETTERT!" : result.roof ? "Auf dem Dach gelandet! Respekt!" : d > HUT_X - EDGE ? "Über die Hütte geflogen! Legende!" : d < 20 ? "Hüpfer. Immerhin gestanden!" : d < 80 ? "Ausbaufähig …" : d < 180 ? "Gar nicht schlecht!" : d < 300 ? "Starker Sprung!" : d < 420 ? "Wahnsinn!" : "Abgehoben! Fast an der Hütte!";
        text(say, cx, top(19), sz(28), { halo: true });
      } else {
        text(result.roof ? "Bruchlandung auf dem Dach!" : "Voll auf die Schnauzn!", cx, top(10), sz(36), { halo: true, rot: -0.04 });
        if (state === "crashed") hint("(bei der Landung gedrückt halten)", 2, { size: 24 });
      }
    }
  }
  function rules(sz, hint) {
    hint("bei der Landung wieder drücken!", 15, { size: 22 });
    hint("loslassen = abspringen & fliegen", 21, { size: 22 });
    hint("halten = Schuss fahren", 27, { size: 22 });
  }
  const fmt = n => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");

  // ---------- Eingabe
  function down(e) {
    if (e) e.preventDefault();
    if (Game.paused) return;
    if (pressed) return;
    pressed = true; pressAt = now;
    if (state === "intro") { introT = INTRO_END; state = "teaser"; pressed = false; return; }
    if (state === "teaser" || state === "ready") { start(); return; }
    if (state === "result") { pressed = false; }
  }
  function up() {
    if (!pressed) return;
    pressed = false;
    if (state === "inrun") releaseX = sk.x;
  }
  canvas.addEventListener("pointerdown", e => { try { canvas.setPointerCapture(e.pointerId); } catch {} down(e); });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  window.addEventListener("keydown", e => { if ((e.code === "Space" || e.code === "Enter") && !e.repeat && !Game.paused && document.activeElement === document.body) down(e); });
  window.addEventListener("keyup", e => { if (e.code === "Space" || e.code === "Enter") up(); });
  window.addEventListener("blur", up);

  // ---------- Loop
  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(2.5, window.devicePixelRatio || 1);
    W = Math.max(10, Math.round(r.width * DPR)); H = Math.max(10, Math.round(r.height * DPR));
    canvas.width = W; canvas.height = H; S = Math.min(W, H * 0.66) / VIEW_W;
    paperTex = makePaper(W, H);
    PAPER_P = ctx.createPattern(paperTex, "no-repeat");
    try { document.documentElement.style.setProperty("--paper-img", `url(${paperTex.toDataURL("image/jpeg", 0.82)})`); } catch {}
    if (state === "intro" || state === "teaser" || state === "ready") Object.assign(cam, homeCam());
    ctx.lineCap = "round"; ctx.lineJoin = "round";
  }
  window.addEventListener("resize", resize);

  let last = performance.now(), acc = 0, boilT = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!Game.paused) {
      now += dt; acc += dt; boilT += dt;
      if (boilT > 0.14) { boilT = 0; boil = (boil + 1) % 3; }
      while (acc >= DT) { physics(DT); acc -= DT; }
      const tb = document.getElementById("toBack");
      const showTb = false; // nur über die Knöpfe nach dem Sprung zur Einladung
      if (tb.hidden === showTb) tb.hidden = !showTb;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      render(dt);
    }
    requestAnimationFrame(frame);
  }

  const Game = window.Game = {
    paused: false,
    onResult: null, onFlipRequest: null, flipLabel: null,
    toReady() { resetRun(); state = "ready"; Object.assign(cam, homeCam()); },
    state: () => state,
    makePaper: (w, h) => makePaper(w, h),
    _dbg: () => ({ surf: Math.max(groundY(sk.x), roofTop(sk.x) !== null && sk.y >= landY(HUT_X) + EAVE_H - 0.6 ? landY(HUT_X) + roofTop(sk.x) : -1e9), state, pop: popQuality, pressed, rel: releaseX, x: sk.x, y: sk.y, ground: groundY(sk.x), v: sk.v, vy: sk.vy, result }),
  };

  resetRun();
  const go = () => { resize(); requestAnimationFrame(t => { last = t; frame(t); }); };
  (document.fonts && document.fonts.load) ? Promise.race([document.fonts.load('400 30px Reenie'), new Promise(r => setTimeout(r, 1500))]).then(go) : go();
})();
