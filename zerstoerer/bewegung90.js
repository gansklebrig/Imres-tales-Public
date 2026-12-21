/* Ezekiel – The Destroyer · W90 Bewegung: Funde der Bewegungs-Bugjagd (Fuzzer über alle Gebiete, Arenen und das Lager)
   1) Kante hochziehen: der Körper glitt in der Mitte der Animation bis zu 3 px schräg durch die Felsecke (waagrechter
      Anteil begann, bevor die Füße über der Kante waren). Jetzt bleibt er an der Wandkante, bis die Füße oben sind –
      gleiche Dauer, gleiche Bahn, nur ohne Durchgreifen.
   2) Sicherheitsnetz: steckt Ezekiel nach seinem Bewegungsschritt mehr als 0,5 px (Toleranz der Kachelkollision) im Fels –
      z. B. vom Demogorgon-Tentakel gegen die Arenawand gedrückt –, wird er auf kürzestem Weg (höchstens 10 px) freigeschoben.
      Gilt nicht für Nebel/Schattengestalt (gehen absichtlich durch Gitter) und am Boden Liegende.
   3) Leiter aus der Hocke: wer geduckt (Runter gehalten) an eine Leiter kam, kletterte in Hockgestalt (17 statt 28 px –
      kleinere Trefferfläche, gestauchte Figur), weil das Aufstehen beim Klettern übersprungen wird. Jetzt richtet er sich
      beim Klettern auf, sobald über dem Kopf Platz ist.
   4) Kante in Schattengestalt: endete der Schattensprint (Figur 12 px flach) im selben Schritt, in dem die Kante gegriffen
      wurde, war das Hochzieh-Ziel für 12 px berechnet – nach dem Aufrichten auf 28 px landete der Körper 16 px tief im Absatz.
      Ändert sich die Körperhöhe während des Hochziehens, wird das Ziel auf die neue Höhe umgerechnet (Füße auf der Kante).
   5) Spieler 2 nach Gebietswechsel: sein „letzter sicherer Platz“ stammte noch aus dem alten Gebiet – fiel er kurz nach dem
      Wechsel in Wasser/Lava/Abgrund, wurde er an diese alten Koordinaten gesetzt (mitten in den Fels oder weit weg).
      Jetzt gilt nach jedem Gebietswechsel: zurück neben Ezekiel, bis ein neuer sicherer Platz gemerkt ist.
      Gilt auch nach dem Gegner-Update, solange ein Gegner Ezekiel gepackt hält (Greifer vor einer Wand).
   Schalter: Z.settings.bewegung90 === false schaltet beides ab. Z.bewegung90.stand() zählt die Eingriffe (für Tests). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.bewegung90) return;
  const T = Z.TILE, W = Z.world, U = Z.U;
  const st = { kante: 0, netz: 0, letzt: null };
  const an = () => !(Z.settings && Z.settings.bewegung90 === false);
  const solid = (tx, ty) => W.solidT(W.tile(tx, ty));
  /* Überlappung mit festem Fels, Einzug ins (Toleranz der Kachelkollision: 0,5 px) */
  function steckt(x, y, w, h, ins) {
    const x0 = Math.floor((x + ins) / T), x1 = Math.floor((x + w - ins) / T), y0 = Math.floor((y + ins) / T), y1 = Math.floor((y + h - ins) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) return true;
    return false;
  }
  /* 1) Kante: waagrecht erst über die Wandkante, wenn die Füße oben sind */
  function kante(P) {
    const l = P.ledge; if (!l || !l.face) return;
    const top = l.y1 + P.h; /* Oberkante der gegriffenen Kachel */
    if (P.y + P.h <= top + 0.01) return;
    const rand = l.face > 0 ? l.x1 - 1 - P.w : l.x1 + P.w + 1; /* x, an dem der Körper die Wand berührt */
    if (l.face > 0 && P.x > rand && l.x0 <= rand + 0.01) { P.x = Math.max(l.x0, rand); st.kante++; }
    else if (l.face < 0 && P.x < rand && l.x0 >= rand - 0.01) { P.x = Math.min(l.x0, rand); st.kante++; }
  }
  /* 4) Kante: Körperhöhe während des Hochziehens geändert (Schattengestalt endet) → Ziel umrechnen */
  function kanteHoehe(P) {
    const l = P.ledge; if (!l) return;
    if (l._w90top == null) { const hc = l.t > 0 ? P.h : P.h + (P.y - l.y0); /* im Greif-Schritt: Füße blieben beim Aufrichten stehen */ l._w90top = l.y1 + hc; l._w90h = hc; }
    if (l._w90h !== P.h) {
      const ny1 = l._w90top - P.h, d = ny1 - l.y1;
      l.y0 += d; l.y1 = ny1; l._w90h = P.h; st.kanteH = (st.kanteH || 0) + 1;
      const k = U.ease(Math.min(1, l.t / l.dur)); P.y = U.lerp(l.y0, l.y1, Math.min(1, k * 1.6));
    }
  }
  /* 2) Netz: kürzester freier Platz in höchstens 10 px */
  function netz(P) {
    if (P.dead || P._mist || P.shadowForm || P.ledge || P.koopDown || P.grapple) return;
    if (!steckt(P.x, P.y, P.w, P.h, 0.5)) return;
    let best = null;
    for (let r = 1; r <= 10; r++) {
      for (const [dx, dy] of [[r, 0], [-r, 0], [0, -r], [0, r], [r, -r], [-r, -r]]) {
        if (!steckt(P.x + dx, P.y + dy, P.w, P.h, 0.01)) { best = [dx, dy]; break; }
      }
      if (best) break;
    }
    if (!best) return; /* tiefer drin: lieber nichts tun (Teleport-Rettung übernehmen andere) */
    st.netz++; st.letzt = { x: P.x, y: P.y, dx: best[0], dy: best[1], gebiet: Z.level && Z.level.id };
    P.x += best[0]; P.y += best[1];
    if (best[0] && Math.sign(P.vx) === -Math.sign(best[0])) P.vx = 0;
    if (best[1] < 0 && P.vy > 0) P.vy = 0;
  }
  /* 3) beim Klettern aufrichten */
  function aufrichten(P) {
    const C = Z.PC; if (!C || !P.climbing || P.shadowForm || P.h >= C.H) return;
    const ny = P.y - (C.H - P.h);
    if (steckt(P.x, ny, P.w, C.H, 0.01)) return;
    P.y = ny; P.h = C.H; P.crouch = false; P.crouchSnd = false; st.auf = (st.auf || 0) + 1;
  }
  Z.haken.nach("updatePlayer", "w90-bewegung", function (_, a) {
    const P = a[0];
    if (!P || P !== Z.player || !an() || !W.lv) return;
    try { kanteHoehe(P); kante(P); aufrichten(P); netz(P); } catch (e) { console.error("W90", e); }
  });
  /* 2b) Gegnergriff: der Greifer setzt Ezekiel jeden Schritt 8 px vor sich – steht er mit dem Gesicht zur Wand, landete
     Ezekiel in der Wand (Fuzzer-Fund See, Saat 20056: 177 Netz-Eingriffe in einem Griff). Nach den Gegnern frei schieben. */
  Z.haken.nach("updateEnemies", "w90-griff", function () {
    const P = Z.player; if (!P || !P.grabbed || !an() || !W.lv) return;
    try { netz(P); } catch (e) { console.error("W90", e); }
  });
  /* 5) Spieler 2: alter sicherer Platz gilt im neuen Gebiet nicht */
  Z.haken.nach("loadArea", "w90-p2sicher", function () {
    if (!an()) return;
    const K = Z.koop, Q = K && K.p2; if (!Q) return;
    Q.lastSafe = null; Q.safeT = 0; st.p2neu = (st.p2neu || 0) + 1;
  });
  Z.bewegung90 = { stand: () => JSON.parse(JSON.stringify(st)), steckt: (b, ins) => steckt(b.x, b.y, b.w, b.h, ins == null ? 0.5 : ins) };
})();
