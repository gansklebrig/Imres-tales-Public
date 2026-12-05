/* Glut und Asche · W73 Fluss: zwei Schönheitsfehler aus der QA-Runde (fluss73.js)
   1) Ruckler beim Betreten der großen Arenen (Themberchaud 56×20, Venomfang 56×20 Kacheln): Gemessen (Playwright, CDP-Profiler,
      CPU-Drosselung 4×) lag nach dem Laden ein einziges Bild von rund 217 ms – Z.loadArea (Arena bauen, Ebenen, Musik)
      und im selben Bild der erste Weltaufbau in bild.js (Felstiefe prep, Mustervorlagen, Arena-Hintergrund und alle
      sichtbaren Kachel-Chunks auf einmal). Ohne Drosselung ≈ 50–65 ms, danach wieder 16,7 ms.
      Abhilfe: Wird eine Arena in der schwarzen Überblendung geladen, bleibt die Überblendung ein paar Bilder länger dunkel
      (höchstens ~0,45 s) und Z.gfx.vorbau73 (bild.js) erledigt je Bild nur einen Schritt; die Welt wird in dieser Zeit
      nicht gemalt (wie unter einer deckenden Kapitelseite). Zuletzt, noch im Dunkeln, wird das Boss-Porträt gemalt
      (vorher beim Boss-Auftritt: Z.bossPortraet ≈ 30 ms, gedrosselt 125 ms). Danach blendet die Überblendung wie gewohnt auf.
   2) Querformat (860×412): Meldungen oben in der Mitte („Omen …“, „Rex hat …“) lagen in den ersten Sekunden auf dem
      Einstiegshinweis (einstieg64.js, z. B. „[E] Aufheben“). Jetzt warten Meldungen unsichtbar (Zeit steht, nichts geht
      verloren), solange der Hinweis den Meldungsbereich schneidet, und kommen danach zurück.
   Prüfhilfe: Z.fluss73.{stand(), warten()}. Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.fluss73 || !Z.ui || !Z.gfx) return;
  const ui = Z.ui;

  /* ---------- 1) Arena-Vorbau in der Überblendung ---------- */
  const MAX_MS = 450, BUDGET = 4;
  let V = null, stat = { laeufe: 0, bilder: 0, ms: 0, letzt: null };
  const fadeEl = () => document.getElementById("fade");
  function ende() {
    const v = V; V = null;
    const f = fadeEl(); if (f) f.style.opacity = "";
    if (v && !v.portraet) { const lv = v.lv; idle(() => { try { if (Z.level === lv) portraet(lv); } catch (e) { console.error("W73", e); } }); }
    if (v) { stat.letzt = { bilder: v.n, ms: Math.round(performance.now() - v.t0), fertig: !!v.fertig }; stat.bilder += v.n; stat.ms += performance.now() - v.t0; }
  }
  function start() {
    if (V || typeof Z.gfx.vorbau73 !== "function") return;
    const f = fadeEl(); if (!f || !f.classList.contains("an")) return;
    f.style.opacity = "1"; /* bleibt schwarz, auch wenn ui.fade die Klasse gleich abnimmt */
    V = { lv: Z.level, t0: performance.now(), n: 0, fertig: false };
    stat.laeufe++;
  }
  /* ein Bild Vorbau; true = fertig (dann normal malen) */
  function schritt() {
    const v = V;
    if (!v || Z.level !== v.lv || !Z.level || performance.now() - v.t0 > MAX_MS || ui.modalOpen) return true;
    v.n++;
    const t = performance.now();
    try {
      if (!v.kacheln) { do { if (Z.gfx.vorbau73()) { v.kacheln = true; break; } } while (performance.now() - t < BUDGET); if (!v.kacheln) return false; if (performance.now() - t > BUDGET) return false; }
      /* zuletzt (eigenes Bild, noch schwarz): das Boss-Porträt fürs Namensband und die Boss-Leiste – sonst malt es
         ui.bossIntro beim Auftritt (einmalig ≈ 30 ms, gedrosselt > 120 ms) */
      if (!v.portraet) { v.portraet = true; if (portraet(v.lv)) return false; }
      v.fertig = true; return true;
    } catch (e) { console.error("W73 Vorbau", e); return true; }
    return false;
  }
  const gemalt = {};
  function portraet(lv) {
    const A = lv && lv.arena && Z.ARENAS ? Z.ARENAS[lv.arena] : null, d = A && Z.BOSSDEF ? Z.BOSSDEF[A.boss] : null;
    if (!d || !Z.bossPortraet || gemalt[A.boss]) return false;
    gemalt[A.boss] = 1; Z.bossPortraet(d); return true;
  }
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 120));
  const r0 = Z.gfx.render;
  Z.gfx.render = function () {
    if (V) { if (schritt()) ende(); else return; }
    return r0.apply(this, arguments);
  };
  const fade0 = ui.fade;
  ui.fade = function (fn) {
    if (typeof fn !== "function") return fade0.apply(this, arguments);
    const self = this, rest = Array.prototype.slice.call(arguments, 1);
    const huelle = function () {
      const lv0 = Z.level;
      try { return fn.apply(this, arguments); }
      finally { try { const lv = Z.level; if (lv && lv !== lv0 && lv.arena && !(Z.settings && Z.settings.w73aus)) start(); } catch (e) { console.error("W73", e); } }
    };
    return fade0.apply(self, [huelle].concat(rest));
  };

  /* ---------- 2) Meldungen warten, solange der Einstiegshinweis im Meldungsbereich liegt ---------- */
  const st = document.createElement("style");
  st.textContent = "#meldungen.w73warte{opacity:0!important;transition:opacity .15s}";
  document.head.appendChild(st);
  let frei = 0;
  const schneidet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  function meldTick(dt) {
    const m = document.getElementById("meldungen"), e = document.getElementById("e64");
    let jetzt = false;
    if (m && e && e.classList.contains("an") && m.children.length) {
      const a = e.getBoundingClientRect(), b = m.getBoundingClientRect();
      jetzt = a.width > 0 && b.width > 0 && schneidet({ left: a.left - 4, right: a.right + 4, top: a.top - 4, bottom: a.bottom + 4 }, b);
    }
    /* kurz nachhalten, damit es beim Wandern des Hinweises nicht flackert */
    if (jetzt) frei = 0.4; else frei = Math.max(0, frei - (dt || 0));
    const w = jetzt || frei > 0;
    if (!!ui.w73warte !== w) { ui.w73warte = w; if (m) m.classList.toggle("w73warte", w); }
  }
  const frame0 = ui.frame;
  ui.frame = function (dt) {
    try { meldTick(Math.min(0.1, Math.max(0, +dt || 0))); } catch (e) { console.error("W73 Meldungen", e); }
    return frame0.apply(this, arguments);
  };

  Z.fluss73 = { stand: () => ({ aktiv: !!V, laeufe: stat.laeufe, letzt: stat.letzt }), warten: () => !!ui.w73warte };
})();
