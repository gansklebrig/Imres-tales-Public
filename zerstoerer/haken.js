/* W48 Ordnung: Haken – eine kleine Schnittstelle für Außenschichten um Spielfunktionen (Z.hitEnemy, Z.newRun …).

   Hintergrund: Viele Module hüllen dieselbe Funktion nacheinander ein (alte Fassung merken, neue Funktion
   darübersetzen, die die alte aufruft).
   Hüllt ein Modul später (nach dem Laden, im Lager, beim Laufstart) erneut ein, liegt eine früher angebrachte Schicht
   plötzlich innen – oder wird beim Nachrüsten doppelt durchlaufen (W38/W40: Schattenblock wirkte zweimal).

   Z.haken.aussen(name, id, fn) bringt eine Schicht an, die
     - immer außen bleibt: hüllt ein anderes Modul Z[name] später neu ein, setzt Z.haken.pruefen() eine frische Außenhülle
       darüber (geprüft bei jeder Anmeldung, nach dem Laden der Seite und in jedem Spieltakt – kostet einen Vergleich je Name),
     - je Aufruf genau einmal wirkt: ältere Außenhüllen derselben Funktion, die in der Kette weiter innen liegen, lassen den
       Aufruf unverändert durch, solange die aktuelle Hülle läuft. Ruft jemand die Funktion innerhalb der Kette neu auf
       (z. B. ein Treffer löst einen weiteren Treffer aus), ist das ein eigener Aufruf und durchläuft die Schichten wieder.
   fn(a, weiter): a = Kopie der Aufrufwerte (Array, darf verändert werden), weiter(a) ruft die übrige Kette auf und gibt
   deren Ergebnis zurück; this ist das this des Aufrufs. Mehrere Schichten einer Funktion laufen in Anmeldereihenfolge
   (die zuerst angemeldete ganz außen; vorn = true drängt sich davor). Gleiche id erneut anmelden ersetzt die Schicht (kein Doppeln).
   Z.haken.vor(name, id, fn(a)) / Z.haken.nach(name, id, fn(ergebnis, a)) sind Kurzformen (Rückgabe von fn wird nicht
   verwendet). Z.haken.liste() zeigt den Stand (für Tests).

   Der Normalfall ist einfacher: ein Modul will nur NACH (oder VOR) einer Spielfunktion etwas Eigenes tun.
     Z.dazu("loadArea", function (id) { … });     läuft nach allem, was bisher an der Funktion hängt
     Z.zuvor("loadArea", function (id) { … });    läuft vor allem, was bisher an der Funktion hängt
   Beide bekommen dieselben Aufrufwerte; ihr Rückgabewert zählt nicht, das Ergebnis der Funktion bleibt unangetastet. Es
   entsteht keine Hülle in der Hülle, sondern eine flache Liste. Wirft ein Schritt einen Fehler, laufen die übrigen trotzdem;
   der erste Fehler geht danach an den Aufrufer (ein kaputter Zusatz reißt keine anderen mit). Z.kette("loadArea") zeigt die
   Liste. Eine eigene Hülle (alte Fassung merken, neue Funktion setzen) braucht nur noch, wer Aufrufwerte oder Ergebnis ändert
   oder den Aufruf unterbinden will. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.haken) return;
  const reg = Object.create(null); /* name → { schichten: [{ id, fn }], huelle, unter, neu } */

  function lauf(r, i, innen, self, a) {
    const s = r.schichten[i];
    if (!s) return innen.apply(self, a);
    return s.fn.call(self, a, function (b) { return lauf(r, i + 1, innen, self, b || a); });
  }
  function bauen(name) {
    const r = reg[name], innen = Z[name];
    if (typeof innen !== "function") return false;
    const h = function () {
      const a = Array.prototype.slice.call(arguments);
      if (h !== r.huelle && r.unter > 0) return innen.apply(this, a); /* ältere Hülle innerhalb der aktuellen: durchlassen */
      r.unter++;
      try { return lauf(r, 0, innen, this, a); } finally { r.unter--; }
    };
    h._haken = name;
    r.huelle = h; r.neu++;
    Z[name] = h;
    return true;
  }
  /* ---------- flache Listen: Z.dazu / Z.zuvor ---------- */
  function kette(name, vor, nach) {
    const alt = Z[name], k = alt && alt._kette, basis = k ? k.basis : alt, V = k ? k.vor : [], N = k ? k.nach : [];
    const v = vor ? [vor].concat(V) : V, n = nach ? N.concat([nach]) : N; /* neue Listen: wer die alte Fassung gemerkt hat, behält sie */
    const f = function () {
      let fehler = null, r;
      for (let i = 0; i < v.length; i++) try { v[i].apply(this, arguments); } catch (e) { fehler = fehler || e; }
      try { if (basis) r = basis.apply(this, arguments); } catch (e) { fehler = fehler || e; }
      for (let i = 0; i < n.length; i++) try { n[i].apply(this, arguments); } catch (e) { fehler = fehler || e; }
      if (fehler) throw fehler;
      return r;
    };
    f._kette = { basis: basis, vor: v, nach: n }; Z[name] = f;
  }
  Z.dazu = (name, fn) => kette(name, null, fn);
  Z.zuvor = (name, fn) => kette(name, fn, null);
  /* ---------- Vorgänge mit Schritten: Z.vorgang(name, kern) ----------
     Für die Vorgänge, an denen fast jedes Kampfmodul mitredet: Treffer (Z.treffer), Tod eines Gegners (Z.tod), Schaden an Ezekiel
     (Z.wunde), Heilung (Z.heilung), Erscheinen eines Gegners (Z.erscheinen). Früher steckten dafür 72 Hüllen ineinander, jede mit
     eigener Prüfung auf „lebt noch“, „o fehlt“, „hat es gesessen“. Jetzt steht alles in je EINER Liste:
       Z.treffer("runen", { vor(h, P) { h.dmg *= 1.2; }, nach(n, h, P) { … } })
     h beschreibt den Vorgang (siehe bei der jeweiligen Funktion); eigene Merker für nach() dürfen daran.
       vor:  zuletzt Angemeldetes zuerst; darf h.dmg ändern und h.o ersetzen (Object.assign({}, h.o, …)); return false = findet nicht statt
       nach: nur wenn es gewirkt hat (Schaden, Tod, Lebensverlust); zuerst Angemeldetes zuerst; bekommt das Ergebnis und h.o/h.dmg
             so, wie sie nach dem eigenen vor() standen
       tor:   ganz zuerst, vor allen vor(); return false = findet nicht statt, und niemand sonst erfährt davon
       immer: wie nach, aber auf jeden Fall – zum Aufräumen, auch wenn der Kern einen Fehler wirft
     Ein kaputter Schritt wird gemeldet und reißt die übrigen nicht mit.
     Die Anmeldung gibt eine Funktion (h) zurück, die nur durch die früher angemeldeten Schritte läuft (Folgetreffer ohne Kette). */
  Z.vorgang = function (name, kern, gewirkt) {
    const S = [], TOR = [];
    function los(ab, h) {
      const st = []; let i = ab, r, fehler = null, gut = false;
      const tu = (s, w, a, b, c) => { try { return s[w](a, b, c); } catch (x) { console.error(name + "-Schritt " + s.name, x); } };
      for (const s of TOR) if (tu(s, "tor", h, Z.player) === false) return r;
      for (; i >= 0; i--) { const s = S[i]; if (s.vor && tu(s, "vor", h, Z.player) === false) break; st[i] = [h.o, h.dmg]; }
      if (i < 0) try { r = kern(h); gut = gewirkt(r, h); } catch (x) { fehler = x; }
      for (i++; i <= ab; i++) { const s = S[i]; h.o = st[i][0]; h.dmg = st[i][1]; if (gut && s.nach) tu(s, "nach", r, h, Z.player); if (s.immer) tu(s, "immer", r, h, Z.player); }
      if (fehler) throw fehler;
      return r;
    }
    const an = (n, s) => { const i = S.length; s.name = n; S.push(s); if (s.tor) TOR.push(s); return h => los(i - 1, h); };
    an.los = h => los(S.length - 1, h);
    an.liste = () => S.map(s => s.name + (s.vor ? " vor" : "") + (s.nach ? " nach" : "") + (s.immer ? " immer" : ""));
    return an;
  };
  /* ---------- Fenster: Z.fenster(wo, name, { tor, vor, nach }) ----------
     Pausenmenü ("pause"), Todesfenster ("deathScreen"), Endfenster ("ending"): ergänzen, ohne sie einzuhüllen und ohne auf ui.js zu warten.
     h = { a, m }: a = Aufrufwert (deathScreen: { abort }, ending: Schlüssel des Endes), m = das fertige Fenster (#modal) in nach().
     Beim Pausenmenü läuft nach() nur, wenn wirklich das Pausenmenü offen ist – nicht in ein fremdes Fenster hinein. */
  const FENSTER = {};
  const fenster = wo => FENSTER[wo] || (FENSTER[wo] = Z.vorgang("Fenster " + wo, h => h.bau(h.a), (r, h) => (h.m = document.getElementById("modal")) && (wo !== "pause" || !!h.m.querySelector(".pausenmenue"))));
  Z.fenster = (wo, name, s) => { fenster(wo)(name, s); };
  Z.fenster.einrichten = (ui, wo) => { const bau = ui[wo]; ui[wo] = a => fenster(wo).los({ a, bau, m: null }); };
  Z.fenster.liste = wo => fenster(wo).liste();
  /* Knopf in die Leiste des Pausenmenüs (einmal): vor = Platz (Zahl) oder Auswahltext des Knopfs, vor den er kommt (fehlt der: ans Ende) */
  Z.fenster.knopf = (m, act, text, vor) => {
    const k = m.querySelector(".pausenmenue .knoepfe"); if (!k || k.querySelector('[data-act="' + act + '"]')) return;
    const b = document.createElement("button"); b.dataset.act = act; b.textContent = text; k.insertBefore(b, (typeof vor === "number" ? k.children[vor] : k.querySelector(vor)) || null);
  };
  /* Lauf-Zeile (Omen, Lage, Tagesprüfung, Tiefe) oben in die Infospalte des Pausenmenüs, einmal je Art */
  Z.fenster.zeile = (m, art, html) => {
    const k = m.querySelector(".pausenmenue .p-info"); if (!k || !html || k.querySelector("." + art)) return;
    const p = document.createElement("p"); p.className = "w38-pause " + art; p.innerHTML = html; k.insertBefore(p, k.firstChild);
  };
  /* alle Schritte von außen nach innen: für Fehlersuche und Messung */
  Z.kette = name => { const o = []; let f = Z[name]; while (f && f._kette) { o.push({ vor: f._kette.vor.length, nach: f._kette.nach.length }); f = f._kette.basis; } return o; };

  function pruefen() {
    for (const name in reg) { const r = reg[name]; if (r.schichten.length && Z[name] !== r.huelle) bauen(name); }
  }
  function aussen(name, id, fn, vorn) {
    if (typeof fn !== "function") return false;
    const r = reg[name] || (reg[name] = { schichten: [], huelle: null, unter: 0, neu: 0 });
    const alt = r.schichten.findIndex(s => s.id === id);
    if (alt >= 0) r.schichten[alt] = { id: id, fn: fn }; else r.schichten[vorn ? "unshift" : "push"]({ id: id, fn: fn });
    if (Z[name] !== r.huelle) return bauen(name);
    return true;
  }
  Z.haken = {
    aussen: aussen,
    vor: (name, id, fn) => aussen(name, id, function (a, weiter) { fn.call(this, a); return weiter(a); }),
    nach: (name, id, fn) => aussen(name, id, function (a, weiter) { const e = weiter(a); fn.call(this, e, a); return e; }),
    pruefen: pruefen,
    liste: () => Object.keys(reg).map(n => ({ name: n, schichten: reg[n].schichten.map(s => s.id), aussen: Z[n] === reg[n].huelle, neu: reg[n].neu }))
  };
  /* Takt-Prüfung: einmal je Spieltakt (Z.updateEnemies läuft in jedem Teilschritt), nach dem Laden aller Module angebracht.
     Spätere Hüllen von Z.updateEnemies liegen außen – diese Prüfung läuft trotzdem in jedem Takt mit. */
  let taktDran = false;
  function nachLaden() {
    pruefen();
    if (taktDran || typeof Z.updateEnemies !== "function") return;
    taktDran = true;
    Z.zuvor("updateEnemies", function () { pruefen(); });
  }
  if (document.readyState === "complete") setTimeout(nachLaden, 0);
  else window.addEventListener("load", () => { setTimeout(nachLaden, 0); setTimeout(pruefen, 120); });
})();
