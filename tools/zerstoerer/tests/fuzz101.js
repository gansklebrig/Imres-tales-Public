/* W101 Fairness-Fuzzer für t_fair101.py (läuft in der Seite, braucht fuzz90.js: Programme, Startpunkte, Kollisionsprüfung).
   window.__f101.episode(cfg) → Funde. Ergänzt fuzz90/94/98 (die prüfen Ezekiels eigene Bewegung) um die Gegenseite:
   echte Gegner, echte Treffer (LP werden je Schritt aufgefüllt), jede LP-Abnahme wird mit Quelle protokolliert und geprüft:
   - durchWand: Angreifer (Nahkampf/Boss/Geschoss-Ursprung) hat keine freie Linie zu Ezekiels Körper (alle 5 Prüfstrahlen im Fels),
   - ausserBild: Angreifer beim Treffer weiter als 40 px außerhalb des sichtbaren Bildausschnitts,
   - inPause: Schaden, während Pause, ein Fenster oder eine Überblendung (Gebietswechsel) offen ist,
   - doppel: zwei LP-Abnahmen durch Gegner im selben Spieltakt bzw. Gegner-Treffer trotz laufender Unverwundbarkeit,
   - totTrifft: Treffer mit einem toten/sterbenden Angreifer (LP ≤ 0),
   - nachAufstehen: Gegner-Treffer in den ersten 0,5 s nach Wiederaufstehen/Abgrund-Rücksetzen,
   Gegner je Spieltakt: gegnerImFels (neu > 3 px tief im Fels), gegnerTunnel (Mitte springt durch Fels), gegnerAusKarte, gegnerNaN.
   Fliegende/geisterhafte Gegner (def.ghost/phase/noclip) dürfen durch Fels – sie werden nur gezählt, nicht gemeldet.
   cfg: { area, seed, steps, kind?, frame?, hop?, pause?, p2?, w101off?, wantRing? } */
