/* Ezekiel – The Destroyer · W94 Ablauf: Funde der Interaktions-/Ablauf-Bugjagd (Fuzzer tools/zerstoerer/tests/fuzz94.js)
   1) Keine Benutzen-Eingabe während einer Überblendung (Tür, „Umkehren“/Lager, Neustart): wer in den 0,4 s der Überblendung
      an einer Truhe Benutzen drückte, öffnete z. B. das Fenster der verfluchten Truhe – die Überblendung lud dann das Lager
      darunter, und „Nehmen“ im noch offenen Fenster warf einen Fehler (Lauf schon beendet, Truhe gehört zum alten Gebiet).
      Jetzt wirkt Benutzen erst wieder, wenn das neue Gebiet steht (Sicherung: spätestens nach 2,5 s wieder frei).
   Weitere W94-Änderungen stehen direkt an Ort und Stelle (als „W94:“ markiert): Blitzlauf der Erzpriesterin auf den Planken
   (bossphasen.js), Rücksetzpunkt der Flutkammer/des Demogorgon-Lochs in stehender Höhe (erkundung.js, demogorgon.js).
   Schalter: Z.settings.ablauf94 === false schaltet 1) ab. Z.ablauf94.stand() zählt die Eingriffe (für Tests). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.ui || Z.ablauf94) return;
  const ui = Z.ui, inp = Z.input;
  const st = { blende: 0, geschluckt: 0 };
  const an = () => !(Z.settings && Z.settings.ablauf94 === false);
  let bis = 0; /* Überblendung offen bis (performance.now) */
  const f0 = ui.fade;
  if (typeof f0 === "function") {
    ui.fade = function (fn) {
      bis = performance.now() + 2500; const nr = ++st.blende;
      const g = function () { try { return fn.apply(this, arguments); } finally { if (st.blende === nr) bis = 0; /* eine darin neu begonnene Überblendung bleibt geschützt */ } };
      return f0.call(this, typeof fn === "function" ? g : fn);
    };
  }
  const fr0 = ui.frame;
  if (typeof fr0 === "function") {
    ui.frame = function () {
      if (bis && performance.now() > bis) bis = 0;
      if (bis && an() && inp && inp.pressed && inp.pressed.use && !ui.modalOpen) { inp.pressed.use = false; st.geschluckt++; }
      return fr0.apply(this, arguments);
    };
  }
  Z.ablauf94 = { stand: () => ({ blende: st.blende, geschluckt: st.geschluckt, offen: !!bis }) };
})();
