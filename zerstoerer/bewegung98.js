/* Ezekiel – The Destroyer · W98 Bewegung: Funde der dritten Bugjagd „Falschbewegungen und falsche Sprünge“
   (Fuzzer fuzz98: alle Gebiete und Bossarenen mit echten Treffern statt Gottmodus, echte Bildschleife mit Bilddauern
   7–250 ms, Tab im Hintergrund, Pause-Menü mitten im Sprung, Koop-Fallen/-Aufstehen und Gebietswechsel mitten im Sprung).
   1) Demogorgon-Griff am Boden: packt der Tentakel Ezekiel, setzt der Griff ihn jeden Schritt an die Tentakelspitze
      (Spitze − 0,55 × Körperhöhe). Griff die Spitze knapp über dem Arenaboden zu, steckte Ezekiel in den ersten Schritten
      des Griffs bis zu 11 px im Boden (und an Säulen zusätzlich seitlich in der Wand) – zu tief für das Sicherheitsnetz
      von W90 (≤ 10 px, nur waagrecht/senkrecht/schräg gleich weit). Jetzt wird er, solange der Griff ihn so hält, auf den
      nächsten freien Platz geschoben (bevorzugt nach oben, höchstens 24 px) – Hebebahn, Dauer, Schaden und Befreien bleiben
      gleich; sobald der Tentakel ihn anhebt, greift nichts mehr.
   Schalter: Z.settings.bewegung98 === false schaltet das ab. Z.bewegung98.stand() zählt die Eingriffe (für Tests). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.bewegung98) return;
  const T = Z.TILE, W = Z.world;
  const st = { griff: 0, letzt: null };
  const an = () => !(Z.settings && Z.settings.bewegung98 === false);
  const solid = (tx, ty) => W.solidT(W.tile(tx, ty));
  function steckt(x, y, w, h, ins) {
    const x0 = Math.floor((x + ins) / T), x1 = Math.floor((x + w - ins) / T), y0 = Math.floor((y + ins) / T), y1 = Math.floor((y + h - ins) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) return true;
    return false;
  }
  /* hält der Demogorgon gerade Ezekiel im Tentakel? */
  function gehalten(P) {
    const b = Z.boss;
    return !!(b && b.dg && b.dg.held && !b.dead && P === Z.player && !P.dead);
  }
  /* nächster freier Platz: zuerst senkrecht nach oben, dann mit kleiner Seitenverschiebung (Manhattan-Abstand wachsend) */
  function frei(P) {
    if (!steckt(P.x, P.y, P.w, P.h, 0.5)) return false;
    for (let s = 1; s <= 32; s++) {
      for (let dx = 0; dx <= Math.min(s, 12); dx++) {
        const dy = -(s - dx); if (dy < -24) continue;
        for (const sx of dx ? [-1, 1] : [1]) {
          if (!steckt(P.x + sx * dx, P.y + dy, P.w, P.h, 0.01)) {
            st.griff++; st.letzt = { x: +P.x.toFixed(1), y: +P.y.toFixed(1), dx: sx * dx, dy, gebiet: Z.level && Z.level.id };
            P.x += sx * dx; P.y += dy; return true;
          }
        }
      }
    }
    return false;
  }
  Z.haken.nach("updatePlayer", "w98-griff", function (_, a) {
    const P = a[0];
    if (!P || !an() || !W.lv || !gehalten(P)) return;
    try { frei(P); } catch (e) { console.error("W98", e); }
  });
  Z.bewegung98 = { stand: () => JSON.parse(JSON.stringify(st)), steckt: (b, ins) => steckt(b.x, b.y, b.w, b.h, ins == null ? 0.5 : ins) };
})();
