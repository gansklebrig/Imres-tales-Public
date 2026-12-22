/* Glut und Asche · W89 Klar: Erstspielende verstehen sofort, was passiert und was zu tun ist (klar89.js)
   Befund (Neuling-Durchgang, leerer Spielstand; PC 1280×800 Tastatur, Handy 412×860 und 860×412 Touch, Controller):
   - Liegende Waffen sind nach dem allerersten Aufheben nur noch ein schwacher Bodenschein – im Torhof liegt ein Stab
     dunkel am Boden, während der Einstiegshinweis (einstieg64.js) gerade „Ausweichen“ erklärt. Dass man ihn nehmen kann,
     sieht man erst direkt daneben am kleinen „[E] Nehmen“. Warum dort überhaupt Waffen liegen, sagt niemand.
   - Was das Ziel eines Gebiets ist (Ausgang finden, tiefer hinein), steht nirgends; erste Falle, erster Schütze, erste
     Truhe, erster Schrein, erste Händlerin, erste Fähigkeit kommen ohne ein Wort.
   - Handy hoch/quer: die gemalten Weltschilder (schilder.js) haben dort 5–6 px Schrift – unlesbar.
   - Todesfenster: ein langer Absatz, „was bleibt“ steht im Fließtext versteckt.
   Abhilfe – weiterhin in der Welt:
   1) Aufheben-Markierung: jede liegende Waffe/Fähigkeit im Bild trägt einen sanft pulsierenden Leuchtring; in Reichweite
      (bis ≈ 13 Kacheln) schwebt darüber das Tastensymbol fürs aktuelle Gerät (Tastatur-Taste, Controller-Knopf, ✋ bei
      Touch – wechselt automatisch). Direkt am Gegenstand übernimmt der vorhandene „Nehmen“-Hinweis. Verfluchtes: violett.
   2) Erste Male: kurze, nicht blockierende Pop-ups (≈ 4 s) in Barradins Stimme, je eins für: Ziel des Laufs, erste
      liegende Waffe (warum sie dort liegt), erster Gegner, erster Schütze, erste Falle, erste Truhe, erster Schrein,
      erste Händlerin, erste Fähigkeit, erste Schriftrolle, Rückkehr nach dem ersten Tod („Was bleibt“). Mit Tastensymbol,
      solange der Einstiegshinweis nicht dieselbe Taste zeigt. Nie zwei gleichzeitig, nie bei offenen Fenstern, Auswahl,
      Gebietsband, Kamerafahrt oder Bosskampf (warten, bis Ruhe ist). Lage: die Stelle (oben, unten, über der Spielfläche),
      die keinen Gegner, kein Geschoss, keine Falle, keine Gefahrfläche und nicht Ezekiel verdeckt; ist keine frei, tritt
      es fast ganz zurück und die Zeit steht.
   3) Schild-Lupe (nur wenn die Schildschrift auf dem Bildschirm kleiner als 11 px ist, also am Handy): steht Ezekiel an
      einem Schild, erscheint dasselbe Schild groß und scharf direkt darüber – aus, sobald Kampf in der Nähe ist oder es eine
      Gefahr verdecken würde. Ungelernte Lernschilder sind auch aus der Ferne etwas heller (schilder.js, W89-Abschnitt).
   4) Todesfenster (erster Tod): „Verloren“ und „Bleibt“ als zwei kurze Zeilen statt eines Absatzes.
   Einstellungen: Pop-ups folgen „Hinweise im Spiel“ (aus bei „keine“); Komfort → „Klarere Hinweise“ (Z.settings.klar89:
   Aufheben-Markierung, Schild-Lupe, hellere Schilder); Einstellungen → „Hinweise zurücksetzen“ (Pop-ups, Einstiegshinweise,
   Lernschilder, Lerntipps). Jeder Tipp nur einmal je Spielstand (Z.meta.k89 = { d:{id:1}, v }); erfahrene Spielstände
   (ab 4 Läufen) bekommen keine Erste-Male-Pop-ups, außer nach „Hinweise zurücksetzen“. Online: keine Pop-ups.
   Farben: Glut, Gold, Asche, Violett – kein Blau. Prüfhilfe: Z.klar89.{stand(), zeige(id), reset(), lupe(), marken()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.klar89 || !Z.input) return;
  const L = v => Z.L(v), inp = Z.input, T = Z.TILE || 16;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const reduziert = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (Z.settings && typeof Z.settings.klar89 !== "boolean") Z.settings.klar89 = true;
  const klarAn = () => !Z.settings || Z.settings.klar89 !== false;
  const popAn = () => !Z.settings || (Z.settings.hinweise || "alle") !== "keine";
  const online = () => { const S = Z.online && Z.online.S; return !!(S && (S.playing || S.role)); };
  const runs = () => (Z.meta && +Z.meta.runs) || 0;

  /* ---------- Spielstand (nur erweitern) ---------- */
  const IDS = ["ziel", "waffe", "gegner", "fern", "falle", "truhe", "schrein", "haendler", "faeh", "schrift", "tod"];
  function ST() {
    const m = Z.meta || (Z.meta = {});
    let s = m.k89;
    if (!s || typeof s !== "object" || Array.isArray(s)) {
      s = m.k89 = { d: {}, v: 1 };
      /* erfahrener Spielstand: keine Erste-Male-Pop-ups (bis „Hinweise zurücksetzen“) */
      if (runs() >= 4) for (const id of IDS) s.d[id] = 1;
    }
    if (!s.d || typeof s.d !== "object") s.d = {};
    return s;
  }
  const erledigt = id => !!ST().d[id];
  function abhaken(id) { const s = ST(); if (s.d[id]) return; s.d[id] = 1; try { Z.saveMeta && Z.saveMeta(); } catch (_) {} }

  /* ---------- Gerät und Tasten ---------- */
  function geraet() {
    if (inp.device === "pad") return "pad";
    if (inp.device === "touch" || (Z.ui && Z.ui.touchOn)) return "touch";
    return "keys";
  }
  const TOUCHNAME = { a1: ["Waffe 1", "Weapon 1"], a2: ["Waffe 2", "Weapon 2"], jump: ["Sprung", "Jump"], roll: ["Rolle", "Roll"], potion: ["Trank", "Potion"], use: ["✋", "✋"], s1: ["F1", "F1"], s2: ["F2", "F2"] };
  function tastenName(a, g) {
    try {
      if (g === "touch") return L(TOUCHNAME[a] || [a, a]);
      const n = inp.label(a);
      return n && n !== "–" ? n : a;
    } catch (_) { return a; }
  }
  const PADCOL = { A: "#ffd27a", B: "#ff7a62", X: "#f2e2c0", Y: "#d6a2ff" };

  /* ---------- Welt ↔ Bildschirm ---------- */
  function cssJeWelt() {
    const cv = document.getElementById("cv"); if (!cv || !Z.gfx) return 1;
    return Z.gfx.scale / (cv.width / (parseFloat(cv.style.width) || cv.clientWidth || 1));
  }
  // W96: Lage der Zeichenfläche zwischenspeichern – markeDom fragte sie jedes Bild ab, nachdem das Tastensymbol im Bild
  // davor verschoben wurde: erzwungenes Layout je Bild. Neu bei Größen-/Ausrichtungswechsel und sonst höchstens 4-mal je Sekunde.
  const CVR = { r: null, t: 0 };
  addEventListener("resize", () => { CVR.r = null; });
  addEventListener("orientationchange", () => { CVR.r = null; });
  document.addEventListener("fullscreenchange", () => { CVR.r = null; });
  function cvRect(cv) {
    const jetzt = performance.now();
    if (!CVR.r || jetzt - CVR.t > 250 || jetzt < CVR.t) { CVR.r = cv.getBoundingClientRect(); CVR.t = jetzt; }
    return CVR.r;
  }
  function weltZuBild(x, y) {
    const cv = document.getElementById("cv"); if (!cv || !Z.cam || !Z.gfx) return null;
    const k = cssJeWelt(), r = cvRect(cv); // W96
    return [r.left + (x - Z.cam.x) * k, r.top + (y - Z.cam.y) * k];
  }
  const imBild = (x, y, m) => { const c = Z.cam; m = m || 0; return !!c && x > c.x - m && x < c.x + c.w + m && y > c.y - m && y < c.y + c.h + m; };

  /* ---------- Gefahren im Bild (Bildschirm-Rechtecke) ---------- */
  function gefahren() {
    const out = [], k = cssJeWelt(), cam = Z.cam; if (!cam) return out;
    const add = (x0, y0, x1, y1) => { const a = weltZuBild(x0, y0), b = weltZuBild(x1, y1); if (a && b) out.push({ left: Math.min(a[0], b[0]), top: Math.min(a[1], b[1]), right: Math.max(a[0], b[0]), bottom: Math.max(a[1], b[1]) }); };
    const P = Z.player;
    if (P) add(P.x - 10, P.y - 14, P.x + P.w + 10, P.y + P.h + 4);
    for (const e of Z.enemies || []) {
      if (e.dead || e.dummy || e.hidden || !imBild(e.x + (e.w || 0) / 2, e.y + (e.h || 0) / 2, 60)) continue;
      const m = e.def && e.def.boss ? 30 : 18;
      add(e.x - m, e.y - m - 10, e.x + (e.w || 16) + m, e.y + (e.h || 16) + 6);
    }
    for (const p of Z.projs || []) if (p.owner === "e" && imBild(p.x, p.y, 40)) add(p.x - 14, p.y - 14, p.x + 14, p.y + 14);
    for (const h of Z.hazards || []) {
      const x = h.x != null ? h.x : 0, y = h.y != null ? h.y : 0, w = h.w || h.r * 2 || 30, hh = h.h || h.r * 2 || 30;
      if (Number.isFinite(x) && Number.isFinite(y) && imBild(x, y, 80)) add(x - (h.w ? 0 : w / 2) - 6, y - (h.h ? 0 : hh / 2) - 6, x + (h.w ? w : w / 2) + 6, y + (h.h ? hh : hh / 2) + 6);
    }
    for (const tr of (Z.fallen || []).concat(Z.traps || [])) {
      const x = tr.x != null ? tr.x : tr.ax != null ? tr.ax : ((tr.x0 || 0) + (tr.x1 || 0)) / 2, y = tr.y != null ? tr.y : tr.fy != null ? tr.fy : tr.ay;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !imBild(x, y, 60)) continue;
      add(tr.x0 != null ? tr.x0 - 6 : x - 30, (tr.ay != null ? Math.min(tr.ay, y) : y) - 44, tr.x1 != null ? tr.x1 + 6 : x + 30, y + 10);
    }
    void k;
    return out;
  }
  const schneidet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  /* ---------- Sperren ---------- */
  function bossKampf() { return !!(Z.boss && !Z.bossDefeated) || document.body.classList.contains("bosskampf"); }
  function gesperrt() {
    const ui = Z.ui, P = Z.player;
    return !P || P.dead || !Z.level || Z.paused || !!(ui && (ui.modalOpen || ui.choiceActive || ui.verdeckt));
  }
  function unruhig() {
    if (bossKampf() || (Z.level && Z.level.arena)) return true;
    if (document.body.classList.contains("banner-an")) return true;
    { const bn = document.getElementById("banner"); if (bn && !bn.hidden && bn.classList.contains("an")) return true; }
    if (Z.cam && Z.cam.lock && !(Z.cam.lock.w65 && Z.level && Z.level.hub)) return true; /* Kamerafahrt, Szene (die Lager-Ankunft prüft unten der Besuch selbst – deren Kamera bleibt stehen, bis man losläuft) */
    if (Z.level && Z.level.hub) {
      try {
        const k = document.getElementById("w65karte"); if (k && !k.hidden) return true;
        const bu = document.getElementById("bubble"); if (bu && !bu.hidden) return true;
        const b = Z.w65 && Z.w65._besuch ? Z.w65._besuch() : null;
        if (b && b.lv === Z.level && (b.gruss || b.an || (b.q && b.q.length) || b.t < 4)) return true; /* Begrüßung, Ankünfte (warten in der Schlange) */
      } catch (_) {}
    }
    return false;
  }

  /* =====================================================================
     1) AUFHEBEN-MARKIERUNG
     ===================================================================== */
  const MARK = { n: 0, badge: 0 };
  function e64Ziel() { try { const e = Z.einstieg64; if (!e || !e.aktiv()) return null; return e.jetzt() === "aufheben" || e.jetzt() === "staender" ? "x" : null; } catch (_) { return null; } }
  function badge(c, x, y, g, k, t) {
    const name = g === "touch" ? "✋" : tastenName("use", g), wort = runs() <= 3 ? L(["nehmen", "take"]) : "";
    const S = 1 / k; /* Weltmaß je Bildschirm-Pixel */
    const h = 17 * S, fs = 11.5 * S;
    c.save();
    c.font = "800 " + fs.toFixed(2) + "px 'Alegreya Sans','Trebuchet MS',sans-serif";
    const tw = c.measureText(name).width, rund = g === "pad" && /^[ABXY]$/.test(name) && !wort;
    c.font = "700 " + (fs * 0.92).toFixed(2) + "px 'Alegreya Sans','Trebuchet MS',sans-serif";
    const ww = wort ? c.measureText(wort).width + 6 * S : 0;
    c.font = "800 " + fs.toFixed(2) + "px 'Alegreya Sans','Trebuchet MS',sans-serif";
    const w = rund ? h : Math.max(h, tw + 9 * S) + ww;
    const bob = reduziert() ? 0 : Math.sin(t * 3.2) * 1.5 * S;
    const x0 = x - w / 2, y0 = y - h + bob;
    c.globalAlpha = 1;
    c.fillStyle = "rgba(14,7,4,.88)";
    rr(c, x0 - 1.5 * S, y0 - 1.5 * S, w + 3 * S, h + 3 * S, (rund ? h / 2 + 1.5 * S : 4 * S)); c.fill();
    const gr = c.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, "#3a2a1e"); gr.addColorStop(1, "#1e140e");
    c.fillStyle = gr; rr(c, x0, y0, w, h, rund ? h / 2 : 3.2 * S); c.fill();
    c.strokeStyle = rund ? (PADCOL[name] || "#e8b860") : "#e8b860"; c.lineWidth = 1.2 * S; rr(c, x0, y0, w, h, rund ? h / 2 : 3.2 * S); c.stroke();
    c.fillStyle = rund ? (PADCOL[name] || "#ffe2a0") : "#ffe2a0"; c.textAlign = "center"; c.textBaseline = "middle";
    if (wort) {
      /* Taste links als Kappe, Wort rechts */
      const kw = Math.max(h, tw + 9 * S) - 4 * S;
      c.fillStyle = "rgba(255,210,122,.16)"; rr(c, x0 + 2 * S, y0 + 2 * S, kw, h - 4 * S, 2.4 * S); c.fill();
      c.fillStyle = "#ffe2a0"; c.fillText(name, x0 + 2 * S + kw / 2, y0 + h / 2 + 0.6 * S);
      c.font = "700 " + (fs * 0.92).toFixed(2) + "px 'Alegreya Sans','Trebuchet MS',sans-serif"; c.textAlign = "left"; c.fillStyle = "#f4e6c8";
      c.fillText(wort, x0 + kw + 5.5 * S, y0 + h / 2 + 0.6 * S);
    } else c.fillText(name, x, y0 + h / 2 + 0.6 * S);
    /* kleiner Zeiger nach unten */
    c.fillStyle = "#e8b860"; c.beginPath(); c.moveTo(x - 3.5 * S, y0 + h + 1.2 * S); c.lineTo(x + 3.5 * S, y0 + h + 1.2 * S); c.lineTo(x, y0 + h + 5 * S); c.closePath(); c.fill();
    c.restore();
  }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
  // W96: Leuchtring und Schein als Bildchen – im Lager (leere Hände: alle Waffen am Ständer markiert) kostete das je Bild
  // ~1,5 ms auf Handheld (4-fach gedrosselt): je Gegenstand save/restore, Verlauf, zwei Ellipsen. Jetzt je Farbe und
  // Pulsstufe (16 Stufen) einmal in Bildschirmauflösung gemalt, danach ein drawImage (Schein mit „lighter“ wie bisher).
  // Funken-Striche bleiben frei. Schalter gemeinsam mit „Schneller zeichnen“ (Z.settings.schnell78), Prüf-Schalter
  // Z.gfx.off.k96bild.
  const B96 = { m: new Map(), sig: "" };
  const bild96An = () => !!(!(Z.settings && Z.settings.schnell78 === false) && !(Z.gfx && Z.gfx.off && Z.gfx.off.k96bild));
  function bild96(key, R, Ry, malen) {
    const S = Math.max(0.2, (Z.gfx && Z.gfx.scale) || 1);
    if (B96.sig !== String(S) || B96.m.size > 200) { B96.m.clear(); B96.sig = String(S); }
    let b = B96.m.get(key);
    if (!b) {
      const hw = Math.ceil((R + 2) * S), hh = Math.ceil((Ry + 2) * S), cv = document.createElement("canvas"); cv.width = hw * 2; cv.height = hh * 2;
      const g = cv.getContext("2d"); g.setTransform(S, 0, 0, S, hw, hh); malen(g);
      b = { cv: cv, hw: hw / S, hh: hh / S }; B96.m.set(key, b);
    }
    return b;
  }
  function leucht96(c, x, y, y0, a, pu, col, k, lean, ru, t) {
    const q = Math.round(pu * 16) / 16;
    c.save();
    if (!lean) {
      const g = bild96("g|" + col, 20, 20, h => { const gr = h.createRadialGradient(0, 0, 1, 0, 0, 20); gr.addColorStop(0, "rgba(" + col + ",.75)"); gr.addColorStop(1, "rgba(" + col + ",0)"); h.fillStyle = gr; h.beginPath(); h.arc(0, 0, 20, 0, 6.283); h.fill(); });
      c.globalCompositeOperation = "lighter"; c.globalAlpha = a * (0.32 + 0.22 * pu); c.drawImage(g.cv, x - g.hw, y0 - g.hh, g.hw * 2, g.hh * 2);
      c.globalCompositeOperation = "source-over";
    }
    const lw = 2.6 / Math.max(1, k) + 0.6, rx = 11 + q * 2.5, ry = 3.4 + q * 0.8;
    const r = bild96("r|" + col + "|" + q + "|" + lw.toFixed(2), rx + lw, ry + lw, h => {
      h.globalAlpha = 0.7; h.strokeStyle = "rgba(20,8,4,.9)"; h.lineWidth = lw; h.beginPath(); h.ellipse(0, 0, rx, ry, 0, 0, 6.283); h.stroke();
      h.globalAlpha = 0.65 + 0.35 * q; h.strokeStyle = "rgb(" + col + ")"; h.lineWidth = 1.3; h.beginPath(); h.ellipse(0, 0, rx, ry, 0, 0, 6.283); h.stroke();
    });
    c.globalAlpha = a; c.drawImage(r.cv, x - r.hw, y - 1 - r.hh, r.hw * 2, r.hh * 2);
    if (!ru) { c.fillStyle = "rgb(" + col + ")"; for (let i = 0; i < 3; i++) { const ph = (t * 0.7 + i / 3 + x * 0.013) % 1; c.globalAlpha = a * (1 - ph) * 0.8; c.fillRect(x + (i - 1) * 6 - 0.5, y - 3 - ph * 16, 1, 2.6); } }
    c.restore();
  }
  function marken(c, t) {
    MARK.n = 0; MARK.badge = 0; MARK.ziel = null; MARK.zd = 1e9;
    if (!klarAn() || !c || !Z.level || !Z.player || gesperrt()) return;
    const P = Z.player, px = P.x + P.w / 2, py = P.y + P.h / 2, it = Z.interactTarget, g = geraet(), k = cssJeWelt(), ru = reduziert();
    const lean = !!(Z.gq && (Z.gq.lean || Z.gq.mini));
    const leer = !P.slots.a1 && !P.slots.a2, e64 = e64Ziel();
    for (const p of Z.pickups || []) {
      if (p.kind !== "item" || p.held || !Number.isFinite(p.x)) continue;
      if (p.rack && !leer) continue;
      if (!imBild(p.x, p.y, 10)) continue;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d > 460) continue;
      const nah = it && it.type === "pickup" && it.p === p; /* dort steht schon „[E] Nehmen“ */
      const a = d < 280 ? 1 : 1 - (d - 280) / 180;
      const pu = ru ? 0.55 : 0.5 + 0.5 * Math.sin(t * 3.6 + p.x * 0.05);
      const fluch = !!(p.it && p.it.cursed), col = fluch ? "200,120,255" : "255,206,120";
      const y0 = p.y - (p.rack ? 12 : 6);
      if (bild96An()) { leucht96(c, p.x, p.y, y0, a, pu, col, k, lean, ru, t); MARK.n++; if (!nah && d < 210 && !(e64 && d < 220) && (!MARK.ziel || d < MARK.zd)) { MARK.ziel = p; MARK.zd = d; } continue; } // W96
      c.save();
      if (!lean) {
        c.globalCompositeOperation = "lighter"; c.globalAlpha = a * (0.32 + 0.22 * pu);
        const gr = c.createRadialGradient(p.x, y0, 1, p.x, y0, 20);
        gr.addColorStop(0, "rgba(" + col + ",.75)"); gr.addColorStop(1, "rgba(" + col + ",0)");
        c.fillStyle = gr; c.beginPath(); c.arc(p.x, y0, 20, 0, 6.283); c.fill();
        c.globalCompositeOperation = "source-over";
      }
      /* Leuchtring am Boden: dunkle Unterlage + heller Rand (lesbar auf hellem wie dunklem Grund) */
      const rx = 11 + pu * 2.5, ry = 3.4 + pu * 0.8;
      c.globalAlpha = a * 0.7; c.strokeStyle = "rgba(20,8,4,.9)"; c.lineWidth = 2.6 / Math.max(1, k) + 0.6;
      c.beginPath(); c.ellipse(p.x, p.y - 1, rx, ry, 0, 0, 6.283); c.stroke();
      c.globalAlpha = a * (0.65 + 0.35 * pu); c.strokeStyle = "rgb(" + col + ")"; c.lineWidth = 1.3;
      c.beginPath(); c.ellipse(p.x, p.y - 1, rx, ry, 0, 0, 6.283); c.stroke();
      /* aufsteigende Funken-Striche (statt Text): „hier ist etwas zu holen“ */
      if (!ru) for (let i = 0; i < 3; i++) {
        const ph = (t * 0.7 + i / 3 + p.x * 0.013) % 1, sx = p.x + (i - 1) * 6, sy = p.y - 3 - ph * 16;
        c.globalAlpha = a * (1 - ph) * 0.8; c.fillStyle = "rgb(" + col + ")"; c.fillRect(sx - 0.5, sy, 1, 2.6);
      }
      c.restore();
      MARK.n++;
      if (!nah && d < 210 && !(e64 && d < 220) && (!MARK.ziel || d < MARK.zd)) { MARK.ziel = p; MARK.zd = d; }
    }
    if (MARK.ziel) MARK.badge = 1;
    void badge;
  }
  /* Tastensymbol über dem nächsten Gegenstand in Reichweite (DOM: scharf und gleich groß auf jedem Gerät) */
  let mEl = null, mSig = "";
  function markeDom() {
    const p = MARK.ziel;
    if (!p) { if (mEl && !mEl.hidden) mEl.hidden = true; return; }
    if (!mEl) { dom(); mEl = document.createElement("div"); mEl.id = "k89marke"; mEl.setAttribute("aria-hidden", "true"); document.body.appendChild(mEl); }
    const g = geraet(), name = g === "touch" ? "✋" : tastenName("use", g), wort = runs() <= 3 ? L(["nehmen", "take"]) : "";
    const sig = g + "|" + name + "|" + wort;
    if (sig !== mSig) { mSig = sig; mEl.innerHTML = '<span class="k89k ' + g + '">' + esc(name) + "</span>" + (wort ? "<b>" + esc(wort) + "</b>" : ""); }
    const q = weltZuBild(p.x, p.y - (p.rack ? 36 : 20)); if (!q) { mEl.hidden = true; return; }
    const bob = reduziert() ? 0 : Math.sin(performance.now() / 310) * 2;
    mEl.style.transform = "translate(" + Math.round(q[0]) + "px," + Math.round(q[1] + bob) + "px) translate(-50%,-100%)";
    if (mEl.hidden) mEl.hidden = false;
  }

  /* =====================================================================
     2) ERSTE MALE: POP-UPS
     ===================================================================== */
  const B = (de, en) => [de, en];
  const TIPP = {
    ziel: { prio: 9.5, t: B("Jedes Gebiet hat einen Ausgang – eine Tür oder ein Tor. Finde ihn und dring tiefer in die Feste vor.", "Every area has an exit – a door or a gate. Find it and push deeper into the keep."), k: "use", kt: B("Tür öffnen", "open door") },
    waffe: { prio: 6, t: B("Die Feste ist voller Waffen von Narren, die vor dir hier waren. Sie brauchen sie nicht mehr – nimm, was glänzt.", "The keep is full of weapons left by fools who came before you. They won't need them – take whatever glints."), k: "use", kt: B("aufheben", "pick up") },
    gegner: { prio: 7, t: B("Ein Wächter der Feste. Schlag zuerst zu – oder roll durch seinen Hieb.", "A guardian of the keep. Strike first – or roll through its blow."), k: "a1", kt: B("angreifen", "attack"), k2: "roll", kt2: B("ausweichen", "dodge") },
    fern: { prio: 8, t: B("Der schießt! Bleib in Bewegung, roll durch die Geschosse – und dann nichts wie ran.", "That one shoots! Keep moving, roll through the shots – then close in."), k: "roll", kt: B("durchrollen", "roll through") },
    falle: { prio: 8, t: B("Eine Falle. Sie klickt, glüht oder zittert, bevor sie zuschnappt – kurz warten, dann vorbei.", "A trap. It clicks, glows or trembles before it snaps – wait a beat, then pass."), k: null },
    truhe: { prio: 4, t: B("Eine Truhe – Gold, manchmal eine Waffe. Aufmachen kostet nichts.", "A chest – gold, sometimes a weapon. Opening it costs nothing."), k: "use", kt: B("öffnen", "open") },
    schrein: { prio: 4, t: B("Ein Schrein: ein Segen für diesen Lauf – oder Heilung an der Quelle.", "A shrine: a blessing for this run – or healing at the spring."), k: "use", kt: B("benutzen", "use") },
    haendler: { prio: 4, t: B("Eine Händlerin. Gold gilt nur in diesem Lauf – gib es hier aus, bevor du stirbst.", "A merchant. Gold only lasts this run – spend it here before you die."), k: "use", kt: B("handeln", "trade") },
    faeh: { prio: 5, t: B("Eine Fähigkeit! Sie lädt sich nach jedem Einsatz von selbst wieder auf – setz sie oft ein.", "A skill! It recharges by itself after every use – use it often."), k: "s1", kt: B("einsetzen", "use") },
    schrift: { prio: 5, t: B("Eine Schriftrolle der Macht. Lies sie – für den Rest dieses Laufs bist du stärker.", "A scroll of power. Read it – you'll be stronger for the rest of this run."), k: "use", kt: B("lesen", "read") },
    tod: { prio: 9, t: B("Was bleibt: abgelieferte Seelensplitter ◆ – Nundro schärft damit deine Waffen. Und wer einmal zurück im Lager ist, bleibt.", "What stays: delivered soul shards ◆ – Nundro sharpens your weapons with them. And whoever made it back to camp stays."), k: null, hub: true, dauer: 5 }
  };
  const Q = { cur: null, t: 0, dauer: 4, wait: [], pause: 0, el: null, sig: "", halt: 0 };
  const CSS = "#k89{position:fixed;left:0;top:0;z-index:12;pointer-events:none;max-width:min(92vw,470px);padding:7px 13px 8px 11px;border-radius:7px;" +
    "background:linear-gradient(rgba(44,26,18,.95),rgba(22,12,12,.95));border:1px solid #7a5a32;border-left:3px solid #e8a040;" +
    "box-shadow:0 0 0 1px rgba(0,0,0,.7),0 6px 18px rgba(0,0,0,.55);color:#f4e6c8;font:600 clamp(14px,1.35vw,17px)/1.3 'Alegreya Sans','Trebuchet MS',sans-serif;" +
    "opacity:0;transition:opacity .25s}" +
    "#k89.an{opacity:1}#k89.zurueck{opacity:.12!important}" +
    "#k89 .k89wer{display:block;font:700 .72em/1.2 'IM Fell English SC',Georgia,serif;letter-spacing:.08em;color:#e8b860;margin-bottom:2px}" +
    "#k89 .k89t{display:flex;gap:10px;flex-wrap:wrap;margin-top:5px;font-weight:700;font-size:.9em;color:#ffe2a0}" +
    "#k89 .k89k{display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;padding:0 7px;margin-right:5px;border-radius:5px;" +
    "background:linear-gradient(#3a2a1e,#1e140e);border:1px solid #e8b860;box-shadow:inset 0 -2px 0 rgba(0,0,0,.5);color:#ffe2a0;font:800 .95em/1.35 'Alegreya Sans',sans-serif}" +
    "#k89 .k89k.pad{border-radius:999px}#k89 .k89k.touch{border-radius:999px;background:radial-gradient(#5a2a12,#2a140c);border-color:#ff9a3a}" +
    "#k89 .k89bar{position:absolute;left:0;bottom:0;height:2px;background:#e8a040;opacity:.7;border-radius:0 0 0 6px}" +
    "@media (max-width:520px),(max-height:440px){#k89{font-size:13.5px;padding:5px 10px 6px 9px;max-width:min(94vw,400px)}}" +
    "@media (prefers-reduced-motion:reduce){#k89{transition:opacity .2s}}" +
    "#k89marke{position:fixed;left:0;top:0;z-index:10;pointer-events:none;display:flex;align-items:center;gap:5px;padding:2px 8px 2px 3px;border-radius:7px;" +
    "background:rgba(20,10,6,.86);border:1px solid #c89a4a;box-shadow:0 2px 8px rgba(0,0,0,.6),0 0 12px rgba(255,160,60,.35);color:#f4e6c8;font:700 14px/1.2 'Alegreya Sans','Trebuchet MS',sans-serif}" +
    "#k89marke:after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#c89a4a}" +
    "#k89marke[hidden]{display:none}#k89marke .k89k{display:inline-flex;align-items:center;justify-content:center;min-width:1.5em;padding:0 6px;border-radius:5px;background:linear-gradient(#3a2a1e,#1e140e);border:1px solid #e8b860;color:#ffe2a0;font:800 14px/1.35 'Alegreya Sans',sans-serif}" +
    "#k89marke .k89k.pad{border-radius:999px}#k89marke .k89k.touch{border-radius:999px;background:radial-gradient(#5a2a12,#2a140c);border-color:#ff9a3a}" +
    "#k89marke:not(:has(b)){padding:2px}" +
    "#k89lupe{position:fixed;left:0;top:0;z-index:11;pointer-events:none;opacity:0;transition:opacity .22s;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6))}" +
    "#k89lupe.an{opacity:1}" +
    /* Touch: Barradins Chronik-Zeile (atmo56) nicht mitten über die Touch-Knöpfe, sondern über die Stick-Seite */
    "#touch:not([hidden])~#w56-chronik{left:max(10px,env(safe-area-inset-left,0px));right:auto;transform:translate(0,-6px);text-align:left;max-width:min(46vw,360px)}" +
    "#touch:not([hidden])~#w56-chronik.an{transform:translate(0,0)}" +
    "#touch.spiegel:not([hidden])~#w56-chronik{left:auto;right:max(10px,env(safe-area-inset-right,0px));text-align:right}" +
    ".e64-tod.k89{display:grid;grid-template-columns:auto 1fr;gap:3px 9px;align-items:baseline}" +
    ".e64-tod.k89 .k89kopf{grid-column:1/3;font-weight:700;color:#ffd27a;margin-bottom:2px}" +
    ".e64-tod.k89 .k89x{color:#ff8a6a;font-weight:800}.e64-tod.k89 .k89o{color:#ffd27a;font-weight:800}";
  function dom() {
    if (Q.el) return Q.el;
    const st = document.createElement("style"); st.id = "k89-stil"; st.textContent = CSS; document.head.appendChild(st);
    const el = document.createElement("div"); el.id = "k89"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    document.body.appendChild(el); Q.el = el; return el;
  }
  function kappe(a, g) {
    const n = tastenName(a, g);
    return '<span class="k89k ' + g + '">' + esc(n) + "</span>";
  }
  function e64Zeigt(a) {
    try { const e = Z.einstieg64; if (!e || !e.sichtbar()) return false; const j = e.jetzt(); const m = { aufheben: "use", staender: "use", angriff: "a1", rolle: "roll", faeh: "s1", schrift: "use", truhe: "use", tuer: "use", trank: "potion", sprung: "jump", doppel: "jump" }; return m[j] === a || (j === "angriff" && a === "a2"); } catch (_) { return false; }
  }
  function html(id) {
    const d = TIPP[id], g = geraet();
    let tasten = "";
    for (const [a, kt] of [[d.k, d.kt], [d.k2, d.kt2]]) {
      if (!a || e64Zeigt(a)) continue;
      if (a === "s1" && !(Z.player && Z.player.slots.s1) && Z.player && Z.player.slots.s2) { tasten += "<span>" + kappe("s2", g) + esc(L(kt)) + "</span>"; continue; }
      tasten += "<span>" + kappe(a, g) + esc(L(kt)) + "</span>";
    }
    return '<span class="k89wer">Barradin</span>' + esc(L(d.t)) + (tasten ? '<div class="k89t">' + tasten + "</div>" : "") + '<i class="k89bar"></i>';
  }
  /* Kandidaten: welches „erste Mal“ ist gerade da? */
  function sehen() {
    const P = Z.player, lv = Z.level, out = [];
    if (!P || !lv) return out;
    const px = P.x + P.w / 2, py = P.y + P.h / 2, nahe = (x, y, r) => Math.hypot(x - px, (y - py) * 1.3) < r && imBild(x, y, -8);
    if (lv.hub) {
      if (!erledigt("tod") && runs() >= 1 && Z.meta && Z.meta.e64 && Z.meta.e64.d && Z.meta.e64.d.tod) out.push("tod");
      return out;
    }
    if (!Z.run) return out;
    if (!erledigt("ziel") && (Z.run.time || 0) > 2.5) out.push("ziel");
    if (!erledigt("waffe") && (Z.pickups || []).some(p => p.kind === "item" && !p.rack && !p.held && p.it && p.it.type !== "skill" && nahe(p.x, p.y, 420))) out.push("waffe");
    if (!erledigt("faeh") && (P.slots.s1 || P.slots.s2)) out.push("faeh");
    if (!erledigt("schrift") && (Z.pickups || []).some(p => p.kind === "scroll" && nahe(p.x, p.y, 380))) out.push("schrift");
    if (!erledigt("truhe") && (Z.pickups || []).some(p => (p.kind === "chest" || p.kind === "cursed") && !p.open && nahe(p.x, p.y, 320))) out.push("truhe");
    if ((!erledigt("schrein") || !erledigt("haendler")) && lv.props) for (const s of lv.props) {
      if (s.kind !== "station") continue;
      const x = s.x * T + 8, y = (s.y + 1) * T - 16;
      if (!nahe(x, y, 330)) continue;
      if (s.id === "M" && !erledigt("haendler")) out.push("haendler");
      if ((s.id === "S" || s.id === "K") && !erledigt("schrein")) out.push("schrein");
    }
    if (!erledigt("schrein")) { try { const E = Z.erkundung && Z.erkundung(); if (E && E.lv === lv && E.shrines.some(o => !o.used && nahe(o.x, o.y, 330))) out.push("schrein"); } catch (_) {} }
    const geg = erledigt("gegner") && erledigt("fern") ? [] : (Z.enemies || []).filter(e => !e.dead && !e.dummy && !e.hidden && !(e.def && e.def.boss) && nahe(e.x + (e.w || 0) / 2, e.y + (e.h || 0) / 2, 460)); // W106: nur wenn noch gebraucht (lief je Bild über alle Gegner)
    if (!erledigt("gegner") && geg.length) out.push("gegner");
    if (!erledigt("fern") && geg.some(fernkampf)) out.push("fern");
    if (!erledigt("falle")) {
      for (const tr of (Z.fallen || []).concat(Z.traps || [])) {
        const x = tr.x != null ? tr.x : tr.ax != null ? tr.ax : ((tr.x0 || 0) + (tr.x1 || 0)) / 2, y = tr.y != null ? tr.y : tr.fy != null ? tr.fy : tr.ay;
        if (tr.k === "feder") continue;
        if (Number.isFinite(x) && Number.isFinite(y) && nahe(x, y, 300)) { out.push("falle"); break; }
      }
    }
    return out;
  }
  function fernkampf(e) {
    const d = e.def || (Z.ENEMIES && Z.ENEMIES[e.id || e.kind]), at = (d && d.atks) || [];
    return !!(d && (d.ai === "ranged" || (at.length && at.filter(a => a.proj || a.k === "shoot" || a.k === "lob").length / at.length >= 0.5)));
  }
  function sigVon(id) {
    let e = ""; try { const E = Z.einstieg64; if (E && E.sichtbar()) e = E.jetzt() || ""; } catch (_) {}
    return id + "|" + geraet() + "|" + (Z.settings && Z.settings.lang) + "|" + e + "|" + (Z.player && Z.player.slots.s1 ? 1 : 0);
  }
  function zeige(id) {
    const d = TIPP[id]; if (!d) return false;
    const el = dom();
    Q.cur = id; Q.t = 0; Q.dauer = d.dauer || 4; Q.sig = ""; Q.legT = 0.06; Q.frei = true;
    el.innerHTML = html(id); Q.sig = sigVon(id);
    abhaken(id);
    lege(true);
    el.classList.add("an");
    try { Z.audio && Z.audio.play && Z.audio.play("ui", { vol: 0.18, rate: 1.25 }); } catch (_) {}
    return true;
  }
  function weg() {
    if (Q.el) Q.el.classList.remove("an", "zurueck", "t104weg"); // W104
    Q.cur = null; Q.pause = 1.4;
  }
  /* Lage wählen: erste freie Stelle, die keine Gefahr verdeckt */
  const L106 = { k: "", t: 0, w: 300, h: 60, tb: null, tk: "", tt: 0 }; // W106: Zwischenspeicher für lege()
  function lege(sofort) {
    const el = Q.el; if (!el) return true;
    // W106: Größe des Pop-ups nur neu messen, wenn Inhalt oder Fenster sich ändern (sonst höchstens 1×/s) – offsetWidth erzwang
    //       bei jeder Lageprüfung (16×/s) ein Layout; Lage der Zeichenfläche aus dem W96-Zwischenspeicher
    const j106 = performance.now(), k106 = Q.sig + "|" + innerWidth + "x" + innerHeight;
    if (sofort || L106.k !== k106 || j106 - L106.t > 1000 || j106 < L106.t) { L106.k = k106; L106.t = j106; L106.w = el.offsetWidth || 300; L106.h = el.offsetHeight || 60; }
    const bw = L106.w, bh = L106.h, cv = document.getElementById("cv");
    const r = cv ? cvRect(cv) : { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
    const vb = Math.min(innerHeight, r.bottom), vt = Math.max(0, r.top);
    const cx = Math.max(6, Math.min(innerWidth - bw - 6, (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2 - bw / 2));
    const xl = 8, xr = Math.max(8, innerWidth - bw - 8);
    const kand = [];
    /* Hochformat: über der Spielfläche ist Platz (außerhalb der Welt) */
    if (r.top > bh + 70) kand.push([cx, r.top - bh - 8]);
    const hud = document.querySelector("#hud .hb"), hr = hud && hud.getBoundingClientRect();
    const mel = document.getElementById("meldungen"), mr = mel && mel.children.length ? mel.getBoundingClientRect() : null;
    const oben = Math.max(vt + 54, mr && mr.height ? mr.bottom + 6 : 0);
    const unten = (hr && hr.height && hr.top > vt + 100 ? Math.min(hr.top, vb) : vb) - bh - 10;
    const mitte = vt + (vb - vt) * 0.3;
    /* Reihenfolge = Vorliebe bei gleicher Störung: oben Mitte, unten Mitte, dann Ecken */
    for (const y of [oben, unten, mitte]) kand.push([cx, y]);
    for (const y of [oben, unten]) { kand.push([xl, y]); kand.push([xr, y]); }
    const gef = gefahren();
    const ui = [];
    // W96: Text über Text ist unlesbar (Rundgang 860×412: Pop-up lag über der Chronik-Zeile „Hier begann es …“). Textflächen
    //      wiegen schwerer; liegt auch die beste Stelle noch über Text, tritt das Pop-up zurück, bis der Text weg ist.
    const TEXT96 = { "#e64": 1, "#w56-chronik": 1, "#bubble": 1, "#card": 1, "#w65karte": 1 }, txt96 = [];
    for (const q of ["#e64", "#card", "#w56-chronik", "#w65karte", "#bubble", "#k89marke", "#prompt", "#bossbar"]) {
      const n = document.querySelector(q); if (!n || n.hidden) continue;
      if ((q === "#e64" || q === "#w56-chronik") && !n.classList.contains("an")) continue;
      const rr0 = n.getBoundingClientRect(); if (rr0.width > 0 && rr0.height > 0) { ui.push(rr0); if (TEXT96[q]) txt96.push(rr0); }
    }
    // W106: Touch-Knöpfe stehen fest – ihre Lagen höchstens 1×/s neu lesen (und sofort nach Größenwechsel)
    if (!L106.tb || L106.tk !== innerWidth + "x" + innerHeight || j106 - L106.tt > 1000 || j106 < L106.tt) { L106.tb = []; L106.tk = innerWidth + "x" + innerHeight; L106.tt = j106;
      document.querySelectorAll("#touch .tb").forEach(n => { const q = n.getBoundingClientRect(); if (q.width > 0 && n.offsetParent) L106.tb.push(q); }); }
    for (const q of L106.tb) ui.push(q);
    /* worüber das Pop-up spricht (Gegenstände, Truhen, Rollen im Bild) soll man sehen: doppelt gewichtet */
    for (const p of Z.pickups || []) {
      if ((p.kind !== "item" && p.kind !== "chest" && p.kind !== "cursed" && p.kind !== "scroll") || !imBild(p.x, p.y, 0)) continue;
      const a = weltZuBild(p.x - 14, p.y - 26), z = weltZuBild(p.x + 14, p.y + 4);
      if (a && z) { const q = { left: a[0], top: a[1], right: z[0], bottom: z[1] }; ui.push(q); ui.push(q); }
    }
    let wahl = null, best = 1e9;
    for (const k of kand) {
      const y = Math.max(4, Math.min(innerHeight - bh - 4, k[1])), box = { left: k[0], top: y, right: k[0] + bw, bottom: y + bh };
      if (gef.some(g => schneidet(g, box))) continue;
      const pen = ui.filter(u => schneidet(u, box)).length + 4 * txt96.filter(u => schneidet(u, box)).length; // W96: Text wiegt schwer
      if (pen < best) { best = pen; wahl = [k[0], y]; if (!pen) break; }
    }
    if (!wahl || best >= 4) { el.classList.add("zurueck"); return false; } // W96: nie über Text
    el.classList.remove("zurueck");
    const tr = "translate(" + Math.round(wahl[0]) + "px," + Math.round(wahl[1]) + "px)";
    if (sofort || !Q.lage || Math.abs(Q.lage[1] - wahl[1]) > 2 || Math.abs(Q.lage[0] - wahl[0]) > 2) { el.style.transform = tr; Q.lage = wahl; }
    return true;
  }
  function popTakt(dt) {
    if (!popAn() || online()) { if (Q.cur) weg(); Q.wait = []; return; }
    const zu = gesperrt();
    if (Q.cur) {
      if (zu || unruhig()) {
        Q.el.classList.add("zurueck"); Q.halt += dt;
        /* kaum gesehen und lange verdrängt (Fenster, Gebietsband, Ankunft im Lager): später noch einmal zeigen */
        if (Q.halt > 6 || zu) { if (Q.t < 1.5) { delete ST().d[Q.cur]; } weg(); }
        return;
      }
      Q.halt = 0;
      // W104: ein dringenderer Lern-Hinweis drängt vor (takt104.js) – unsichtbar warten, die Zeit steht
      if (Z.takt104 && !Z.takt104.frage("k89", Q.cur)) { Q.el.classList.add("t104weg"); return; }
      if (Q.el.classList.contains("t104weg")) Q.el.classList.remove("t104weg");
      const sig = sigVon(Q.cur);
      if (sig !== Q.sig) { Q.sig = sig; Q.el.innerHTML = html(Q.cur); }
      Q.legT = (Q.legT || 0) - dt;
      if (Q.legT <= 0) { Q.legT = Z.gq && Z.gq.lean ? 0.12 : 0.06; Q.frei = lege(false); } // W106: Handheld/Stufe 0 ≈ 8×/s /* Lage höchstens ≈ 16-mal je Sekunde prüfen (Layout-Abfragen) */
      const frei = Q.frei !== false && !Q.el.classList.contains("e99weg"); // W99: von ebenen99.js verdeckt/zurückgestellt – die Zeit steht
      if (frei) Q.t += dt; /* verdeckt ist es kaum zu sehen – dann steht die Zeit */
      const bar = Q.el.querySelector(".k89bar"); if (bar) bar.style.width = Math.max(0, 100 - Q.t / Q.dauer * 100).toFixed(1) + "%";
      if (Q.t >= Q.dauer) weg();
      return;
    }
    if (Q.pause > 0) { Q.pause -= dt; return; }
    if (zu || unruhig()) return;
    const c = sehen().filter(id => !erledigt(id));
    if (!c.length) return;
    c.sort((a, b) => TIPP[b].prio - TIPP[a].prio);
    if (Z.takt104 && Z.takt104.an()) { const w = Z.takt104.k89(c); if (w) zeige(w); return; } // W104: Reihenfolge nach Bedarf, nur wenn kein anderer Lern-Hinweis steht
    zeige(c[0]);
  }

  /* =====================================================================
     3) SCHILD-LUPE (kleine Bildschirme)
     ===================================================================== */
  const LU = { el: null, s: null, sig: "", an: false, k: 0 };
  function lupeDom() {
    if (LU.el) return LU.el;
    dom();
    const c = document.createElement("canvas"); c.id = "k89lupe"; c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c); LU.el = c; return c;
  }
  function lupeAus() { if (LU.el && LU.an) { LU.el.classList.remove("an"); LU.an = false; } LU.s = null; }
  function lupeTakt() {
    if (!klarAn() || !Z.schilder || !Z.schilder.lupe || gesperrt() || !Z.level) return lupeAus();
    const k = cssJeWelt();
    if (6.6 * k >= 11) return lupeAus(); /* Schrift ist groß genug */
    if (Z.ui && Z.ui.kampfNah) return lupeAus();
    let best = null;
    for (const s of Z.schilder.liste() || []) if (s.spr && s.a > 0.4 && s.n > 0.55 && (!best || s.n > best.n)) best = s;
    if (!best) return lupeAus();
    const el = lupeDom(), dpr = window.devicePixelRatio || 1, d = 13.5 / 6.6;
    const sig = best.sig + "|" + d + "|" + dpr;
    if (LU.s !== best || LU.sig !== sig) {
      const kk = Math.max(2, Math.min(6, d * dpr));
      const bild = Z.schilder.lupe(best, kk); if (!bild) return lupeAus();
      el.width = bild.width; el.height = bild.height;
      const c = el.getContext("2d"); c.clearRect(0, 0, el.width, el.height); c.drawImage(bild, 0, 0);
      el.style.width = (bild.width / kk * d).toFixed(1) + "px"; el.style.height = (bild.height / kk * d).toFixed(1) + "px";
      LU.s = best; LU.sig = sig; LU.k = kk;
    }
    const w = parseFloat(el.style.width) || 100, h = parseFloat(el.style.height) || 40;
    const a = weltZuBild(best.x, best.by - best.h - 6); if (!a) return lupeAus();
    const x = Math.max(4, Math.min(innerWidth - w - 4, a[0] - w / 2));
    /* Plätze: direkt über dem Schild, sonst über der Spielfläche (Hochformat: dort ist außerhalb der Welt Platz).
       Nie über einer Gefahr, nie über der Fundkarte (die ist wichtiger). */
    const band = weltZuBild(Z.cam.x, Math.max(Z.cam.y, 0)), gef = gefahren(), weg0 = []; /* Oberkante der sichtbaren Welt (darüber: Rand außerhalb des Gebiets) */
    for (const q of ["#card", "#e64", "#k89", "#w65karte", "#bubble", "#meldungen > *", "#banner"]) {
      document.querySelectorAll(q).forEach(n => {
        if (n.hidden || ((q === "#e64" || q === "#k89") && !n.classList.contains("an")) || (q === "#banner" && !n.classList.contains("an"))) return;
        const rr0 = n.getBoundingClientRect(); if (rr0.width > 0) weg0.push(rr0);
      });
    }
    let y = null;
    for (const y0 of [a[1] - h, band ? band[1] - h - 6 : -1]) {
      if (y0 < 4) continue;
      const box = { left: x, top: y0, right: x + w, bottom: y0 + h };
      if (gef.some(g => schneidet(g, box)) || weg0.some(g => schneidet(g, box))) continue;
      y = y0; break;
    }
    if (y == null) return lupeAus();
    el.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    if (!LU.an) { el.classList.add("an"); LU.an = true; }
  }

  /* =====================================================================
     4) TODESFENSTER: Verloren / Bleibt
     ===================================================================== */
  function todWrap() {
    const ui = Z.ui; if (!ui || !ui.deathScreen) return setTimeout(todWrap, 80);
    if (ui.deathScreen._k89) return;
    const ds0 = ui.deathScreen;
    const ds = function () {
      const r = ds0.apply(this, arguments);
      try {
        const p = document.querySelector("#modal .e64-tod");
        if (p && !p.classList.contains("k89")) {
          p.classList.add("k89");
          p.innerHTML = '<span class="k89kopf">' + esc(L(["Der Tod gehört dazu – jeder Lauf beginnt neu im Lager.", "Death is part of it – every run starts anew at camp."])) + "</span>" +
            '<span class="k89x">✗ ' + esc(L(["Verloren", "Lost"])) + "</span><span>" + esc(L(["Gold, Waffen und Schriftrollen dieses Laufs, nicht abgelieferte Splitter", "this run's gold, weapons and scrolls, undelivered shards"])) + "</span>" +
            '<span class="k89o">✓ ' + esc(L(["Bleibt", "Kept"])) + "</span><span>" + esc(L(["abgelieferte Seelensplitter ◆ (Nundro schärft damit deine Waffen), dein Fundbuch, wer ins Lager zurückgekehrt ist", "delivered soul shards ◆ (Nundro sharpens your weapons with them), your ledger, everyone who made it back to camp"])) + "</span>";
        }
      } catch (e) { console.error("klar89", e); }
      return r;
    };
    ds._k89 = true; ui.deathScreen = ds;
  }
  setTimeout(() => setTimeout(todWrap, 120), 0); /* nach einstieg64 (dessen Hülle liegt dann innen) */

  /* =====================================================================
     EINSTELLUNGEN: „Klarere Hinweise“ (Komfort) · „Hinweise zurücksetzen“
     ===================================================================== */
  function zuruecksetzen() {
    const s = ST(); s.d = {};
    try { if (Z.einstieg64 && Z.einstieg64.reset) Z.einstieg64.reset(); } catch (_) {}
    try { if (Z.lerntipps && Z.lerntipps.zuruecksetzen) Z.lerntipps.zuruecksetzen(); } catch (_) {}
    try { if (Z.meta && Z.meta.schilder) Z.meta.schilder.l = {}; if (Z.schilder && Z.schilder.neu) Z.schilder.neu(); } catch (_) {}
    try { Z.saveMeta && Z.saveMeta(); } catch (_) {}
    if (Q.cur) weg(); Q.pause = 0.5;
  }
  function menue() {
    const ui = Z.ui; if (!ui || !ui.komfort || !ui.actions || !ui.settings) return setTimeout(menue, 60);
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="klar89"]')) return r;
        const on = klarAn(), seg = (v, n) => '<button class="k-seg' + (String(on) === v ? " an" : "") + '" role="radio" aria-checked="' + (String(on) === v) + '" data-act="k89set" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const zeile = '<div class="k-zeile" data-k="klar89"><div class="k-text"><b>' + esc(L(["Klarere Hinweise", "Clearer hints"])) + "</b><small>" +
          esc(L(["Liegende Waffen leuchten mit Tastensymbol, Weltschilder heller; am Handy erscheint das Schild in der Nähe groß.", "Weapons on the ground glow with a button icon, world signs are brighter; on phones the nearby sign appears large."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("true", ["an", "on"]) + seg("false", ["aus", "off"]) + "</div></div>";
        const vor = box.querySelector('[data-k="einstieg64"]') || box.querySelector('[data-k="lerntipps"]');
        if (vor) vor.insertAdjacentHTML("afterend", zeile); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile); else box.insertAdjacentHTML("beforeend", zeile); }
      } catch (e) { console.error("klar89", e); }
      return r;
    };
    ui.actions.k89set = (arg, btn) => {
      Z.settings.klar89 = String(arg) === "true"; Z.saveSettings && Z.saveSettings();
      const w = btn && btn.closest(".k-wahl");
      if (w) w.querySelectorAll(".k-seg").forEach(x => { const an = x === btn; x.classList.toggle("an", an); x.setAttribute("aria-checked", an); });
      if (!Z.settings.klar89) lupeAus();
    };
    const s0 = ui.settings;
    ui.settings = function () {
      const r = s0.apply(this, arguments);
      try {
        const sel = document.querySelector("#modal [data-hint]"), lab = sel && sel.closest("label");
        if (lab && !document.querySelector('#modal [data-act="k89reset"]')) {
          lab.insertAdjacentHTML("afterend", '<button class="steuerknopf" data-act="k89reset">' + esc(L(["Hinweise zurücksetzen", "Reset hints"])) + " <small>· " + esc(L(["alle Tipps und Lernschilder wieder zeigen", "show all tips and tutorial signs again"])) + "</small></button>");
        }
      } catch (e) { console.error("klar89", e); }
      return r;
    };
    ui.actions.k89reset = (arg, btn) => {
      zuruecksetzen();
      if (btn) { btn.disabled = true; btn.innerHTML = "✓ " + esc(L(["Hinweise zurückgesetzt", "Hints reset"])); }
      try { Z.audio && Z.audio.play && Z.audio.play("ui", { vol: 0.3 }); } catch (_) {}
    };
  }
  menue();

  /* =====================================================================
     TAKT UND ZEICHNEN
     ===================================================================== */
  let tPrev = 0;
  function haken() {
    if (!Z.haken) return setTimeout(haken, 50);
    Z.haken.nach("drawAfterLight", "k89-klar", (r, a) => {
      try {
        marken(a[0], +a[4] || 0);
        markeDom();
        const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, tPrev ? now - tPrev : 0)); tPrev = now;
        ST();
        popTakt(dt);
        LU.t = (LU.t || 0) - dt; if (LU.t <= 0) { LU.t = 0.1; lupeTakt(); } /* 10-mal je Sekunde reicht */
      } catch (e) { console.error("klar89", e); }
    });
  }
  haken();
  /* „Das Lager ist leer … Nimm dir Waffen vom Ständer“ lief bis in den Torhof weiter, wo es keinen Ständer gibt */
  function lagerMeldungWeg() {
    if (!Z.haken || typeof Z.loadArea !== "function") return setTimeout(lagerMeldungWeg, 60);
    Z.haken.nach("loadArea", "k89-lagermeldung", () => { try { if (Z.level && !Z.level.hub && Z.ui && Z.ui.notifyDrop) Z.ui.notifyDrop("w65leer"); } catch (_) {} });
  }
  setTimeout(lagerMeldungWeg, 0);
  /* Titel/Fenster: nichts stehen lassen */
  setInterval(() => { try { if (!Z.level || (Z.ui && Z.ui.modalOpen)) { lupeAus(); if (mEl) mEl.hidden = true; if (Q.cur && (!Z.level)) weg(); } } catch (_) {} }, 400);

  Z.klar89 = {
    stand: () => ({ an: klarAn(), pop: popAn(), cur: Q.cur, zurueck: !!(Q.el && Q.el.classList.contains("zurueck")), d: Object.assign({}, ST().d), lupe: LU.an, marken: MARK.n, badge: MARK.badge, geraet: geraet() }),
    zeige, reset: zuruecksetzen, erledigt, sehen, still: () => { if (Q.cur) weg(); Q.pause = 0; },
    text: () => (Q.el && Q.cur ? Q.el.textContent : ""),
    rect: () => (Q.el && Q.cur ? Q.el.getBoundingClientRect().toJSON() : null),
    lupe: () => (LU.an && LU.el ? Object.assign(LU.el.getBoundingClientRect().toJSON(), { id: LU.s && LU.s.id }) : null),
    gefahren, marken: () => ({ n: MARK.n, badge: MARK.badge })
  };
})();
