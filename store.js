// Speichern von Zusagen und Punkten – Supabase (wenn konfiguriert) oder lokal (Demo).
(function () {
  const C = window.INVITE_CONFIG || {};
  const LS = window.localStorage;
  const get = (k, d) => { try { const v = LS.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch {} };

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }
  let device = get("m40.device", null);
  if (!device) { device = uuid(); set("m40.device", device); }

  const remote = !!(C.supabaseUrl && C.supabaseKey);

  async function rpc(fn, args) {
    const res = await fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { apikey: C.supabaseKey, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(fn + ": " + res.status + " " + (await res.text()));
    const t = await res.text();
    return t ? JSON.parse(t) : null;
  }

  // ---- lokaler Demo-Speicher
  function localBoard() {
    const scores = get("m40.demo.scores", []);
    const best = {};
    for (const s of scores) if (!best[s.device] || s.points > best[s.device].points) best[s.device] = s;
    return Object.values(best).sort((a, b) => b.points - a.points)
      .map((s, i) => ({ rank: i + 1, name: s.name, points: s.points, distance: s.distance, is_me: s.device === device }));
  }

  window.Store = {
    remote,
    device,
    profile: () => get("m40.profile", null),          // {name, attending, persons, message}
    name: () => (get("m40.profile", null) || {}).name || get("m40.name", ""),
    saveName: n => set("m40.name", n),
    saveProfile: p => set("m40.profile", p),
    best: () => get("m40.best", null),                 // {points, distance}
    saveBest: b => set("m40.best", b),

    async submitRsvp(p) {
      set("m40.profile", p);
      if (!remote) return;
      await rpc("submit_rsvp", {
        p_device: device, p_name: p.name, p_attending: p.attending,
        p_persons: p.attending ? p.persons : 0, p_message: p.message || null,
        p_bring: p.bring ? (p.bring + (p.bringWhat ? ": " + p.bringWhat : "")) : null,
      });
    },
    async submitScore(name, points, distance) {
      if (!remote) {
        const s = get("m40.demo.scores", []); s.push({ device, name, points, distance }); set("m40.demo.scores", s);
        return;
      }
      await rpc("submit_score", { p_device: device, p_name: name, p_points: points, p_distance: distance });
    },
    async leaderboard() {
      if (!remote) return localBoard();
      return (await rpc("leaderboard", { p_device: device, p_limit: 300 })) || [];
    },
  };
})();