(function () {
  if (window.__f101 || !window.__fz) return;
  const Z = window.Z, W = Z.world, T = Z.TILE, inp = Z.input, FZ = window.__fz;
  const rng = FZ.rng;
  const ACT = ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use", "potion"];
  const fin = v => typeof v === "number" && isFinite(v);
  function setIn(held) { for (const a of ACT) { const v = !!held[a]; if (v && !inp.held[a]) inp.pressed[a] = true; if (!v && inp.held[a]) inp.released[a] = true; inp.held[a] = v; } }
  function clearIn() { for (const a of ACT) { inp.held[a] = false; inp.pressed[a] = false; inp.released[a] = false; } }
  const solid = (tx, ty) => W.solidT(W.tile(tx, ty));
  /* Strahl von (ax,ay) nach (bx,by): erster fester Fels (Schritt 2 px), Ausgangskachel zählt nicht */
  function blockiert(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
    const t0x = Math.floor(ax / T), t0y = Math.floor(ay / T);
    for (let i = 1; i < n; i++) { const x = ax + dx * i / n, y = ay + dy * i / n, tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx === t0x && ty === t0y) continue; if (solid(tx, ty)) return [tx, ty]; }
    return null;
  }
  function sichtZu(ax, ay, P) {
    const pts = [[P.x + P.w / 2, P.y + P.h / 2], [P.x + 1, P.y + 2], [P.x + P.w - 1, P.y + 2], [P.x + 1, P.y + P.h - 2], [P.x + P.w - 1, P.y + P.h - 2]];
    let b = null;
    for (const [x, y] of pts) { const r = blockiert(ax, ay, x, y); if (!r) return null; b = r; }
    return b;
  }
  function tiefImFels(b) { let m = 0; const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.001) / T), y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.001) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) { const ox = Math.min(b.x + b.w, (tx + 1) * T) - Math.max(b.x, tx * T), oy = Math.min(b.y + b.h, (ty + 1) * T) - Math.max(b.y, ty * T); m = Math.max(m, Math.min(ox, oy)); } return m; }
  const durchlaessig = e => { const d = e.def || {}; return !!(d.ghost || d.phase || d.noclip || d.burrow || d.wallwalk || d.through || e.phase || e.burrowed || e.noclip || e.ghost); };
  const eInfo = e => e ? [e.id, (e.def && e.def.ai) || "", +(+e.x).toFixed(1), +(+e.y).toFixed(1), e.w, e.h, e.def && e.def.fly ? "fly" : "", e.def && e.def.boss ? "boss" : "", e.act ? (e.act.type || e.act.k || e.act.name || "") + ":" + (e.act.phase || "") : "", +(+e.hp).toFixed(0)] : null;

  let det = false, taktNr = 0, cur = null, blendeOffen = 0; /* cur: laufende Episode (Protokoll) */
  /* Treffer-Protokoll: außen um Z.hurtPlayer – sieht jede Ursache (Gegner, Geschoss, Falle, Gefahr) */
  Z.haken.aussen("hurtPlayer", "f101-schaden", function (a, weiter) {
    const P = Z.player; if (!det || !cur || !P) return weiter(a);
    const o = a[1] || {};
    const vor = { hp: P.hp, ifr: P.iframe || 0, ledge: !!P.ledge, roll: P.rollT || 0 };
    const zu = { pause: !!Z.paused, fenster: !!(Z.ui && Z.ui.modalOpen), blende: blendeOffen > 0 };
    const r = weiter(a);
    if (!(P.hp < vor.hp - 0.001)) return r;
    cur.treffer(P, o, vor, zu, a[0], vor.hp - P.hp);
    return r;
  });
  /* Ursprung feindlicher Geschosse merken (für die Sichtlinie beim Treffer) */
  Z.haken.nach("spawnProj", "f101-ursprung", function (p, a) { if (p && typeof p === "object" && p.owner !== "p") { p._f101x = a[1]; p._f101y = a[2]; } });
  /* Takt-Beobachter: vor jedem Z.updateProjs (einmal je Spieltakt, nach Spieler und Gegnern) */
  let beob = null, beobFehler = null;
  Z.haken.vor("updateProjs", "f101-takt", function () { if (beob) try { beob(); } catch (e) { beob = null; beobFehler = String(e && e.stack || e).slice(0, 400); } });

  function episode(cfg) {
    const out = { area: cfg.area, seed: cfg.seed, finds: [], steps: 0, ticks: 0, hits: 0, ev: {}, quellen: {}, tode: 0, durchl: 0 };
    const ev = k => { out.ev[k] = (out.ev[k] || 0) + 1; };
    const r = rng(cfg.seed), r3 = rng(cfg.seed + 31);
    FZ.setDet(true, cfg.seed); det = true;
    const seen = {};
    const ring = [];
    const add = (t, extra, key) => { const k = key || t; if (seen[k]) return; seen[k] = 1; if (out.finds.length < 30) out.finds.push(Object.assign({ t, step: out.steps, tick: out.ticks, area: Z.level && Z.level.id, p: Z.player ? [+Z.player.x.toFixed(1), +Z.player.y.toFixed(1), +(+Z.player.vx).toFixed(0), +(+Z.player.vy).toFixed(0), !!Z.player.onGround, +(Z.player.iframe || 0).toFixed(2)] : null, ring: ring.slice(-12) }, extra || {})); };
    let letzterTakt = -1, letzteQuelle = null, aufT = -1e9, wechselT = -1e9;
    try {
      Z.ui && Z.ui.modalOpen && Z.ui.close(); Z.paused = false;
      Z.newRun();
      Z.run.seed = (cfg.seed * 2654435761) >>> 0; Z.run.route = [];
      if (Z.koop && Z.koop.p2 && !cfg.p2) try { Z.koop.leave(); } catch (_) {}
      if (cfg.area === "passage") Z.loadArea("passage", { from: "torhof", to: "keller" }); else Z.loadArea(cfg.area);
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      Z.godMode = false; inp.device = "keys";
      if (Z.settings) { Z.settings.einstieg64 = false; Z.blende.an.schutz = cfg.w101off ? false : true; }
      let lv = Z.level; const P = Z.player;
      clearIn();
      const WK = Object.keys(Z.WEAPONS).filter(k => k !== "faeuste" && !Z.WEAPONS[k].legendaryOnly);
      P.slots.a1 = Z.makeItem(WK[Math.floor(r() * WK.length)], 0, 1);
      P.slots.a2 = r() < 0.7 ? Z.makeItem(WK[Math.floor(r() * WK.length)], 0, 1) : null;
      if (P.slots.a1) P.slots.a1.cursed = 0; if (P.slots.a2) P.slots.a2.cursed = 0;
      P.curse = 0;
      const cand = FZ.candidates(lv);
      let kind = cfg.kind || "foe";
      if (!cand[kind] || !cand[kind].length) kind = "any";
      const st = cand[kind].length ? cand[kind][Math.floor(r() * cand[kind].length)] : null;
      if (st) { P.x = st[0] * T + T / 2 - P.w / 2; P.y = (st[1] + 1) * T - P.h; P.lastSafe = { x: P.x, y: P.y }; }
      Object.assign(P, { vx: 0, vy: 0, act: null, rollT: 0, hurtT: 0, ledge: null, climbing: false, jumpBuf: 0, buf: {}, iframe: 0 });
      if (Z.unstick) Z.unstick(P);
      out.kind = kind;
      const prog = FZ.program(cfg.seed, cfg.steps, ["attack", "jumpattack", "roll", "rolljump", "jump", "djump", "idle", "run", "wallhug", "plunge", "upattack"]);
      /* ---- Gegner-Zustand je Takt ---- */
      const eAlt = new Map();
      cur = {
        treffer(P, o, vor, zu, roh, d) {
          out.hits++;
          const att = o.attacker && o.attacker !== P ? o.attacker : null;
          const pr = o.proj || o.quelleP || null;
          const q = att ? "g:" + att.id : pr ? "p:" + (pr.kind || "?") : o.trap ? "falle" : o.hazard ? (o.fall ? "abgrund" : "gefahr") : o.spike ? "stachel" : "sonst";
          out.quellen[q] = (out.quellen[q] || 0) + 1;
          const info = { q, d: +d.toFixed(1), o: { kb: o.kb, kbUp: o.kbUp, force: !!o.force, unbl: !!o.unblockable, melee: !!o.melee, x: o.x != null ? +(+o.x).toFixed(1) : null }, vor, att: eInfo(att) };
          const gegnerQ = !o.force || !!(att || pr || o.quelleH || o.trap || o.melee); /* Umweltschaden mit force (Lava, Abgrund) zählt nicht */
          if ((zu.pause || zu.fenster || zu.blende) && gegnerQ) add("inPause", Object.assign({ zu }, info), "inPause:" + q);
          /* Rücksetzen nach Abgrund/Stacheln: 1,1 s Schutz – jeder weitere Treffer darin (außer dem Rücksetz-Treffer selbst) ist ein Fund */
          if (out.ticks - aufT > 0 && out.ticks - aufT < 132) add("nachAufstehen", Object.assign({ seit: out.ticks - aufT }, info), "auf:" + q);
          if (o.fall || o.spike) { aufT = out.ticks; ev("ruecksetzen"); }
          const gegner = !!(att || pr || o.trap);
          if (gegner) {
            if (vor.ifr > 0 && !o.force) add("doppel", Object.assign({ warum: "iframe" }, info), "doppel:if:" + q);
            if (letzterTakt === out.ticks && letzteQuelle) add("doppel", Object.assign({ warum: "takt", erst: letzteQuelle }, info), "doppel:t:" + q);
            letzterTakt = out.ticks; letzteQuelle = q;

            if (out.ticks - wechselT < 60) add("nachWechsel", Object.assign({ seit: out.ticks - wechselT }, info), "wechsel:" + q);
          }
          if (att) {
            if (att.dead || !(att.hp > 0)) add("totTrifft", info, "tot:" + att.id);
            const cx = att.x + att.w / 2, cy = att.y + att.h / 2;
            if (!durchlaessig(att) && !att.def.boss) { const b = sichtZu(cx, cy, P); if (b) add("durchWand", Object.assign({ fels: b }, info), "wand:" + att.id); }
            /* Bildausschnitt: im Schritt-Modus läuft die Kamera nicht mit – Ausschnitt um Ezekiel (am Kartenrand eingeklemmt) */
            const cm = Z.cam, lvv = Z.level; if (cm && lvv) { const vw = cm.w, vh = cm.h, mx = Math.max(0, Math.min(lvv.W * T - vw, P.x + P.w / 2 - vw / 2)), my = Math.max(lvv._skyOpen ? -1e4 : 0, Math.min(lvv.H * T - vh, P.y + P.h / 2 - vh / 2));
              if (cx < mx - 40 - att.w / 2 || cx > mx + vw + 40 + att.w / 2 || cy < my - 40 - att.h / 2 || cy > my + vh + 40 + att.h / 2) add("ausserBild", Object.assign({ cam: [Math.round(mx), Math.round(my), Math.round(vw), Math.round(vh)] }, info), "bild:" + att.id); }
          } else if (pr && pr._f101x != null && !(pr.k && (pr.k.lob || pr.k.rain || pr.k.homing || pr.k.ground)) && !(Math.abs(pr.g || 0) > 60)) { /* nur gerade fliegende Geschosse: Bögen/Lenkung umfliegen Kanten */
            const b = sichtZu(pr._f101x, pr._f101y, P); if (b) add("durchWand", Object.assign({ fels: b }, info), "wandP:" + q);
          }
        }
      };
      let prevTakt = null, prevIfr = 0;
      beob = function () {
        if (Z.player !== P) return;
        out.ticks++; taktNr = out.ticks;
        if (Z.level !== lv) { lv = Z.level; eAlt.clear(); wechselT = out.ticks; return; }
        ring.push([out.ticks, +P.x.toFixed(1), +P.y.toFixed(1), +(+P.vx).toFixed(0), +(+P.vy).toFixed(0), P.onGround ? 1 : 0, +(P.iframe || 0).toFixed(2), Math.round(P.hp)]); if (ring.length > 30) ring.shift();
        for (const e of Z.enemies) {
          if (e.dead || e.intro > 0) { eAlt.delete(e); continue; }
          if (!fin(e.x) || !fin(e.y)) { add("gegnerNaN", { e: eInfo(e) }, "nan:" + e.id); continue; }
          const dl = durchlaessig(e) || e.def.boss;
          const tief = tiefImFels(e);
          const a = eAlt.get(e);
          if (e.x < -T || e.x + e.w > lv.W * T + T || e.y > lv.H * T + 2 * T) add("gegnerAusKarte", { e: eInfo(e), W: lv.W * T, H: lv.H * T }, "aus:" + e.id);
          if (a && !dl) {
            if (tief > 3 && a.tief <= 3) { const fl = FZ.overlapSolid(e, 0.5); add("gegnerImFels", { e: eInfo(e), tief: +tief.toFixed(1), vorher: a, fels: fl, still: Math.abs(a.x - e.x) < 0.01 && Math.abs(a.y - e.y) < 0.01, zust: [e.state || "", e.onGround ? "g" : "", e.grabbedBy ? "gepackt" : "", e.attached || e.latched ? "haengt" : "", e.def.ai] }, "fels:" + e.id); }
            const ax = a.x + e.w / 2, ay = a.y + e.h / 2, bx = e.x + e.w / 2, by = e.y + e.h / 2;
            const tele = (e.def.atks || []).some(k => k && k.k === "teleport") || e.elite === "teleport" || (e.def.elite === "teleport"); /* Teleport ist gewollt (mit Vorwarnung) */
            if (!tele && a.tief <= 0.5 && tief <= 0.5 && Math.hypot(bx - ax, by - ay) < 64) { const bl = blockiert(ax, ay, bx, by); if (bl) add("gegnerTunnel", { e: eInfo(e), von: [+a.x.toFixed(1), +a.y.toFixed(1)], fels: bl }, "tun:" + e.id); }
          } else if (dl && tief > 3) out.durchl++;
          eAlt.set(e, { x: e.x, y: e.y, tief });
        }
        if ((P.iframe || 0) >= 1.09 && (P.iframe || 0) > prevIfr + 0.2) { aufT = out.ticks; ev("ruecksetzen"); } /* Abgrund/Stacheln: Rücksetzen mit 1,1 s Schutz */
        prevIfr = P.iframe || 0;
        prevTakt = out.ticks;
      };
      /* Wiederaufstehen / Rücksetzen merken */
      const rs0 = P.lastSafe;
      let pi = 0, pk = 0, hopTok = null, blendeZiel = null;
      const AREAS = Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS));
      for (let k = 0; k < cfg.steps; k++) {
        if (P.dead) { out.tode++; break; }
        if (Z.ui && Z.ui.modalOpen) { ev("fensterZu"); Z.ui.close(); }
        Z.paused = false;
        while (pi < prog.length && pk >= prog[pi][0]) { pi++; pk = 0; }
        const stp = prog[Math.min(pi, prog.length - 1)]; pk++;
        setIn(stp[1]);
        P.hp = P.hpMax; P.curse = 0;
        /* Gebietswechsel mitten im Kampf: Überblendung wie an einer Tür (ui.fade) – Schaden in der Blende wäre ein Fund */
        /* Schritt-Modus: der Zeitgeber der Überblendung (380 ms) feuert nicht mitten in der Episode – nach 46 Takten selbst laden */
        if (cfg.hop && !blendeOffen && r3() < 0.002 && Z.ui && Z.ui.fade && Z.level && Z.level.id !== "lager") {
          const to = AREAS[Math.floor(r3() * AREAS.length)], tok = {}; hopTok = tok; ev("gebiet");
          Z.ui.fade(() => { if (hopTok === tok && !tok.da) { tok.da = true; Z.loadArea(to); } }); blendeOffen = 46; blendeZiel = () => { if (!tok.da) { tok.da = true; Z.loadArea(to); Z.ui.modalOpen && Z.ui.close(); } };
          /* Geschoss im Flug auf Ezekiel zu (wie ein Schütze kurz vor der Tür) */
          if (r3() < 0.5) { const d = r3() < 0.5 ? 1 : -1; Z.spawnProj("e_bolzen", P.x + P.w / 2 - d * (24 + r3() * 60), P.y + 14, d, { dmg: 5 }); }
        }
        if (blendeOffen > 0 && --blendeOffen === 0 && blendeZiel) { blendeZiel(); blendeZiel = null; }
        /* Pause mitten im Kampf: Esc-Menü auf und zu (Takte in der Pause prüft fuzz98 in der echten Bildschleife – __z.step rechnet
           auch bei Z.paused, darum hier kein Schritt in der Pause); danach geht der Kampf ohne Sprung weiter */
        if (cfg.pause && r3() < 0.003) { Z.paused = true; if (Z.ui && Z.ui.pause) try { Z.ui.pause(); } catch (_) {} if (Z.ui && Z.ui.modalOpen) Z.ui.close(); Z.paused = false; ev("pause"); }
        if (cfg.wake && r3() < 0.01) { for (const e of Z.enemies) if (!e.dead) e.aware = true; }
        __z.step(1); inp.endFrame();
        out.steps++;
      }
      if (cfg.frame) {} /* (Bildschleife deckt fuzz98 ab) */
    } catch (e) { out.finds.push({ t: "exception", e: String(e && e.stack || e).slice(0, 600) }); }
    finally {
      if (beobFehler) { out.finds.push({ t: "beobachterFehler", e: beobFehler }); beobFehler = null; }
      blendeOffen = 0; beob = null; cur = null; det = false; FZ.setDet(false); Z.godMode = true; Z.paused = true; clearIn();
      if (!cfg.wantRing) for (const f of out.finds) delete f.ring;
    }
    return out;
  }
  window.__f101 = { episode, sichtZu, blockiert, tiefImFels };
})();
