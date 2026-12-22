/* Ezekiel – The Destroyer · W117 Bewegung: Nachstellen der seltenen Funde der Bugjagd W112 (Falschbewegungen/falsche Sprünge)
   1) Leiter unter einer Felsdecke: in vielen Gebieten endet eine Leiter an der Grenze zweier Räume unter 1–3 Kacheln Fels
      (oben geht dieselbe Leiter weiter). Hochklettern schob den Kopf jeden Schritt um die Klettergeschwindigkeit in die
      Decke, das Sicherheitsnetz von W90 drückte ihn um 1 px zurück – bei gehaltenem Hoch 87-mal in einer Episode
      (unsichtbares Zittern; ohne W90 kletterte der Kopf bis zu 28 px in den Fels). Jetzt stößt der Kopf beim Klettern
      an die Decke und bleibt dort an der Leiter (Runter, Sprung, Rolle wie gewohnt); das Netz muss nicht mehr greifen.
      Ebenso für Spieler 2 im Koop (koop.js, „W117:“) – dort gab es kein Netz, sein Kopf kletterte ungebremst in den Fels.
   2) Gezeiten-Rücksetzen im Kampf (erkundung.js, „W117:“): wer im gestiegenen Flutwasser stand, wurde auf den nächsten
      trockenen Platz gesetzt und bekam DANACH den Wasserschaden mit dem Standard-Rückstoß (170 px/s seitlich, 150 nach oben) –
      er flog vom sicheren Platz, oft zurück ins Wasser (fuzz98-„tunnel“-Funde Hafen/See/Verlies: 28–33 px in einem Takt,
      hurt 0,19, vy −138). Jetzt ohne Rückstoß wie alle anderen Rücksetzungen; Schaden und Schutzzeit bleiben.
   Schalter: Z.settings.bewegung117 === false schaltet alles ab. Z.bewegung117.stand() zählt die Eingriffe (für Tests). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.bewegung117) return;
  const T = Z.TILE, W = Z.world;
  const st = { kopf: 0 };
  const an = () => !(Z.settings && Z.settings.bewegung117 === false);
  const solid = (tx, ty) => W.solidT(W.tile(tx, ty));
  function zeileFest(x, w, ty) {
    for (let tx = Math.floor((x + 0.5) / T); tx <= Math.floor((x + w - 0.5) / T); tx++) if (solid(tx, ty)) return true;
    return false;
  }
  /* 1) Leiter: nach dem Kletterschritt nach oben (aus kampf.js, „W117:“) – Kopf an der Decke anhalten.
     y0 = Lage vor dem Schritt; nur wenn der Kopf dort frei war (sonst ist es kein Kletterfehler und das Netz bleibt zuständig) */
  function leiterKopf(P, y0, dt) {
    if (!an() || !W.lv || !P || P.vy >= 0) return;
    const ty = Math.floor((P.y + 0.5) / T);
    if (!zeileFest(P.x, P.w, ty)) return;
    const unter = (ty + 1) * T;
    if (y0 < unter - 0.5) return;
    P.y = Math.max(P.y, unter); P.vy = 0; st.kopf++;
    if (P.anim && P.anim.climb > 0) P.anim.climb = Math.max(0, P.anim.climb - 8 * (dt || 0)); /* kein Kletterbild auf der Stelle */
  }
  Z.bewegung117 = { stand: () => JSON.parse(JSON.stringify(st)), leiterKopf: leiterKopf };
})();
