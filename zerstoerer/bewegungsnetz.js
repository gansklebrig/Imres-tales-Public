/* Glut und Asche · Bewegungsnetz (bewegungsnetz.js): was Ezekiel nach seinem Bewegungsschritt aus Fels und Kanten heraushält.
   Funde aus drei Bugjagden mit Zufallseingaben (t_bewegung90, t_bewegung98, t_bewegung117), hier an einer Stelle:
   – Kante: beim Hochziehen bleibt der Körper an der Wandkante, bis die Füße oben sind (glitt sonst schräg durch die Ecke);
     ändert sich unterwegs die Körperhöhe (Schattengestalt endet), wird das Ziel auf die neue Höhe umgerechnet.
   – Aufrichten: wer geduckt an eine Leiter kommt, richtet sich beim Klettern auf, sobald Platz ist.
   – Decke: an einer Leiter unter Fels stößt der Kopf an und bleibt dort (für Ezekiel und Spieler 2, aus kampf.js/koop.js gerufen).
   – Netz: steckt der Körper mehr als 0,5 px im Fels, geht er den kürzesten Weg hinaus (höchstens 10 px). Auch nach den Gegnern,
     solange ein Greifer ihn vor einer Wand hält. Nicht für Nebel, Schattengestalt, Seil und am Boden Liegende.
   – Tentakelgriff: Demogorgon setzt ihn an die Tentakelspitze, manchmal tief in den Boden → bevorzugt nach oben (höchstens 24 px).
   – Spieler 2: sein letzter sicherer Platz gilt im neuen Gebiet nicht mehr.
   Prüfhilfe: Z.bewegungsnetz.an.{netz,griff,decke} schaltet einzeln ab, .stand() zählt die Eingriffe. */
(function () {
  "use strict";
  const Z = window.Z, U = Z.U, T = Z.TILE, W = Z.world, H = Z.haken;
  const st = { kante: 0, kanteH: 0, netz: 0, auf: 0, griff: 0, kopf: 0, letzt: null }, an = { netz: true, griff: true, decke: true };
  const imFels = (b, dx, dy, luft) => W.imFels(b.x + dx, b.y + dy, b.w, b.h, luft);
  function schieben(P, dx, dy, was) {
    st[was]++; st.letzt = { was, x: +P.x.toFixed(1), y: +P.y.toFixed(1), dx, dy, gebiet: Z.level && Z.level.id };
    P.x += dx; P.y += dy;
  }

  /* ---------- Kante ---------- */
  function kanteHoehe(P, l) {
    if (l.fuss == null) { l.koerper = l.t > 0 ? P.h : P.h + (P.y - l.y0); /* im Greif-Schritt: Füße blieben beim Aufrichten stehen */ l.fuss = l.y1 + l.koerper; }
    if (l.koerper === P.h) return;
    const d = l.fuss - P.h - l.y1; l.y0 += d; l.y1 += d; l.koerper = P.h; st.kanteH++;
    P.y = U.lerp(l.y0, l.y1, Math.min(1, U.ease(Math.min(1, l.t / l.dur)) * 1.6));
  }
  function kanteBahn(P, l) {
    if (!l.face || P.y + P.h <= l.y1 + P.h + 0.01) return; /* Füße schon über der Kante */
    const rand = l.face > 0 ? l.x1 - 1 - P.w : l.x1 + P.w + 1; /* x, an dem der Körper die Wand berührt */
    if (l.face > 0 && P.x > rand && l.x0 <= rand + 0.01) { P.x = Math.max(l.x0, rand); st.kante++; }
    else if (l.face < 0 && P.x < rand && l.x0 >= rand - 0.01) { P.x = Math.min(l.x0, rand); st.kante++; }
  }
  /* ---------- Leiter ---------- */
  function aufrichten(P) {
    const H0 = Z.PC.H; if (!P.climbing || P.shadowForm || P.h >= H0 || W.imFels(P.x, P.y - (H0 - P.h), P.w, H0, 0.01)) return;
    P.y -= H0 - P.h; P.h = H0; P.crouch = false; P.crouchSnd = false; st.auf++;
  }
  /* y0 = Lage vor dem Kletterschritt; nur wenn der Kopf dort noch frei war */
  function leiterKopf(P, y0, dt) {
    if (!an.decke || P.vy >= 0) return;
    const ty = Math.floor((P.y + 0.5) / T), unter = (ty + 1) * T;
    if (y0 < unter - 0.5 || !W.imFels(P.x, ty * T, P.w, T, 0.5)) return;
    P.y = Math.max(P.y, unter); P.vy = 0; st.kopf++;
    if (P.anim && P.anim.climb > 0) P.anim.climb = Math.max(0, P.anim.climb - 8 * dt); /* kein Kletterbild auf der Stelle */
  }
  /* ---------- aus dem Fels ---------- */
  function netz(P) {
    if (P.dead || P._mist || P.shadowForm || P.ledge || P.koopDown || P.grapple || !imFels(P, 0, 0, 0.5)) return;
    for (let r = 1; r <= 10; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, -r], [0, r], [r, -r], [-r, -r]]) {
      if (imFels(P, dx, dy, 0.01)) continue;
      schieben(P, dx, dy, "netz");
      if (dx && Math.sign(P.vx) === -Math.sign(dx)) P.vx = 0;
      if (dy < 0 && P.vy > 0) P.vy = 0;
      return;
    } /* tiefer drin: lieber nichts tun (das übernimmt Z.unstick nach Versetzungen) */
  }
  function tentakel(P) {
    const b = Z.boss; if (!b || b.dead || !b.dg || !b.dg.held || P.dead || !imFels(P, 0, 0, 0.5)) return;
    for (let s = 1; s <= 32; s++) for (let q = 0; q <= Math.min(s, 12); q++) {
      if (s - q > 24) continue;
      for (const dx of q ? [-q, q] : [0]) if (!imFels(P, dx, q - s, 0.01)) return schieben(P, dx, q - s, "griff");
    }
  }
  H.nach("updatePlayer", "bewegungsnetz", function (_, a) {
    const P = a[0]; if (!P || P !== Z.player || !W.lv) return;
    if (an.netz) { const l = P.ledge; if (l) { kanteHoehe(P, l); kanteBahn(P, l); } aufrichten(P); netz(P); }
    if (an.griff) tentakel(P);
  });
  H.nach("updateEnemies", "bewegungsnetz", function () { const P = Z.player; if (P && P.grabbed && an.netz && W.lv) netz(P); });
  H.nach("loadArea", "bewegungsnetz", function () { const Q = Z.koop && Z.koop.p2; if (Q && an.netz) { Q.lastSafe = null; Q.safeT = 0; } });
  Z.bewegungsnetz = { an, leiterKopf, stand: () => JSON.parse(JSON.stringify(st)), steckt: (b, luft) => imFels(b, 0, 0, luft == null ? 0.5 : luft) };
})();
