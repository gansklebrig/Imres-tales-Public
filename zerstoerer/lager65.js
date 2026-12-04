/* Ezekiel – The Destroyer · W65 Lager: Das Lager füllt sich Schritt für Schritt
   Neuer Spielstand: Beim ersten Besuch ist das Lager fast leer – Lagerfeuer, Waffenständer, Tor, Rex. Die Plätze der Gefährten
   sind sichtbar verwaist (kalte Esse unter der Plane, leere Bühne, verlassenes Nachtlager, kalter Steinkreis).
   Barradin, Friedrich, Echo und Nundro sind Ezekiel in die Feste gefolgt und stecken dort fest. Jeder wird in einem Story-Moment
   im Durchgang zwischen zwei Gebieten gefunden (Nundro auf seinem Amboss, Barradin im Käfig, Friedrich im Seil, Echo in den
   Wurzeln) und zieht danach ins Lager: Beim nächsten Besuch baut er sichtbar seinen Platz auf und sagt in einem Satz, wozu er gut ist.
   Reihenfolge nach Nutzen: Nundro (Splitter → Schmiede) → Barradin (Fundbuch) → Friedrich (Aufträge, Übungspuppe, Kartentisch)
   → Echo (Aufträge, Schädelaltar, Wandlungsbaum, Altar der Härte). Erst wenn alle vier da sind, tauchen in der Feste die
   Gefangenen aus lager.js auf (Edda, Quirin, Lotte …) und der Bauplatz im Westen öffnet sich.
   Rückfallebene: Wer den Moment verpasst, findet die Figur spätestens nach N Läufen von selbst im Lager (FB).
   Alte Spielstände (schon gespielt): alles sofort frei, einmal ein kurzer Gruß. Online: Story-Momente nur beim Gastgeber,
   der Gast sieht die Szene; im Lager des Gasts gilt der Stand des Gastgebers (nichts wird beim Gast gespeichert).
   Speicher: Z.meta.w65 = { v, alt, frei:{id:Lauf}, wie:{id}, gesehen:{id:1}, gruss } – nur Erweiterung.
   Farben: Glut, Ocker, Gold, Erdtöne – kein Blau. Grafikstufe 0: wenige Partikel, kein Schein. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.w65) return;
  const T = Z.TILE || 16, L = v => Z.L(v), FX = Z.fx, A = Z.audio;
  const lo = () => !!(Z.gq && Z.gq.level === 0);
  const ui = () => Z.ui || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const later = (fn, ms) => window.setTimeout(fn, ms);
  const snd = (k, o) => { try { A && A.play && A.play(k, o || {}); } catch (_) {} };

  /* ======================= GEFÄHRTEN ======================= */
  /* min: frühester Lauf (Meta-Läufe) für den Story-Moment, fb: spätestens ab so vielen Läufen kommt die Figur von selbst. */
  const GEF = [
    {
      id: "nundro", n: "Nundro", r: ["Schmied", "Smith"], props: ["A"], min: 99, fb: 1, art: "amboss", col: "#c86a2a", lager: true,
      platz: ["Kalte Esse", "Cold forge"],
      leer: ["Hier hat Nundro gehämmert. Die Esse ist kalt, der Amboss fehlt. Er hat ihn doch nicht etwa mitgenommen?", "This is where Nundro hammered. The forge is cold, the anvil is gone. He didn't take it with him, did he?"],
      szene: [["n", ["Da bist du. Hab den Amboss aus der Feste geholt. Durch drei Tore. Frag nicht.", "There you are. Fetched the anvil out of the keep. Through three gates. Don't ask."]], ["z", ["… Gut.", "… Good."]]],
      chronik: ["Nundro hat sich nicht verlaufen. Er ist nur sehr gründlich im Kreis gegangen. Mit einem Amboss auf dem Rücken. Als er dich zurückkommen sah, kam er auch.", "Nundro did not get lost. He just walked in a very thorough circle. With an anvil on his back. When he saw you come back, so did he."],
      selbst: ["Nundro hat sich nicht verlaufen. Er ist nur sehr gründlich im Kreis gegangen. Mit einem Amboss auf dem Rücken. Als er dich zurückkommen sah, kam er auch.", "Nundro did not get lost. He just walked in a very thorough circle. With an anvil on his back. When he saw you come back, so did he."],
      nutzen: ["Seelensplitter her – dann mach ich Ezekiel dauerhaft stärker. Schärfen, Zähigkeit, Tränke.", "Bring me soul shards – and I'll make Ezekiel stronger for good. Sharpening, toughness, potions."],
      kurz: ["Schmiede · Seelensplitter ausgeben", "Forge · spend soul shards"]
    },
    {
      id: "barradin", n: "Barradin", r: ["Barde", "Bard"], props: ["B"], min: 0, fb: 2, art: "kaefig", col: "#a04aa0",
      platz: ["Leere Bühne", "Empty stage"],
      leer: ["Eine Kiste, ein Hocker, kein Barde. Es ist erstaunlich still hier.", "A crate, a stool, no bard. It is remarkably quiet here."],
      szene: [["n", ["Ezekiel! Ich bin nicht gefangen. Ich prüfe die Akustik dieses Käfigs. Sie ist … beengt.", "Ezekiel! I'm not trapped. I'm testing the acoustics of this cage. They're… cramped."]], ["z", ["… Gut.", "… Fine."]], ["n", ["„Der Barde und das Gitter“ – ein Lied in drei Strophen. Du kommst in Strophe drei vor. Kurz.", "'The Bard and the Bars' – a song in three verses. You appear in verse three. Briefly."]]],
      chronik: ["Ich wurde nicht gerettet. Ich habe mich retten lassen. Das ist ein großer Unterschied, den nur Barden verstehen.", "I was not rescued. I allowed myself to be rescued. A great difference that only bards understand."],
      selbst: ["Barradin kam von allein zurück. Er behauptet, er habe den Käfig „einfach weggesungen“.", "Barradin came back on his own. He claims he simply 'sang the cage away'."],
      nutzen: ["Mein Fundbuch: jede Waffe, jeder Gegner, jeder Boss, den du gesehen hast – und wie man ihn findet.", "My ledger: every weapon, every foe, every boss you've seen – and how to find them."],
      kurz: ["Fundbuch · Waffen und Gegner", "Ledger · weapons and foes"]
    },
    {
      id: "friedrich", n: "Friedrich", r: ["Waldläufer", "Ranger"], props: ["G", "Y"], karte: true, min: 1, fb: 4, art: "seil", col: "#6a8a3a",
      platz: ["Verlassenes Nachtlager", "Abandoned bedroll"],
      leer: ["Friedrichs Schlafsack. Rex schnüffelt daran und schaut zum Tor. Unter der Plane daneben: eine Karte.", "Friedrich's bedroll. Rex sniffs it and looks towards the gate. Under the tarp beside it: a map."],
      szene: [["n", ["Sag nichts. Ein Waldläufer, in seiner eigenen Schlinge. Rex hätte das nie zugelassen.", "Don't say it. A ranger, caught in his own snare. Rex would never have let that happen."]], ["z", ["… Hab nichts gesagt.", "… Didn't say anything."]], ["n", ["Danke. Ich hab Arbeit für dich. Und eine Puppe zum Üben.", "Thanks. I've got work for you. And a dummy to practise on."]]],
      chronik: ["Friedrich hing kopfüber in seiner eigenen Falle. Er sagt, er habe den Feind von oben beobachtet. Sehr lange.", "Friedrich hung upside down in his own trap. He says he was observing the enemy from above. For a very long time."],
      selbst: ["Rex hat Friedrich gefunden, nicht umgekehrt. Beide tun so, als wäre es andersherum gewesen.", "Rex found Friedrich, not the other way round. Both pretend it was the other way round."],
      nutzen: ["Aufträge für unterwegs, die Übungspuppe – und am Kartentisch siehst du, wo du schon warst.", "Tasks for the road, the training dummy – and at the map table you see where you've been."],
      kurz: ["Aufträge · Übungspuppe · Kartentisch", "Tasks · training dummy · map table"]
    },
    {
      id: "echo", n: "Echo", r: ["Druidin", "Druid"], props: ["E", "C"], stations: ["mutationen", "haerte"], min: 2, fb: 6, art: "ranken", col: "#8aa03a",
      platz: ["Kalter Steinkreis", "Cold stone circle"],
      leer: ["Ein Kreis aus Steinen, darin welker Salbei. Echo würde schimpfen.", "A ring of stones with withered sage in it. Echo would scold."],
      szene: [["n", ["Psst. Die Wurzeln und ich hatten ein Gespräch. Es ist ein bisschen … eskaliert.", "Shh. The roots and I were having a conversation. It got a bit… out of hand."]], ["z", ["…", "…"]], ["n", ["Ich weiß. Danke. Ich bring den Schädelaltar mit – und einen Baum. Frag nicht, wie.", "I know. Thank you. I'm bringing the skull altar – and a tree. Don't ask how."]]],
      chronik: ["Echo war von Wurzeln umschlungen und hat behauptet, sie verhandle. Die Wurzeln haben anders ausgesehen.", "Echo was wrapped in roots and claimed to be negotiating. The roots looked otherwise."],
      selbst: ["Echo kam barfuß aus der Feste, mit Moos im Haar. Sie sagt, die Steine hätten ihr den Weg gezeigt.", "Echo walked out of the keep barefoot, moss in her hair. She says the stones showed her the way."],
      nutzen: ["Aufträge, der Schädelaltar für mehr Härte, Gaben am Wandlungsbaum – und der Sonnenstein spricht wieder mit dir.", "Tasks, the skull altar for more hardness, gifts at the Tree of Change – and the sunstone speaks to you again."],
      kurz: ["Aufträge · Schädelaltar · Wandlungsbaum · Sonnenstein", "Tasks · skull altar · Tree of Change · sunstone"]
    }
  ];
  const BY = {}; for (const g of GEF) BY[g.id] = g;
  const PROP2G = {}; for (const g of GEF) for (const p of g.props) PROP2G[p] = g.id;
  const ST2G = {}; for (const g of GEF) for (const s of g.stations || []) ST2G[s] = g.id;

  /* ======================= SPEICHER ======================= */
  const anyPos = o => !!(o && typeof o === "object" && Object.keys(o).some(k => (+o[k] || 0) > 0));
  function schonGespielt(m) {
    if (!m) return false;
    if ((m.runs | 0) >= 2 || (m.wins | 0) > 0) return true;
    if (anyPos(m.up) || anyPos(m.wlvl) || anyPos(m.luck)) return true;
    if (m.ach && typeof m.ach === "object" && Object.keys(m.ach).length) return true;
    if (m.endings && typeof m.endings === "object" && Object.keys(m.endings).some(k => m.endings[k])) return true;
    if (m.lager && m.lager.res && typeof m.lager.res === "object" && Object.keys(m.lager.res).length) return true;
    if (m.bosses && typeof m.bosses === "object" && Object.keys(m.bosses).some(k => m.bosses[k] && (m.bosses[k].won | 0) > 0)) return true;
    return false;
  }
  function W() {
    const m = Z.meta; if (!m) return null;
    let s = m.w65;
    if (!s || typeof s !== "object" || Array.isArray(s)) {
      s = m.w65 = { v: 1, alt: schonGespielt(m) ? 1 : 0, frei: {}, wie: {}, gesehen: {}, gruss: 0 };
      if (s.alt) { for (const g of GEF) { s.frei[g.id] = m.runs | 0; s.wie[g.id] = "alt"; s.gesehen[g.id] = 1; } }
    }
    for (const k of ["frei", "wie", "gesehen"]) if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = {};
    if (!Number.isFinite(s.v)) s.v = 1;
    return s;
  }
  const save = () => { try { Z.saveMeta && Z.saveMeta(); } catch (_) {} };
  const runs = () => ((Z.meta && Z.meta.runs) | 0);

  /* ======================= ONLINE ======================= */
  const OS = () => (Z.online && Z.online.S) || null;
  const gast = () => { const s = OS(); return !!(s && s.role === "guest"); };
  const hostLink = () => { const s = OS(); return s && s.role === "host" && s.playing && s.link && !s.link.closed ? s.link : null; };
  let hostStand = null; /* beim Gast: { frei:{id:1} } – nur für diese Sitzung, nie gespeichert */
  function senden(m) { const ln = hostLink(); if (!ln) return; try { ln.sendR(Object.assign({ t: "w65" }, m)); } catch (_) {} }

  /* ======================= ZUSTAND ======================= */
  function frei(id) {
    if (gast()) return hostStand ? !!hostStand.frei[id] : true;
    const s = W(); return !!(s && s.frei[id] != null);
  }
  const anzahl = () => GEF.filter(g => frei(g.id)).length;
  const alleVier = () => anzahl() >= GEF.length;
  function gefangeneGesperrt() {
    if (gast()) return !!hostStand && !GEF.every(g => hostStand.frei[g.id]);
    return !alleVier();
  }
  function bewohner() {
    const all = Object.keys(Z.LAGER_RES || {}), have = Z.lager && Z.lager.residents ? Z.lager.residents() : [];
    return { n: have.filter(id => all.includes(id)).length, max: all.length };
  }
  function stand() {
    const b = bewohner(), g = anzahl();
    return { gef: g, gefMax: GEF.length, bew: b.n, bewMax: b.max, n: g + b.n, max: GEF.length + b.max };
  }

  /* ======================= LAGER AUFBAUEN ======================= */
  /* Kleines Lager: solange noch Gefährten fehlen und niemand eingezogen ist, keine Plätze im Westen (kein Bauplatz). */
  Z.haken.aussen("hubPlan", "w65", function (a, weiter) {
    const p = weiter(a);
    try { if (p && gefangeneGesperrt() && !(p.n > 0)) { p.ext = 0; p.terrace = false; p.ground = 0; } } catch (e) { console.error("W65 Lager", e); }
    return p;
  });
  /* ankunft: Gefährten, die frei sind, aber ihren Platz noch nicht aufgebaut haben (sichtbare Bau-Animation beim Besuch) */
  function wartetAufAnkunft(id) { if (gast()) return false; const s = W(); return !!(s && s.frei[id] != null && !s.gesehen[id]); }
  function sichtbar(gid) { return frei(gid) && !wartetAufAnkunft(gid); }
  Z.haken.nach("genHub", "w65", function (lv) {
    try {
      if (!lv || !lv.hub) return;
      const weg = [];
      lv.props = (lv.props || []).filter(p => { const g = PROP2G[p.id]; if (g && p.kind === "npc" && !sichtbar(g)) { weg.push({ id: p.id, g, x: p.x, y: p.y, p }); return false; } return true; });
      lv.w65 = { weg, forge: null };
      if (weg.some(w => w.id === "A")) { const i = (lv.lights || []).findIndex(l => l.kind === "forge"); if (i >= 0) lv.w65.forge = lv.lights.splice(i, 1)[0]; }
    } catch (e) { console.error("W65 Lager", e); }
  });

  /* ======================= LAGERBESUCH ======================= */
  let besuch = null; /* { lv, q:[gid], an:null|{g,t,spot}, karte:null|interact, t } */
  function kartenOrt(lv) { const base = lv.lcore && Number.isFinite(lv.lcore.stone) ? lv.lcore.stone : (lv.start ? lv.start.x - 12 : 40); return { x: (base + 2.6) * T + 8, y: 12 * T }; }
  function lagerStart(lv) {
    besuch = { lv, q: [], an: null, t: 0, karte: null, karteOk: true, verw: [], gruss: false, wait: 1.4 };
    const s = W(), G = gast();
    /* Rückfallebene: verpasster Moment → nach N Läufen von selbst da */
    if (!G && s) {
      let neu = false;
      for (const g of GEF) if (s.frei[g.id] == null && runs() >= g.fb) { s.frei[g.id] = runs(); s.wie[g.id] = "selbst"; neu = true; }
      if (neu) save();
      for (const g of GEF) if (s.frei[g.id] != null && !s.gesehen[g.id]) besuch.q.push(g.id);
      if (!s.gruss) besuch.gruss = true;
    }
    /* Kartentisch: abgedeckt, bis Friedrich da ist */
    if (!sichtbar("friedrich")) {
      const i = (Z.interacts || []).findIndex(o => o && o.w21 === "karte");
      if (i >= 0) besuch.karte = Z.interacts.splice(i, 1)[0];
      besuch.karteOk = false;
    }
    /* Sonnenstein (Tagesprüfung): stumm, bis Echo zurück ist – sie liest die Steine */
    besuch.stein = null; besuch.steinOk = true;
    if (!sichtbar("echo")) {
      const i = (Z.interacts || []).findIndex(o => o && o.w38 === "stein");
      if (i >= 0) { besuch.stein = Z.interacts.splice(i, 1)[0]; besuch.steinOk = false; const st = besuch.stein;
        Z.interacts.push({ x: st.x, y: st.y, r: st.r || 14, h: st.h || 34, w65: "stein", ok: () => !!(besuch && besuch.lv === lv && !besuch.steinOk), label: () => L(["Ein stummer Stein", "A silent stone"]),
          use: () => { ui().say && ui().say(st.x, st.y - 34, "", L(["Ein Stein mit einer Sonne darauf. Er schweigt. Echo wüsste, was er sagen will.", "A stone with a sun carved on it. It is silent. Echo would know what it wants to say."]), 4200); } }); }
    }
    verwaistAnbringen(lv);
  }
  function verwaistAnbringen(lv) {
    if (!lv.w65) return;
    for (const w of lv.w65.weg) {
      if (w.id === "Y" || w.id === "C") continue;
      const g = BY[w.g];
      const o = { x: w.x * T + 8, y: (w.y + 1) * T, r: 24, h: 34, w65: w.g, ok: () => !!(Z.level === lv && lv.w65 && lv.w65.weg.indexOf(w) >= 0 && !(besuch && besuch.an && besuch.an.g === w.g)),
        label: () => L(g.platz), use: () => { ui().say && ui().say(o.x, o.y - 30, "", L(g.leer) + " " + L(["(Noch in der Feste: " + g.n + ")", "(Still in the keep: " + g.n + ")"]), 4800); snd("ui", { vol: 0.3, rate: 0.8 }); } };
      (Z.interacts = Z.interacts || []).push(o);
    }
    if (!besuch.karteOk) {
      const k = kartenOrt(lv);
      (Z.interacts = Z.interacts || []).push({ x: k.x, y: k.y, r: 16, h: 32, w65: "karte", ok: () => !!(besuch && besuch.lv === lv && !besuch.karteOk), label: () => L(["Etwas unter einer Plane", "Something under a tarp"]),
        use: () => { ui().say && ui().say(k.x, k.y - 30, "", L(["Eine Karte unter der Plane, mit Friedrichs Knoten verschnürt. Ohne ihn bleibt sie zu.", "A map under the tarp, tied with Friedrich's knots. Without him it stays shut."]), 4200); } });
    }
  }
  function frageFrei() { const u = ui(); return !u.modalOpen && !u.choiceActive && !(Z.paused) && !document.body.classList.contains("banner-an"); }
  function blaseFrei() { const b = document.getElementById("bubble"); return !b || b.hidden; }
  function lagerTick(dt) {
    const lv = Z.level; if (!besuch || besuch.lv !== lv || !lv || !lv.hub) return;
    besuch.t += dt;
    { const P = Z.player, lk = Z.cam && Z.cam.lock; if (lk && lk.w65 && P && Math.abs(P.vx) > 30 && !(besuch.an && besuch.an.t < 0.8)) Z.cam.lock = null; } /* wer losläuft, bekommt die Kamera zurück */
    if (besuch.an) return ankunftTick(dt);
    if (!frageFrei()) return;
    if (besuch.wait > 0) { besuch.wait -= dt; return; }
    if (besuch.gruss) { besuch.gruss = false; begruessen(lv); besuch.wait = W().alt ? 3 : 7.5; return; }
    if (besuch.q.length && blaseFrei()) { const g = besuch.q.shift(); ankunftStart(lv, g); }
  }

  /* ---------- Begrüßung (erster Besuch) ---------- */
  function begruessen(lv) {
    const s = W(); if (!s || s.gruss) return; s.gruss = 1; save();
    const P = Z.player;
    if (s.alt) { /* alter Spielstand: alle sind schon da */
      notify("🏕 <b>" + L(["Alle sind schon da.", "Everyone's already here."]) + "</b><br><small>" + L(["Neue Spieler finden ihre Gefährten erst nach und nach in der Feste – dein Lager bleibt, wie es ist.", "New players find their companions bit by bit in the keep – your camp stays as it is."]) + "</small>", 5200, "w65gruss");
      return;
    }
    if (P && ui().say) ui().say(P.x + P.w / 2, P.y - 6, "Ezekiel", L(["… Leer.", "… Empty."]), 2400);
    later(() => {
      if (Z.level !== lv) return;
      karte(["Wir sind dir nach. Alle vier. Durch vier verschiedene Tore. Es war ein guter Plan – bis zum zweiten Tor.", "We went after you. All four of us. Through four different gates. It was a good plan – until the second gate."], 8.5);
      const rex = (Z.allies || []).find(a => a.kind === "campRex");
      if (rex) { snd("bark", { vol: 0.5 }); }
      notify("🏕 <b>" + L(["Das Lager ist leer.", "The camp is empty."]) + "</b><br><small>" + L(["Barradin, Friedrich, Echo und Nundro stecken irgendwo in der Feste. Nimm dir Waffen vom Ständer – und hol sie zurück.", "Barradin, Friedrich, Echo and Nundro are stuck somewhere in the keep. Take weapons from the rack – and bring them back."]) + "</small>", 7500, "w65leer");
    }, 2300);
  }

  /* ---------- Ankunft im Lager (Bau-Animation) ---------- */
  const DAUER = 1.9;
  function ankunftStart(lv, gid) {
    const ws = lv.w65 ? lv.w65.weg.filter(w => w.g === gid) : [];
    const haupt = ws.find(w => w.id === BY[gid].props[0]) || ws[0];
    const spot = haupt ? { x: haupt.x * T + 8, y: (haupt.y + 1) * T } : (Z.player ? { x: Z.player.x, y: Z.player.y + Z.player.h } : { x: 0, y: 0 });
    besuch.an = { g: gid, t: 0, spot, ws, done: false, cam: false };
    if (Z.cam && !Z.cam.lock) { Z.cam.lock = { x: spot.x, y: spot.y - 30, k: 0.8, w65: 1 }; besuch.an.cam = true; }
    snd("door", { vol: 0.35, rate: 0.7 });
  }
  function ankunftTick(dt) {
    const an = besuch.an, lv = besuch.lv; an.t += dt;
    if (!lo() && Math.random() < dt * 14) FX.p({ x: an.spot.x + (Math.random() - 0.5) * 34, y: an.spot.y - 2, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, life: 0.9, size: 2.4, col: Math.random() < 0.5 ? "#8a6a4a" : "#6a5038", kind: "smoke", g: -10 });
    if (!an.done && an.t >= DAUER) { an.done = true; ankunftFertig(lv, an); }
    if (an.t >= DAUER + (an.szene ? 0.4 : 2.6)) {
      if (an.cam && !an.szene && Z.cam && Z.cam.lock && Z.cam.lock.w65) Z.cam.lock = null;
      besuch.an = null; besuch.wait = 3.2;
    }
  }
  function ankunftFertig(lv, an) {
    const g = BY[an.g], s = W();
    for (const w of an.ws) {
      if (lv.props.indexOf(w.p) < 0) lv.props.push(w.p);
      const i = lv.w65.weg.indexOf(w); if (i >= 0) lv.w65.weg.splice(i, 1);
      if (w.id === "Y" && Z.spawnEnemy && !(Z.enemies || []).some(e => e.dummy)) { try { const e = Z.spawnEnemy("puppe", w.x * T + 8, (w.y + 1) * T, { tier: 0 }); if (e) { e.dummy = true; e.hp = e.hpMax = 99999; } } catch (err) { console.error("W65 Puppe", err); } }
      if (w.id === "A" && lv.w65.forge) { (lv.lights = lv.lights || []).push(lv.w65.forge); lv.w65.forge = null; }
    }
    if (g.id === "echo" && besuch && !besuch.steinOk) { besuch.steinOk = true; if (besuch.stein) { Z.interacts.push(besuch.stein); besuch.stein = null; } }
    if (g.karte && besuch && !besuch.karteOk) { besuch.karteOk = true; if (besuch.karte) { Z.interacts.push(besuch.karte); besuch.karte = null; } }
    s.gesehen[g.id] = 1; save();
    FX.burst(an.spot.x, an.spot.y - 14, lo() ? 10 : 26, { col: ["#ffd27a", "#fff0c0", g.col], sp: 100, up: 60, life: 0.8, size: 2, kind: "glow", add: !lo() });
    snd(g.id === "nundro" ? "anvil" : g.id === "barradin" ? "holy" : g.id === "friedrich" ? "bark" : "magic", { vol: 0.55 });
    if (s.wie[g.id] === "selbst") {
      karte(g.selbst, 7.5);
      if (g.lager && g.szene) { an.szene = true; const lv0 = lv; let i = 0; const P = Z.player;
        const step = () => { if (Z.level !== lv0) return; const zl = i < g.szene.length ? g.szene[i] : ["n", g.nutzen]; i++; if (i > g.szene.length + 1) { if (besuch && besuch.lv === lv0 && Z.cam && Z.cam.lock && Z.cam.lock.w65) Z.cam.lock = null; return; }
          const tx = L(zl[1]), ms = 1900 + tx.length * 40; if (ui().say) { if (zl[0] === "z" && P) ui().say(P.x + P.w / 2, P.y - 6, "Ezekiel", tx, ms); else ui().say(an.spot.x, an.spot.y - 34, g.n, tx, ms); } later(step, ms + 120); };
        step();
      } else if (ui().say) ui().say(an.spot.x, an.spot.y - 34, g.n, L(g.nutzen), 5200);
    } else if (ui().say) ui().say(an.spot.x, an.spot.y - 34, g.n, L(g.nutzen), 5200);
    const st = stand();
    notify("🏕 <b>" + L(["Neu im Lager: ", "New at camp: "]) + esc(g.n) + "</b> · " + esc(L(g.kurz)) + "<br><small>" + L(["Lager ", "Camp "]) + st.n + "/" + st.max + (st.gef >= st.gefMax && !(s.alt) ? L([" · Alle Gefährten sind zurück. Jetzt warten in der Feste noch andere …", " · All companions are back. Now others are waiting in the keep…"]) : "") + "</small>", 5600, "w65neu" + g.id);
    try { Z.achTest && Z.achTest.check && Z.achTest.check(); } catch (_) {}
  }
  function notify(html, ms, key) {
    const u = ui();
    if (u.notify) { try { return u.notify(html, { prio: 2, art: "gold", dauer: ms, key }); } catch (_) {} }
    if (Z.toast) Z.toast(html, ms);
  }

  /* ---------- Chronik-Karte (Barradins Erzählung) ---------- */
  let kEl = null, kT = 0;
  function karte(txt, sek) {
    if (!kEl) { kEl = document.createElement("div"); kEl.id = "w65karte"; kEl.setAttribute("role", "status"); kEl.hidden = true; document.body.appendChild(kEl); }
    kEl.innerHTML = "„" + esc(L(txt)) + "“<b>" + esc(L(["Barradins Chronik", "Barradin's Chronicle"])) + "</b>";
    kEl.hidden = false; void kEl.offsetWidth; kEl.classList.add("an");
    clearTimeout(kT); kT = later(() => { kEl.classList.remove("an"); later(() => { if (!kEl.classList.contains("an")) kEl.hidden = true; }, 700); }, (sek || 6) * 1000);
  }

  /* ======================= STORY-MOMENT IM DURCHGANG ======================= */
  let cap = null; /* { g, x, y, lv, frei, t, alpha, gast } */
  function kandidat() {
    const s = W(); if (!s) return null;
    for (const g of GEF) { if (g.lager || s.frei[g.id] != null) continue; return runs() >= g.min ? g : null; } /* streng der Reihe nach */
    return null;
  }
  function durchgang(lv) {
    cap = null;
    if (gast() || !lv || !lv.passage || !Z.run) return;
    if (Z.run.w65frei) return; /* höchstens ein Gefährte je Lauf */
    if (Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv()) return;
    const g = kandidat(); if (!g) return;
    const x = 7 * T + 8, y = 10 * T; /* eigener Platz zwischen Eingang (4) und Brunnen (11) – weit weg von Händler und Segensaltar */
    cap = { g: g.id, x, y, lv, frei: false, t: 0, alpha: 1 };
    (Z.interacts = Z.interacts || []).push({ x, y, r: 28, h: 38, w65cap: g.id, ok: () => !!(cap && cap.lv === Z.level && !cap.frei),
      label: () => (g.art === "amboss" ? L(["Ansprechen: ", "Talk to: "]) : L(["Befreien: ", "Free: "])) + g.n + " · " + L(g.r), use: () => befreien() });
    senden({ k: "cap", id: g.id, x, y });
    later(() => { if (cap && cap.lv === Z.level && !cap.frei) { notify("🏕 <b>" + L(["Da ist jemand!", "Someone's here!"]) + "</b><br><small>" + esc(g.n) + L([" ist dir in die Feste gefolgt.", " followed you into the keep."]) + "</small>", 3800, "w65da"); snd(g.art === "amboss" ? "anvil" : "chain", { vol: 0.4 }); } }, 1400);
  }
  function befreien() {
    if (!cap || cap.frei || gast()) return;
    const g = BY[cap.g], s = W(); if (!g || !s) return;
    cap.frei = true; cap.t = 0;
    s.frei[g.id] = runs(); s.wie[g.id] = "moment"; save();
    if (Z.run) Z.run.w65frei = g.id;
    szene(g, cap);
    senden({ k: "frei", id: g.id });
  }
  let szT = 0;
  function szeneAn(sek) { document.body.classList.add("w65-szene"); clearTimeout(szT); szT = later(() => document.body.classList.remove("w65-szene"), sek * 1000); }
  function szene(g, c) {
    szeneAn(g.szene.reduce((a, z) => a + 2 + L(z[1]).length * 0.043, 0) + 9);
    snd(g.art === "amboss" ? "anvil" : "chain", { vol: 0.8 }); snd("holy", { vol: 0.4 });
    FX.burst(c.x, c.y - 12, lo() ? 8 : 22, { col: g.art === "ranken" ? ["#6a8a3a", "#ffd27a"] : ["#9a8a7a", "#ffd27a"], sp: 110, up: 50, life: 0.7, size: 2.2, kind: "shard", g: 500 });
    const lv = Z.level; let i = 0, t = 300;
    const step = () => {
      if (Z.level !== lv) return;
      if (i >= g.szene.length) { karte(g.chronik, 7); later(() => { if (Z.level === lv) { const st = stand(); notify("🏕 <b>" + esc(g.n) + L([" zieht ins Lager", " moves to the camp"]) + "</b><br><small>" + esc(L(g.kurz)) + (gast() ? "" : " · " + L(["Lager ", "Camp "]) + st.n + "/" + st.max) + "</small>", 4800, "w65zug"); } }, 1200); return; }
      const [wer, txt] = g.szene[i++], s = L(txt), ms = 1900 + s.length * 42, P = Z.player;
      if (ui().say) { if (wer === "z" && P) ui().say(P.x + P.w / 2, P.y - 6, "Ezekiel", s, ms); else ui().say(c.x, c.y - 34, g.n, s, ms); }
      later(step, ms + 120);
    };
    later(step, t);
  }

  /* ======================= ZEICHNEN ======================= */
  const { circ, ell, glow } = Z.draw;
  /* Abdeckplane in der Form des Gegenstands darunter: kantige Silhouette, Stoff mit Falten, Seile zu Pflöcken, Saum flattert (Stufe ≥ 1) */
  const FORM = {
    esse: [[-24, -13], [-6, -13], [-5, -8.5], [1.5, -8.5], [1.5, -12.5], [18.5, -12.5], [18.5, -9], [13, -7.5], [12.5, 0]],
    tisch: [[-15, -13], [-13.5, -14], [-13.5, -20.5], [-10.5, -20.5], [-10.5, -14], [8, -14], [9, -16.5], [13, -17], [15.5, -21.5], [16.5, -20], [16.5, 0]],
    altar: [[-12.5, -15], [-12.5, -17.5], [-9, -17.5], [-8, -20], [-6, -17.5], [-2, -17.5], [0, -20.5], [2, -17.5], [6, -17.5], [8, -20], [9, -17.5], [12.5, -17.5], [12.5, 0]]
  };
  function tuch(c, x, y, art, t) {
    const f = FORM[art]; if (!f) return;
    const wind = lo() ? 0 : 1, L0 = f[0][0] - 2, R0 = f[f.length - 1][0] + 2;
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(L0, 0); c.lineTo(f[0][0] - 1.2, f[0][1]);
    for (let i = 1; i < f.length - 1; i++) c.lineTo(f[i][0], f[i][1] - 1.1);
    c.lineTo(R0, 0);
    for (let xx = R0; xx > L0; xx -= 3) c.lineTo(xx, -0.6 + wind * Math.sin(t * 3.2 + xx * 0.7) * 0.9);
    c.closePath();
    const g = c.createLinearGradient(0, -22, 0, 0); g.addColorStop(0, "#a0743a"); g.addColorStop(1, "#6a4822");
    c.fillStyle = g; c.fill();
    c.strokeStyle = "#3a2410"; c.lineWidth = 0.8; c.stroke();
    /* Falten: von den Ecken der Form nach unten, leicht geschwungen */
    c.strokeStyle = "rgba(40,24,10,.75)"; c.lineWidth = 0.9;
    for (let i = 1; i < f.length - 1; i++) { const px = f[i][0], py = f[i][1]; if (py > -9) continue; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + (i % 2 ? 1.5 : -1.5) + wind * Math.sin(t * 2 + i) * 0.5, py / 2, px + (i % 2 ? 0.8 : -0.8), -0.8); c.stroke(); }
    c.strokeStyle = "rgba(236,196,128,.55)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(f[0][0] - 0.6, f[0][1] - 0.4); for (let i = 1; i < f.length - 1; i++) c.lineTo(f[i][0], f[i][1] - 0.6); c.stroke(); /* Licht auf der Oberkante */
    /* Seile zu Pflöcken an beiden Ecken */
    const top = f.reduce((m, q) => Math.min(m, q[1]), 0), sag = 1 + wind * Math.sin(t * 2.4) * 0.4;
    c.strokeStyle = "#c8a868"; c.lineWidth = 0.7; c.beginPath();
    c.moveTo(f[0][0] - 0.5, f[0][1] * 0.6); c.quadraticCurveTo(L0 - 3, f[0][1] * 0.3 + sag, L0 - 6, -0.5);
    c.moveTo(f[f.length - 2][0], f[f.length - 2][1]); c.quadraticCurveTo(R0 + 3, top * 0.3 + sag, R0 + 6, -0.5); c.stroke();
    c.fillStyle = "#4a2e16"; c.fillRect(L0 - 6.8, -2.4, 1.6, 2.6); c.fillRect(R0 + 5.2, -2.4, 1.6, 2.6);
    c.fillStyle = "#e0c088"; c.fillRect(f[0][0] - 1.2, f[0][1] * 0.6 - 0.7, 1.4, 1.4); c.fillRect(f[f.length - 2][0] - 0.7, f[f.length - 2][1] - 0.7, 1.4, 1.4);
    c.restore();
  }
  /* kleines Holzschild mit Namen und „?“ */
  const SCHILD = { A: ["Nundros Esse", "Nundro's forge", 32], B: ["Barradins Bühne", "Barradin's stage", -14], G: ["Friedrichs Lager", "Friedrich's camp", -20], E: ["Echos Kreis", "Echo's circle", 16] };
  function schild(c, w) {
    const d = SCHILD[w.id]; if (!d) return;
    const x = w.x * T + 8 + d[2], y = (w.y + 1) * T, txt = L([d[0], d[1]]);
    c.save(); c.font = "700 5px 'Alegreya Sans','Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    const tw = c.measureText(txt + "  ?").width + 6;
    c.fillStyle = "#4a3018"; c.fillRect(x - 0.8, y - 20, 1.6, 20);
    c.fillStyle = "#2a1a0c"; c.fillRect(x - tw / 2 - 0.6, y - 27.6, tw + 1.2, 9.2);
    c.fillStyle = "#8a6034"; c.fillRect(x - tw / 2, y - 27, tw, 8);
    c.fillStyle = "#a87a44"; c.fillRect(x - tw / 2, y - 27, tw, 1);
    c.fillStyle = "#2a1408"; c.fillText(txt, x - 3, y - 22.8);
    c.fillStyle = "#2a1408"; c.fillText("?", x + tw / 2 - 3.6, y - 22.4); c.fillStyle = "#ffd27a"; c.fillText("?", x + tw / 2 - 4, y - 22.8);
    c.restore();
  }
  function kaltesFeuer(c, x, y) { for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5) * Math.PI; circ(c, x + Math.cos(a) * 6, y - 1 + Math.sin(a) * 0.6, 1.6, "#4a4440"); } ell(c, x, y - 1, 4.5, 1.2, "#3a3632"); c.fillStyle = "#2a2220"; c.fillRect(x - 3, y - 2.5, 6, 1); }
  function verwaist(c, w, t) {
    const x = w.x * T + 8, y = (w.y + 1) * T;
    schild(c, w);
    if (w.id === "A") tuch(c, x, y, "esse", t);
    else if (w.id === "B") { c.fillStyle = "#4a3020"; c.fillRect(x + 8, y - 8, 10, 8); c.fillStyle = "#5a3a24"; c.fillRect(x - 4, y - 7, 7, 1.6); c.fillRect(x - 3, y - 6, 1.2, 6); c.fillRect(x + 1.6, y - 6, 1.2, 6); }
    else if (w.id === "G") { c.fillStyle = "#5a4a2a"; c.fillRect(x - 10, y - 3, 16, 3); c.fillStyle = "#6a5a34"; ell(c, x - 9, y - 3, 3, 2, "#6a5a34"); kaltesFeuer(c, x + 12, y); }
    else if (w.id === "E") { kaltesFeuer(c, x, y); c.strokeStyle = "#6a5a3a"; c.lineWidth = 1; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * 2, y - 2); c.quadraticCurveTo(x + i * 4, y - 6, x + i * 5 + 1, y - 4); c.stroke(); } }
    else if (w.id === "C") tuch(c, x, y, "altar", t);
    else if (w.id === "Y") { c.fillStyle = "#5a4028"; c.fillRect(x - 1.2, y - 22, 2.4, 22); c.fillRect(x - 6, y - 18, 12, 2); }
  }
  function bauen(c, an, t) { /* Bau-Animation: Pfosten wachsen, Plane fliegt, Funken */
    const k = Math.min(1, an.t / DAUER), x = an.spot.x, y = an.spot.y, h = 26 * k;
    c.fillStyle = "#5a4028"; c.fillRect(x - 14, y - h, 2.4, h); c.fillRect(x + 12, y - h, 2.4, h);
    if (k > 0.45) { const q = (k - 0.45) / 0.55; c.fillStyle = "#8a6430"; c.beginPath(); c.moveTo(x - 16, y - h); c.lineTo(x + 16, y - h); c.lineTo(x + 16 - 4 * (1 - q), y - h + 7 * q); c.lineTo(x - 16 + 4 * (1 - q), y - h + 7 * q); c.closePath(); c.fill(); }
    if (!lo()) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y - 12, 18 + 6 * Math.sin(t * 9), "rgba(255,170,80," + (0.25 + 0.2 * k).toFixed(2) + ")"); c.restore(); }
    if (Math.random() < 0.35) FX.p({ x: x + (Math.random() - 0.5) * 26, y: y - h, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 30, life: 0.6, size: 1.4, col: "#ffc070", kind: "spark", add: !lo() });
  }
  function gefangen(c, k, t) {
    const g = BY[k.g]; if (!g) return;
    const x = k.x, y = k.y, id = g.props[0];
    c.save(); c.globalAlpha = k.alpha;
    if (g.art === "amboss") { c.fillStyle = "#3a3a40"; c.fillRect(x + 8, y - 7, 6, 7); c.fillRect(x + 4, y - 11, 14, 4); }
    try { Z.drawNPC(c, id, x, y, t, -1); } catch (_) {}
    if (!k.frei) {
      if (g.art === "kaefig") { c.strokeStyle = "#5a4a3a"; c.lineWidth = 1.4; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * 4, y); c.lineTo(x + i * 4, y - 34); c.stroke(); } c.fillStyle = "#4a3a2a"; c.fillRect(x - 14, y - 36, 28, 3); c.fillRect(x - 14, y - 1.5, 28, 2); }
      else if (g.art === "seil") { c.strokeStyle = "#a08050"; c.lineWidth = 1.6; for (const dy of [10, 15, 20]) { c.beginPath(); c.moveTo(x - 6, y - dy); c.lineTo(x + 6, y - dy - 1.5); c.stroke(); } c.beginPath(); c.moveTo(x + 5, y - 20); c.lineTo(x + 14, y - 40); c.stroke(); }
      else if (g.art === "ranken") { c.strokeStyle = "#5a7a2a"; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x - 8 + i * 5, y); c.quadraticCurveTo(x - 10 + i * 6 + Math.sin(t * 2 + i) * 1.5, y - 14, x + 6 - i * 4, y - 22 - i * 2); c.stroke(); } for (let i = 0; i < 5; i++) circ(c, x - 6 + i * 3, y - 12 - (i % 3) * 5, 1.3, "#7a9a3a"); }
      if (!lo() && g.art !== "amboss") { c.globalCompositeOperation = "lighter"; glow(c, x, y - 16, 22 + Math.sin(t * 3) * 3, "rgba(255,190,90,.18)"); c.globalCompositeOperation = "source-over"; }
    }
    c.restore();
  }
  function zeichnen(c, t) {
    const lv = Z.level; if (!lv) return;
    if (lv.hub && lv.w65) {
      for (const w of lv.w65.weg) if (!(besuch && besuch.an && besuch.an.g === w.g && besuch.an.t > DAUER * 0.5)) verwaist(c, w, t);
      if (besuch && besuch.lv === lv && !besuch.karteOk) { const k = kartenOrt(lv); tuch(c, k.x, k.y, "tisch", t); }
      if (besuch && besuch.an && besuch.lv === lv) bauen(c, besuch.an, t);
    }
    if (lv.passage && cap && cap.lv === lv && cap.alpha > 0) gefangen(c, cap, t);
    if (lv.passage && gcap && gcap.alpha > 0) { const s = OS(); if (s && s.areaN === gcap.n) gefangen(c, gcap, t); }
  }
  function laufTick(dt) {
    for (const k of [cap, gcap]) { if (!k || !k.frei) continue; k.t += dt; if (k.t > 5.5) k.alpha = Math.max(0, k.alpha - dt * 0.8); }
  }

  /* ======================= HAKEN ======================= */
  Z.haken.nach("loadArea", "w65", function (r, a) {
    try {
      const lv = Z.level;
      if (kEl && kEl.classList.contains("an")) { clearTimeout(kT); kEl.classList.remove("an"); kEl.hidden = true; }
      clearTimeout(szT); document.body.classList.remove("w65-szene");
      if (lv && lv.hub) { cap = null; gcap = null; lagerStart(lv); }
      else { besuch = null; if (Z.cam && Z.cam.lock && Z.cam.lock.w65) Z.cam.lock = null; durchgang(lv); }
    } catch (e) { console.error("W65 Lager", e); }
    void a;
  });
  Z.haken.vor("loadArea", "w65stand", function (a) {
    try { if (a[0] === "lager" && hostLink()) { const f = {}; for (const g of GEF) if (frei(g.id)) f[g.id] = 1; senden({ k: "stand", frei: f }); } } catch (_) {}
  });
  Z.haken.nach("lagerTick", "w65", function (r, a) {
    try { const lv = Z.level; if (lv && lv.hub) lagerTick(+a[0] || 0); else laufTick(+a[0] || 0); } catch (e) { console.error("W65 Lager", e); }
  });
  Z.haken.nach("drawWorldProps", "w65", function (r, a) {
    try { zeichnen(a[0], +a[1] || 0); } catch (e) { if (!zErr) { zErr = 1; console.error("W65 Lager", e); } }
  });
  let zErr = 0;
  Z.haken.vor("toast", "w65", function (a) {
    try {
      if (typeof a[0] !== "string" || frei("nundro")) return;
      if (a[0].indexOf("Nundro hat dir hinterhergerufen und ") === 0) a[0] = a[0].replace("Nundro hat dir hinterhergerufen und ", "Rex hat dir ").replace(" zugeworfen.", " hinterhergetragen.");
      else if (a[0].indexOf("Nundro called after you and threw you ") === 0) a[0] = a[0].replace("Nundro called after you and threw you ", "Rex carried after you ");
    } catch (_) {}
  });

  /* ---------- Online: Gast empfängt Szene und Stand des Gastgebers ---------- */
  let gcap = null;
  const NAMEN = new Set(GEF.map(g => g.id));
  function gastNachricht(m) {
    if (!m || typeof m !== "object" || m.t !== "w65") return false;
    const s = OS(); if (!s || s.role !== "guest") return true;
    if (m.k === "stand" && m.frei && typeof m.frei === "object") { const f = {}; for (const id of NAMEN) if (m.frei[id] === 1) f[id] = 1; hostStand = { frei: f }; return true; }
    if (typeof m.id !== "string" || !NAMEN.has(m.id)) return true;
    if (m.k === "cap") { const x = typeof m.x === "number" && isFinite(m.x) ? Math.max(0, Math.min(4000, m.x)) : 7 * T + 8, y = typeof m.y === "number" && isFinite(m.y) ? Math.max(0, Math.min(2000, m.y)) : 10 * T; gcap = { g: m.id, x, y, n: s.areaN, frei: false, t: 0, alpha: 1 }; return true; }
    if (m.k === "frei" && gcap && gcap.g === m.id && !gcap.frei) { gcap.frei = true; gcap.t = 0; szene(BY[m.id], gcap); if (hostStand) hostStand.frei[m.id] = 1; return true; }
    return true;
  }
  setInterval(() => {
    try {
      const s = OS(); if (!s || s.role !== "guest" || !s.link || typeof s.link.onmsg !== "function" || s.link.onmsg._w65) return;
      const m0 = s.link.onmsg, h = function (m) { if (m && m.t === "w65") { try { gastNachricht(m); } catch (e) { console.warn("W65 online", e); } return; } return m0.apply(this, arguments); };
      h._w65 = true; s.link.onmsg = h;
    } catch (_) {}
    try { const s = OS(); if (!s || !s.role) { hostStand = null; gcap = null; } } catch (_) {}
    /* Gastgeber: Stand einmal je Verbindung schicken (auch wenn der Gast mitten im Lager dazukommt – gilt ab dem nächsten Lagerbesuch) */
    try { const ln = hostLink(); if (ln && ln !== standLink) { standLink = ln; const f = {}; for (const g of GEF) if (frei(g.id)) f[g.id] = 1; senden({ k: "stand", frei: f }); } } catch (_) {}
  }, 400);
  let standLink = null;

  /* ---------- Pausenmenü: dezente Fortschrittszeile ---------- */
  function pauseZeile() {
    if (gast()) return "";
    const st = stand(), fehlt = GEF.filter(g => !frei(g.id)).map(g => g.n);
    return '<p class="w65-fort">🏕 ' + L(["Lager: ", "Camp: "]) + "<b>" + st.n + "/" + st.max + "</b> · " + L(["Gefährten ", "Companions "]) + st.gef + "/" + st.gefMax + " · " + L(["Bewohner ", "Residents "]) + st.bew + "/" + st.bewMax +
      (fehlt.length ? '<small>' + esc(L(["Noch in der Feste: ", "Still in the keep: "]) + fehlt.join(", ")) + "</small>" : "") + "</p>";
  }
  function pauseHaken() {
    const u = Z.ui; if (!u || !u.pause) return setTimeout(pauseHaken, 80);
    if (u.pause._w65) return;
    const p0 = u.pause;
    u.pause = function () { const r = p0.apply(this, arguments); try { const box = document.querySelector("#modal .pausenmenue .p-info"); const h = pauseZeile(); if (box && h && !box.querySelector(".w65-fort")) box.insertAdjacentHTML("afterbegin", h); } catch (e) { console.error("W65 Lager", e); } return r; };
    u.pause._w65 = true;
  }

  /* ---------- Erfolg: das volle Lager ---------- */
  function erfolg() {
    if (!Z.ACH || Z.ACH.some(a => a.id === "w65_lager")) return;
    Z.ACH.push({ id: "w65_lager", c: "sammeln", kat: "sammeln", n: ["Alle am Feuer", "Everyone by the Fire"], d: ["Alle Gefährten und alle Bewohner ins Lager holen.", "Bring every companion and every resident to the camp."],
      ok: () => { const st = stand(); return !gast() && st.n >= st.max && st.max > GEF.length; }, p: () => { const st = stand(); return [st.n, st.max]; }, r: { titel: ["der Heimholer", "the Homebringer"] }, siegel: { motiv: "herz", stufe: "gold" } });
  }

  /* ---------- Gestaltung ---------- */
  /* W70: Chronik-Karte unter Fenstern (#modal 50) und Titelbild (45) – lag vorher darüber und verdeckte Menüs */
  const css = document.createElement("style");
  css.textContent = [
    "#w65karte{position:fixed;left:50%;top:16%;transform:translate(-50%,-8px);max-width:min(520px,88vw);z-index:44;pointer-events:none;opacity:0;transition:opacity .6s,transform .6s;",
    "font-family:var(--fb,'Alegreya Sans',sans-serif);font-style:italic;font-size:var(--fs-m,15px);line-height:1.35;color:var(--tinte,#2a1810);",
    "background:linear-gradient(170deg,var(--perg,#ecdcb4),var(--perg2,#d3b986));border:1px solid #8a6a3a;border-radius:5px;padding:9px 14px 7px;box-shadow:0 6px 18px rgba(0,0,0,.55),0 0 0 2px rgba(26,14,8,.8)}",
    "#w65karte.an{opacity:1;transform:translate(-50%,0)}#w65karte b{display:block;text-align:right;font-style:normal;font-size:12px;letter-spacing:.06em;color:#7a2a14;margin-top:3px}",
    ".pausenmenue .w65-fort{margin:0 0 6px;font-size:13px;color:var(--mute,#ab9c8c)}.pausenmenue .w65-fort b{color:var(--gold,#e5b454)}.pausenmenue .w65-fort small{display:block;font-size:12px;color:var(--mute2,#9a8b7b);font-style:italic}",
    "body.w65-szene #welt .wl,body.w65-szene #card{visibility:hidden!important}",
    "@media (max-width:520px){#w65karte{top:150px;font-size:14px}}"
  ].join("");
  document.head.appendChild(css);

  /* ======================= SCHNITTSTELLE ======================= */
  Z.w65 = {
    GEF, W, frei, stand, gefangeneGesperrt,
    /* lager.js: Station im Lager zeigen? (Wandlungsbaum, Altar der Härte erst mit Echo) */
    station: id => { const g = ST2G[id]; return !g || sichtbar(g) || (frei(g) && gast()); },
    /* Tests */
    _cap: () => cap, _gcap: () => gcap, _besuch: () => besuch, _befreien: () => befreien(), _hostStand: () => hostStand,
    alle: () => { const s = W(); for (const g of GEF) { if (s.frei[g.id] == null) s.frei[g.id] = runs(); s.wie[g.id] = s.wie[g.id] || "test"; s.gesehen[g.id] = 1; } s.gruss = 1; save(); }
  };
  erfolg(); pauseHaken();
  window.addEventListener("load", () => { erfolg(); pauseHaken(); });
})();
