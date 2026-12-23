/* Glut und Asche · W85 Sprite: Gegner auf Hoch/Mittel aus dem Sprite-Zwischenspeicher zeichnen (sprite85.js)
   Der Sprite-Weg der Handheld-Stufe (figuren.js, sprShape) gilt jetzt auch auf Hoch und Mittel – mit feineren Stufen:
   Ruhe 64 Bilder je 2π s (≈ 10 je Sekunde, ganzzahlige Schwingungen laufen nahtlos), Lauf 24 Bilder je Schritt-Zyklus.
   Eingebacken wird nur die Gestalt selbst; Ganzkörper-Bewegung (Neigen, Stauchen, Rückstoß, Landefeder, W80-Regung über
   c.scale), Blickrichtung, Deckkraft, Leuchten, Elite-Aura, Zustände, Glyphen, Balken und Namen bleiben je Gegner frei.
   Direkt (wie bisher) gezeichnet werden: Angriffe (Anlauf/Schlag/Nachlauf – Warnhof und Ausholen laufen fließend),
   Trefferblitz und Rückstoß (kurz, sonst je Pose eine weitere Variante), frisches Sterben (erste 0,6 s), durchscheinende
   Gegner (Erscheinen, versteckt, verblassende Gefallene – Teile überdecken sich beim direkten Zeichnen sichtbar anders), Bosse, Nemesis-Gestalten, Gestalten mit sehr schneller Eigenbewegung (Flügel, Flimmern)
   und alles außerhalb der Hauptleinwand. Gestalten mit Funken/Staub laufen nach dem Setzen ungezeichnet mit (leere
   Leinwand), damit Teilchen und Zufallsfolge gleich bleiben.
   Jede Pose wird vermessen (knapper Rahmen), große Gestalten liegen auf eigener, passgenauer Leinwand.
   Speicher: Obergrenze 48 MB (LRU), Aufbau höchstens 8 Bilder bzw. 2 ms je Bild (sonst direkt zeichnen).
   Schalter: gemeinsam mit „Schneller zeichnen (gleiches Bild)“ (Z.settings.schnell78); Prüfhilfe Z.settings.sprite85 = false.
   Prüfhilfe: Z.sprite85.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.sprite85) return;
  /* Gestalten mit schneller Eigenbewegung (ab ~12 rad/s außerhalb des Anlaufs) oder Sonderzeichnung bleiben direkt */
  const SKIP = Object.create(null);
  const FAST = new Map();
  function schnell(shape) {
    let r = FAST.get(shape); if (r != null) return r;
    r = /^nm_/.test(shape || ""); /* Nemesis-Gestalten: eigene Hüllen und Zustände */
    if (r) { FAST.set(shape, r); return r; }
    try {
      const f = Z.SHAPES && Z.SHAPES[shape];
      const seen = new Set(); let src = "";
      const add = g => { if (typeof g !== "function" || seen.has(g)) return; seen.add(g); src += String(g); if (g._w85) g._w85.forEach(add); if (g._teile) g._teile.forEach(add); };
      add(f);
      /* Anlauf-Warnhof (sin(t * 18) nur bei Q.ph === "pre") zählt nicht: Angriffe werden direkt gezeichnet */
      src = src.replace(/if \(on && Q\.ph === "pre"[^\n]*/g, "");
      const re = /(?:sin|cos)\(\s*(?:t|time)\s*\*\s*([0-9.]+)/g; let m;
      while ((m = re.exec(src))) if (parseFloat(m[1]) >= 12) { r = true; break; }
    } catch (e) { r = true; }
    FAST.set(shape, r); return r;
  }
  const an = () => !!(Z.settings && Z.settings.schnell78 !== false && Z.settings.sprite85 !== false && !Z.sprOff &&
    Z.gq && !Z.gq.lean && !Z.gq.mini && Z.gq.level >= 1);
  const st = { ok: 0, direkt: 0, mitlauf: 0 };
  let stF = -1, stS = "", stQ = null;
  /* leere Leinwand: alle Zeichenbefehle ohne Wirkung */
  let LEER = null;
  function leer() {
    if (LEER) return LEER;
    const o = { canvas: { id: "w85leer", width: 0, height: 0 } };
    const grad = { addColorStop() {} };
    const P = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (P) for (const k of Object.getOwnPropertyNames(P)) {
      let isFn = false; try { isFn = typeof P[k] === "function"; } catch (e) { isFn = false; }
      if (isFn && k !== "constructor") o[k] = function () {};
    }
    o.createLinearGradient = o.createRadialGradient = o.createConicGradient = () => grad;
    o.createPattern = () => null;
    o.measureText = () => ({ width: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 });
    o.getTransform = () => (window.DOMMatrix ? new DOMMatrix() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    o.isPointInPath = o.isPointInStroke = () => false;
    o.getLineDash = () => [];
    o.getImageData = () => { throw new Error("w85 leer"); };
    LEER = o; return o;
  }
  /* Mitlauf ohne Zeichnen: nur die Zusätze mit Funken/Zufall (Hüllen-Teile aus figuren.js), sonst die ganze Gestalt */
  const FXRE = /Z\.fx|Math\.random/;
  const MIT = new WeakMap();
  function mitPlan(fn) {
    let r = MIT.get(fn); if (r) return r;
    const teile = []; let voll = false;
    const geh = (f, istZusatz) => {
      if (typeof f !== "function") return;
      if (f._w85) { const innen = f._w85[0], zusatz = f._w85[1]; geh(innen, false); if (zusatz) geh(zusatz, true); return; }
      const src = String(f) + (f._teile || []).map(String).join("");
      if (!FXRE.test(src)) { if (/SHAPES\.\w+/.test(src)) voll = true; /* ruft weitere Gestalten: vorsichtshalber ganz */ return; }
      if (istZusatz) teile.push(f); else voll = true;
    };
    try { geh(fn, false); } catch (e) { voll = true; }
    r = voll ? { voll: true } : { voll: false, teile: teile };
    MIT.set(fn, r); return r;
  }
  function mitlauf(fn, c, e, d, k, t, mv, ph, ak, time) {
    st.mitlauf++;
    const p = mitPlan(fn);
    if (p.voll) { fn(c, e, d, k, t, mv, ph, ak, time); return; }
    if (!p.teile.length) return;
    /* Zusätze laufen in den Hüllen nur bei Pracht (Stufe ≥ 2, nicht abgeschaltet), nicht im Blitz und nicht bei Toten */
    const G = Z.gfx; if (!(G && G.lq && G.lq() >= 2) || (G.off && G.off.gegnerpracht) || e.dead || e.flash > 0) return;
    for (const f of p.teile) { try { f(c, e, d, k, t, mv, ph); } catch (err) { } }
  }
  Z.sprite85 = {
    an: an,
    /* Stufe und Pracht-Schalter gehören in den Schlüssel (Gestalten zeichnen je Stufe anders) */
    stufe: () => { const f = Z.gfx ? Z.gfx.frame : 0; if (f !== stF || Z.gq !== stQ) { stF = f; stQ = Z.gq; stS = Z.gq.level + "" + (Z.gfx && Z.gfx.lq ? Z.gfx.lq() : "") + (Z.gfx && Z.gfx.off && Z.gfx.off.gegnerpracht ? "p" : ""); } return stS; },
    ok(e, d, shape, Q, alpha) {
      const r = !Z.sprite85.direkt && !(alpha < 0.999) && !Q.ph && !(e.flash > 0) && !(Q.hurt > 0.4) && !(e.dead && !((e.deadT || 0) >= 0.6)) && !SKIP[shape] && !e.nmMini && !schnell(shape);
      if (r) st.ok++; else st.direkt++;
      return r;
    },
    direkt: false, /* Prüfhilfe für Messungen: alles direkt zeichnen, Speicher bleibt erhalten */
    q: { ruhe: 64, lauf: 24 },
    bau: 8,
    ms: 2, /* höchstens so viele ms Aufbau je Bild (danach diesmal direkt zeichnen) – schwache Geräte bauen langsamer auf statt zu ruckeln */
    eng: true, /* jede Pose vermessen: knapper Rahmen (≈ 35 % weniger Füllfläche beim Setzen) */
    mb: () => 48,
    mitlauf: mitlauf,
    mitPlan: mitPlan,
    leer: leer,
    schnell: schnell,
    stand: () => Object.assign({ an: an() }, st, Z.figSpr ? Z.figSpr.stats() : {})
  };
  if (Z.settings && typeof Z.settings.sprite85 !== "boolean") Z.settings.sprite85 = true;
})();
