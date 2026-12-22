/* Ezekiel – The Destroyer · W101 Fairness: Funde der Bugjagd „unfaire Treffer“ (Fuzzer tools/zerstoerer/tests/fuzz101.js)
   1) Schaden in der Überblendung: Tür, Riss, Passage, „Umkehren“ – ui.fade dunkelt 0,38 s ab und lädt erst dann das neue
      Gebiet; die alte Welt lief in dieser Zeit weiter. Ein Bolzen im Flug, ein Hieb im Ausholen oder ein Fledermausbiss trafen
      Ezekiel, während das Bild schon schwarz wurde (gemessen: Treffer 58 ms und 131 ms nach dem Tür-Druck). Im neuen Gebiet
      blendet das Bild 0,35 s lang wieder auf – Schüsse von Gegnern nahe dem Eingang trafen, bevor man etwas sah.
      Jetzt: von der Abblende bis das neue Bild voll zu sehen ist (Laden + 0,45 s) nimmt Ezekiel keinen Gegner-Schaden
      (Hiebe, Geschosse, Fallen, Gegnerflächen; erzwungener Umweltschaden wie Lava/Abgrund bleibt), Spieler 2 ebenso. Die Welt läuft unverändert weiter (keine Spielwerte geändert, kein Anhalten).
      Sicherung: spätestens 2,5 s nach der Abblende ist der Schutz vorbei, auch wenn nie geladen wurde.
   2) Durch Planke/Leiter-Spitze gefallen (W98-Beobachtung Schlund „Füße 0,8 px tief, danach durchgefallen“ – nachgestellt):
      Z.moveBody zählt einen Körper als stehend auf einer Einweg-Planke, wenn die Füße bis 1 px unter ihrer Oberkante sind,
      lässt ihn aber nur landen, wenn sie höchstens 0,5 px darunter sind. Stand Ezekiel (oder ein Gegner) 0,5–1 px zu tief,
      genügte der kleinste Abwärtsschub (Schwerkraft eines Teilschritts, Rückstoß-Ende) – und er fiel ohne Runter hindurch
      (gemessen: 6 von 6 Fällen mit 0,6/0,82/0,95 px auf Planke und Leiter-Spitze). Jetzt wird ein Körper, der auf einer
      Planke steht, auf ihre Oberkante gesetzt (höchstens 1 px, nur wenn darüber frei ist).
   Schalter: Z.settings.fair101 === false schaltet das ab. Z.fair101.stand() zählt die Eingriffe (für Tests). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || !Z.ui || Z.fair101) return;
  const ui = Z.ui;
  const st = { blenden: 0, geschluckt: 0, geschlucktP2: 0, letzt: null };
  const an = () => !(Z.settings && Z.settings.fair101 === false);
  const NACH = 0.45; /* Spielzeit nach dem Laden: Aufblende 60 ms + 0,35 s CSS-Übergang (#fade) */
  let zeit = 0;      /* Spielzeit (Summe der Teilschritte) */
  let offen = false, offenSeit = 0, bis = -1; /* offen: Abblende läuft (bis das neue Gebiet geladen ist); bis: Aufblende endet (Spielzeit) */
  let echtSeit = 0, bisEcht = 0; /* Sicherung in echter Zeit (falls die Spielzeit steht, z. B. Pause-Menü in der Blende) */
  const geschuetzt = () => {
    if (!an()) return false;
    if (offen && (zeit - offenSeit > 2.5 || performance.now() - echtSeit > 2500)) offen = false;
    return offen || (zeit < bis && performance.now() < bisEcht); /* Aufblende: endet nach 0,45 s Spielzeit oder 450 ms echter Zeit (CSS-Übergang läuft in echter Zeit) – was zuerst kommt */
  };
  const f0 = ui.fade;
  if (typeof f0 === "function") {
    ui.fade = function (fn) {
      offen = true; offenSeit = zeit; echtSeit = performance.now(); st.blenden++;
      const g = function () {
        try { return fn.apply(this, arguments); }
        finally { if (offen) { offen = false; bis = zeit + NACH; bisEcht = performance.now() + NACH * 1000; } }
      };
      return f0.apply(this, [typeof fn === "function" ? g : fn].concat(Array.prototype.slice.call(arguments, 1)));
    };
  }
  /* geladen (auch direkt ohne Blende, z. B. Lauf-Start): Aufblende-Schutz nur, wenn eine Blende lief */
  Z.haken.nach("loadArea", "w101-geladen", function () { if (offen) { offen = false; bis = zeit + NACH; bisEcht = performance.now() + NACH * 1000; } });
  Z.haken.vor("updateEnemies", "w101-zeit", function (a) {
    const dt = +a[0]; if (dt > 0 && dt < 1) zeit += dt;
    /* Spieler 2: hurtP2 wird in koop.js direkt aufgerufen – kurze Unverwundbarkeit hält Gegner-Treffer ab (Gefahren wirken wie bisher) */
    const K = Z.koop, Q = K && K.p2;
    if (Q && !Q.down && geschuetzt() && !(Q.iframe > 0.05)) { Q.iframe = 0.05; Q._w101 = true; }
  });
  /* Gegner-Schaden: Hiebe, Geschosse, Fallen, Flächen von Gegnern – und alles, was Unverwundbarkeit ohnehin achtet (nicht force).
     Erzwungener Umweltschaden ohne Gegner (Lava, Abgrund, Skript-Tod) bleibt wie bisher. */
  const vomGegner = o => !o || !o.force || !!(o.attacker || o.proj || o.quelleP || o.quelleH || o.trap || o.melee);
  Z.haken.aussen("hurtPlayer", "w101-blende", function (a, weiter) {
    if (geschuetzt() && vomGegner(a[1])) {
      const P = Z.player;
      if (P && !P.dead) { st.geschluckt++; st.letzt = { d: +a[0] || 0, lv: Z.level && Z.level.id, zu: offen ? "ab" : "auf" }; return false; }
    }
    return weiter(a);
  });
  /* 2) auf der Planke stehend: Füße exakt auf die Oberkante */
  const T = Z.TILE, W = Z.world;
  function steckt(x, y, w, h) {
    const x0 = Math.floor((x + 0.01) / T), x1 = Math.floor((x + w - 0.01) / T), y0 = Math.floor((y + 0.01) / T), y1 = Math.floor((y + h - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (W.solidT(W.tile(tx, ty))) return true;
    return false;
  }
  Z.haken.nach("moveBody", "w101-planke", function (_, a) {
    const b = a[0]; if (!b || !b.onGround || !b.onPlat || b.ghost || !an() || !W.lv) return;
    const feet = b.y + b.h, top = Math.floor((feet + 0.5) / T) * T, d = feet - top;
    if (!(d > 0.001 && d < 1)) return;
    if (steckt(b.x, top - b.h, b.w, b.h)) return;
    b.y = top - b.h; st.planke = (st.planke || 0) + 1;
  });
  Z.fair101 = { stand: () => ({ planke: st.planke || 0, blenden: st.blenden, geschluckt: st.geschluckt, letzt: st.letzt, offen, schutz: geschuetzt(), rest: Math.max(0, +(bis - zeit).toFixed(3)) }) };
})();
