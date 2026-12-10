// Rückseite: Einladungstext, Zusage, Highscore, Umdrehen.
(function () {
  "use strict";
  const C = window.INVITE_CONFIG;
  const $ = id => document.getElementById(id);
  const card = $("card");
  const fmt = n => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---- Fakten eintragen
  $("hostName").textContent = C.host;
  $("fDate").textContent = C.dateLabel;
  $("fTime").textContent = C.timeLabel;
  $("fStreet").textContent = C.street;
  $("fFloor").textContent = C.floor;
  $("fCity").textContent = C.city;
  $("fMotto").textContent = C.motto;
  $("fAge").textContent = C.ageLimit;
  // handgezeichneter, leicht wackeliger Zwinker-Smiley
  $("fAge").insertAdjacentHTML("beforeend", '<svg class="smiley" viewBox="0 0 40 40" aria-label="Zwinker-Smiley"><path d="M20 3.5 C30 3 37 10 36.5 20 C36 30 29 37 19.5 36.5 C10 36 3.5 29.5 4 19.5 C4.5 10.5 10.5 4 20.5 3.8"/><path d="M12.5 15.5 C13 14.8 14.6 14.6 15.4 15.6"/><path d="M25 13.5 L25.3 18"/><path d="M11 24 C14 30 25 31.5 29.5 23.5"/></svg>');
  $("fMap").href = C.mapsUrl || "https://maps.google.com/?q=" + encodeURIComponent(C.street + ", " + C.city);
  $("fMap2").href = $("fMap").href;
  $("demoNote").hidden = Store.remote;

  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//manu40//DE", "BEGIN:VEVENT",
    "UID:manu40-" + C.icsStart + "@invite", "DTSTAMP:20261208T000000Z",
    "DTSTART:" + C.icsStart, "DTEND:" + C.icsEnd,
    "SUMMARY:Reinfeiern in " + C.host + "s " + C.age + "er – " + C.motto,
    "LOCATION:" + (C.street + " (" + C.floor + ")\\, " + C.city),
    "DESCRIPTION:Motto: " + C.motto + "\\n" + C.ageLimit,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  $("ics").href = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);

  // ---- Einladung als Bild
  async function inviteImage() {
    const w = 1080, h = 1620, c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.drawImage(Game.makePaper(w, h), 0, 0);
    await document.fonts.load("400 60px Reenie");
    const ink = "#161616", soft = "#5f5d59";
    const T = (t, x, y, size, o = {}) => { g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.font = `400 ${size}px Reenie, cursive`; g.fillStyle = o.color || ink; g.textAlign = o.align || "left"; g.textBaseline = "alphabetic"; g.fillText(t, 0, 0); g.restore(); };
    const L = (pts, lw = 3, col = ink) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = "round"; g.beginPath(); pts.forEach(([x, y], i) => { x += (Math.random() - .5) * 2; y += (Math.random() - .5) * 2; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    // Briefmarke (aus dem SVG auf der Rückseite)
    try {
      const svg = document.querySelector(".stamp").cloneNode(true);
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg"); svg.setAttribute("width", "208"); svg.setAttribute("height", "256");
      const st = document.createElement("style"); st.textContent = ".st-num{font:800 30px Georgia,serif;fill:#c8312b;stroke:#fbf8ef;stroke-width:1.5px;paint-order:stroke}.st-txt{font:700 6.4px Arial,sans-serif;letter-spacing:.6px;fill:#1e2a38}";
      svg.prepend(st);
      const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      g.save(); g.translate(880, 190); g.rotate(0.1); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = 10; g.shadowOffsetY = 4; g.drawImage(img, -104, -128); g.restore();
    } catch (e) { console.warn(e); }
    T("Einladung zum Reinfeiern", 90, 450, 96, { rot: -0.015 });
    T("in " + C.host + "s 40er", 90, 565, 104, { rot: -0.01 });
    L([[90, 640], [400, 636], [700, 642], [990, 637]], 3);
    const rows = [["Wann", C.dateLabel], ["", C.timeLabel], ["Wo", C.street + ", " + C.floor], ["", C.city], ["Motto", C.motto], ["Mindestalter", C.ageLimit]];
    let y = 750;
    for (const [k, v] of rows) {
      if (k) T(k, 90, y, 52, { color: soft });
      T(v, 390, y, 68);
      if (k === "Mindestalter") { // gezeichneter Smiley hinter dem Text
        g.font = "400 68px Reenie, cursive"; const sx = 390 + g.measureText(v).width + 50, sy = y - 22, r0 = 26;
        const circ = []; for (let a = 0; a <= 6.6; a += 0.35) circ.push([sx + Math.cos(a - 1.6) * r0 * (1 + Math.sin(a * 3) * 0.04), sy + Math.sin(a - 1.6) * r0]);
        L(circ, 3);
        L([[sx - 12, sy - 8], [sx - 6, sy - 10], [sx - 2, sy - 7]], 3); L([[sx + 9, sy - 13], [sx + 9, sy - 4]], 3);
        L([[sx - 14, sy + 8], [sx - 4, sy + 16], [sx + 8, sy + 15], [sx + 15, sy + 6]], 3);
      }
      y += 84;
    }
    // kleine Skizze: Berge, Hügel, Tannen
    const by = 1470;
    L([[0, by - 40], [120, by - 170], [200, by - 90], [330, by - 250], [450, by - 110], [560, by - 200], [690, by - 70], [820, by - 220], [960, by - 100], [1080, by - 160]], 2.5, "#8d8b86");
    L([[0, by + 30], [300, by - 10], [620, by + 40], [1080, by - 20]], 3.5);
    const tree = (x, y0, s) => { L([[x, y0], [x, y0 - 18 * s]], 3); for (let i = 0; i < 3; i++) { const b0 = y0 - 14 * s - i * 26 * s, ww = (46 - i * 11) * s; L([[x - ww, b0], [x, b0 - 44 * s], [x + ww, b0]], 3); } };
    tree(150, by + 18, 1.1); tree(240, by + 8, 0.8); tree(820, by + 6, 1.2); tree(930, by - 4, 0.9);
    T(location.host + location.pathname.replace(/index\.html$/, ""), w / 2, 1575, 40, { color: soft, align: "center" });
    return new Promise(res => c.toBlob(res, "image/png"));
  }
  $("saveImg").addEventListener("click", async () => {
    const btn = $("saveImg").querySelector("span"), old = btn.textContent;
    btn.textContent = "Moment …";
    try {
      const blob = await inviteImage();
      const file = new File([blob], "Einladung-Manu-40.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: "Einladung zu Manus 40." });
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
    } catch (e) { if (e && e.name !== "AbortError") console.warn(e); }
    btn.textContent = old;
  });

  // ---- Papier der Rückseite in voller Länge erzeugen
  let paperH = 0, paperW = 0, paperT = null;
  function backPaper() {
    const el = $("backPaper"), w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h || (Math.abs(h - paperH) < 40 && w === paperW)) return;
    paperH = h; paperW = w;
    const k = Math.min(1.5, window.devicePixelRatio || 1);
    try { el.style.setProperty("--back-img", `url(${Game.makePaper(Math.round(w * k), Math.round(h * k)).toDataURL("image/jpeg", 0.82)})`); } catch (e) { console.warn(e); }
  }
  if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(paperT); paperT = setTimeout(backPaper, 250); }).observe($("backPaper"));

  // ---- Umdrehen
  let lastResult = null;
  let unsent = null; // bester gelandeter Sprung, der noch keinen Namen hat

  function flipToBack() {
    card.classList.add("flipped");
    setTimeout(() => { Game.paused = true; }, 950);
    renderBack();
    $("backScroll").scrollTop = 0;
  }
  function flipToFront() {
    Game.paused = false;
    Game.toReady();
    card.classList.remove("flipped");
  }
  Game.onFlipRequest = flipToBack;
  $("toBack").addEventListener("click", e => { e.stopPropagation(); flipToBack(); });
  $("again").addEventListener("click", flipToFront);
  $("toBoard") && $("toBoard").addEventListener("click", () => {
    const sc = $("backScroll"), b = document.querySelector(".board");
    sc.scrollTo({ top: b.offsetTop - 12, behavior: "smooth" });
  });

  // ---- Ergebnis-Karte nach jedem Sprung (Loop: nochmal oder weiter)
  const panel = $("resultPanel");
  let panelTimer = null;
  function hidePanel() { panel.hidden = true; clearTimeout(panelTimer); }
  async function showPanel(r) {
    const best = Store.best();
    let rows = [];
    try { rows = await Store.leaderboard(); } catch (e) { console.warn(e); }
    const mine = r.landed ? r.points : null;
    // Platz, den dieser Sprung hätte (gegen alle anderen Bestwerte)
    const others = rows.filter(x => !x.is_me);
    let html = "";
    if (r.landed) {
      const rank = others.filter(x => x.points > mine).length + 1, n = others.length + 1;
      const isBest = !best || mine >= best.points;
      html = rank === 1 ? `<b>Platz 1!</b> <span class="crown"></span><br>Du führst die Highscore an!`
        : `<b>Platz ${rank}</b> von ${n}` + (rank > 1 ? `<br>Noch ${fmt(others[rank - 2].points - mine + 0.1)} Punkte bis Platz ${rank - 1}.` : "");
      if (!isBest) html += `<br><small>Dein Bestwert bleibt ${fmt(best.points)} Punkte.</small>`;
    } else {
      html = best
        ? `<b>Voll auf die Schnauzn!</b><br>Zählt leider nicht.<br>Dein Bestwert bleibt ${fmt(best.points)} Punkte.`
        : `<b>Voll auf die Schnauzn!</b><br>Mindestanforderung für Manus 40er: eine saubere Landung.<br>Wer das nicht schafft, kriegt auch kein Après-Ski!`;
    }
    $("rpRank").innerHTML = html;
    // Top 5 + eigener (geplanter) Platz
    const list = others.slice();
    const ghostPts = Math.max(mine || 0, best ? best.points : 0);
    if (ghostPts > 0) list.push({ name: Store.name() || "Du", points: ghostPts, ghost: true });
    list.sort((a, b) => b.points - a.points);
    const li = (x, i) => `<li class="${x.ghost ? "ghost" : ""}" ${x.ghost ? 'role="button" tabindex="0" data-me="1"' : ""}><span class="rk">${i + 1}.</span><span class="nm">${esc(x.name)}</span><span class="pt">${fmt(x.points)}</span></li>`;
    const gi = list.findIndex(x => x.ghost);
    // ganze Liste, scrollbar, eigener Platz in die Mitte gescrollt
    $("rpTop").innerHTML = list.map(li).join("");
    const meLi = $("rpTop").querySelector("li.ghost");
    if (meLi) requestAnimationFrame(() => { const box = $("rpTop"); box.scrollTop = Math.max(0, meLi.offsetTop - box.clientHeight / 2 + meLi.offsetHeight / 2); });
    $("rpNext").querySelector("span").textContent = "Lieber Après-Ski";
    $("rpName").hidden = true;
    const meRow = $("rpTop").querySelector("[data-me]");
    if (meRow) meRow.onclick = meRow.onkeydown = ev => {
      if (ev.type === "keydown" && ev.key !== "Enter") return;
      $("rpNameIn").value = Store.name(); $("rpName").hidden = false; $("rpNameIn").focus();
    };
    // Noch kein Name: Feld gleich anzeigen
    if (r.landed && !Store.name()) $("rpName").hidden = false;
    const noLanding = !Store.best(), noName = !Store.name();
    const locked = noLanding || noName;
    $("rpNext").hidden = locked; $("rpLock").hidden = !locked;
    $("rpLock").textContent = noLanding ? "Die Einladung gibt es erst nach der ersten Landung." : "Trag deinen Namen ein, dann geht's zum Après-Ski.";
    $("rpAgain").querySelector("span").textContent = noLanding ? "Nochmal – diesmal mit Landung!" : "Nochmal fahren";
    panel.hidden = false;
  }
  $("rpName").addEventListener("submit", async e => {
    e.preventDefault();
    const nm = $("rpNameIn").value.trim().replace(/\s+/g, " ");
    if (nm.length < 2) { $("rpNameIn").focus(); return; }
    Store.saveName(nm);
    $("name").value = nm;
    const prof = Store.profile();
    if (prof && prof.name !== nm) { try { await Store.submitRsvp({ ...prof, name: nm }); } catch (err) { console.warn(err); } }
    const best = unsent || Store.best();
    try { if (best) await Store.submitScore(nm, best.points, best.distance); unsent = null; } catch (err) { console.warn(err); }
    unlock();
    if (lastResult) showPanel(lastResult);
    loadBoard();
  });
  $("rpAgain").addEventListener("click", e => { e.stopPropagation(); hidePanel(); Game.toReady(); });
  $("rpNext").addEventListener("click", e => { e.stopPropagation(); hidePanel(); flipToBack(); });
  $("toBack").addEventListener("click", hidePanel);

  Game.onResult = async r => {
    lastResult = r;
    panelTimer = setTimeout(() => showPanel(r), 700);
    if (!r.landed) return;
    const best = Store.best();
    if (!best || r.points > best.points) Store.saveBest({ points: r.points, distance: r.distance });
    const nm = Store.name();
    if (nm) {
      try { await Store.submitScore(nm, r.points, r.distance); } catch (e) { console.warn(e); }
    } else if (!unsent || r.points > unsent.points) unsent = r;
  };

  function renderScore() {
    const best = Store.best();
    let h = "";
    if (lastResult) {
      h = lastResult.landed
        ? `Dein Sprung: <b>${fmt(lastResult.distance)} m</b>`
        : `Dein Sprung: <b>voll auf die Schnauzn</b> – ohne Landung keine Punkte.`;
      if (best && (!lastResult.landed || best.points > lastResult.points)) h += `<br>Dein Bestwert: ${fmt(best.points)} Punkte`;
    } else if (best) h = `Dein Bestwert: <b>${fmt(best.points)} Punkte</b>`;
    $("myScore").innerHTML = h;
  }

  // ---- Formular
  let persons = 1;
  const form = $("rsvp");
  function setPersons(n) { persons = Math.max(1, Math.min(4, n)); $("persons").textContent = persons; }
  $("pMinus").onclick = () => setPersons(persons - 1);
  $("pPlus").onclick = () => setPersons(persons + 1);
  function attValue() { const el = form.querySelector('input[name="att"]:checked'); return el ? el.value : null; }
  function bringValue() { const el = form.querySelector('input[name="bring"]:checked'); return el ? el.value : ""; }
  function syncPersons() {
    const no = attValue() === "no";
    $("personsRow").classList.toggle("hide", no);
    $("bringRow").classList.toggle("hide", no);
    $("bringWhat").hidden = !bringValue();
  }
  form.addEventListener("change", syncPersons);

  function showForm(prefill) {
    form.hidden = false; $("thanks").hidden = true;
    if (prefill) {
      $("name").value = prefill.name || "";
      $("msg").value = prefill.message || "";
      setPersons(prefill.persons || 1);
      const br = form.querySelector(`input[name="bring"][value="${prefill.bring || ""}"]`); if (br) br.checked = true;
      $("bringWhat").value = prefill.bringWhat || "";
      const r = form.querySelector(`input[name="att"][value="${prefill.attending ? "yes" : "no"}"]`);
      if (r) r.checked = true;
    }
    syncPersons();
  }
  function showThanks(p) {
    form.hidden = true; $("thanks").hidden = false;
    const first = p.name.split(" ")[0];
    $("thanksTitle").textContent = p.attending ? `Juhu, ${first}!` : `Schade, ${first}!`;
    $("thanksText").textContent = p.attending
      ? `Du bist dabei${p.persons > 1 ? ` – mit ${p.persons} Personen` : ""}${p.bring ? ` und bringst was ${p.bring === "süß" ? "Süßes" : "Salziges"} mit` : ""}. Ich freu mich riesig!`
      : `Danke fürs Bescheidgeben – wir trinken einen auf dich.`;
  }
  $("edit").onclick = () => showForm(Store.profile());

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("name").value.trim().replace(/\s+/g, " ");
    const att = attValue();
    $("err").textContent = "";
    if (!att) { $("err").textContent = "Sag kurz, ob du kommst."; return; }
    if (name.length < 2) { $("err").textContent = "Bitte trag deinen Namen ein."; $("name").focus(); return; }
    const yes = att === "yes", bring = yes ? bringValue() : "";
    const p = { name, attending: yes, persons: yes ? persons : 0, message: $("msg").value.trim(), bring, bringWhat: bring ? $("bringWhat").value.trim() : "" };
    const btn = $("send"); btn.disabled = true; btn.querySelector("span").textContent = "sende …";
    try {
      await Store.submitRsvp(p);
      const best = unsent || Store.best();
      if (best) { await Store.submitScore(p.name, best.points, best.distance); unsent = null; }
      showThanks(p);
      loadBoard();
    } catch (err) {
      console.error(err);
      $("err").textContent = "Hat nicht geklappt – Internet da? Bitte nochmal versuchen.";
    } finally {
      btn.disabled = false; btn.querySelector("span").textContent = "Abschicken";
    }
  });

  // ---- Highscore
  let boardRows = [];
  const podiumHtml = rows => {
    const slot = (r, cls) => r
      ? `<div class="pod ${cls} ${r.is_me ? "me" : ""}"><div class="who">${esc(r.name)}</div><div class="sc">${fmt(r.points)} P · ${fmt(r.distance)} m</div><div class="blk">${r.rank}</div></div>`
      : `<div class="pod ${cls} empty"><div class="blk"></div></div>`;
    return slot(rows[1], "p2") + slot(rows[0], "p1") + slot(rows[2], "p3");
  };
  const rowHtml = r => `<li class="${r.is_me ? "me" : ""}"><span class="rk">${r.rank}.</span><span class="nm">${esc(r.name)}</span><span class="ds">${fmt(r.distance)} m</span><span class="pt">${fmt(r.points)}</span></li>`;

  function renderList() {
    const q = "";
    const rest = boardRows.slice(3);
    const ol = $("board");
    ol.innerHTML = rest.length ? rest.map(rowHtml).join("") : `<li class="none">${q ? "Niemand gefunden." : ""}</li>`;
    $("listBox").hidden = !rest.length && !q;
    const meEl = ol.querySelector("li.me"), box = $("listBox");
    if (meEl && !q) box.scrollTop = Math.max(0, meEl.offsetTop - box.clientHeight / 2 + meEl.offsetHeight / 2);
    else box.scrollTop = 0;
  }

  async function loadBoard() {
    try {
      boardRows = await Store.leaderboard();
      const n = boardRows.length;
      if (!n) {
        $("boardMeta").textContent = "Noch keine Landung – sei die/der Erste!";
        $("podium").innerHTML = ""; $("listBox").hidden = true; $("boardMe").textContent = "";
        return;
      }
      const top = boardRows[0];
      const longest = boardRows.reduce((a, r) => (r.distance > a.distance ? r : a), top);
      $("boardMeta").textContent = `${n} ${n === 1 ? "Springer" : "Springer"} · Schanzenrekord ${fmt(longest.distance)} m (${longest.name.split(" ")[0]})`;
      $("podium").innerHTML = podiumHtml(boardRows);
      renderList();
      const me = boardRows.find(r => r.is_me);
      $("boardMe").innerHTML = me
        ? `Du bist auf <b>Platz ${me.rank}</b> von ${n}.` + (me.rank > 1 ? ` Noch ${fmt(boardRows[me.rank - 2].points - me.points + 0.1)} Punkte bis Platz ${me.rank - 1}.` : " Du führst!")
        : (Store.profile() ? "" : "Trag oben deinen Namen ein, dann kommst du mit deinem Sprung in die Liste.");
    } catch (e) {
      console.error(e);
      $("boardMeta").textContent = "Highscore gerade nicht erreichbar.";
    }
  }

  function renderBack() {
    renderScore();
    loadBoard();
  }

  // Wer schon mal gelandet ist, darf die Karte jederzeit umdrehen
  // nur freischalten – sichtbar ist der Link nur auf der Startansicht (game.js)
  const unlock = () => { $("toBack").dataset.ok = Store.best() && Store.name() ? "1" : ""; };
  unlock();

  // Startzustand Rückseite
  if (Store.name()) $("name").value = Store.name();
  const prof0 = Store.profile();
  if (prof0 && prof0.name) showThanks(prof0); else showForm(null);

  // Nach dem ersten Spiel anderer Hinweis
  Game.flipLabel = "";
})();
