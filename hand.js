// Handschrift aus Einzelstrichen (EMS Felix): gleiche Strichstärke bei jeder Größe.
// - Canvas: Hand.draw(...) zeichnet Text als zitternde Linien
// - HTML:  jeder Text wird automatisch in Wort-SVGs umgewandelt (MutationObserver)
(function () {
  "use strict";
  const F = window.FELIX, G = F.glyphs;
  const CAP = 500, TOP = 860, BOT = 320;           // Font-Einheiten
  const EM = CAP / 0.56;                            // 1em = so viele Einheiten (Großbuchstabe ≈ 0.56em)

  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const has = ch => ch === " " || !!G[ch];
  const adv = ch => (G[ch] ? G[ch][0] : 300);

  // Pro Buchstabe kleine Unregelmäßigkeiten (stabil je Text)
  function layout(str) {
    const r = rnd(hashStr(str) + 7);
    let x = 0; const out = [];
    for (const ch of str) {
      const g = G[ch];
      if (g) out.push({ ch, x, rot: (r() - 0.5) * 0.15, dy: (r() - 0.5) * 55, sc: 0.92 + r() * 0.16, polys: g[1] });
      x += adv(ch) * (0.97 + r() * 0.06);
    }
    return { glyphs: out, width: x };
  }

  // ---------- Canvas
  function measure(str, size) { return layout(str).width / EM * size; }
  function draw(ctx, str, x, y, size, o = {}) {
    const L = layout(str), k = size / EM, w = L.width * k;
    const boil = o.boil || 0, amp = (o.amp ?? 0.9) * (o.dpr || 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(o.rot ?? 0);
    const ox = o.align === "left" ? 0 : o.align === "right" ? -w : -w / 2;
    const base = CAP * k / 2; // y = optische Mitte der Großbuchstaben
    const pass = (color, lw, alpha) => {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.globalAlpha = alpha;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      for (let gi = 0; gi < L.glyphs.length; gi++) {
        const g = L.glyphs[gi], c = Math.cos(g.rot), s = Math.sin(g.rot);
        for (let pi = 0; pi < g.polys.length; pi++) {
          const p = g.polys[pi];
          for (let j = 0; j < p.length; j += 2) {
            const lx = (p[j] - 250) * g.sc, ly = (p[j + 1] + g.dy) * g.sc;
            let px = ox + (g.x + 250 + lx * c - ly * s) * k, py = base - (lx * s + ly * c) * k;
            const hh = Math.imul(gi * 97 + pi * 31 + j, 2654435761) ^ (boil * 40503);
            px += (((hh >>> 3) & 255) / 255 - 0.5) * amp; py += (((hh >>> 11) & 255) / 255 - 0.5) * amp;
            j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
        }
      }
      ctx.stroke();
    };
    const lw = (o.weight >= 600 ? 2.3 : 1.6) * (o.dpr || 1) * (o.lw || 1);
    if (o.halo) pass(o.haloColor || "#fdfcf8", lw + 5 * (o.dpr || 1), 1);
    pass(o.color || "#161616", lw, o.alpha ?? 1);
    ctx.restore();
    return w;
  }

  // ---------- HTML
  const SKIP = new Set(["INPUT", "TEXTAREA", "SCRIPT", "STYLE", "SVG", "CANVAS", "OPTION", "TITLE", "NOSCRIPT", "OUTPUT"]);
  const NS = "http://www.w3.org/2000/svg";
  function wordSvg(word) {
    const L = layout(word);
    const svg = document.createElementNS(NS, "svg");
    const wU = Math.max(1, L.width);
    svg.setAttribute("viewBox", `0 ${-TOP} ${wU.toFixed(0)} ${TOP + BOT}`);
    svg.setAttribute("aria-hidden", "true");
    svg.style.width = (wU / EM).toFixed(3) + "em";
    svg.style.height = ((TOP + BOT) / EM).toFixed(3) + "em";
    svg.style.verticalAlign = (-BOT / EM).toFixed(3) + "em";
    let d = "";
    for (const g of L.glyphs) {
      const c = Math.cos(g.rot), s = Math.sin(g.rot);
      for (const p of g.polys) {
        for (let j = 0; j < p.length; j += 2) {
          const lx = (p[j] - 250) * g.sc, ly = (p[j + 1] + g.dy) * g.sc;
          const px = g.x + 250 + lx * c - ly * s, py = -(lx * s + ly * c);
          d += (j ? "L" : "M") + px.toFixed(0) + " " + py.toFixed(0);
        }
      }
    }
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  }
  function convertTextNode(tn) {
    const text = tn.nodeValue;
    if (!text || !text.trim()) return;
    const frag = document.createDocumentFragment();
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); continue; }
      const span = document.createElement("span");
      span.className = "hw"; span.setAttribute("aria-label", part); span.setAttribute("role", "text");
      // Läufe aus darstellbaren / nicht darstellbaren Zeichen
      let run = "", ok = null;
      const flush = () => {
        if (!run) return;
        if (ok) span.appendChild(wordSvg(run));
        else { const f = document.createElement("span"); f.className = "hw-fb"; f.textContent = run; span.appendChild(f); }
        run = "";
      };
      for (const ch of part) { const h = has(ch); if (ok !== null && h !== ok) flush(); ok = h; run += ch; }
      flush();
      frag.appendChild(span);
    }
    tn.parentNode.replaceChild(frag, tn);
  }
  function skipEl(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (SKIP.has(e.tagName) || SKIP.has(e.nodeName.toUpperCase()) || (e.classList && (e.classList.contains("hw") || e.classList.contains("nohand")))) return true;
    }
    return false;
  }
  function convert(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (root.parentElement && !skipEl(root.parentElement)) convertTextNode(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.nodeValue.trim() && !skipEl(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(convertTextNode);
  }
  function auto(root) {
    convert(root);
    new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === "characterData") convert(m.target);
        else m.addedNodes.forEach(n => convert(n));
      }
    }).observe(root, { childList: true, subtree: true, characterData: true });
  }

  window.Hand = { measure, draw, convert, auto };
})();
