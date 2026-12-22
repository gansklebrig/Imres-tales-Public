/* Glut und Asche · Menüzeilen (menuezeilen.js): Einstellungen werden ANGEMELDET, nicht mehr um die Fenster herumgewickelt.
   Früher hüllte jedes Modul ui.komfort/ui.graphics/ui.settings selbst ein (28 Hüllen mit je 15–25 Zeilen Handarbeit).
   Jetzt reicht ein Aufruf; hier sitzt der eine Bau- und Schaltweg für alle:
     Z.menue.haken({ wo, k, s, text, info, unter, danach })          Häkchen; wo = "graphics" (Grafik & Leistung) oder "settings"
     Z.menue.wahl({ k, act, s, text, info, werte, unter, danach })   Zeile mit Knöpfen im Fenster „Komfort & Barrierefreiheit“
     Z.menue.gruppe({ cls, kopf, unter, zeilen, info })              umrandeter Block in den Einstellungen (zeilen: Häkchen oder Auswahl)
     Z.menue.einbau(wo, fn)                                          Sonderfälle: fn(fenster) nach dem Aufbau
   k = Merkmal in der Seite (data-…), s = Name in Z.settings (an, solange nicht false) – oder lies()/setze(v) selbst angeben.
   unter = Auswahltexte: unter die erste davon, die es gibt. Texte immer [deutsch, englisch]. danach(v) läuft nach dem Speichern. */
(function () {
  "use strict";
  const Z = window.Z, ui = Z.ui, esc = Z.U.esc, L = a => Z.L(a);
  const BAU = { komfort: [], graphics: [], settings: [] }, KASTEN = { komfort: ".komfort", graphics: ".einst", settings: ".einst" };
  const AN_AUS = [[true, ["an", "on"]], [false, ["aus", "off"]]];
  const lies = o => (o.lies ? o.lies() : Z.settings[o.s] !== false);
  function setze(o, v) { if (o.setze) o.setze(v); else Z.settings[o.s] = v; Z.saveSettings(); if (o.danach) o.danach(v); }

  function einsetzen(wo, m, o, html) {
    const zeile = q => { const e = m.querySelector(q); return e && (e.closest("label") || e); };
    for (const q of o.unter || []) { const z = zeile(q); if (z) return z.insertAdjacentHTML("afterend", html); }
    const z = zeile(o.ueber || ".k-schnell"); if (z) z.insertAdjacentHTML("beforebegin", html); else (m.querySelector(KASTEN[wo]) || m).insertAdjacentHTML("beforeend", html);
  }
  /* ---------- Häkchen und Auswahllisten ---------- */
  const merkmal = o => "data-" + o.k + '="' + (o.wert || 1) + '"';
  function feld(o) {
    const titel = o.info ? ' title="' + esc(L(o.info)) + '"' : "";
    if (o.werte) return '<label class="schalter"' + titel + ">" + esc(L(o.text)) + " <select " + merkmal(o) + ">" + o.werte.map(w => '<option value="' + w[0] + '"' + (w[0] === lies(o) ? " selected" : "") + ">" + esc(L(w[1])) + "</option>").join("") + "</select></label>";
    return '<label class="schalter"' + titel + '><input type="checkbox" ' + merkmal(o) + (lies(o) ? " checked" : "") + "> " + esc(L(o.text)) + "</label>";
  }
  function hoeren(m, o) {
    const e = m.querySelector("[" + merkmal(o) + "]");
    e.onchange = () => setze(o, o.werte ? o.werte.find(w => String(w[0]) === e.value)[0] : e.checked);
  }
  function haken(o) { BAU[o.wo].push(m => { einsetzen(o.wo, m, o, feld(o)); hoeren(m, o); }); }
  function gruppe(o) {
    BAU.settings.push(m => {
      einsetzen("settings", m, o, '<div class="mz-gruppe ' + o.cls + '">' + (o.kopf ? "<b>" + esc(L(o.kopf)) + "</b>" : "") + o.zeilen.map(feld).join("") + (o.info ? "<small>" + esc(L(o.info)) + "</small>" : "") + "</div>");
      for (const z of o.zeilen) hoeren(m, z);
    });
  }
  /* ---------- Knopfzeilen (Komfort) ---------- */
  function markiere(btn) { const w = btn && btn.closest(".k-wahl"); if (w) w.querySelectorAll(".k-seg").forEach(x => { const an = x === btn; x.classList.toggle("an", an); x.setAttribute("aria-checked", an); }); }
  function wahl(o) {
    const werte = o.werte || AN_AUS;
    BAU.komfort.push(m => {
      const ist = lies(o);
      einsetzen("komfort", m, o, '<div class="k-zeile" data-k="' + o.k + '"><div class="k-text"><b>' + esc(L(o.text)) + "</b><small>" + esc(L(o.info)) + '</small></div><div class="k-wahl" role="radiogroup">' +
        werte.map(w => '<button class="k-seg' + (w[0] === ist ? " an" : "") + '" role="radio" aria-checked="' + (w[0] === ist) + '" data-act="' + o.act + '" data-arg="' + w[0] + '">' + esc(L(w[1])) + "</button>").join("") + "</div></div>");
    });
    ui.actions[o.act] = (arg, btn) => { const w = werte.find(q => String(q[0]) === String(arg)); if (w) { markiere(btn); setze(o, w[0]); } };
  }

  for (const wo of ["pause", "deathScreen", "ending"]) Z.fenster.einrichten(ui, wo); /* Anmeldung: Z.fenster(...) in haken.js */
  for (const wo in BAU) {
    const f = ui[wo];
    ui[wo] = function () {
      const r = f.apply(this, arguments), m = document.getElementById("modal");
      for (const bau of BAU[wo]) try { bau(m, arguments[0]); } catch (e) { console.error("Menüzeile", e); }
      return r;
    };
  }
  { const st = document.createElement("style"); st.textContent = ".mz-gruppe{display:flex;flex-direction:column;gap:.15em;margin:.35em 0;padding:.35em .5em;border-left:2px solid #c0602a;background:rgba(84,34,18,.18)}.mz-gruppe>b{font-size:.9em;color:#f0a870;letter-spacing:.04em}.mz-gruppe>small{color:#c8a890}"; document.head.appendChild(st); }
  Z.menue = { haken, wahl, gruppe, markiere, einbau: (wo, fn) => { BAU[wo].push(fn); } };
})();
