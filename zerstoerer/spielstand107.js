/* Glut und Asche · W107 Spielstand: kein Fortschritt geht verloren, jede neue Fassung kommt sauber an (spielstand107.js)
   1) Beschädigte Spielstände (abgeschnittenes JSON, falsche Typen, fremder Inhalt): spiel.js (W107-Abschnitte) rettet alles bis
      zum letzten vollständigen Eintrag und legt den unveränderten Stand als Kopie ab (…-kaputt, -kaputt2, -kaputt3 – eine
      vorhandene Kopie wird nie überschrieben). Hier: einmal verständlich melden, was passiert ist, mit Knopf „Kopie als Datei
      sichern“ (Browser: Herunterladen, PC-Programm: Speichern-Dialog). Unlesbare Einstellungen/Tasten/Lautstärken werden
      ebenfalls als Kopie (…-kaputt) gesichert, bevor sie beim nächsten Speichern ersetzt würden.
   2) Neue Fassung: einmal kurz „Neue Fassung geladen – dein Fortschritt ist übernommen“ (Schalter Komfort → „Hinweis bei neuer
      Fassung“, Z.settings.fassung107, Standard an). Welche Fassung zuletzt lief, steht unter „imres-zerstoerer-fassung“.
   Nur erweitern: kein Spielwert, kein Feld in Z.meta. Farben Glut/Gold, kein Blau.
   Prüfhilfe: Z.spielstand107.{stand(), kaputt(), melden(), retten(text)}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.spielstand107 || !Z.ui) return;
  const L = v => (Z.L ? Z.L(v) : v[0]);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch (_) { return false; } }
  };
  if (Z.settings && typeof Z.settings.fassung107 !== "boolean") Z.settings.fassung107 = true;
  const S = { global: [], gemeldet: false, fassungAlt: 0, fassung: 0, toast: false };

  /* ---------- 1a) globale Speicher (Einstellungen, Ton, Tasten): unlesbar → Kopie, bevor kern.js sie überschreibt ---------- */
  const GLOBAL = ["imres-zerstoerer-einst", "imres-zerstoerer-ton", "imres-zerstoerer-tasten2", "imres-zerstoerer-pad", "imres-zerstoerer-pad2"];
  for (const k of GLOBAL) {
    const raw = ls.get(k); if (raw == null || raw === "") continue;
    let ok = false; try { const o = JSON.parse(raw); ok = o === null || typeof o === "object"; } catch (_) { ok = false; }
    if (ok) continue;
    const kk = k + "-kaputt";
    if (ls.get(kk) == null && ls.set(kk, raw)) S.global.push({ key: k, kopie: kk }); /* nur neu gesicherte melden; vorhandene Kopie nie überschreiben */
  }

  /* ---------- 1b) Meldung ---------- */
  const GEM = "imres-zerstoerer-kaputt-gemeldet";
  const gemeldet = () => { try { const v = JSON.parse(ls.get(GEM) || "[]"); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  const marke = e => e.key + ":" + e.laenge;
  function offen() {
    const K = Z._w107kaputt || {}, g = gemeldet(), out = [];
    for (const n in K) { const e = K[n]; if (e && (e.neu || g.indexOf(marke(e)) < 0)) out.push(Object.assign({ n: +n }, e)); }
    return out;
  }
  function dateiname(n) { const d = new Date(), p = x => String(x).padStart(2, "0"); return "zerstoerer-spielstand-" + n + "-beschaedigt-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".json"; }
  async function herunterladen(n) {
    const K = Z._w107kaputt || {}, e = K[n]; const txt = e && e.key ? ls.get(e.key) : null; if (!txt) return false;
    const name = dateiname(n), PC = window.__zsPC;
    if (PC && typeof PC.speichern === "function") {
      try { const r = await PC.speichern(name, txt); if (r && r.ok) { Z.ui.toast(L(["Gesichert: ", "Saved: "]) + esc(r.pfad || name), 3600); return true; } if (r && r.abbruch) return false; } catch (_) {}
    }
    try {
      const url = URL.createObjectURL(new Blob([txt], { type: "application/json" })), a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none"; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
      Z.ui.toast(L(["Kopie heruntergeladen: ", "Copy downloaded: "]) + esc(name), 3400); return true;
    } catch (_) { return false; }
  }
  function melden() {
    const liste = offen(); if (!liste.length && !S.global.length) return false;
    const zeilen = liste.map(e => {
      const was = e.gerettet > 0
        ? L(["Spielstand " + e.n + " war beschädigt. Alles bis zur beschädigten Stelle ist gerettet und wird weitergespielt.", "Save " + e.n + " was damaged. Everything up to the damaged part has been recovered and carries on."])
        : L(["Spielstand " + e.n + " war beschädigt und ließ sich nicht lesen – er beginnt leer.", "Save " + e.n + " was damaged and could not be read – it starts empty."]);
      const kopie = e.key ? L(["Der unveränderte Stand liegt als Kopie sicher im Browser – nichts wurde gelöscht.", "The untouched save is kept as a copy in the browser – nothing was deleted."]) : L(["Für eine Kopie war kein Platz mehr (drei Kopien liegen schon bereit).", "There was no room for another copy (three copies already exist)."]);
      return "<p>" + esc(was) + " " + esc(kopie) + "</p>" + (e.key ? '<div class="knoepfe"><button data-act="w107datei" data-arg="' + e.n + '">⬇ ' + esc(L(["Kopie als Datei sichern", "Save copy as file"])) + "</button></div>" : "");
    });
    if (S.global.length) zeilen.push("<p>" + esc(L(["Einige Einstellungen ließen sich nicht lesen und gelten wieder wie zu Beginn. Eine Kopie liegt im Browser.", "Some settings could not be read and are back to their defaults. A copy is kept in the browser."])) + "</p>");
    Z.ui.open('<h2>' + esc(L(["Spielstand repariert", "Save repaired"])) + '</h2><div class="w107">' + zeilen.join("") + '</div><div class="knoepfe"><button data-act="close" autofocus>' + esc(L(["Verstanden", "Got it"])) + "</button></div>", { cls: "schmal" });
    const g = gemeldet(); for (const e of liste) if (g.indexOf(marke(e)) < 0) g.push(marke(e));
    ls.set(GEM, JSON.stringify(g.slice(-12)));
    S.global = []; S.gemeldet = true;
    return true;
  }
  if (Z.ui.actions) Z.ui.actions.w107datei = arg => { herunterladen(+arg || 1); };

  /* ---------- 2) Fassung ---------- */
  const FK = "imres-zerstoerer-fassung";
  const vNr = () => { const m = /v=(\d+)/.exec(Z.VERSION || ""); return m ? +m[1] : 0; };
  S.fassung = vNr(); S.fassungAlt = parseInt(ls.get(FK), 10) || 0;
  if (S.fassung > 0 && S.fassung !== S.fassungAlt) ls.set(FK, String(S.fassung));
  const fortschritt = () => { try { return Z.slots && Z.slots.has(Z.slots.active()); } catch (_) { return false; } };
  function fassungHinweis() {
    if (S.toast || !(S.fassungAlt > 0 && S.fassung > S.fassungAlt) || !Z.settings || Z.settings.fassung107 === false || !fortschritt()) return;
    S.toast = true;
    Z.ui.toast("✦ " + esc(L(["Neue Fassung geladen – dein Fortschritt ist übernommen.", "New version loaded – your progress carried over."])), 3600);
  }

  /* Zeitpunkt: Titelbild steht, kein Fenster offen (sonst später nachholen) */
  let versuche = 0;
  function bereit() {
    versuche++;
    const t = document.getElementById("title");
    if (!document.body || Z.ui.modalOpen || (t && t.hidden && !Z.level)) { if (versuche < 300) setTimeout(bereit, 200); return; }
    try { if (!melden()) fassungHinweis(); } catch (e) { console.error("spielstand107", e); }
  }
  setTimeout(bereit, 300);
  /* Spielstand-Wechsel über das Titelbild (anderer Platz beschädigt): ebenfalls melden */
  if (Z.slots && Z.slots.onSwap) Z.slots.onSwap(() => setTimeout(() => { try { if (!Z.ui.modalOpen) melden(); } catch (_) {} }, 400));

  /* ---------- Einstellungen: Komfort → „Hinweis bei neuer Fassung“ ---------- */
  function menue() {
    const u = Z.ui; if (!u || !u.komfort || !u.actions) return setTimeout(menue, 60);
    if (u.komfort._w107) return;
    const k0 = u.komfort;
    const w = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="fassung107"]')) return r;
        const on = Z.settings.fassung107 !== false, seg = (v, n) => '<button class="k-seg' + (String(on) === v ? " an" : "") + '" role="radio" aria-checked="' + (String(on) === v) + '" data-act="w107set" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const zeile = '<div class="k-zeile" data-k="fassung107"><div class="k-text"><b>' + esc(L(["Hinweis bei neuer Fassung", "Notice on new version"])) + "</b><small>" +
          esc(L(["Nach einem Update einmal kurz melden, dass die neue Fassung läuft und der Fortschritt übernommen ist.", "After an update, briefly confirm that the new version is running and your progress carried over."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("true", ["an", "on"]) + seg("false", ["aus", "off"]) + "</div></div>";
        const vor = box.querySelector('[data-k="takt104"]') || box.querySelector('[data-k="klar89"]');
        if (vor) vor.insertAdjacentHTML("afterend", zeile); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile); else box.insertAdjacentHTML("beforeend", zeile); }
      } catch (e) { console.error("spielstand107", e); }
      return r;
    };
    Object.keys(k0).forEach(k => { w[k] = k0[k]; }); w._w107 = true; u.komfort = w;
    u.actions.w107set = (arg, btn) => {
      Z.settings.fassung107 = String(arg) === "true"; if (Z.saveSettings) Z.saveSettings();
      const g = btn && btn.closest(".k-wahl");
      if (g) g.querySelectorAll(".k-seg").forEach(x => { const a = x === btn; x.classList.toggle("an", a); x.setAttribute("aria-checked", a); });
    };
  }
  menue();

  /* Stil: Glut/Gold */
  const st = document.createElement("style");
  st.textContent = "#modal .w107 p{margin:.5em 0;line-height:1.45}#modal .w107 .knoepfe{margin:.2em 0 .8em}#modal .w107 button{border-color:#c9893a}";
  document.head.appendChild(st);

  Z.spielstand107 = {
    stand: () => ({ kaputt: Z._w107kaputt || {}, global: S.global.slice(), gemeldet: S.gemeldet, fassung: S.fassung, fassungAlt: S.fassungAlt, toast: S.toast }),
    kaputt: offen, melden, herunterladen,
    retten: t => (Z.slots && Z.slots.retten ? Z.slots.retten(t) : null)
  };
})();
