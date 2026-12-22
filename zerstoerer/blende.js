/* Glut und Asche · Blende (blende.js): solange das Bild dunkel ist, passiert Ezekiel nichts – und er löst nichts aus.
   ui.fade dunkelt 0,38 s ab, lädt dann das neue Gebiet und blendet 0,35 s wieder auf. Die alte Welt lief dabei weiter:
   Bolzen trafen im schwarzen Bild, und „Benutzen“ öffnete Fenster, unter denen das Gebiet verschwand (Funde aus t_fair101, t_ablauf94).
   – Schutz: von der Abblende bis das neue Bild voll zu sehen ist (Laden + 0,45 s) kein Schaden durch Gegner, Geschosse, Fallen;
     erzwungener Umweltschaden (Lava, Abgrund) bleibt. Spieler 2 ebenso.
   – Benutzen wirkt erst wieder, wenn das neue Gebiet steht.
   Sicherung: beides endet spätestens 2,5 s nach der Abblende. Prüfhilfe: Z.blende.an.{schutz,benutzen}, .stand(). */
(function () {
  "use strict";
  const Z = window.Z, ui = Z.ui, inp = Z.input, H = Z.haken;
  const NACH = 0.45, LANG = 2.5; /* Aufblende: 60 ms + 0,35 s CSS-Übergang (#fade) */
  const st = { blenden: 0, geschluckt: 0, benutzen: 0, letzt: null }, an = { schutz: true, benutzen: true };
  /* zu: Abblende läuft; auf: Aufblende läuft. Beide Uhren (Spielzeit und echte Zeit) zählen – was zuerst abläuft, gilt */
  let zeit = 0, zu = null, auf = null, nr = 0;
  const jetzt = d => ({ spiel: zeit + d, echt: performance.now() + d * 1000 }), laeuft = u => !!u && zeit < u.spiel && performance.now() < u.echt;
  const dunkel = () => laeuft(zu) || ((zu = null), false), geschuetzt = () => an.schutz && (dunkel() || laeuft(auf));
  const steht = () => { if (dunkel()) { zu = null; auf = jetzt(NACH); } };

  const fade = ui.fade;
  ui.fade = function (fn, ...rest) {
    zu = jetzt(LANG); st.blenden++; const meine = ++nr;
    return fade.call(this, typeof fn !== "function" ? fn : function () {
      try { return fn.apply(this, arguments); } finally { if (nr === meine) steht(); /* eine darin neu begonnene Blende bleibt geschützt */ }
    }, ...rest);
  };
  H.nach("loadArea", "blende", steht); /* auch direkt geladen, z. B. Lauf-Start */
  H.vor("updateEnemies", "blende", function (a) {
    if (a[0] > 0 && a[0] < 1) zeit += a[0];
    /* Spieler 2: koop.js ruft hurtP2 direkt – kurze Unverwundbarkeit hält Gegner-Treffer ab */
    const Q = Z.koop && Z.koop.p2; if (Q && !Q.down && geschuetzt() && !(Q.iframe > 0.05)) Q.iframe = 0.05;
  });
  /* erzwungener Umweltschaden ohne Gegner (Lava, Abgrund, Skript-Tod) geht immer durch */
  const vomGegner = o => !o || !o.force || !!(o.attacker || o.proj || o.quelleP || o.quelleH || o.trap || o.melee);
  H.aussen("hurtPlayer", "blende", function (a, weiter) {
    const P = Z.player; if (!P || P.dead || !vomGegner(a[1]) || !geschuetzt()) return weiter(a);
    st.geschluckt++; st.letzt = { d: +a[0] || 0, lv: Z.level && Z.level.id, zu: zu ? "ab" : "auf" }; return false;
  });
  const frame = ui.frame;
  ui.frame = function () {
    if (inp.pressed.use && an.benutzen && !ui.modalOpen && dunkel()) { inp.pressed.use = false; st.benutzen++; }
    return frame.apply(this, arguments);
  };
  Z.blende = { an, stand: () => Object.assign({ schutz: geschuetzt(), offen: dunkel() }, st) };
})();
