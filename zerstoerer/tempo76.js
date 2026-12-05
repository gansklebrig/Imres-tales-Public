/* Glut und Asche · W76 Tempo: weniger Akku in Menüs und Pause (tempo76.js)
   Gemessen vorher (Playwright, Chromium, 1280×800, Stufe „Hoch“): Ist ein Fenster offen (Pause, Lager-Stationen, Einstellungen,
   Todesfenster …), steht die Welt still (Z.paused, Bilddauer 0) – trotzdem wurde sie in jedem Bild vollständig neu gemalt:
   Pausemenü im Lager ≈ 100 % CPU, genauso viel wie beim Spielen.
   Abhilfe: Solange ein Fenster offen ist und die Welt steht, wird die Welt höchstens 20-mal je Sekunde neu gemalt
   (statt 60/90/120/144-mal). Eine 2D-Leinwand behält ihr letztes Bild, dazwischen ändert sich also nichts Sichtbares.
   20 Bilder/s = 50 ms Abstand: genau die Obergrenze, mit der uebergang.js seine Überblend-Uhr je Bild weiterzählt –
   dessen Abläufe unter einem Fenster laufen dadurch gleich schnell wie vorher.
   Volle Bildrate bleibt: in den ersten 0,3 s nach dem Öffnen, nach jeder Größenänderung der Leinwand (sofort neu malen),
   während Diagnose/Grafiktest, im Online-Spiel (Gastgeber/Gast), im Hintergrund (dort malt der Browser ohnehin nicht).
   Eingaben, Oberfläche (Z.ui.frame), Controller-Abfrage, Musik laufen unverändert jedes Bild – nur das Malen der Welt ruht.
   Einstellung: Grafik & Leistung → „Menüs und Pause stromsparend zeichnen“ (Z.settings.tempo76, Standard an).
   Prüfhilfe: Z.tempo76.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.tempo76 || !Z.gfx || typeof Z.gfx.render !== "function") return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.tempo76 !== "boolean") Z.settings.tempo76 = true;
  const an = () => !Z.settings || Z.settings.tempo76 !== false;
  const ABSTAND = 45; /* ms: bei 60 Hz jedes 3. Bild (50 ms), bei 120/144 Hz ebenfalls ~20 Bilder/s */
  const ANLAUF = 300; /* ms nach dem Öffnen eines Fensters weiter mit voller Rate */
  const stat = { gemalt: 0, gespart: 0, ruhigSeit: 0 };
  let ruhigAb = 0, zuletzt = 0, gW = 0, gH = 0;

  function online() { try { const S = Z.online && Z.online.S; return !!(S && S.role); } catch (_) { return false; } }
  function ruhig() {
    if (!an() || !Z.paused || !Z.level || document.hidden) return false;
    const ui = Z.ui; if (!ui || !ui.modalOpen) return false;
    if (Z.diag && Z.diag.busy) return false;
    if (online()) return false;
    return true;
  }

  /* äußerste Hülle um das Malen der Welt (bild.js → uebergang.js → fluss73.js → hier) */
  const rInnen = Z.gfx.render; /* Kette darunter (bild.js → uebergang.js → fluss73.js) */
  let rAussen = null, tiefe = 0;
  function malen(self, a, t, W, H) {
    stat.gemalt++; zuletzt = t; gW = W; gH = H;
    tiefe++;
    try { return (rAussen || rInnen).apply(self, a); } finally { tiefe--; }
  }
  const huelle = function (c, W, H) {
    if (tiefe > 0) return rInnen.apply(this, arguments); /* Aufruf aus einer später angebrachten Schicht: durchlassen */
    const t = performance.now();
    if (!ruhig()) { ruhigAb = 0; return malen(this, arguments, t, W, H); }
    if (!ruhigAb) ruhigAb = t;
    const groesse = W !== gW || H !== gH || (c && c.canvas && (c.canvas.width !== W || c.canvas.height !== H));
    if (groesse || t - ruhigAb < ANLAUF || t - zuletzt >= ABSTAND) return malen(this, arguments, t, W, H);
    stat.gespart++;
    return undefined;
  };
  huelle._w76 = true;
  Z.gfx.render = huelle;
  /* später geladene Module (Zeilen weiter unten in zerstoerer.html) dürfen das Malen ebenfalls einhüllen – nach dem Laden
     legt sich diese Hülle wieder ganz außen darum (sonst malte eine äußere Schicht über ein ausgelassenes Bild):
     die fremde Schicht wird von hier aus aufgerufen und landet über die alte Hülle (durchlassen) in der Kette darunter */
  function aussenHalten() { const cur = Z.gfx.render; if (cur !== huelle && typeof cur === "function" && !(Z.diag && Z.diag.busy)) { rAussen = cur; Z.gfx.render = huelle; } }
  document.addEventListener("DOMContentLoaded", aussenHalten); addEventListener("load", aussenHalten);

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w76]")) return r;
        const cap = m.querySelector("[data-cap]"), lab = cap && cap.closest("label"); if (!lab) return r;
        const el = document.createElement("label"); el.className = "schalter";
        el.innerHTML = '<input type="checkbox" data-w76="1"' + (an() ? " checked" : "") + "> " +
          L(["Menüs und Pause stromsparend zeichnen", "Draw menus and pause in power-saving mode"]);
        el.title = L(["Bei offenem Fenster steht die Welt still – sie wird dann nur 20-mal je Sekunde neu gemalt (spart Akku).", "While a window is open the world stands still – it is then redrawn only 20 times per second (saves battery)."]);
        lab.insertAdjacentElement("afterend", el);
        el.querySelector("input").onchange = e => { Z.settings.tempo76 = !!e.target.checked; Z.saveSettings && Z.saveSettings(); };
      } catch (e) { console.error("tempo76", e); }
      return r;
    };
  }
  menue();

  Z.tempo76 = {
    stand: () => ({ an: an(), ruhig: ruhig(), gemalt: stat.gemalt, gespart: stat.gespart, aussen: Z.gfx.render === huelle }),
    zuruecksetzen: () => { stat.gemalt = 0; stat.gespart = 0; }
  };
})();
