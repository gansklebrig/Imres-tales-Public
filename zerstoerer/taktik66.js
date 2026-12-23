/* Glut und Asche · W66 Taktik – klügeres, abwechslungsreicheres Gegnerverhalten in Gruppen
   Bestand vorher (gegner.js think/moveToward, kampfkunst.js enemyTick): jede wache Nahkampf-Art lief stumpf auf Ezekiel zu und schlug
   zu, sobald sie in Reichweite war – drei Goblins standen übereinander und holten im selben Augenblick aus; der Rest des Verhaltens
   (Ausweichen flinker Arten, kurzes Zurückweichen nach dem Schlag, Steinwurf von unten, Lückensprung) wirkte je Gegner, nie als Gruppe.
   Neu (nur Gastgeber/Einzelspiel – die KI läuft dort; der Online-Gast sieht die Bewegung über die Positionen):
   · Angriffs-Reigen: je Volk greifen höchstens K Nahkämpfer zugleich an (Inhaber eines „Zugs“), die übrigen halten einen Ring
     um Ezekiel (Abstand je Platz), tänzeln, schauen ihn an und rücken nach, sobald ein Zug frei wird (nach dem eigenen Angriff
     oder spätestens nach einigen Sekunden ohne Schlag). Reichweite 270 px, damit auch Anlauf-Angriffe (Sprung, Sturmritt) einen
     Zug brauchen. Geht Ezekiel auf einen Wartenden los, weicht der nicht aus, sondern bleibt stehen und übernimmt den Zug eines
     Inhabers, der gerade nicht schlägt (kein Hinterherjagen). Steht Ezekiel direkt an einem Wartenden (unter 26 px) und ist im
     Volk ein Zug frei, übernimmt der ihn sofort. Hängt kampfkunst.js an einen Wurf eines Wartenden einen Nahkampf-Ketten-
     angriff ohne freien Zug, bricht der im ersten Bild des Ausholens ab (kein Treffer). Jeder Schlag behält sein normales
     Ausholen (Vorwarnung unverändert).
   · Persönlichkeit je Volk: Duergar stoisch und geordnet (zwei zugleich, Wartende in einer Reihe dicht dahinter, kaum Tänzeln,
     nie Flanke), Goblins chaotisch und feige (unruhiges Tänzeln, fliehen bei wenig Leben und rufen um Hilfe), Drow präzise und
     flankierend (ein Wartender geht auf die freie Seite), Kuo-toa wild im Rudel (drei zugleich, schnelles Hin und Her, flankieren),
     Untote stur (drei zugleich, Wartende drängen dicht nach, kein Tänzeln), Rudeltiere (Wolf, Ghul, Magmahund) flankieren.
   · Flucht (Goblins): unter 30 % Leben, mit Verbündeten in der Nähe, einmal je Goblin: „Hilfe!“ über dem Kopf, er rennt 2–3 s
     davon und alarmiert Verbündete in Sichtweite (Reaktionszeit ≥ 0,45 s; Schlafende wachen auf). In die Enge getrieben oder
     wenn Ezekiel direkt an ihm steht, kämpft er wieder.
   · Fernkämpfer in der Ecke: Wer zurückweichen will, aber an Wand oder Kante festhängt, während Ezekiel dicht vor ihm steht,
     duckt sich sichtbar (0,35 s, Staub, „↷“) und springt über ihn auf die andere Seite – nur wenn dort Boden ohne Gefahr ist.
     Kein Schaden, Abklingzeit 5 s.
   · Wand-Starren: Nahkämpfer, die über eine Sekunde gegen eine Wand laufen (Ezekiel unerreichbar dahinter/darüber), bleiben
     stehen und lauern, statt auf der Stelle zu laufen.
   Nicht berührt: Fairness (fairness.js: Vorwarnungen, Fernkämpfer erst im Bild, Rollenschutz), Werte (ausgleich.js), Bosse,
   Mini-Bosse, Eliten (greifen weiter frei an), Flieger, Schwärme, Selbstsprenger, Türme.
   Zustand je Gegner in e._t66 (Unterstrich: geht nicht in die Online-Schnappschüsse). Anbindung: gegner.js ruft an zwei markierten Stellen Z.t66.darf (Angriffswahl) und Z.t66.weg (Laufziel); die Zugvergabe läuft
   als Z.haken-Schicht vor Z.updateEnemies, die Flucht als Schicht nach Z.hitEnemy. Prüfhilfe: Z.taktik66 (stat, an/aus). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.taktik66) return;
  const H = Z.haken, U = Z.U, FX = Z.fx, W = Z.world, T = Z.TILE || 16;
  const L = v => (Z.L ? Z.L(v) : v[0]);
  const gast = Z.U.gast;
  const stat = { zuege: 0, wartend: 0, flanke: 0, flucht: 0, ruf: 0, sprung: 0, lauern: 0, gesperrt: 0 };
  const K = Z.taktik66 = Z.t66 = { an: true, stat: stat };
  K.nah = a => nah(a);

  /* ---------- Volk und Art ---------- */
  const NAH = { walker: 1, shielder: 1, charger: 1, skirmish: 1, pack: 1, duelist: 1, drunk: 1, guard: 1 };
  const FERN = { ranged: 1, caster: 1 };
  /* K: Züge zugleich · ring: Abstand des ersten Wartenden, schritt: je weiterem Platz · tanz: Tänzeln (0 = steht) · flanke · flucht */
  const VOLK = {
    duergar: { K: 2, ring: 40, schritt: 20, tanz: 0.1, flanke: false, halt: 2.2 },
    goblin: { K: 2, ring: 56, schritt: 18, tanz: 1, flanke: false, flucht: true, halt: 3.2 },
    drow: { K: 2, ring: 62, schritt: 16, tanz: 0.5, flanke: true, halt: 3 },
    kuotoa: { K: 3, ring: 50, schritt: 16, tanz: 1.3, flanke: true, halt: 2.6 },
    untot: { K: 3, ring: 38, schritt: 14, tanz: 0, flanke: false, halt: 3.5 },
    rudel: { K: 2, ring: 60, schritt: 18, tanz: 0.9, flanke: true, halt: 2.8 },
    mensch: { K: 2, ring: 56, schritt: 18, tanz: 0.5, flanke: false, halt: 3.2 }
  };
  function volkVon(e) {
    if (e._v66) return e._v66;
    const id = e.id || "", d = e.def || {};
    let v = "mensch";
    if (/^duergar/.test(id) || d.shape === "duergar") v = "duergar";
    else if (/^goblin/.test(id) || d.shape === "goblin") v = "goblin";
    else if (/^drow|^drider/.test(id)) v = "drow";
    else if (/^kuotoa/.test(id)) v = "kuotoa";
    else if (d.ai === "pack") v = "rudel";
    else if (d.undead || /skelett|zombie|leich/.test(id)) v = "untot";
    return (e._v66 = v);
  }
  const lebt = Z.U.lebt;
  /* Nahkampf-Angriff: mit Trefferbox oder eine Körper-Aktion (Sprung, Ausfall, Ansturm …); Fernkampf, Rufe, Zauber zählen nicht */
  const NICHT_NAH = { shoot: 1, lob: 1, volley: 1, beam: 1, mark: 1, web: 1, pull: 1, spray: 1, thread: 1, summon: 1, heal: 1, shield: 1, grow: 1, invis: 1,
    drum: 1, flare: 1, brace: 1, shell: 1, smoke: 1, spores: 1, toll: 1, gust: 1, teleport: 1, evade: 1, explode: 1 };
  const nah = a => !!a && (!!a.box || !NICHT_NAH[a.k]);
  /* nimmt am Reigen teil: wache Boden-Nahkämpfer ohne Sonderrolle */
  function teil(e) {
    const d = e.def; if (!d || d.boss || d.fly || e.elite || e.nmMini || e.ghost || e.disguise || e.ceil) return false;
    return !!NAH[d.ai] && (d.spd || 0) > 0;
  }

  /* ---------- Zugvergabe (je Spieltakt, vor Z.updateEnemies) ---------- */
  const zahl = {}; /* Züge je Volk in diesem Takt (für die Ausnahme „direkt daneben“) */
  /* wer mitmacht, nach Volk geordnet; Abstand und Seite zu Ezekiel gemerkt */
  function reigen(P) {
    const px = P.x + P.w / 2, py = P.y + P.h;
    const gruppen = {};
    for (const e of Z.enemies) {
      if (!lebt(e) || e._rest) { if (e._t66) e._t66.dabei = false; continue; }
      if (!e.aware || !teil(e) || (e._kz && e._kz !== P)) { if (e._t66) { e._t66.dabei = false; e._t66.zug = false; } continue; }
      const ex = e.x + e.w / 2, adx = Math.abs(px - ex), dy = Math.abs(py - (e.y + e.h));
      const s = e._t66 || (e._t66 = { zug: false, seit: 0, warte: 0, platz: 0, seite: 0, flanke: 0, flieh: 0, floh: false, wand: 0, hop: 0, hopCd: 0, hopS: 0 });
      /* Reichweite des Reigens: auch Anlauf-Angriffe (Sturmritt, Sprung) aus der Ferne brauchen einen Zug */
      s.dabei = adx < (s.dabei ? 300 : 270) && dy < 48;
      if (!s.dabei) { s.zug = false; s.warte = 0; continue; }
      const v = volkVon(e); (gruppen[v] || (gruppen[v] = [])).push(e);
      s.adx = adx; s.seiteIst = U.sign(ex - px) || 1;
    }
    return gruppen;
  }
  /* Züge eines Volks: behalten, tauschen, neu vergeben; die Übrigen warten im Ring */
  function zuegeVon(v, G, dt, P) {
    const cfg = VOLK[v] || VOLK.mensch;
    /* Fliehende zählen nicht */
    const C = G.filter(e => !(e._t66.flieh > 0));
    /* behalten: wer gerade angreift, oder wer den Zug noch nicht zu lange hält */
    let n = 0;
    for (const e of C) {
      const s = e._t66;
      if (e.act && nah(e.act.a) && s.zug) s.schlug = true;
      if (s.zug) {
        s.seit += dt;
        /* nach dem eigenen Angriff (Erholung vorbei) oder zu lange ohne Schlag: Zug abgeben */
        /* kurz nach dem Schlag noch halten: kampfkunst.js kann direkt einen Ketten-Angriff anhängen (gehört zum selben Zug) */
        s.ohne = e.act ? 0 : (s.ohne || 0) + dt;
        const fertig = s.schlug && s.ohne > 0.1 && s.seit > 0.25;
        if ((fertig && C.length > cfg.K) || (!e.act && s.seit > cfg.halt)) { s.zug = false; s.schlug = false; s.warte = 0; s.pause = 0.35 + Math.random() * 0.25; }
        else n++;
      }
    }
    /* Ezekiel geht auf einen Wartenden los (er ist ihm am nächsten): der bekommt den Zug eines Inhabers, der gerade nicht schlägt */
    for (const w of C) {
      const sw = w._t66; if (sw.zug || sw.adx > 46) continue;
      let tausch = null;
      for (const h of C) if (h._t66.zug && !h.act && h._t66.adx > sw.adx + 28 && (!tausch || h._t66.adx > tausch._t66.adx)) tausch = h;
      if (tausch) { tausch._t66.zug = false; tausch._t66.warte = 0; sw.zug = true; sw.seit = 0; sw.schlug = false; sw.flanke = 0; stat.tausch = (stat.tausch || 0) + 1; }
    }
    /* frei gewordene Züge: wer am längsten wartet (und nah ist) zuerst */
    if (n < cfg.K) {
      const W8 = C.filter(e => !e._t66.zug && !(e._t66.pause > 0)).sort((a, b) => (b._t66.warte * 60 - b._t66.adx) - (a._t66.warte * 60 - a._t66.adx));
      for (const e of W8) { if (n >= cfg.K) break; e._t66.zug = true; e._t66.seit = 0; e._t66.schlug = false; e._t66.flanke = 0; n++; stat.zuege++; }
    }
    /* Nahkampf-Angriff ohne Zug (Ketten-Angriff aus kampfkunst.js nach einem Wurf, Konter …): ist ein Zug frei, gehört er ihm;
       sonst bricht er noch im Ausholen ab (wie eine Finte – kein Treffer, kurze Pause). Konter laufen weiter. */
    for (const e of C) {
      const s = e._t66; if (s.zug || !e.act || !nah(e.act.a)) continue;
      if (n < cfg.K || e.act.phase !== "pre" || e.act.a.counter) { s.zug = true; s.seit = 0; s.schlug = true; n++; }
      else { e.act = null; e.cd = Math.max(e.cd || 0, 0.4); stat.abbruch = (stat.abbruch || 0) + 1; }
    }
    zahl[v] = n;
    /* Plätze im Ring je Seite verteilen (nach Abstand) */
    const warten = C.filter(e => !e._t66.zug).sort((a, b) => a._t66.adx - b._t66.adx);
    const proSeite = { "-1": 0, "1": 0 };
    for (const e of C) if (e._t66.zug) proSeite[e._t66.seiteIst]++;
    for (const e of warten) {
      const s = e._t66;
      s.warte += dt; if (s.pause > 0) s.pause -= dt;
      let seite = s.flanke || s.seiteIst;
      /* Flanke: steht die Gruppe auf einer Seite und ist die andere frei, geht ein Wartender hinüber */
      if (cfg.flanke && !s.flanke && proSeite[seite] >= 1 && proSeite[-seite] === 0 && C.length >= 2 && P.onGround && frei(P.x + P.w / 2, P.y + P.h, -seite)) { s.flanke = -seite; s.flankeT = 0; seite = -seite; stat.flanke++; }
      if (s.flanke) { s.flankeT = (s.flankeT || 0) + dt; if (s.flankeT > 2.5) s.flanke = 0; }
      s.platz = proSeite[seite]++;
      s.seite = seite;
    }
  }
  function vergeben(dt) {
    const P = Z.player;
    if (!K.an || !P || P.dead || gast()) { for (const e of Z.enemies) if (e._t66) e._t66 = null; return; }
    const gruppen = reigen(P);
    for (const k in zahl) delete zahl[k];
    for (const v in gruppen) zuegeVon(v, gruppen[v], dt, P);
    for (const e of Z.enemies) if (e._t66) { const s = e._t66; if (s.flieh > 0) s.flieh -= dt; if (s.hopCd > 0) s.hopCd -= dt; }
  }
  /* Boden ohne Gefahr seitlich von Ezekiel (für Flanke und Sprung) */
  const GEF = { 3: 1, 5: 1, 6: 1, 9: 1 };
  function frei(px, py, seite, weit) {
    const tx = Math.floor((px + seite * (weit || 44)) / T), ty = Math.floor((py + 2) / T);
    const bo = W.tile(tx, ty);
    return (W.solidT(bo) || W.isPlat(tx, ty)) && !W.solidT(W.tile(tx, ty - 1)) && !W.solidT(W.tile(tx, ty - 2)) && !GEF[W.tile(tx, ty - 1)];
  }
  H.vor("updateEnemies", "w66taktik", function (a) { try { vergeben(+a[0] || 0); } catch (err) { if (!K._f) { K._f = 1; console.error(err); } } });

  /* ---------- Angriffswahl (gegner.js tryAttack) ---------- */
  /* lokaler Koop: die Gruppe von Spieler 2 rechnet gegner.js mit vertauschtem Z.player (koop.js) – dort keine Reigen-Regeln */
  const p2Lauf = () => !!(Z.koop && Z.koop._swapP1);
  K.darf = function (e, a, adx) {
    const s = e._t66; if (!K.an || !s || !s.dabei || e.def.boss || p2Lauf()) return true;
    if (s.flieh > 0) { if (adx < 20) return true; stat.gesperrt++; return false; }
    if (!nah(a) || s.zug) return true;
    /* direkt daneben (Ezekiel steht an ihm): darf zuschlagen, wenn im Volk noch ein Zug frei ist – er übernimmt ihn */
    if (adx < 26) { const v = volkVon(e), cfg = VOLK[v] || VOLK.mensch; if ((zahl[v] || 0) < cfg.K) { s.zug = true; s.seit = 0; s.schlug = false; zahl[v] = (zahl[v] || 0) + 1; stat.zuege++; return true; } }
    stat.gesperrt++;
    return false;
  };

  /* ---------- Laufziel (gegner.js think, vor moveToward) ---------- */
  K.weg = function (e, dt, P, dx, adx, dir, spd) {
    if (!K.an || P !== Z.player || gast() || p2Lauf()) return null;
    const d = e.def;
    /* Fernkämpfer in der Ecke: über Ezekiel springen */
    if (FERN[d.ai] && !d.heavy && !d.boss && !e.elite) return fern(e, dt, P, dx, adx, dir, spd);
    /* Wand-Starren beenden: über 1 s gegen eine Wand gelaufen → stehen bleiben und lauern */
    if (NAH[d.ai] && dir) {
      const s = e._t66 || (e._t66 = { zug: false, seit: 0, warte: 0, platz: 0, seite: 0, flanke: 0, flieh: 0, floh: false, wand: 0, hop: 0, hopCd: 0, hopS: 0 });
      if (s.lauer > 0 && !(s.flieh > 0)) { s.lauer -= dt; return [0, 0]; } /* W77: nicht während der Flucht */
      if (e.hitWall === dir && e.onGround) s.wand += dt; else s.wand = Math.max(0, s.wand - dt * 2);
      if (s.wand > 1) { s.wand = 0; s.lauer = 1.4 + Math.random() * 0.6; stat.lauern++; return [0, 0]; }
    }
    const s = e._t66; if (!s || !s.dabei) return null;
    /* Flucht */
    if (s.flieh > 0) {
      const weg = -(U.sign(dx) || -e.face);
      s.fliehT = (s.fliehT || 0) + dt;
      if (s.fliehT > 0.5 && (e.hitWall === weg || (e.onGround && Math.abs(e.vx) < 8))) { s.flieh = 0; return null; } /* in der Enge: kämpft wieder */
      e.face = weg;
      /* W77: Verbündeter im Fluchtweg (z. B. der Nächste im Reigen, der gerade nachrückt oder ausholt) – die Trennung in gegner.js
         schob den Flüchtenden bis zu 2 s auf der Stelle zurück (lief mit voller Geschwindigkeit, kam nicht vom Fleck).
         Jetzt hüpft er über den Kameraden hinweg, sofern über ihm Luft ist; sonst gibt er die Flucht auf und kämpft. */
      if (e.onGround && !(e.jT > 0)) {
        const ex = e.x + e.w / 2, fy = e.y + e.h;
        for (const o of Z.enemies) {
          if (o === e || !lebt(o) || o.def.fly || o.def.boss || Math.abs(o.y + o.h - fy) > 10) continue;
          const d = (o.x + o.w / 2) - ex;
          if (U.sign(d) !== weg || Math.abs(d) > (o.w + e.w) * 0.5 + 10) continue;
          const tx = Math.floor(ex / T), ty = Math.floor((e.y - 2) / T);
          if (W.solidT(W.tile(tx, ty)) || W.solidT(W.tile(tx, ty - 1))) { s.flieh = 0; return null; }
          e.vy = -300; e.vx = weg * Math.max(140, Math.abs(e.vx)); e.jT = 0.6; e.gapJ = true; e.onGround = false; stat.fluchtHop = (stat.fluchtHop || 0) + 1;
          break;
        }
      }
      /* W77: allgemeiner Festlauf-Schutz (Kiste, Stufe, Gedränge – alles, was ihn bremst, ohne hitWall zu setzen): kommt er in
         0,4 s keine 6 px voran, gibt er die Flucht auf und kämpft wieder, statt mit voller Geschwindigkeit auf der Stelle zu laufen */
      if (s.fpx == null || s.fliehT < dt * 1.5) { s.fpx = e.x; s.fpt = 0; }
      s.fpt += dt;
      if (s.fpt >= 0.4) { const weit = Math.abs(e.x - s.fpx); s.fpx = e.x; s.fpt = 0; if (s.fliehT > 0.5 && weit < 6 && e.onGround) { s.flieh = 0; stat.fluchtFest = (stat.fluchtFest || 0) + 1; return null; } }
      return [weg, 1.2];
    }
    if (s.zug) return null;
    /* Wartender: Ringplatz halten, Ezekiel anschauen, tänzeln */
    const cfg = VOLK[volkVon(e)] || VOLK.mensch;
    const px = P.x + P.w / 2, ex = e.x + e.w / 2;
    const r = cfg.ring + s.platz * cfg.schritt;
    const ziel = px + s.seite * r;
    const off = ziel - ex;
    stat.wartend++;
    if (Math.abs(off) > 10) {
      /* rückwärts weichen geht langsamer als nachrücken; Flanke läuft zügig */
      const zurueck = U.sign(off) !== U.sign(dx);
      /* Ezekiel rückt auf ihn zu oder holt in seine Richtung aus: nicht davonlaufen, sondern stehen bleiben (er wird bald Inhaber) */
      if (zurueck && !s.flanke) {
        const zuMir = -U.sign(dx);
        if ((Math.abs(P.vx) > 40 && U.sign(P.vx) === zuMir) || (P.act && P.face === zuMir)) return [0, 0];
      }
      return [U.sign(off), s.flanke ? 1 : zurueck ? 0.55 : 0.85];
    }
    if (!cfg.tanz) return [0, 0];
    /* Tänzeln: kleine Schritte vor und zurück, je Gegner versetzt */
    const ph = Math.sin((e.anim || 0) * (1.6 + cfg.tanz * 1.4) + (e.x % 7));
    return Math.abs(ph) > 0.45 ? [ph > 0 ? 1 : -1, 0.22 + 0.12 * cfg.tanz] : [0, 0];
  };

  /* Fernkämpfer: festgenagelt, Ezekiel dicht davor → ducken, dann Sprung über ihn */
  function fern(e, dt, P, dx, adx, dir, spd) {
    const s = e._t66 || (e._t66 = { zug: false, seit: 0, warte: 0, platz: 0, seite: 0, flanke: 0, flieh: 0, floh: false, wand: 0, hop: 0, hopCd: 0, hopS: 0 });
    if (s.hop > 0) {
      if (e.act || !e.onGround || e.st.stun > 0) { s.hop = 0; return null; }
      s.hop -= dt; e.cd = Math.max(e.cd, 0.3);
      if (s.hop <= 0) {
        e.vy = -360; e.vx = s.hopS * 210; e.jT = 0.9; e.gapJ = true; e.onGround = false; e.face = -s.hopS; s.hopCd = 5; stat.sprung++;
        if (FX.burst) FX.burst(e.x + e.w / 2, e.y + e.h, 6, { col: Z.dustCol || "#8a7a70", sp: 70, life: 0.3, size: 2, kind: "smoke" });
        return [0, 0];
      }
      return [0, 0];
    }
    const blockiert = dir && U.sign(dir) === -U.sign(dx) && e.onGround && (e.hitWall === dir || Math.abs(e.vx) < 6);
    s.eck = blockiert ? (s.eck || 0) + dt : 0;
    if (s.eck > 0.4 && adx < 46 && !(s.hopCd > 0) && !e.act && P.onGround && Math.abs(P.y + P.h - (e.y + e.h)) < 12) {
      const seite = U.sign(dx) || 1, px = P.x + P.w / 2, py = P.y + P.h;
      /* über Ezekiel: Kopffreiheit und Landeplatz auf der anderen Seite */
      let luft = true; for (let k = 2; k <= 4; k++) if (W.solidT(W.tile(Math.floor(px / T), Math.floor((py - k * T) / T)))) { luft = false; break; }
      if (luft && frei(px, py, seite, 40) && frei(px, py, seite, 56)) {
        s.hop = 0.35; s.hopS = seite; s.eck = 0;
        if (FX.text) FX.text(e.x + e.w / 2, e.y - 10, "↷", "#e8c070");
        if (FX.burst) FX.burst(e.x + e.w / 2, e.y + e.h, 4, { col: Z.dustCol || "#8a7a70", sp: 40, life: 0.35, size: 2, kind: "smoke" });
        return [0, 0];
      }
      s.hopCd = 1.5;
    }
    return null;
  }

  /* ---------- Flucht und Hilferuf (Goblins) ---------- */
  H.nach("hitEnemy", "w66flucht", function (r, a) {
    const e = a[0]; if (!K.an || !e || e.dead || gast() || !e._t66 || e._t66.floh) return;
    if (volkVon(e) !== "goblin" || !(VOLK.goblin.flucht) || !teil(e) || e.def.heavy || !e.aware) return;
    if (e.hp > e.hpMax * 0.3) return;
    const ex = e.x + e.w / 2, ey = e.y + 6;
    let freunde = 0;
    for (const o of Z.enemies) if (o !== e && lebt(o) && !o.def.boss && Math.abs(o.x - e.x) < 260 && Math.abs(o.y - e.y) < 120) freunde++;
    if (!freunde) return;
    e._t66.floh = true; e._t66.flieh = 2.2 + Math.random() * 0.8; e._t66.fliehT = 0; e._t66.zug = false; stat.flucht++;
    e._t66.lauer = 0; e._t66.wand = 0; /* W77: ein laufendes Lauern (Wand-Starren) hielt den Flüchtenden bis zu 2 s auf der Stelle fest */
    if (e.act && !e.act.armor && Z.cancelEnemyAct) Z.cancelEnemyAct(e);
    if (FX.text) FX.text(ex, e.y - 12, L(["Hilfe!", "Help!"]), "#ffb070", true);
    if (Z.audio && Z.audio.play && e.def.snd) Z.audio.play(e.def.snd, { x: e.x, y: e.y, vol: 0.45, rate: 1.35 });
    /* Ruf: Verbündete mit Sichtlinie in 200 px werden wach – mit Reaktionszeit (Vorwarnung) */
    let n = 0;
    for (const o of Z.enemies) {
      if (o === e || !lebt(o) || o.aware || o.def.boss || o.disguise || o._rest) continue;
      const ox = o.x + o.w / 2, oy = o.y + 6;
      if (Math.hypot(ox - ex, (oy - ey) * 1.3) > 200 || !W.los(ex, ey, ox, oy)) continue;
      if (Z.enemyAlarm) { Z.enemyAlarm(o, "call"); o.alertT = Math.max(o.alertT || 0, 0.45 + Math.random() * 0.25); n++; }
    }
    if (n) { stat.ruf += n; if (FX.ring) FX.ring(ex, e.y + 2, 26, "#ffb070", 0.4, 2); }
  });
})();
