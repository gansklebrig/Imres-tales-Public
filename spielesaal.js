/* =====================================================================
   SPIELESAAL – Übersicht der Tavernenspiele
   ---------------------------------------------------------------------
   Statt alle Spiele untereinander zu zeigen, beginnt die Taverne mit
   Kacheln (Vorschaubild, Genre, ein Satz). Ein Klick öffnet ein Fenster
   mit Bildern zum Durchblättern, Beschreibung, Besonderheiten, Steuerung
   und dem Knopf „Spielen“. Dann ist nur dieses eine Spiel zu sehen, groß,
   mit einer Leiste „← Alle Spiele“ und Schnellwahl zu den anderen.
   Adressen: #taverne = Übersicht, #waldlauf, #auftritt … = ein Spiel.
   Die Zurück-Taste des Browsers funktioniert.
   Bilder liegen in vorschau/ (echte Aufnahmen aus den Spielen).
   ===================================================================== */
(function () {
  "use strict";
  const sektion = document.getElementById("taverne");
  const buehne = sektion && sektion.querySelector(".taverne");
  if (!sektion || !buehne) return;
  const wrap = sektion.querySelector(".wrap");

  const sprache = () => (document.documentElement.lang === "en" ? "en" : "de");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const B = n => "vorschau/" + n + ".webp?v=4"; /* Version erhöhen, wenn Bilder neu aufgenommen werden */

  /* ---------- Die Spiele ---------- */
  const SPIELE = [
    { key: "heldensturm", karte: "heldensturm", extern: "heldensturm.html", held: "barradin.jpg", bilder: ["vorschau/heldensturm-1.webp?v=5", "vorschau/heldensturm-2.webp?v=5", "vorschau/heldensturm-3.webp?v=5"], gross: true,
      plakat: B("plakat-heldensturm"), pos: "center 45%", farbe: "#ff7a3d", clip: "vorschau/heldensturm-clip.mp4?v=5", ton: "timp1.mp3", art: "neu", stand: "2026-10-26" },
    { key: "zerstoerer", karte: "zerstoerer", extern: "zerstoerer.html", held: "ezekiel.jpg", bilder: ["vorschau/zerstoerer-1.webp?v=9", "vorschau/zerstoerer-2.webp?v=9", "vorschau/zerstoerer-3.webp?v=9"], gross: true,
      plakat: "vorschau/plakat-zerstoerer.webp?v=3", pos: "65% 40%", farbe: "#ff3a2a", clip: "vorschau/zerstoerer-clip.mp4?v=9", ton: "timp1.mp3", art: "update", stand: "2026-12-23" },
    { key: "jagd", karte: "waldlauf", held: "friedrich.jpg", bilder: ["vorschau/jagd-1.webp?v=5", "vorschau/jagd-2.webp?v=5", "vorschau/jagd-3.webp?v=5"],
      plakat: B("plakat-jagd"), pos: "center 22%", farbe: "#8fd36b", clip: "vorschau/jagd-clip.mp4?v=6", ton: "bogen.mp3", art: "update", stand: "2026-11-28" },
    { key: "hort", karte: "echohort", held: "echo.jpg", bilder: [B("hort-1"), B("hort-2"), B("hort-3")],
      plakat: B("plakat-hort"), pos: "52% center", farbe: "#5fd6b8", clip: "vorschau/hort-clip.mp4?v=5", ton: "harfe_76.mp3", art: "update", stand: "2026-11-22" },
    { key: "auftritt", karte: "auftritt", held: "barradin.jpg", bilder: [B("auftritt-1"), B("auftritt-2"), B("auftritt-3")],
      plakat: B("plakat-auftritt"), pos: "center 20%", farbe: "#ffc24a", clip: "vorschau/auftritt-clip.mp4?v=6", ton: "gitarre_63.mp3", art: "update", stand: "2026-11-22" },
    { key: "nacht", karte: "diebesnacht", held: "ezekiel.jpg", bilder: [B("nacht-1"), B("nacht-2"), B("nacht-3")],
      plakat: B("plakat-nacht"), pos: "center 28%", farbe: "#ff5a4e", clip: "vorschau/nacht-clip.mp4?v=5", ton: "shake.mp3", art: "update", stand: "2026-11-22" },
    { key: "probe", karte: "barden-probe", held: "barradin.jpg", bilder: ["vorschau/probe-3.webp?v=1", "vorschau/probe-4.webp?v=1", "vorschau/probe-5.webp?v=1"],
      plakat: B("plakat-probe"), pos: "30% 35%", farbe: "#d39bff", clip: "vorschau/probe-clip.mp4?v=2", direkt: true, ton: "holz1.mp3", art: "update", stand: "2026-11-07" },
    { key: "memory", karte: "memory-karte", held: "demogorgon.webp", bilder: ["vorschau/memory-2.webp?v=1", "vorschau/memory-3.webp?v=1", "vorschau/memory-4.webp?v=1"],
      plakat: B("memory-plakat"), pos: "center 15%", farbe: "#e0a84a", clip: "vorschau/memory-clip.mp4?v=2", direkt: true, ton: "glock_91.mp3", art: "update", stand: "2026-11-07" },
    { key: "charme", karte: "charme-karte", held: "barradin.jpg", bilder: ["vorschau/charme-5.webp?v=1", "vorschau/charme-1.webp?v=6", "vorschau/charme-2.webp?v=6", "vorschau/charme-6.webp?v=1", "vorschau/charme-3.webp?v=6", "vorschau/charme-4.webp?v=6"],
      plakat: "vorschau/plakat-charme.webp?v=6", pos: "center 40%", farbe: "#ff7aa2", clip: "vorschau/charme-clip.mp4?v=1", ton: "gloeckchen.mp3", art: "update", stand: "2026-11-22" },
    { key: "tne", karte: "tne", extern: "tales-never-end.html", held: "barradin.jpg", bilder: ["vorschau/tne-1.webp?v=3", "vorschau/tne-2.webp?v=3", "vorschau/tne-3.webp?v=3"],
      plakat: "vorschau/plakat-tne.webp?v=1", pos: "center 40%", farbe: "#e8b14e", clip: "vorschau/tne-clip.mp4?v=3", ton: "gong.mp3", art: "update", stand: "2026-11-28" },
    { key: "waldbuch", karte: "waldbuch", extern: "waldbuch.html", held: "friedrich.jpg", bilder: ["vorschau/waldbuch-1.webp?v=1", "vorschau/waldbuch-2.webp?v=1", "vorschau/waldbuch-3.webp?v=1"],
      plakat: "vorschau/plakat-waldbuch.webp?v=1", pos: "center 35%", farbe: "#a9c27a", clip: "vorschau/waldbuch-clip.mp4?v=1", ton: "harfe_101.mp3", art: "neu", stand: "2026-11-23" },
    { key: "kehle", karte: "kehle", held: "barradin.jpg", bilder: ["vorschau/kehle-6.webp?v=1", "vorschau/kehle-7.webp?v=1", "vorschau/kehle-8.webp?v=1", "vorschau/kehle-4.webp?v=2"],
      plakat: "vorschau/plakat-kehle.webp?v=1", pos: "center 35%", farbe: "#ffd27a", clip: "vorschau/kehle-clip.mp4?v=3", ton: "ooh_60.mp3", art: "update", stand: "2026-11-07" }
  ];
  /* Sprüche aus Sicht der Helden, Kopf der Taverne, Fortschritt */
  const MEHR = {
    de: {
      spruch: { heldensturm: "Vier Helden. Tausend Goblins. Ein sehr müder Barde.", jagd: "Wie viele Goblins schaffst du, bevor Rex heiser ist?",
        nacht: "Ezekiel nimmt nur, was niemand vermisst. Meistens.", zerstoerer: "Mit rostigem Schwert rein. Mit allen Waffen raus.", hort: "Was glänzt, gehört Echo. Was nicht glänzt, auch.",
        auftritt: "Vom Hinterhof bis zu den Göttern – kein Ton daneben.", probe: "Eine 20 macht Helden. Eine 1 macht Lieder über dich.",
        memory: "Erinnerst du dich an jedes Monster, das uns fressen wollte?", charme: "Kann ich den NSC verführen? – Würfel auf Charisma.",
        kehle: "Hier würfelt keiner. Hier singst du. Echt.",
        tne: "Du sitzt hinter dem Schirm. Und die Pizza kommt zu spät.", waldbuch: "Rex findet die Spur. Du findest heraus, wem sie gehört." },
      kopfLabel: "Zeitvertreib", kopfTitel: "Die Taverne",
      kopfText: "Krüge hoch, Würfel raus! Zwölf Spiele aus unserer Kampagne – vom Hordenkampf über den Spielleiter-Schirm bis zum Waldbuch. Zieh dir einen Hocker ran.",
      heute: "Heute in der Taverne", jetzt: "▶ Jetzt spielen", mehr: "Mehr erfahren", spielen: "▶ Spielen", weiter: "▶ Weiterspielen",
      neu: "Neu", update: "Frisch", spiele: n => n + " Spiele", rekorde: n => n + (n === 1 ? " Rekord" : " Rekorde"), neuZahl: n => n + " neu",
      tonAn: "Tavernenklänge an", tonAus: "Tavernenklänge aus", nieGespielt: "Noch nie gespielt – trau dich!", deinStand: "Dein Stand",
      stand: {
        heldensturm: d => [d.gold ? "💰 " + d.gold.toLocaleString("de-DE") + " Gold" : "", d.laeufe ? d.laeufe + (d.laeufe === 1 ? " Lauf" : " Läufe") : ""],
        jagd: d => [d.rekord ? "🏆 " + d.rekord.toLocaleString("de-DE") + " Punkte" : "", d.kapitel > 1 ? "Kapitel " + d.kapitel : ""],
        nacht: d => [d.rekord ? "🏆 " + d.rekord.toLocaleString("de-DE") + " Punkte" : "", d.nacht > 1 ? "Nacht " + d.nacht : "", d.taeglich ? "📅 Tägliche Nacht wartet" : ""],
        zerstoerer: d => [d.enden ? "⚔ " + d.enden + "/3 Enden" : "", d.laeufe ? d.laeufe + (d.laeufe === 1 ? " Lauf" : " Läufe") : "", d.splitter ? "◆ " + d.splitter + " Splitter" : ""],
        hort: d => [d.weiter ? "▶ Level " + d.weiter + " gespeichert" : "", d.rekord ? "🏆 " + d.rekord.toLocaleString("de-DE") + " Punkte" : ""],
        auftritt: d => [d.sterne ? "★ " + d.sterne + "/36" : "", d.buehne > 1 ? "Bühne " + d.buehne + "/12" : ""],
        probe: () => ["🎲 Ein Wurf genügt"],
        memory: d => [d.rekord ? "🏆 " + d.rekord + " Züge" : ""],
        charme: d => [d.erobert ? "♥ " + d.erobert + "/12 erobert" : "", d.rekord ? "🏆 " + d.rekord + " ♥" : ""],
        kehle: d => [d.sterne ? "★ " + d.sterne + "/" + d.max : "", d.rekord ? "🏆 " + d.rekord + " %" : ""]
      }
    },
    en: {
      spruch: { heldensturm: "Four heroes. A thousand goblins. One very tired bard.", jagd: "How many goblins can you drop before Rex goes hoarse?",
        nacht: "Ezekiel only takes what no one will miss. Mostly.", zerstoerer: "In with a rusty sword. Out with all of them.", hort: "If it shines, it's Echo's. If it doesn't – also Echo's.",
        auftritt: "From the back alley to the gods – not one wrong note.", probe: "A 20 makes heroes. A 1 makes songs about you.",
        memory: "Do you remember every monster that tried to eat us?", charme: "Can I seduce the NPC? – Roll Charisma.",
        kehle: "No dice here. You sing. For real." , tne: "You sit behind the screen. And the pizza is late.", waldbuch: "Rex finds the trail. You find out whose it is."},
      kopfLabel: "Pastimes", kopfTitel: "The Tavern",
      kopfText: "Raise your tankards, roll the dice! Twelve games from our campaign – from horde battles to the game master's screen and Friedrich's forest book. Pull up a stool.",
      heute: "Tonight at the tavern", jetzt: "▶ Play now", mehr: "Learn more", spielen: "▶ Play", weiter: "▶ Continue",
      neu: "New", update: "Fresh", spiele: n => n + " games", rekorde: n => n + (n === 1 ? " record" : " records"), neuZahl: n => n + " new",
      tonAn: "Tavern sounds on", tonAus: "Tavern sounds off", nieGespielt: "Never played – dare you!", deinStand: "Your progress",
      stand: {
        heldensturm: d => [d.gold ? "💰 " + d.gold.toLocaleString("en-GB") + " gold" : "", d.laeufe ? d.laeufe + (d.laeufe === 1 ? " run" : " runs") : ""],
        jagd: d => [d.rekord ? "🏆 " + d.rekord.toLocaleString("en-GB") + " points" : "", d.kapitel > 1 ? "Chapter " + d.kapitel : ""],
        nacht: d => [d.rekord ? "🏆 " + d.rekord.toLocaleString("en-GB") + " points" : "", d.nacht > 1 ? "Night " + d.nacht : "", d.taeglich ? "📅 Daily night awaits" : ""],
        zerstoerer: d => [d.enden ? "⚔ " + d.enden + "/3 endings" : "", d.laeufe ? d.laeufe + (d.laeufe === 1 ? " run" : " runs") : "", d.splitter ? "◆ " + d.splitter + " shards" : ""],
        hort: d => [d.weiter ? "▶ Level " + d.weiter + " saved" : "", d.rekord ? "🏆 " + d.rekord.toLocaleString("en-GB") + " points" : ""],
        auftritt: d => [d.sterne ? "★ " + d.sterne + "/36" : "", d.buehne > 1 ? "Stage " + d.buehne + "/12" : ""],
        probe: () => ["🎲 One roll is all it takes"],
        memory: d => [d.rekord ? "🏆 " + d.rekord + " moves" : ""],
        charme: d => [d.erobert ? "♥ " + d.erobert + "/12 conquered" : "", d.rekord ? "🏆 " + d.rekord + " ♥" : ""],
        kehle: d => [d.sterne ? "★ " + d.sterne + "/" + d.max : "", d.rekord ? "🏆 " + d.rekord + " %" : ""]
      }
    }
  };
  const m = () => MEHR[sprache()];

  /* ---------- Fortschritt aus den Spielständen lesen (nur lesen, nie schreiben) ---------- */
  const lies = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  /* nur echte Objekte zurückgeben – kaputte Speicherstände (Zahl, Text, Liste) gelten als leer */
  const json = k => { try { const v = JSON.parse(lies(k) || "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch (_) { return null; } };
  const maxMitPrefix = pre => { let best = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre)) best = Math.max(best, parseInt(localStorage.getItem(k), 10) || 0); } } catch (_) {} return best; };
  const heuteStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  function fortschritt(key) {
    const d = {};
    if (key === "heldensturm") { const h = json("imres-heldensturm-v1"); if (h) { d.gold = h.gold | 0; d.laeufe = Object.values(h.heroes && typeof h.heroes === "object" ? h.heroes : {}).reduce((a, x) => a + ((x && x.runs) | 0), 0); } }
    if (key === "jagd") { d.rekord = maxMitPrefix("imres-waldlauf-rekord"); d.kapitel = parseInt(lies("imres-waldlauf-kapitel"), 10) || 0; }
    if (key === "nacht") { d.rekord = maxMitPrefix("imres-diebesnacht-rekord-"); d.nacht = parseInt(lies("imres-diebesnacht-nacht"), 10) || 0;
      d.taeglich = (d.rekord > 0 || d.nacht > 1) && !lies("imres-diebesnacht-tag-" + heuteStr()); }
    if (key === "zerstoerer") { const z = json("imres-zerstoerer-v1"); if (z) { d.laeufe = z.runs | 0; d.splitter = z.shards | 0; const e = z.endings && typeof z.endings === "object" ? z.endings : {}; d.enden = ["tiefe", "glut", "himmel"].filter(k => e[k]).length; } }
    if (key === "hort") { const sp = json("imres-echohort-spiel"); if (sp && typeof sp.lv === "number") d.weiter = sp.lv + 1; d.rekord = maxMitPrefix("imres-echohort-rekord-"); }
    if (key === "auftritt") { const w = json("imres-auftritt-weg"); if (w) { d.sterne = (Array.isArray(w.sterne) ? w.sterne : []).reduce((a, b) => a + (+b || 0), 0); d.buehne = (w.frei | 0) + 1; }
      d.gespielt = !!lies("imres-auftritt-rekord") || !!d.sterne; }
    if (key === "memory") d.rekord = parseInt(lies("imres-memory-rekord"), 10) || 0;
    if (key === "charme") { const b = json("imres-charme-buch") || {}; d.erobert = Object.values(b).filter(v => v === "erobert").length; d.rekord = parseInt(lies("imres-charme-rekord"), 10) || 0; }
    if (key === "kehle") { const w = json("imres-kehle-weg"), r = json("imres-kehle-rekorde") || {}; d.sterne = w && Array.isArray(w.sterne) ? w.sterne.reduce((a, b) => a + (+b || 0), 0) : 0;
      d.max = ((window.KEHLE_LIEDER && window.KEHLE_LIEDER.weg) || []).length * 3 || 30; d.rekord = Object.values(r).reduce((a, b) => Math.max(a, +b || 0), 0); }
    const sf = m().stand[key]; /* neue Spiele ohne eigene Fortschrittszeile dürfen den Saal nicht lahmlegen */
    const zeilen = typeof sf === "function" ? (sf(d) || []).filter(Boolean) : [];
    const gespielt = key === "probe" ? true : zeilen.length > 0 || d.gespielt;
    return { zeilen, gespielt, weiter: !!d.weiter, rekord: !!(d.rekord || d.sterne || d.laeufe) };
  }
  /* „Neu“ / „Frisch“: verschwindet, sobald man das Spiel nach der Änderung einmal geöffnet hat (höchstens 14 Tage lang) */
  const gesehenLesen = () => json("imres-saal-gesehen") || {};
  function istNeu(sp) {
    if (!sp.stand) return false;
    const alter = (Date.now() - new Date(sp.stand + "T12:00:00").getTime()) / 864e5;
    if (alter > 14) return false;
    const g = gesehenLesen()[sp.key];
    return !g || g < sp.stand;
  }
  function gesehen(key) { const g = gesehenLesen(); g[key] = heuteStr(); try { localStorage.setItem("imres-saal-gesehen", JSON.stringify(g)); } catch (_) {} }

  /* ---------- Tavernenklänge (aus, bis man sie einschaltet) ---------- */
  let tonAn = lies("imres-saal-ton") === "1";
  const toene = {}; let letzterTon = 0;
  function klingen(sp) {
    if (!tonAn || !sp.ton) return;
    const jetzt = performance.now(); if (jetzt - letzterTon < 220) return; letzterTon = jetzt;
    let a = toene[sp.ton]; if (!a) { a = toene[sp.ton] = new Audio("klang/" + sp.ton); a.preload = "auto"; }
    try { a.pause(); a.currentTime = 0; a.volume = sp.ton === "timp1.mp3" ? .22 : .34; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {}
  }

  const TX = {
    de: {
      alle: "← Alle Spiele", spielen: "▶ Spielen", oeffnen: "▶ Spiel öffnen", schliessen: "Schließen", mehr: "Mehr erfahren",
      steuerung: "Steuerung", ueber: "Worum’s geht", highlights: "Highlights", pause: "Angehalten – zum Weiterblättern antippen", pc: "PC", handy: "Handy", bild: (a, b) => "Bild " + a + " von " + b, zurueck: "Vorheriges Bild", vor: "Nächstes Bild",
      schnell: "Spiel wechseln", eigeneSeite: "öffnet eine eigene Seite",
      spiele: {
        heldensturm: { titel: "Heldensturm", kurz: "Die ganze Kampagne als Hordenkampf – bis nach Gracklstugh.", genre: "Roguelike", wer: "Alle vier Helden",
          text: "Wähle Barradin, Echo, Friedrich oder Ezekiel und kämpf dich durch unsere Kampagne: vom Hinterhalt auf der Straße über Schloss Crackmore, Donnerbaum und das Unterreich bis nach Gracklstugh. Jeder Lauf bringt Beute und Gold, mit dem du im Lager dauerhaft stärker wirst.",
          punkte: ["Online-Mehrspieler: Raum eröffnen, Code teilen, jeder spielt auf seinem Gerät mit dem eigenen Helden und Fortschritt – mit Gruppen-Auren, geteilten Segen und dem Set „Bund der Gefährten“", "Spätspiel: Legendenstufen ab Stufe 150, endlose Qualstufen nach Götterdämmerung, uralte und mythische Gegenstände, Schmied bis +10 und elf Arten von Geheimräumen – Elite-Arena, Händler, Fallenkorridor, Altar der Wahl und mehr", "Lokaler Mehrspieler für bis zu vier Helden – gemeinsame oder geteilte Kamera, Xbox-Controller mit Vibration, Kombo-Fähigkeiten zwischen den Helden, Imres Segen, Gruppenproben und Auswertung", "Roguelite: Helden behalten Stufe, Talente und Ausrüstung, besiegte Bosse öffnen Portale als Startpunkte – oder Hardcore, jedes Mal von vorn", "Vier Helden mit je 21 Fähigkeiten in drei Talentbäumen – von Barradins Spott bis zu Ezekiels Dawnbringer", "15 Orte mit 35 Stufen, Wetter und Tageszeiten, Elite-Rudel mit 21 Eigenschaften, Wächter und Bosse wie Glasstab, Venomfang, Ilvara und Demogorgon", "Legendäre und verfluchte Gegenstände, 21 Sets (drei Heldensets pro Held und allgemeine Sets für jeden Spielstil), Schmied mit Edelsteinen und Sockeln", "Schreine, explosive Fässer, Mimics, Schatzgoblins, Geheimräume und Würfel-Ereignisse zwischen den Stufen", "Tägliche Herausforderung, Endloser Abstieg und Boss-Rausch mit eigenen Bestenlisten – dazu Bestiarium, Ruhm und Cloud-Spielstand"],
          pc: "WASD oder Pfeiltasten zum Laufen, Shift = Sprinten, Q = Heiltrank, Fähigkeiten 1–6, Esc = Pause, F = Vollbild. Optional: mit der Maus zielen. Xbox-Controller werden erkannt: Stick laufen, A/B/X/Y/LB/RB Fähigkeiten, LT sprinten, RT Heiltrank.", handy: "Links gedrückt halten und ziehen zum Laufen, Fähigkeiten, Sprint und Heiltrank unten rechts antippen." },
        jagd: { titel: "Friedrichs Jagd", kurz: "Die Kampagne als Bogenjagd – mit Rex an der Seite.", genre: "Bogenjagd", wer: "Friedrich & Rex",
          text: "Friedrich erzählt die Kampagne nach, Kapitel für Kapitel: von der Straße nach Phandalin bis ins Labor der Duergar und vor den Goldberg des Drachen Themberchaud. Goblins, Banditen und die Kreaturen des Bestiariums kommen – Rex bellt, bevor sie auftauchen, und die Gefährten reden dazwischen wie am Spieltisch.",
          punkte: ["Fünfzehn Kapitel mit eigener Kulisse und einem Endgegner, danach eine endlose Nacht", "Neu: das Dorf der Riesen, der Gang der Bewahrer und Themberchauds Halle – mit Erzwagen, die man nicht treffen darf, Feuerbällen, Lavafontänen und Barradins Bildern über der Lava", "Barradin, Echo, Ezekiel und die anderen sprechen ihre Sätze aus der Chronik – mit Porträt, im passenden Moment", "Nach jeder Welle eine Gabe wie Doppelschuss oder Feuerpfeile", "Drei Schwierigkeitsstufen und eine gemeinsame Bestenliste", "Wind, der jede Welle dreht – Pfeile treiben ab, Blätter zeigen, woher er weht", "„Fass, Rex!“ – auf Knopfdruck reißt Rex Gegner um; Bosse haben leuchtende Schwachstellen, der letzte Treffer kommt in Zeitlupe", "Jede Jagd sieht anders aus: Wetter, Licht und Kulisse wechseln mit Kapitel und Durchlauf"],
          pc: "Ins Bild klicken, Maus zurückziehen, zielen, loslassen. P = Pause.", handy: "Ins Bild tippen, Finger zurückziehen, zielen, loslassen." },
        zerstoerer: { titel: "Glut und Asche", kurz: "Mit zwei schlichten Waffen durch die Feste der Fäden – tiefer hinab, hindurch oder hinauf.", genre: "Action-Roguelite", wer: "Ezekiel",
          text: "Eines Nachts ist Ezekiels Platz am Feuer leer. Am Horizont steht eine Feste, in deren Hallen alle warten, die wir je besiegt haben. Ezekiel geht hinein – ohne Waffe, natürlich; am Ständer im Lager vor dem Tor hängen nur Schwert, Schild, Bogen und Wurfmesser der Gefallenen. Alles Bessere muss er in der Feste finden, neben den Spuren derer, die es vor ihm versucht haben. Jeder Lauf ist eine neue Feste: Keller, Verlies und Spinnenschlund führen in die Tiefe, Burghallen, Hafen und Runenschmiede hindurch, Wehrgang, Glockenturm und Zinnen hinauf – und jeder Weg endet bei einem anderen Endboss.",
          punkte: ["Neu in Fassung 1.3: Alle Bosse von Grund auf neu – Themberchaud füllt seinen Goldhort aus, ihre Hiebe schlagen Krater, das Herz pocht mit, wenn es eng wird. Dazu alle Gegner neu gezeichnet und plastisch beleuchtet, Barradin, Friedrich, Echo und Rex nach ihren Bildern, und jeder Raum neu eingerichtet: Fässer, Rüstungen, Altäre, Türen, der Stand des Händlers", "Kämpfe von der Seite wie in Dead Cells: Kombos, Ausweichrolle mit kurzem Unverwundbarkeitsfenster, Doppelsprung, Kanten hochziehen, Leitern, Sturzangriff, Parade mit dem richtigen Timing", "43 Waffen mit völlig eigenen Angriffsmustern und Sturzangriffen je Waffe – Sicheln, Dawnbringer, Kettenpeitsche, Bogen, Armbrust und 12 Schilde zum Blocken, Parieren und Stoßen, vom Frostschild bis zum Wurfschild", "40 Fähigkeiten auf LB/RB: Granaten, Fallen, Geschütze, Enterhaken und Blinkstein – dazu Rex, Barradins Spott, Friedrichs Pfeilregen und Echos Blitze – dazu 24 Segen für Glaskanonen, Panzer und Kontrolle", "14 vernetzte Gebiete und 6 Bossarenen, jedes Mal neu erzeugt – ein Hindernisparcours mit Abgründen, bröckelnden Stegen, Fähren, Pendelklingen, Sägen, Flammendüsen und Pfeilfallen, dazu Geheimgänge hinter rissigen Wänden, Schatztruhen, verfluchten Truhen, Händlern und Brunnen", "Eine Feste wie ein Bilderbuch: gemalte Kulissen voller Türme, Fenster und Banner, Sichtlinien statt Karte, Spuren gefallener Abenteurer, Hinterhalte hinter Runenbarrieren, schlafende Wachen und Ausgänge dort, wohin sie führen", "Über 50 Gegnerarten mit eigenen Angriffen, Elite-Gegner und 13 Bosskämpfe – Glasstab, Bugbear & Nezna, der Wraith, Ilvara, Demogorgon, Themberchaud, Venomfang, der kichernde Buppido und mehr", "Startet mit nichts: Seelensplitter bringen im Lager dauerhaften Fortschritt – Nundro schärft jede schon einmal gefundene Waffe, Fundglück macht sie häufiger, Barradins Fundbuch kennt die Fundchancen", "Vier Enden (eines davon verborgen), vier spielbare Helden, Koop zu zweit am selben Gerät oder online, Pakte, 18 Waffen-Paarungen, Raum-Ereignisse, 22 Erfolge mit Umhängen und Schädel für mehr Herausforderung", "Licht und Schatten, Wetter, Hintergründe mit Leben, klar lesbare Gefahren, echte Geräuschkulissen der Bühne und Musik, die sich nach der Kampfstärke richtet"],
          pc: "A/D laufen, Leertaste springen (zweimal: Doppelsprung), Shift rollen, J oder Linksklick Waffe 1, U oder Rechtsklick Waffe 2, Q und O Fähigkeiten, R Heiltrank, E benutzen, M Karte, Esc Pause. Xbox-Controller werden erkannt.", handy: "Links ziehen zum Laufen und Klettern, rechts Knöpfe für Springen, Rolle, Waffen, Fähigkeiten und Trank. Im Querformat spielen." },
        nacht: { titel: "Ezekiels lange Nacht", kurz: "Schleichen, stehlen, Schlösser knacken.", genre: "Schleichen & Stehlen", wer: "Ezekiel",
          text: "Sieben Nächte, einundzwanzig Orte: Ezekiel leert fremde Taschen, bleibt im Schatten, knackt jede Truhe und ist verschwunden, bevor jemand „Dieb!“ rufen kann.",
          punkte: ["Wachen mit Sichtkegeln, Kerzen zum Auspusten, Fässer zum Verstecken", "Nebenaufträge mit Briefen aus der Kampagne und eine tägliche Nacht", "Diebesversteck mit Ausrüstung, danach geht die Nacht endlos weiter", "Jeder Schritt zählt: Holz knarzt, Teppich schluckt – Wachen horchen auf", "Taschendiebstahl mit Timing, Verkleidung aus dem Diebesversteck", "Nach jeder Stufe die Nachstellung: dein Weg und die Wachrouten"],
          pc: "Auf einen Ort klicken, um dorthin zu schleichen; Gäste, Wachen und Truhen anklicken.", handy: "Antippen statt klicken – genauso." },
        hort: { titel: "Echos Hort", kurz: "Ein Garten aus Wächtern und Waldtieren, der Welle um Welle verteidigt.", genre: "Tower Defense", wer: "Echo",
          text: "Echo rafft mit seiner Ranke ein paar Schätze zusammen, dann rücken die Plünderer an. Sein Garten aus Dornen, Wurzeln, Eis und Blitz bleibt stehen und wächst von Welle zu Welle – zusammen mit Bär, Eule, Hirsch, Keiler, Falke und Dachs.",
          punkte: ["Zehn Gebiete der Kampagne, drei Wellen pro Level, danach endlos", "Sechs Wächter mit je zwei Spezialisierungen und sechs Tiergefährten", "Zauberbuch, Druidenkreis und Schatzkammer für langen Atem", "Echo verwandelt sich mitten im Kampf: Wolf, Eule, Kröte oder Feuersalamander – je nach Gebiet", "Sechs Wächter-Kombos wie Schockfrost und Pilzgewitter, dazu Geister, die den Weg der nächsten Welle zeigen", "Jedes Gebiet mit eigener Jahreszeit, dazu bei jedem Durchlauf neue Tageszeit und Kulisse"],
          pc: "Klicken, um die Ranke zu schleudern; in der Abwehr Pflanzplätze anklicken.", handy: "Antippen statt klicken; Knöpfe unten verwandeln Echo." },
        auftritt: { titel: "Barradins Auftritt", kurz: "Rhythmusspiel – vom Hinterhof bis zu den Göttern.", genre: "Rhythmusspiel", wer: "Barradin",
          text: "Bass, Laute und Echos Flöte fallen herab – triff die Noten im Takt, dann entscheidet der Auftrittswurf. Gespielt wird mit echten Instrumentenaufnahmen.",
          punkte: ["„Barradins Weg“: zwölf Bühnen von der Straßenkneipe bis zu den Hallen des Ewigen Liedes – und eine Zugabe vor einem Drachen", "Zwölf Lieder aus der Kampagne – oder Barradin improvisiert ein neues", "Drei Publikumsstufen und eine Bestenliste je Lied", "Jede Bühne mit eigener Kulisse – und jeder Auftritt sieht ein bisschen anders aus", "Echo, Friedrich, Ezekiel und Rex spielen mit, das Publikum hebt die Krüge – oder wirft Tomaten", "Lange Serien setzen die Bühne in Flammen"],
          pc: "Tasten A · S · D (oder J · K · L, Pfeiltasten).", handy: "Auf die jeweilige Spur tippen." },
        probe: { titel: "Loblied & Spott", kurz: "Ein W20 entscheidet über Reim und Schmeichelei.", genre: "Würfelprobe", wer: "Barradin",
          text: "Wähle, wen Barradin besingen – oder verspotten – soll, und wirf den W20. Je höher der Wurf, desto prächtiger der Reim. Beim Spott gegen Monster gibt es sogar psychischen Schaden.",
          punkte: ["Barradin singt auf der Bühne – das Ziel errötet, weint vor Rührung oder bricht unter psychischem Schaden zusammen", "Echter 3D-W20 mit Krit-Feuerwerk und Patzer-Tomaten, vier Kulissen mit Tageszeit und wechselndem Publikum", "Barradins Versbuch: über 190 Verse sammeln und vom Schankbarden zur Legende aufsteigen"],
          pc: "Ziel wählen, „W20 werfen“ klicken.", handy: "Ziel wählen, „W20 werfen“ antippen." },
        memory: { titel: "Bestiarium-Memory", kurz: "Finde die Paare aus dem Bestiarium.", genre: "Gedächtnis", wer: "Für alle",
          text: "Unter den Karten lauern die Kreaturen aus dem Bestiarium. Decke immer zwei auf und finde alle Paare in möglichst wenigen Zügen.",
          punkte: ["Drei Tischgrößen bis 6×4 – mit zwölf Kreaturen aus Chronik und Skizzenbuch", "Auf Zeit spielen und eigene Bestzeiten jagen", "Jede Partie neu gedeckt: Siegel, Tischtuch und Kerzenlicht wechseln", "Kurz und schnell – perfekt zwischendurch"],
          pc: "Karten anklicken.", handy: "Karten antippen." },
        charme: { titel: "Würfel auf Verführen", kurz: "Barradin will jeden NSC verführen – der Spielleiter leidet.", genre: "Würfelspiel", wer: "Barradin & der Spielleiter",
          text: "Hinter dem Schirm sitzt der Spielleiter, vor ihm erscheinen nacheinander die NSC, die er spielt – von Gundren bis Themberchaud. Wähle einen Spruch, wirf den W20 und schau ihm ins Gesicht: Grinsen, Facepalm, blankes Entsetzen.",
          punkte: ["Elf NSC aus der Kampagne, jeden Abend acht davon – und ein geheimer Bonusgast", "Charmant, kühn, absurd oder passend: jeder Spruch hat sein eigenes Risiko", "Joker: Echos „Kennst du Gundren?“, Rex und die Flöte der Illusionen", "Nachfragen der NSC, Zwischenrufe der Gruppe, Barden-Rausch und freischaltbare Geheimsprüche", "Die Laune des Spielleiters entscheidet mit – von Vorteil bis Rettungswurf auf Würde", "Peinliche Stille inklusive: Manchmal sagt einfach niemand etwas. Sehr lange.", "Die Geduld des Spielleiters ist begrenzt – und das Eroberungsbuch merkt sich alles"],
          pc: "Spruch anklicken – der W20 rollt von allein. Leertaste oder Klick auf die Bühne spult vor. Xbox-Controller: Steuerkreuz wählen, A würfeln, B vorspulen, X/Y/RB Joker.", handy: "Spruch antippen, auf die Bühne tippen spult vor. Startet automatisch im Vollbild." },
        tne: { titel: "Tales never End", kurz: "Das unendliche Spielleiter-Spiel: Halte die Runde zusammen – Karte für Karte.", genre: "Entscheidungsspiel", wer: "Du – hinter dem Schirm",
          text: "Diesmal bist du der Spielleiter. Jede Karte ist ein Moment am Spieltisch: Der Powergamer will den Händler ausrauben, die Rollenspielerin weint echte Tränen, der Regelanwalt zitiert Seite 193 und die Pizza kommt mitten im Bosskampf. Wisch nach links oder rechts. Vier Balken zeigen die Stimmung am Tisch – Macht, Realismus, Spaß und Tempo. Läuft einer ganz voll oder ganz leer, kippt die Runde. Helden sterben, Spieler gehen und kommen, die Runde zieht um oder fährt übers Wochenende in eine Hütte, auf eine Burg oder an den See. Kampagnen enden und werden zur Welt-Chronik – und die Geschichte geht immer weiter.",
          punkte: ["13 Spielorte, die man hört und sieht: Wohnzimmer, WG-Küche, Hobbykeller, Dachgeschoss, Spieleladen, Kneipe und Schrebergarten – dazu Ausflüge in eine Hütte im Wald, eine Burg-Herberge, auf eine Convention, in den Zug, ins Zeltlager und ans Bootshaus am See", "Echter Raumklang je Ort mit Wetter und Tageszeit – Regen am Fenster, Kühlschrank, Stammtisch, Zugfahrt, Lagerfeuer – und eine leise Spielleiter-Box mit Fantasy-Klängen zur Szene", "13 Nebengeschichten neben dem Spiel: Frau Brösel von unten, Jannik und das Joghurt, die Tür hinter dem Heizungsraum, der letzte Würfelturm, die verschwundenen Gartenzwerge und mehr", "Über 800 Karten mit zwölf Spielertypen, Schurken, NSC, Göttern, der Tischkatze und dem echten Leben – inklusive Game Boy, Vibecoding, Stromausfall, Amsel im Wohnzimmer und einer Nacht auf der Burg", "Beziehungen am Tisch, Spieler mit Gedächtnis und echte Krisen – Umzug, neuer Job, Prüfungen, Trennung", "Ein Bosskampf über mehrere Karten, ein geheimes Ziel pro Kampagne, goldene seltene Karten mit drei Wahlen und 16 Würfelsets zum Sammeln", "Ein gezeichneter Spieltisch, der mitlebt: Kerze brennt herunter, Pizzakartons stapeln sich, die Katze läuft durchs Bild", "Erzählstränge über viele Karten: Drachenhochzeit, Kampfhuhn, verfluchte Amulette, Rivalen-Helden, Diebesgilde", "Würfelproben mit echtem W20, natürliche 20 und Patzer – und Pointen, die mit einer kleinen Pause kommen", "Kleine Effekte nach jeder Wahl – Blitz, Feuer, Konfetti, Geister – mit echten Klängen der Bühne", "Unendlich: Sessions → Kampagnen → eine Welt-Chronik mit Legenden, Gefallenen und wiederkehrenden Schurken", "Spielleiter-Stufen mit 14 Werkzeugen hinter dem Schirm (Notfall-Pizza, Plot-Rüstung, Sichtschirm-Wurf …)", "Acht Hausregeln, 40 Erfolge, neun Enden, Kartensammlung und eine tägliche Tagesrunde"],
          pc: "Pfeil links/rechts oder A/D wählen, Leertaste weiter, M Menü. Oder Karte mit der Maus ziehen.", handy: "Karte nach links oder rechts wischen oder unten antippen, dann auf die Karte tippen." },
        waldbuch: { titel: "Friedrichs Waldbuch", kurz: "Das handgeschriebene Wald-Lexikon für Bayern – mit Rex' Spurensuche.", genre: "Lexikon & Lernspiel", wer: "Friedrich & Rex",
          text: "Friedrich hat aufgeschrieben, was der Wald ihn gelehrt hat: fast 200 heimische Bäume, Sträucher, Beeren, Wildkräuter, Blumen, Pilze und Tiere, mit eingeklebten Fotos von Blatt, Rinde, Blüte und Frucht, Jahreskalender, Küchentipps und – ganz wichtig – den giftigen Doppelgängern daneben. Beschreib, was du gefunden hast, und das Buch schlägt die passenden Seiten auf. In der Lernkiste und bei der Spurensuche mit Rex lernst du den Wald nebenbei.",
          punkte: ["192 Arten aus Bayern in acht Kapiteln, jeweils mit mehreren frei lizenzierten Fotos", "Bestimmungshilfe: Merkmale frei beschreiben oder antippen – mit Trefferquote und Verwechslungs-Hinweisen", "„Was wächst jetzt?“ – Blüte, Sammelzeit, Pilze und Giftpflanzen für jeden Monat", "Lernkiste mit fünf Fächern: Fotos erkennen, Merkmal-Rätsel, Doppelgänger-Duelle, Blütezeiten", "Rex' Spürnase: Fährten in sechs Gebieten von den Isarauen bis ins Hochmoor, mit gezeichneten Tierspuren, Rängen und Fundbuch", "Bärlauch oder Herbstzeitlose? Die gefährlichsten Paare nebeneinander – mit Meisterprüfung und den entscheidenden Unterschieden", "Fundbuch mit eigenen Fotos, Ort und Notiz, Ausflugs-Zettel für acht Lebensräume, Sammelalbum mit Abzeichen", "Eselsbrücken zu jeder Art, „Mit allen Sinnen“-Rätsel und echte Tierstimmen"],
          pc: "Klicken und lesen. Pfeiltasten blättern im Foto-Vergrößerer.", handy: "Antippen und wischen – das Buch passt sich dem Bildschirm an." },
        kehle: { titel: "Barradins goldene Kehle", kurz: "Sing die Lieder unserer Kampagne – und sing Gegner in Grund und Boden.", genre: "Gesangsspiel", wer: "Barradin – und deine Stimme",
          text: "Die Notenblöcke ziehen vorbei, dein Mikrofon hört zu: Triff die Töne, halte sie, und das Publikum liegt dir zu Füßen. Zehn Lieder erzählen unsere Kampagne nach – mit Reimen, für die sich kein Barde schämen muss, und Beleidigungen, für die sich jeder Gegner schämen sollte. Und in den Spott-Duellen singen die Gegner zurück.",
          punkte: ["Tonkugel: Tore mit einem Loch rollen heran, deine Stimme hebt und senkt die Kugel – nur mit dem richtigen Ton passt sie durch, sonst prallt sie ab", "Gesangsschule: neun Lektionen vom ersten Ton bis zum ersten Lied – jeder Schritt geht erst weiter, wenn er sitzt, mit Pfeil „höher/tiefer“, Tipps und Vorspielen", "Die Tournee: zehn Bühnen vom Hafen in Neverwinter bis vor Themberchauds Goldberg – mit Auftrittswurf, Sternen, Rängen und passendem Publikum", "Spott-Duelle gegen Glasstab, Venomfang, Ilvara und Demogorgon: Sie singen ihre Drohung, du antwortest – jede gute Zeile kostet sie Lebenspunkte", "Zehn eigene Lieder, vom „Goblin, kleiner Wicht“ bis zum Klagelied für Ploopploopeen – oder die Melodie, die gerade auf Barradins Bühne läuft", "Das Publikum geht mit: Rosen und Münzen für Glanzleistungen, Heringe und Tomaten für Patzer", "Bardische Inspiration: Einmal pro Auftritt rettet ein W6 eine verpatzte Zeile – und Schnörkel-Noten ✦ bringen mit schönem Vibrato Bonuspunkte", "Singen lernen: Erst anhören, langsameres Tempo, Einsatzton und Führstimme (Chor, Flöte oder Harfe), tägliches Einsingen mit Strähne, Ton halten, Echos Ruf, Sprünge, Bordun-Übung in frei wählbarer Tonart und Langer Atem", "Hör dich selbst: Nach jedem Lied die eigene Aufnahme mit Begleitung anhören, während die Notenbahn mitläuft", "Stimme einmessen, Verzögerung automatisch messen, Stimmgabel mit Bordun, Stimmbuch mit Verlaufskurve – und eine Bestenliste je Lied", "Deine Stimme wird nur auf deinem Gerät ausgewertet – nichts wird hochgeladen", "Duett mit Echo: Er spielt die zweite Stimme auf der Flöte – sing mit ihm zusammen", "Das Publikum jubelt, buht oder hält sich die Ohren zu – jede Bühne mit eigener Kulisse, Wetter und Licht", "Vibrato-Bonus: Lass lange Töne schön schwingen"],
          pc: "Mikrofon erlauben, Kopfhörer auf, singen. Leertaste = Pause, I = Bardische Inspiration.", handy: "Mikrofon erlauben, Kopfhörer auf, singen. Oben rechts 🎲 für Inspiration, ⏸ für Pause." }
      }
    },
    en: {
      alle: "← All games", spielen: "▶ Play", oeffnen: "▶ Open game", schliessen: "Close", mehr: "Learn more",
      steuerung: "Controls", ueber: "About", highlights: "Highlights", pause: "Paused – tap to continue", pc: "PC", handy: "Phone", bild: (a, b) => "Image " + a + " of " + b, zurueck: "Previous image", vor: "Next image",
      schnell: "Switch game", eigeneSeite: "opens its own page",
      spiele: {
        heldensturm: { titel: "Heldensturm", kurz: "The whole campaign as a horde battle – all the way to Gracklstugh.", genre: "Roguelike", wer: "All four heroes",
          text: "Pick Barradin, Echo, Friedrich or Ezekiel and fight through our campaign: from the ambush on the road via Castle Crackmore, Thundertree and the Underdark all the way to Gracklstugh. Every run brings loot and gold to grow permanently stronger at camp.",
          punkte: ["Online multiplayer: open a room, share the code – everyone plays on their own device with their own hero and progress, with group auras, shared blessings and the „Bund der Gefährten“ set", "Endgame: legend levels beyond level 150, endless torment tiers after Götterdämmerung, ancient and mythic items, blacksmith up to +10 and eleven kinds of secret rooms – elite arena, merchant, trap corridor, altar of choice and more", "Local multiplayer for up to four heroes – shared or split screen, Xbox controllers with rumble, hero combos, group ultimate, group dice checks and a final scoreboard", "Roguelite: heroes keep their level, talents and gear, defeated bosses open portals as starting points – or Hardcore, from scratch every time", "Four heroes with 21 abilities each in three talent trees – from Barradin's mockery to Ezekiel's Dawnbringer", "14 places with 31 stages, weather and time of day, elite packs with 21 traits, guardians and bosses like Glasstab, Venomfang, Ilvara and Demogorgon", "Legendary and cursed items, 21 item sets (three hero sets per hero plus general sets for every playstyle), a blacksmith with gems and sockets", "Shrines, exploding barrels, mimics, treasure goblins, secret rooms and dice events between stages", "Daily challenge, Endless Descent and Boss Rush with their own leaderboards – plus a bestiary, renown and cloud saves"],
          pc: "WASD or arrow keys to move, Shift = sprint, Q = healing potion, abilities 1–6, Esc = pause. Optional: aim with the mouse.", handy: "Hold and drag on the left to move, tap abilities, sprint and potion bottom right." },
        jagd: { titel: "Friedrich's Hunt", kurz: "The campaign as a bow hunt – with Rex at his side.", genre: "Bow hunt", wer: "Friedrich & Rex",
          text: "Friedrich retells the campaign chapter by chapter: from the road to Phandalin all the way to the duergar laboratory and up to the golden hoard of the dragon Themberchaud. Goblins, bandits and the creatures of the bestiary attack – Rex barks before they show up, and the companions chime in just like at the gaming table.",
          punkte: ["Fifteen chapters, each with its own scenery and a boss, then an endless night", "New: the village of the giants, the passage of the Keepers and Themberchaud's hall – with ore carts you must not hit, fireballs, lava fountains and Barradin's pictures above the lava", "Barradin, Echo, Ezekiel and the others speak their lines from the chronicle – with portrait, at the right moment", "A gift after every wave, like double shot or fire arrows", "Three difficulty levels and a shared leaderboard", "Wind that shifts every wave – arrows drift, leaves show where it blows", "“Get him, Rex!” – on command Rex knocks enemies down; bosses have glowing weak spots, and the final blow lands in slow motion", "Every hunt looks different: weather, light and scenery change by chapter and run"],
          pc: "Click into the picture, pull back, aim, let go. P = pause.", handy: "Touch the picture, pull back, aim, let go." },
        zerstoerer: { titel: "Ember & Ash", kurz: "With two plain weapons through the Keep of Threads – deeper down, straight through or higher up.", genre: "Action roguelite", wer: "Ezekiel",
          text: "One night Ezekiel's place by the fire is empty. On the horizon stands a keep whose halls hold everyone we've ever defeated. Ezekiel goes in – without a weapon, of course; the rack at the camp before the gate holds only the sword, shield, bow and throwing knives of the fallen. Everything better must be found inside the keep, next to the traces of those who tried before him. Every run is a new keep: cellars, dungeon and spider chasm lead into the depths, great halls, harbour and rune forge straight through, ramparts, bell tower and spires up high – and each path ends with a different final boss.",
          punkte: ["New in version 1.3: every boss rebuilt from scratch – Themberchaud fills his hoard of gold, their blows punch craters, and your heart pounds along when it gets close. On top of that every enemy redrawn and lit in depth, Barradin, Friedrich, Echo and Rex after their portraits, and every room refurnished: barrels, suits of armor, altars, doors, the merchant's stall", "Side-view combat in the spirit of Dead Cells: combos, a dodge roll with a short invulnerability window, double jump, ledge climbing, ladders, plunge attacks, parries with the right timing", "43 weapons with completely distinct attack patterns and weapon-specific dive attacks – sickles, Dawnbringer, chain whip, bow, crossbow and 12 shields to block, parry and bash with, from the frost shield to the throwing shield", "40 skills on LB/RB: grenades, traps, turrets, a grappling hook and a blink stone – plus Rex, Barradin's mockery, Friedrich's arrow rain and Echo's lightning – plus 24 blessings for glass cannons, tanks and control", "14 connected areas and 6 boss arenas, generated anew every time – an obstacle course of chasms, crumbling ledges, ferries, pendulum blades, saws, flame jets and dart traps, plus secret passages behind cracked walls, treasure chests, cursed chests, merchants and fountains", "Over 50 enemy types with their own attacks, elite enemies and 13 boss fights – Glasstaff, the Bugbear & Nezna, the Wraith, Ilvara, Demogorgon, Themberchaud, Venomfang, giggling Buppido and more", "Start with nothing: soul shards bring permanent progress in camp – Nundro sharpens any weapon you've found before, find luck makes it more common, Barradin's ledger knows the find chances", "Four endings (one hidden), four playable heroes, co-op for two on one device or online, pacts, 18 weapon pairings, room events, 22 achievements with capes and skulls for extra challenge", "Light and shadow, weather, living backgrounds, clearly readable dangers, real soundscapes from the stage and music that follows the intensity of the fight"],
          pc: "A/D move, Space jump (twice: double jump), Shift roll, J or left click weapon 1, U or right click weapon 2, Q and O skills, R potion, E use, M map, Esc pause. Xbox controllers are detected.", handy: "Drag on the left to move and climb, buttons on the right for jump, roll, weapons, skills and potion. Play in landscape." },
        nacht: { titel: "Ezekiel's Long Night", kurz: "Sneak, steal, pick locks.", genre: "Stealth & theft", wer: "Ezekiel",
          text: "Seven nights, twenty-one places: Ezekiel empties strangers' pockets, stays in the shadows, cracks every chest and vanishes before anyone can shout \"Thief!\".",
          punkte: ["Guards with vision cones, candles to blow out, barrels to hide in", "Side jobs with letters from the campaign and a daily night", "A thieves' den with gear – then the night goes on forever", "Every step counts: wood creaks, carpet muffles – guards listen", "Timed pickpocketing and a disguise kit from the hideout", "After every stage, a reenactment of your path and the guard routes"],
          pc: "Click a spot to sneak there; click guests, guards and chests.", handy: "Tap instead of click – same thing." },
        hort: { titel: "Echo's Hoard", kurz: "A garden of guardians and forest animals, defended wave after wave.", genre: "Tower defense", wer: "Echo",
          text: "Echo grabs a few treasures with his vine, then the plunderers march in. His garden of thorns, roots, ice and lightning stays put and grows from wave to wave – together with bear, owl, stag, boar, falcon and badger.",
          punkte: ["Ten campaign regions, three waves per level, then endless", "Six guardians with two specialisations each and six animal companions", "Spellbook, druid circle and treasury for the long run", "Echo shape-shifts mid-battle: wolf, owl, toad or fire salamander – depending on the area", "Six guardian combos like Shock Frost and Toadstool Storm, plus ghosts that preview the next wave's route", "Every area has its own season, with a new time of day and scenery on every run"],
          pc: "Click to hurl the vine; during defense click planting spots.", handy: "Tap instead of click; the buttons below transform Echo." },
        auftritt: { titel: "Barradin's Performance", kurz: "Rhythm game – from the back alley to the gods.", genre: "Rhythm game", wer: "Barradin",
          text: "Bass, lute and Echo's flute come falling down – hit the notes in time, then the performance check decides. Played with real instrument recordings.",
          punkte: ["\"Barradin's Road\": twelve stages from a street pub to the Halls of the Eternal Song – plus an encore before a dragon", "Twelve songs from the campaign – or Barradin improvises a new one", "Three audiences and a leaderboard for every song", "Every stage has its own scenery – and no two performances look quite alike", "Echo, Friedrich, Ezekiel and Rex join in – the crowd raises its tankards… or throws tomatoes", "Long streaks set the stage on fire"],
          pc: "Keys A · S · D (or J · K · L, arrow keys).", handy: "Tap the lane." },
        probe: { titel: "Praise & Mockery", kurz: "A d20 decides rhyme and flattery.", genre: "Dice check", wer: "Barradin",
          text: "Choose who Barradin should praise – or mock – and roll the d20. The higher the roll, the grander the rhyme. Mocking monsters even deals psychic damage.",
          punkte: ["Barradin performs on stage – the target blushes, weeps with joy or collapses under psychic damage", "A real 3D d20 with crit fireworks and fumble tomatoes, four venues with time of day and an ever-changing crowd", "Barradin's Songbook: collect over 180 verses and rise from tavern bard to legend"],
          pc: "Pick a target, click \"Roll d20\".", handy: "Pick a target, tap \"Roll d20\"." },
        memory: { titel: "Bestiary Memory", kurz: "Find the pairs from the bestiary.", genre: "Memory", wer: "For everyone",
          text: "The creatures from the bestiary lurk beneath the cards. Turn over two at a time and find all pairs in as few moves as possible.",
          punkte: ["Three table sizes up to 6×4 – with twelve creatures from the chronicle and sketchbook", "Play against the clock and chase your best times", "Every game set anew: seals, tablecloth and candlelight change", "Quick and snappy – perfect in between"],
          pc: "Click the cards.", handy: "Tap the cards." },
        charme: { titel: "Roll to Seduce", kurz: "Barradin wants to seduce every NPC – the game master suffers.", genre: "Dice game", wer: "Barradin & the game master",
          text: "Behind the screen sits the game master, and in front of him the NPCs he voices appear one by one – from Gundren to Themberchaud. Pick a line, roll the d20 and watch his face: grin, facepalm, sheer horror.",
          punkte: ["Eleven NPCs from the campaign, eight of them each evening – and a secret bonus guest", "Charming, bold, absurd or fitting: every line has its own risk", "Jokers: Echo's \"Do you know Gundren?\", Rex and the flute of illusions", "NPC follow-up questions, party interruptions, bard frenzy and unlockable secret lines", "The game master's mood matters – from advantage to a dignity saving throw", "Awkward silences included: sometimes nobody says anything. For a very long time.", "The game master's patience is limited – and the Book of Conquests remembers everything"],
          pc: "Click a line – the d20 rolls by itself. Space or a click on the stage skips. Xbox controller: D-pad picks, A rolls, B skips, X/Y/RB jokers.", handy: "Tap a line, tap the stage to skip. Starts in fullscreen automatically." },
        tne: { titel: "Tales never End", kurz: "The endless game master game: keep the table together, card by card.", genre: "Decision game", wer: "You – behind the screen",
          text: "This time you are the game master. Every card is a moment at the table: the powergamer wants to rob the merchant, the roleplayer cries real tears, the rules lawyer quotes page 193 and the pizza arrives in the middle of the boss fight. Swipe left or right. Four bars show the mood – power, realism, fun and pace. If one runs completely full or empty, the group falls apart. Heroes die, players come and go, the group moves or spends a weekend in a cabin, a castle or by the lake, campaigns end and become a world chronicle – and the story always goes on. (Cards are in German.)",
          punkte: ["13 places to play that you can hear and see – living room, shared-flat kitchen, hobby cellar, attic, game shop, pub, allotment garden – plus trips to a forest cabin, a castle hostel, a convention, a long train ride, a campsite and a boathouse by the lake", "Real room sound per place with weather and time of day, and a small game master speaker that plays quiet fantasy sounds for the scene", "13 side stories next to the game: the neighbour downstairs, the flatmate and the yoghurt, the locked cellar door, the last game shop, the missing garden gnomes and more", "Over 800 cards with twelve player types, villains, NPCs, gods, the table cat and real life – Game Boys, vibecoding, power cuts, a bird in the living room and a night in a castle included", "Relationships at the table, players who remember, and real-life crises – moving, new jobs, exams, break-ups", "A multi-card boss fight, a secret goal per campaign, golden rare cards with three choices and 16 dice sets to collect", "A hand-drawn table that lives along: the candle burns down, pizza boxes pile up, the cat walks by", "Story threads across many cards", "Real d20 checks, natural 20s and fumbles – and punchlines that land after a little pause", "Small effects after each choice with real stage sounds", "Endless: sessions → campaigns → a world chronicle", "Game master levels with 14 tools behind the screen", "House rules, achievements, nine endings and a daily run"],
          pc: "Left/right arrow or A/D to choose, Space to continue, M menu.", handy: "Swipe the card or tap the buttons, then tap the card." },
        waldbuch: { titel: "Friedrich's Forest Book", kurz: "The handwritten forest encyclopedia of Bavaria – with Rex's tracking game.", genre: "Encyclopedia & learning", wer: "Friedrich & Rex",
          text: "Friedrich wrote down what the forest taught him: almost 200 native trees, shrubs, berries, herbs, flowers, mushrooms and animals with photos, calendars, kitchen tips and their poisonous look-alikes. Describe what you found and the book opens the right pages. (In German.)",
          punkte: ["192 Bavarian species with freely licensed photos", "Identification helper with match rates", "What grows now – for every month", "Flashcard box with five compartments", "Rex's tracking game in six regions", "Find journal with your own photos, field trips, album and badges"],
          pc: "Click and read.", handy: "Tap and swipe." },
        kehle: { titel: "Barradin's Golden Throat", kurz: "Sing the songs of our campaign – the microphone is listening.", genre: "Singing game", wer: "Barradin – and your voice",
          text: "The note blocks scroll by and your microphone listens: hit the notes, hold them, and the crowd is yours. Ten songs retell our campaign – now with English lyrics – with rhymes no bard need be ashamed of and insults every foe should be ashamed of. And in the mockery duels, the foes sing back.",
          punkte: ["Tone Orb: gates with a hole roll in, your voice lifts and lowers the orb – only the right note gets it through, otherwise it bounces back", "Singing school: nine lessons from your first note to your first song – every step only moves on once it works, with a higher/lower arrow, tips and demo playback", "The Tour: ten stages from the harbour of Neverwinter to Themberchaud's mountain of gold – with performance checks, stars, ranks and a fitting audience", "Mockery duels against Glasstaff, Venomfang, Ilvara and Demogorgon: they sing their threat, you answer – every good line costs them hit points (duel lyrics in German)", "Ten original songs in English and German – or the melody currently playing on Barradin's stage", "The audience reacts: roses and coins for brilliance, herrings and tomatoes for blunders", "Bardic Inspiration: once per performance a d6 rescues a botched line – and flourish notes ✦ give bonus points for a nice vibrato", "Learn to sing: listen first, slower tempo, cue notes and a guide voice (choir, flute or harp), daily warm-up with streak, hold the note, Echo's call, leaps, a drone exercise in any key and Long Breath", "Hear yourself: after every song, play back your own recording with the accompaniment while the note lane runs along", "Measure your voice, measure latency automatically, tuning fork with drone, voice book with progress curve – and a leaderboard for every song", "Your voice is analysed only on your device – nothing is uploaded", "Duet with Echo: he plays the second voice on his flute – sing in harmony", "The crowd cheers, boos or covers its ears – every stage with its own scenery, weather and light", "Vibrato bonus: make your long notes shimmer"],
          pc: "Allow the microphone, put on headphones, sing. Space = pause, I = Bardic Inspiration.", handy: "Allow the microphone, put on headphones, sing. Top right: 🎲 inspiration, ⏸ pause." }
      }
    }
  };
  const t = () => TX[sprache()];
  const vorhanden = sp => { if (sp.extern) return true; const k = document.getElementById(sp.karte); return !!k && !k.hidden; };
  const sichtbare = () => SPIELE.filter(vorhanden);
  const nachKarte = id => SPIELE.find(s => s.karte === id && !s.extern);
  const nachKey = key => SPIELE.find(s => s.key === key);

  /* ---------- Gerüst ---------- */
  const kopf = document.createElement("div"); kopf.className = "saal-kopf";
  const saal = document.createElement("div"); saal.className = "saal"; saal.id = "spielesaal";
  buehne.parentNode.insertBefore(kopf, buehne);
  const leiste = document.createElement("div"); leiste.className = "saal-leiste"; leiste.hidden = true;
  buehne.parentNode.insertBefore(saal, buehne);
  buehne.parentNode.insertBefore(leiste, buehne);
  const dialog = document.createElement("dialog"); dialog.className = "saal-dialog"; dialog.setAttribute("aria-labelledby", "sd-titel");
  document.body.appendChild(dialog);

  const ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const zeiger = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const losHref = sp => sp.extern || "#" + sp.karte;
  /* WebM für Chrome/Firefox/Android, MP4 (H.264) für Safari und iPhone */
  const quellen = clip => '<source src="' + clip.replace(/\.mp4(\?.*)?$/, ".webm$1") + '" type="video/webm"><source src="' + clip + '" type="video/mp4">';

  function kachelnBauen() {
    const T = t(), M = m();
    saal.innerHTML = sichtbare().map((sp, i) => {
      const s = T.spiele[sp.key], f = fortschritt(sp.key), neu = istNeu(sp);
      return '<article class="saal-kachel' + (sp.gross ? " gross" : "") + '" data-key="' + sp.key + '" style="--i:' + i + ";--farbe:" + sp.farbe + '">' +
        '<div class="sk-bild"><img src="' + sp.plakat + '" alt="" decoding="async" loading="lazy" style="object-position:' + sp.pos + '">' +
          (sp.clip && !sp.nurVorschauClip && zeiger && !ruhig ? '<video class="sk-clip" muted loop playsinline preload="none" data-clip="' + sp.clip + '"></video>' : "") +
          '<span class="sk-glanz" aria-hidden="true"></span></div>' +
        '<button type="button" class="sk-flaeche" data-spiel="' + sp.key + '" aria-label="' + esc(s.titel + " – " + M.mehr) + '"></button>' +
        (neu ? '<span class="sk-neu ' + sp.art + '">' + esc(sp.art === "neu" ? M.neu : M.update) + "</span>" : "") +
        '<div class="sk-text">' +
          '<span class="sk-genre">' + esc(s.genre) + "</span>" +
          "<b>" + esc(s.titel) + "</b>" +
          '<i class="sk-spruch">' + esc(M.spruch[sp.key]) + "</i>" +
          '<span class="sk-stand' + (f.gespielt ? "" : " leer") + '">' + esc(f.gespielt ? f.zeilen.join(" · ") : M.nieGespielt) + "</span>" +
          '<span class="sk-aktionen"><a class="sk-los" href="' + losHref(sp) + '" data-gesehen="' + sp.key + '">' + esc(f.weiter ? M.weiter : M.spielen) + (sp.extern ? " ↗" : "") + "</a>" +
            '<span class="sk-mehr" aria-hidden="true">' + esc(M.mehr) + " ›</span></span>" +
        "</div></article>";
    }).join("");
  }

  /* ---------- Kopf: Kerzenschein und Einladung ---------- */
  /* Spiel des Tages – wird auf der Startseite im Taverne-Tor gezeigt (wegweiser.js) */
  const TAGES = ["heldensturm", "jagd", "nacht", "hort", "auftritt", "kehle"];
  function heutigesSpiel() {
    const tag = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
    const l = TAGES.map(nachKey).filter(sp => sp && vorhanden(sp));
    return l[tag % l.length];
  }
  function kopfBauen() {
    const M = m(), alle = sichtbare();
    const rekorde = alle.filter(x => fortschritt(x.key).rekord).length, neue = alle.filter(istNeu).length;
    const funken = Array.from({ length: 16 }, (_, i) => '<span style="--x:' + Math.round(Math.random() * 100) + "%;--d:" + (4 + Math.random() * 5).toFixed(1) + "s;--v:" + (-Math.random() * 8).toFixed(1) + "s;--g:" + (2 + Math.random() * 3).toFixed(1) + 'px"></span>').join("");
    kopf.innerHTML =
      '<div class="sk-kopf-bild" aria-hidden="true"></div><div class="sk-kopf-licht" aria-hidden="true"></div><div class="sk-funken" aria-hidden="true">' + funken + "</div>" +
      '<div class="sk-kopf-text">' +
        '<p class="sk-kopf-label">' + esc(M.kopfLabel) + "</p>" +
        '<h2 class="sk-kopf-titel">' + esc(M.kopfTitel) + "</h2>" +
        '<p class="sk-kopf-satz">' + esc(M.kopfText) + "</p>" +
        '<p class="sk-kopf-chips"><span>🎲 ' + esc(M.spiele(alle.length)) + "</span>" + (rekorde ? "<span>🏆 " + esc(M.rekorde(rekorde)) + "</span>" : "") + (neue ? '<span class="neu">✨ ' + esc(M.neuZahl(neue)) + "</span>" : "") +
          '<button type="button" class="sk-ton" aria-pressed="' + tonAn + '">' + (tonAn ? "🔊 " : "🔈 ") + esc(tonAn ? M.tonAn : M.tonAus) + "</button></p>" +
      "</div>";
  }
  kopf.addEventListener("click", e => {
    const tk = e.target.closest(".sk-ton");
    if (tk) { tonAn = !tonAn; try { localStorage.setItem("imres-saal-ton", tonAn ? "1" : "0"); } catch (_) {} kopfBauen(); if (tonAn) klingen(nachKey("auftritt")); return; }
    const k = e.target.closest("[data-spiel]"); if (k) vorschau(k.dataset.spiel);
  });

  /* ---------- Lebendige Kacheln: Neigen, Glanz, Clip, Klang ---------- */
  function kachelVon(e) { const k = e.target.closest && e.target.closest(".saal-kachel"); return k && saal.contains(k) ? k : null; }
  if (zeiger && !ruhig) {
    saal.addEventListener("pointermove", e => {
      const k = kachelVon(e); if (!k) return;
      const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      k.style.setProperty("--rx", ((0.5 - y) * 7).toFixed(2) + "deg"); k.style.setProperty("--ry", ((x - 0.5) * 9).toFixed(2) + "deg");
      k.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); k.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
  }
  saal.addEventListener("pointerover", e => {
    const k = kachelVon(e); if (!k || (e.relatedTarget && k.contains(e.relatedTarget))) return;
    const sp = nachKey(k.dataset.key); if (!sp) return;
    klingen(sp);
    const v = k.querySelector(".sk-clip");
    if (v) {
      if (!v.dataset.geladen) { v.innerHTML = quellen(v.dataset.clip); v.dataset.geladen = "1"; v.load(); }
      /* Beim Abspielen schrumpft der Text zu einer schmalen Leiste unten; das Video bekommt
         die ganze Fläche darüber und wird vollständig gezeigt (nicht beschnitten, nicht verdeckt). */
      const an = () => { k.classList.add("kompakt"); const tx = k.querySelector(".sk-text"); if (tx) k.style.setProperty("--leiste", tx.offsetHeight + "px"); k.classList.add("spielt"); };
      v.currentTime = 0; const pr = v.play(); if (pr && pr.then) pr.then(an).catch(() => {}); else an();
    }
  });
  saal.addEventListener("pointerout", e => {
    const k = kachelVon(e); if (!k || (e.relatedTarget && k.contains(e.relatedTarget))) return;
    k.classList.remove("spielt", "kompakt"); k.style.removeProperty("--rx"); k.style.removeProperty("--ry");
    const v = k.querySelector(".sk-clip"); if (v) setTimeout(() => { if (!k.classList.contains("spielt")) v.pause(); }, 350);
  });
  /* Wer ein Spiel öffnet, hat es „gesehen“ – das Neu-Abzeichen verschwindet */
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-gesehen]"); if (a) gesehen(a.dataset.gesehen); }, true);
  function leisteBauen(aktiv) {
    const T = t();
    leiste.innerHTML = '<a class="saal-alle" href="#taverne">' + esc(T.alle) + "</a>" +
      '<nav class="saal-wahl" aria-label="' + esc(T.schnell) + '">' + sichtbare().map(sp => {
        const s = T.spiele[sp.key], href = sp.extern || "#" + sp.karte;
        return '<a href="' + href + '" data-wahl="' + sp.key + '"' + (sp.key === aktiv ? ' aria-current="page"' : "") + (sp.extern ? ' title="' + esc(T.eigeneSeite) + '"' : "") + ">" +
          '<img src="' + sp.held + '" alt="" loading="lazy">' + esc(s.titel) + (sp.extern ? " ↗" : "") + "</a>";
      }).join("") + "</nav>";
    const a = leiste.querySelector('[aria-current="page"]'), nav = leiste.querySelector(".saal-wahl");
    if (a && nav) nav.scrollLeft = Math.max(0, a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2);
  }

  /* W19 Slots: Download-Knopf für das PC-Programm „Glut und Asche“ – gleiche Regeln wie im Titelbild (zerstoerer/ui.js):
     nur im Browser am PC, Windows → Setup, Linux x86_64 → AppImage; Touch/Handy, Mac und andere: nichts */
  function pcDownloadHTML() {
    const pl = navigator.platform || "", ua = navigator.userAgent || "", en = sprache() === "en", base = "https://github.com/gansklebrig/Imres-tales-Public/releases";
    if (window.__zsPC || (window.matchMedia && matchMedia("(pointer: coarse)").matches) || /Android|CrOS|iPhone|iPad/i.test(ua)) return "";
    let url, lab;
    if (/^Win/i.test(pl) || (!pl && /Windows NT/i.test(ua))) { url = base + "/download/zerstoerer-pc/Zerstoerer-Setup.exe"; lab = en ? "⤓ Download for Windows" : "⤓ Für Windows herunterladen"; }
    else if (/Linux x86_64/i.test(pl)) { url = base + "/download/zerstoerer-pc/Zerstoerer.AppImage"; lab = en ? "⤓ Download for Linux" : "⤓ Für Linux herunterladen"; }
    else return "";
    return '<p class="sd-dl"><a class="sd-dl-knopf" href="' + url + '" download>' + esc(lab) + "</a> <small>" +
      esc(en ? "approx. 180 MB · updates arrive automatically" : "ca. 180 MB · Updates kommen automatisch") + ' · <a href="' + base + '/tag/zerstoerer-pc" target="_blank" rel="noopener">' + esc(en ? "All downloads" : "Alle Downloads") + "</a></small></p>";
  }

  /* ---------- Vorschau-Fenster ---------- */
  let offenKey = null;
  function vorschau(key) {
    const sp = nachKey(key); if (!sp) return;
    /* Kleine Spiele (Memory, Loblied & Spott) öffnen sofort – ohne Vorschau-Fenster */
    if (sp.direkt) { gesehen(sp.key); spielZeigen(sp.karte, true); return; }
    offenKey = key;
    const T = t(), M = m(), s = T.spiele[key], f = fortschritt(key);
    const medien = (sp.clip && !ruhig ? [{ clip: sp.clip, poster: sp.bilder[0] }] : []).concat(sp.bilder.map(b => ({ bild: b }))), n = medien.length;
    dialog.style.setProperty("--farbe", sp.farbe);
    dialog.innerHTML =
      '<form method="dialog" class="sd-zu-form"><button class="sd-zu" aria-label="' + esc(T.schliessen) + '">×</button></form>' +
      '<div class="sd-inhalt">' +
        '<div class="sd-bilder">' +
          '<div class="sd-band" tabindex="0" aria-label="' + esc(s.titel) + '">' + medien.map((x, i) => "<figure>" + (x.clip ? '<video poster="' + x.poster + '" muted loop playsinline autoplay aria-label="' + esc(s.titel) + '">' + quellen(x.clip) + "</video>" : '<img src="' + x.bild + '" alt="' + esc(s.titel + " – " + T.bild(i + 1, n)) + '" decoding="async">') + "</figure>").join("") + "</div>" +
          (n > 1 ? '<button type="button" class="sd-pfeil links" data-schritt="-1" aria-label="' + esc(T.zurueck) + '">‹</button><button type="button" class="sd-pfeil rechts" data-schritt="1" aria-label="' + esc(T.vor) + '">›</button>' +
            '<div class="sd-punkte">' + medien.map((b, i) => '<button type="button" data-bild="' + i + '" aria-label="' + esc(T.bild(i + 1, n)) + '"' + (i ? "" : ' aria-current="true"') + "></button>").join("") + "</div>" : "") +
        "</div>" +
        '<div class="sd-text">' +
          '<div class="sd-kopf"><p class="sd-genre">' + esc(s.genre) + " · " + esc(s.wer) + "</p>" +
          '<h3 id="sd-titel"><img src="' + sp.held + '" alt="" class="sd-held">' + esc(s.titel) + "</h3>" +
          '<p class="sd-spruch">„' + esc(M.spruch[key]) + "“</p>" +
          (f.gespielt && f.zeilen.length && key !== "probe" ? '<p class="sd-stand"><b>' + esc(M.deinStand) + ":</b> " + esc(f.zeilen.join(" · ")) + "</p>" : "") + "</div>" +
          '<div class="sd-reiter" role="tablist"></div><div class="sd-info" aria-live="polite"></div>' +
          '<div class="sd-aktionen">' + (sp.extern
            ? '<a class="sd-los" href="' + sp.extern + '" data-gesehen="' + key + '">' + esc(T.spielen) + ' <small>↗</small></a>'
            : '<button type="button" class="sd-los" data-los="' + key + '">' + esc(f.weiter ? M.weiter : T.spielen) + "</button>") +
          '<button type="button" class="sd-leise" data-zu>' + esc(T.schliessen) + "</button></div>" +
          (key === "zerstoerer" ? pcDownloadHTML() : "") + /* W19 Slots: Zerstörer als PC-Programm (nur PC-Browser) */
        "</div>" +
      "</div>";
    if (!dialog.open) { if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", ""); }
    document.documentElement.classList.add("saal-dialog-offen");
    const band = dialog.querySelector(".sd-band");
    band.scrollLeft = 0;
    const dv = band.querySelector("video"); if (dv) { dv.muted = true; const pr = dv.play(); if (pr && pr.catch) pr.catch(() => {}); }
    band.addEventListener("scroll", () => {
      const i = Math.round(band.scrollLeft / Math.max(1, band.clientWidth));
      dialog.querySelectorAll(".sd-punkte button").forEach((b, k) => b.toggleAttribute("aria-current", k === i));
    }, { passive: true });
    band.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); blaettern(e.key === "ArrowRight" ? 1 : -1); } });
    const los = dialog.querySelector(".sd-los"); if (los) los.focus({ preventScroll: true });
    infoTeile = [
      { titel: T.ueber, fliess: true, bloecke: (s.text.match(/[^.!?…]+[.!?…]+[“”"»«)]*\s*|[^.!?…]+$/g) || [s.text]).map(x => "<span>" + esc(x) + "</span>") },
      { titel: T.highlights, bloecke: s.punkte.map(p => '<li>' + esc(p) + "</li>"), liste: true },
      { titel: T.steuerung, bloecke: ['<p><b>' + esc(T.pc) + ":</b> " + esc(s.pc) + "</p>", "<p><b>" + esc(T.handy) + ":</b> " + esc(s.handy) + "</p>"] }
    ];
    requestAnimationFrame(infoAufbauen);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (dialog.open && offenKey === key) infoAufbauen(); });
  }

  /* ---------- Infobereich im Vorschau-Fenster: blättert von selbst, nie scrollen ----------
     Beschreibung, Besonderheiten und Steuerung teilen sich einen festen Bereich. Was nicht auf eine
     Seite passt, wird auf mehrere Seiten verteilt. Die Seiten wechseln automatisch (Dauer je nach
     Textlänge), die Reiter oben zeigen den Fortschritt. Maus darüber / Antippen hält an. */
  let infoTeile = [], infoSeiten = [], infoIndex = 0, infoUhr = 0, infoPause = false, infoPauseUhr = 0;
  function infoAufbauen() {
    const info = dialog.querySelector(".sd-info"), reiter = dialog.querySelector(".sd-reiter");
    if (!info || !infoTeile.length) return;
    clearTimeout(infoUhr);
    info.innerHTML = ""; infoSeiten = [];
    /* Reiter zuerst setzen, damit die gemessene Höhe stimmt */
    const reiterHtml = () => infoTeile.map((teil, i) => {
      return '<button type="button" role="tab" data-info="' + i + '"><span>' + esc(teil.titel) + "" + '</span><i></i></button>';
    }).join("");
    reiter.innerHTML = reiterHtml(false);
    const hoehe = info.clientHeight;
    infoTeile.forEach((teil, ti) => {
      let seite = null, behaelter = null;
      const neueSeite = () => {
        seite = document.createElement("div"); seite.className = "sd-seite messen";
        behaelter = teil.liste ? document.createElement("ul") : teil.fliess ? document.createElement("p") : seite;
        if (teil.liste) behaelter.className = "sd-punkteliste";
        if (behaelter !== seite) seite.appendChild(behaelter);
        if (ti === 2) seite.classList.add("sd-steuer");
        info.appendChild(seite); infoSeiten.push({ el: seite, teil: ti });
      };
      neueSeite();
      teil.bloecke.forEach(html => {
        const t = document.createElement("template"); t.innerHTML = html.trim(); const knoten = t.content.firstChild;
        behaelter.appendChild(knoten);
        /* passt nicht mehr? Dann auf eine neue Seite (aber nie eine leere Seite zurücklassen) */
        if (hoehe > 40 && seite.scrollHeight > hoehe + 1 && behaelter.children.length > 1) { behaelter.removeChild(knoten); neueSeite(); behaelter.appendChild(knoten); }
        /* selbst ein einzelner Satz zu lang? Dann kleiner setzen */
        if (hoehe > 40 && seite.scrollHeight > hoehe + 1) seite.classList.add("eng");
        if (hoehe > 40 && seite.scrollHeight > hoehe + 1) seite.classList.add("enger");
      });
    });
    infoSeiten.forEach(x => x.el.classList.remove("messen"));
    reiter.innerHTML = reiterHtml(true);
    infoZeigen(0);
  }
  function infoZeigen(i) {
    if (!infoSeiten.length) return;
    infoIndex = (i + infoSeiten.length) % infoSeiten.length;
    const akt = infoSeiten[infoIndex];
    infoSeiten.forEach((x, k) => { x.el.classList.toggle("da", k === infoIndex); x.el.setAttribute("aria-hidden", k === infoIndex ? "false" : "true"); });
    dialog.querySelectorAll(".sd-reiter button").forEach(b => {
      const an = +b.dataset.info === akt.teil; b.setAttribute("aria-selected", an ? "true" : "false");
      const balken = b.querySelector("i"); balken.style.animation = "none"; void balken.offsetWidth; balken.style.animation = "";
    });
    /* Lesezeit: 4 s Grundzeit plus etwa 1 s je 70 Zeichen */
    const dauer = Math.min(16, 4 + akt.el.textContent.length / 70);
    dialog.style.setProperty("--info-dauer", dauer + "s");
    infoWeiter(dauer * 1000);
  }
  let infoRest = 0, infoStart = 0;
  function infoWeiter(ms) {
    clearTimeout(infoUhr); infoRest = ms; infoStart = performance.now();
    if (ruhig || infoPause || infoSeiten.length < 2) return;
    infoUhr = setTimeout(() => infoZeigen(infoIndex + 1), ms);
  }
  function infoAnhalten(an) {
    if (an === infoPause) return;
    infoPause = an; dialog.classList.toggle("info-pause", an);
    if (an) { clearTimeout(infoUhr); infoRest = Math.max(800, infoRest - (performance.now() - infoStart)); }
    else infoWeiter(infoRest);
  }
  dialog.addEventListener("mouseover", e => { if (e.target.closest(".sd-info")) infoAnhalten(true); });
  dialog.addEventListener("mouseout", e => { const z = e.relatedTarget; if (e.target.closest(".sd-info") && !(z && z.closest && z.closest(".sd-info"))) infoAnhalten(false); });
  /* Antippen: anhalten bzw. eine Seite weiter */
  dialog.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" || !e.target.closest(".sd-info")) return;
    clearTimeout(infoPauseUhr);
    if (infoPause) { infoAnhalten(false); infoZeigen(infoIndex + 1); }
    else { infoAnhalten(true); infoPauseUhr = setTimeout(() => infoAnhalten(false), 12000); }
  });
  let infoGroesseUhr = 0;
  window.addEventListener("resize", () => { if (!dialog.open) return; clearTimeout(infoGroesseUhr); infoGroesseUhr = setTimeout(infoAufbauen, 200); });
  function blaettern(schritt, ziel) {
    const band = dialog.querySelector(".sd-band"); if (!band) return;
    const n = band.children.length, w = band.clientWidth;
    let i = ziel != null ? ziel : Math.round(band.scrollLeft / Math.max(1, w)) + schritt;
    if (i < 0) i = n - 1; if (i >= n) i = 0;
    band.scrollTo({ left: i * w, behavior: "smooth" });
  }
  function vorschauZu() { if (dialog.open) { if (dialog.close) dialog.close(); else dialog.removeAttribute("open"); } }
  dialog.addEventListener("close", () => { const dv = dialog.querySelector("video"); if (dv) dv.pause(); offenKey = null; clearTimeout(infoUhr); infoTeile = []; infoSeiten = []; document.documentElement.classList.remove("saal-dialog-offen"); });
  dialog.addEventListener("click", e => {
    if (e.target === dialog) { vorschauZu(); return; } /* Klick neben das Fenster */
    const p = e.target.closest("[data-schritt]"); if (p) { blaettern(+p.dataset.schritt); return; }
    const d = e.target.closest("[data-bild]"); if (d) { blaettern(0, +d.dataset.bild); return; }
    const r = e.target.closest("[data-info]"); if (r) { const i = infoSeiten.findIndex(x => x.teil === +r.dataset.info); infoAnhalten(false); infoZeigen(infoSeiten[infoIndex] && infoSeiten[infoIndex].teil === +r.dataset.info ? infoIndex + 1 : i); return; }
    if (e.target.closest("[data-zu]")) { vorschauZu(); return; }
    const l = e.target.closest("[data-los]"); if (l) { const sp = nachKey(l.dataset.los); vorschauZu(); if (sp) { gesehen(sp.key); spielZeigen(sp.karte, true); } }
  });

  /* ---------- Ansichten: Übersicht oder ein Spiel ---------- */
  let aktiv = null;
  function laufendeStoppen(ausser) {
    /* Barradins Auftritt spielt Musik weiter, wenn man ihn nur ausblendet – also abbrechen */
    const at = document.getElementById("auftritt");
    if (at && ausser !== "auftritt" && at._zustand) { const z = at._zustand(); if (z.spiel || z.stimmt) { const k = at.querySelector(".at-start"); if (k) k.click(); } }
    /* Barradins goldene Kehle: Musik anhalten und das Mikrofon freigeben */
    const kh = document.getElementById("kehle");
    if (kh && ausser !== "kehle" && kh._stoppen) kh._stoppen();
    /* Vollbild der Tavernenkarte beenden */
    const v = buehne.querySelector(".tav-karte.tav-voll > .tav-voll-knopf"); if (v) v.click();
  }
  function uebersichtZeigen() {
    laufendeStoppen();
    aktiv = null;
    sektion.classList.remove("saal-einzeln");
    buehne.querySelectorAll(":scope > .tav-karte").forEach(k => k.classList.remove("saal-aktiv"));
    saal.hidden = false; leiste.hidden = true; kopf.hidden = false;
    /* Fortschritt kann sich beim Spielen geändert haben */
    kachelnBauen(); kopfBauen();
  }
  function spielZeigen(kartenId, merken) {
    const sp = nachKarte(kartenId); if (!sp || !vorhanden(sp)) { uebersichtZeigen(); return; }
    if (aktiv !== kartenId) laufendeStoppen(kartenId);
    aktiv = kartenId;
    sektion.classList.add("saal-einzeln");
    buehne.querySelectorAll(":scope > .tav-karte").forEach(k => k.classList.toggle("saal-aktiv", k.id === kartenId));
    saal.hidden = true; leiste.hidden = false; kopf.hidden = true;
    const kv = kopf.querySelector("video"); if (kv) kv.pause();
    gesehen(sp.key);
    leisteBauen(sp.key);
    if (merken && location.hash !== "#" + kartenId) { try { history.pushState(null, "", "#" + kartenId); } catch (_) {} }
    obenHin();
    /* niedrige Bildschirme (Handy quer, Handhelds): das Spiel gleich bildschirmfüllend zeigen, sonst liegt der Start-Knopf unter der Kante */
    if (window.tavVollAuto && window.matchMedia("(max-height: 560px)").matches) { try { window.tavVollAuto(kartenId); } catch (_) {} }
    requestAnimationFrame(() => { hoeheSetzen(); window.dispatchEvent(new Event("resize")); });
    if (hoeheWache) { hoeheWache.disconnect(); const k = document.getElementById(kartenId); if (k) hoeheWache.observe(k); }
  }
  /* Spielfläche so hoch machen, wie unter Leiste und Steuerungshinweis noch Platz im Fenster ist */
  const FLAECHE = { waldlauf: [".wl-buehne", 14], diebesnacht: [".dn-buehne", 14], echohort: [".eh-buehne", 14], auftritt: [".at-canvas", 120], kehle: [".kh-buehne", 104] };
  /* Unterkante des nutzbaren Fensters: über der Handy-Leiste (falls sichtbar), sonst über dem sicheren Rand (Home-Balken) */
  let randMesser = null;
  function sichererRand() {
    if (!randMesser) {
      randMesser = document.createElement("div");
      randMesser.setAttribute("aria-hidden", "true");
      randMesser.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:0;padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
      document.body.appendChild(randMesser);
    }
    return parseFloat(getComputedStyle(randMesser).paddingBottom) || 0;
  }
  function untenFrei() {
    const nav = document.querySelector(".handyleiste");
    if (nav) {
      const cs = getComputedStyle(nav), r = nav.getBoundingClientRect();
      if (cs.display !== "none" && cs.visibility !== "hidden" && cs.position === "fixed" && r.height > 0 && r.top < window.innerHeight) return r.top;
    }
    return window.innerHeight - sichererRand();
  }
  function hoeheSetzen() {
    if (!aktiv || !FLAECHE[aktiv]) return;
    const el = document.querySelector("#" + aktiv + " " + FLAECHE[aktiv][0]); if (!el) return;
    const oben = el.getBoundingClientRect().top + window.pageYOffset;
    const h = Math.max(260, Math.round(untenFrei() - oben - FLAECHE[aktiv][1]));
    if (sektion.style.getPropertyValue("--sh") !== h + "px") sektion.style.setProperty("--sh", h + "px");
  }
  const hoeheWache = window.ResizeObserver ? new ResizeObserver(() => requestAnimationFrame(hoeheSetzen)) : null;
  window.addEventListener("resize", () => { if (aktiv) hoeheSetzen(); });
  function obenHin() { requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }))); }
  /* Adresse auswerten (beim Laden, Zurück-Taste, Links von anderswo) */
  function ausAdresse() {
    const id = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    const sp = nachKarte(id);
    if (sp && vorhanden(sp)) spielZeigen(id, false);
    else uebersichtZeigen();
  }

  /* ---------- Klicks ---------- */
  saal.addEventListener("click", e => { const k = e.target.closest("[data-spiel]"); if (k) vorschau(k.dataset.spiel); });
  /* Links auf die Taverne oder ein Spiel – seiten.js hat die Adresse dann schon gesetzt */
  document.addEventListener("click", e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute("href").slice(1);
    if (id !== "taverne" && !nachKarte(id)) return;
    e.preventDefault();
    if (location.hash !== "#" + id) { try { history.pushState(null, "", "#" + id); } catch (_) {} }
    if (id === "taverne") { uebersichtZeigen(); obenHin(); } else spielZeigen(id, false);
  });
  window.addEventListener("popstate", () => setTimeout(() => { ausAdresse(); if (aktiv) obenHin(); }, 0));
  window.addEventListener("hashchange", () => setTimeout(() => { ausAdresse(); if (aktiv) obenHin(); }, 0));

  /* ---------- Aussehen ---------- */
  const css = document.createElement("style");
  css.textContent = `
/* ---------- Kopf der Taverne ---------- */
#taverne:not(.saal-einzeln) .part-head { display: none; }
#taverne .tav-karte { scroll-margin-top: 4.5rem; }
.saal-kopf {
  position: relative; overflow: hidden; isolation: isolate; margin-bottom: clamp(1.4rem, 4vw, 2.4rem);
  display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(1rem, 3vw, 2.5rem); align-items: center;
  min-height: clamp(240px, 28vw, 360px); padding: clamp(1.4rem, 4vw, 2.8rem);
  border: 1px solid rgba(224,160,70,.45); background: #120e14;
  box-shadow: 0 30px 70px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,210,140,.05);
}
.saal-kopf[hidden] { display: none; }
.sk-kopf-bild { position: absolute; inset: 0; z-index: -3; background: url("vorschau/taverne-kopf.webp") center 35% / cover no-repeat; filter: saturate(1.1) brightness(.55); transform: scale(1.04); animation: kopfAtmen 18s ease-in-out infinite alternate; }
.saal-kopf::before { content: ""; position: absolute; inset: 0; z-index: -2; background: linear-gradient(95deg, rgba(14,10,16,.96) 0%, rgba(14,10,16,.82) 42%, rgba(14,10,16,.35) 75%, rgba(14,10,16,.55)), linear-gradient(0deg, rgba(14,10,16,.85), transparent 45%); }
.sk-kopf-licht { position: absolute; inset: -20%; z-index: -1; pointer-events: none; mix-blend-mode: screen;
  background: radial-gradient(38% 46% at 22% 70%, rgba(255,160,60,.30), transparent 70%), radial-gradient(30% 40% at 78% 25%, rgba(255,190,110,.18), transparent 70%);
  animation: flackern 3.2s steps(1) infinite, flackernWeich 7s ease-in-out infinite alternate; }
@keyframes flackern { 0%,100% { opacity: .95 } 12% { opacity: .78 } 18% { opacity: 1 } 41% { opacity: .86 } 47% { opacity: .98 } 63% { opacity: .82 } 71% { opacity: 1 } 88% { opacity: .9 } }
@keyframes flackernWeich { from { transform: translate(-1%, 1%) scale(1); } to { transform: translate(1%, -1%) scale(1.05); } }
@keyframes kopfAtmen { from { transform: scale(1.04); } to { transform: scale(1.1) translate(-1%, 1%); } }
.sk-funken { position: absolute; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
.sk-funken span { position: absolute; bottom: -10px; left: var(--x); width: var(--g); height: var(--g); border-radius: 50%; background: #ffcf7a; box-shadow: 0 0 8px 2px rgba(255,160,60,.8); opacity: 0; animation: funke var(--d) linear infinite; animation-delay: var(--v); }
@keyframes funke { 0% { opacity: 0; transform: translate(0, 0); } 10% { opacity: .95; } 70% { opacity: .6; } 100% { opacity: 0; transform: translate(40px, -460px); } }
.sk-ton { padding: .3rem .8rem; border: 1px dashed rgba(224,160,70,.5); border-radius: 999px; background: rgba(10,8,12,.55); color: #d9cbb2; font: inherit; font-size: .82rem; cursor: pointer; transition: border-color .2s, color .2s, box-shadow .2s; }
.sk-ton:hover { border-color: var(--ember); color: var(--vellum); }
.sk-ton[aria-pressed="true"] { border-style: solid; border-color: var(--ember); color: var(--ember); box-shadow: 0 0 14px rgba(224,160,70,.35); }
.sk-kopf-text { display: grid; gap: .7rem; align-content: center; }
.sk-kopf-label { margin: 0; font-size: .74rem; letter-spacing: .26em; text-transform: uppercase; color: var(--ember); }
.sk-kopf-titel { margin: 0; font-family: var(--display); font-weight: 400; font-size: clamp(2.8rem, 8vw, 5.4rem); line-height: .95; color: #fff2d8;
  text-shadow: 0 0 24px rgba(255,170,70,.45), 0 0 60px rgba(255,140,40,.25), 0 4px 0 rgba(0,0,0,.4); animation: titelGlut 4s ease-in-out infinite alternate; }
@keyframes titelGlut { from { text-shadow: 0 0 18px rgba(255,170,70,.35), 0 0 50px rgba(255,140,40,.18), 0 4px 0 rgba(0,0,0,.4); } to { text-shadow: 0 0 28px rgba(255,180,80,.6), 0 0 80px rgba(255,140,40,.32), 0 4px 0 rgba(0,0,0,.4); } }
.sk-kopf-satz { margin: 0; max-width: 32rem; font-size: clamp(1rem, 2.2vw, 1.18rem); line-height: 1.55; color: #e9dcc4; }
.sk-kopf-chips { margin: .3rem 0 0; display: flex; flex-wrap: wrap; gap: .45rem; }
.sk-kopf-chips span { padding: .3rem .75rem; border: 1px solid rgba(224,160,70,.4); border-radius: 999px; background: rgba(10,8,12,.55); font-size: .82rem; color: #f3e6cf; backdrop-filter: blur(4px); }
.sk-kopf-chips .neu { border-color: var(--ember); color: var(--ember); }

.sk-heute { position: relative; display: grid; gap: .65rem; padding: .9rem; border: 1px solid var(--farbe); background: linear-gradient(160deg, rgba(20,15,22,.88), rgba(12,9,14,.94)); backdrop-filter: blur(6px);
  box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 18px 50px rgba(0,0,0,.6), 0 0 40px color-mix(in srgb, var(--farbe) 30%, transparent); transform: rotate(1.2deg); animation: heuteSchweben 6s ease-in-out infinite alternate; }
@keyframes heuteSchweben { from { transform: rotate(1.2deg) translateY(0); } to { transform: rotate(.4deg) translateY(-6px); } }
.sk-heute-label { margin: 0; text-align: center; font-size: .7rem; letter-spacing: .24em; text-transform: uppercase; color: var(--farbe); }
.sk-heute-bild { position: relative; aspect-ratio: 16 / 10; overflow: hidden; background: #07060a; cursor: pointer; border: 1px solid rgba(255,255,255,.06); }
.sk-heute-bild video, .sk-heute-bild > img:first-child { width: 100%; height: 100%; object-fit: cover; display: block; }
.sk-heute-held { position: absolute; left: .6rem; bottom: .6rem; width: 3.2rem; height: 3.2rem; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid var(--farbe); box-shadow: 0 4px 14px rgba(0,0,0,.6); }
.sk-heute-text { display: grid; gap: .2rem; }
.sk-heute-text b { font-family: var(--display); font-weight: 400; font-size: clamp(1.35rem, 3vw, 1.75rem); line-height: 1.05; color: #fff2d8; }
.sk-heute-text i { color: #d9cbb2; font-size: .92rem; }
.sk-heute-text .sk-stand { color: var(--farbe); font-size: .8rem; }
.sk-heute-knoepfe { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.sk-heute-los { display: inline-flex; align-items: center; padding: .65rem 1.3rem; background: var(--farbe); color: #120e14; font-weight: 700; text-decoration: none; letter-spacing: .02em;
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--farbe) 60%, transparent); animation: puls 2.4s ease-out infinite; transition: transform .15s, filter .15s; }
.sk-heute-los:hover { transform: translateY(-2px); filter: brightness(1.1); }
@keyframes puls { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--farbe) 55%, transparent); } 70%, 100% { box-shadow: 0 0 0 14px transparent; } }
.sk-heute-mehr { border: 0; background: none; color: #e9dcc4; font: inherit; font-size: .9rem; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; padding: .4rem; }
.sk-heute-mehr:hover { color: var(--farbe); }
@media (max-width: 860px) {
  .saal-kopf { grid-template-columns: minmax(0, 1fr); padding: 1.3rem 1rem 1.1rem; min-height: 0; }
  .saal-kopf::before { background: linear-gradient(180deg, rgba(14,10,16,.7) 0%, rgba(14,10,16,.88) 45%, rgba(14,10,16,.97)); }
  .sk-heute { transform: none; animation: none; }
  .sk-kopf-satz { font-size: 1rem; }
}

/* ---------- Plakate ---------- */
.saal { display: grid; gap: clamp(.75rem, 2vw, 1.2rem); grid-template-columns: repeat(2, minmax(0, 1fr)); perspective: 1200px; }
@media (min-width: 900px) { .saal { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.saal[hidden] { display: none; }
.saal-kachel {
  --rx: 0deg; --ry: 0deg; --mx: 50%; --my: 30%;
  position: relative; display: block; min-height: clamp(270px, 34vw, 400px); overflow: hidden; isolation: isolate;
  border: 1px solid color-mix(in srgb, var(--farbe) 35%, var(--line)); background: #120e14; color: inherit;
  transform: rotateX(var(--rx)) rotateY(var(--ry)); transform-style: preserve-3d;
  transition: transform .35s cubic-bezier(.2,.8,.3,1), border-color .3s, box-shadow .35s;
  animation: saalEin .7s cubic-bezier(.2,.8,.3,1) backwards; animation-delay: calc(var(--i) * 70ms);
  box-shadow: 0 10px 28px rgba(0,0,0,.45);
}
.saal-kachel.gross { grid-column: span 2; }
/* W50 Taverne: Heldensturm und Glut und Asche – die zwei großen Spiele – als Hauptkarten oben nebeneinander, höher und mit Glutrahmen */
.saal-kachel.gross { min-height: clamp(320px, 38vw, 470px); border-color: color-mix(in srgb, var(--farbe) 60%, var(--line));
  box-shadow: 0 14px 36px rgba(0,0,0,.5), 0 0 30px color-mix(in srgb, var(--farbe) 18%, transparent); }
.saal-kachel.gross::before { content: ""; position: absolute; inset: 6px; z-index: 1; pointer-events: none; border: 1px solid color-mix(in srgb, var(--farbe) 30%, transparent); }
.saal-kachel.gross .sk-text { padding: 1.3rem 1.4rem 1.35rem; gap: .38rem; }
.saal-kachel.gross .sk-genre { font-size: .7rem; padding: .16rem .6rem; }
.saal-kachel.gross .sk-los { padding: .55rem 1.15rem; font-size: .95rem; }
@keyframes saalEin { from { opacity: 0; transform: translateY(26px) scale(.97); } }
.saal-kachel:hover, .saal-kachel:focus-within {
  transform: rotateX(var(--rx)) rotateY(var(--ry)) translateY(-6px); border-color: var(--farbe);
  box-shadow: 0 0 0 1px var(--farbe), 0 22px 48px rgba(0,0,0,.6), 0 0 42px color-mix(in srgb, var(--farbe) 38%, transparent); z-index: 1;
}
.sk-bild { position: absolute; inset: 0; z-index: -1; }
.sk-bild img, .sk-clip { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.sk-bild img { filter: saturate(1.05) brightness(.82); transition: transform 1.1s cubic-bezier(.2,.8,.3,1), filter .5s; }
.saal-kachel:hover .sk-bild img { transform: scale(1.08); filter: saturate(1.2) brightness(.95); }
.sk-clip { opacity: 0; transition: opacity .45s; }
.saal-kachel.spielt .sk-clip { opacity: 1; }
/* Während der Vorschau-Clip läuft: Video ganz zeigen, oberhalb einer schmalen Titelleiste */
.saal-kachel.spielt .sk-clip { top: .45rem; left: .45rem; right: .45rem; width: calc(100% - .9rem); height: calc(100% - var(--leiste, 34%) - .9rem); object-fit: contain;
  filter: drop-shadow(0 8px 18px rgba(0,0,0,.7)); }
.saal-kachel.spielt .sk-bild img { transform: scale(1.15); filter: blur(10px) saturate(.9) brightness(.38); }
.saal-kachel.spielt .sk-bild::after { background: linear-gradient(180deg, rgba(12,9,14,0) calc(100% - var(--leiste, 34%) - 2rem), rgba(12,9,14,.96) calc(100% - var(--leiste, 34%) + .2rem)); }
.saal-kachel.spielt .sk-glanz { opacity: 0; }
.saal-kachel.kompakt .sk-spruch, .saal-kachel.kompakt .sk-stand { display: none; }
.saal-kachel.kompakt .sk-text { gap: .25rem; padding-top: .55rem; padding-bottom: .65rem; }
.saal-kachel.gross.kompakt .sk-text { padding-top: .7rem; padding-bottom: .8rem; }
.saal-kachel.kompakt .sk-text b { font-size: clamp(1.05rem, 1.9vw, 1.35rem); }
.saal-kachel.gross.kompakt .sk-text b { font-size: clamp(1.3rem, 2.6vw, 1.9rem); }
.saal-kachel.kompakt .sk-aktionen { margin-top: .1rem; }
.saal-kachel.kompakt .sk-los, .saal-kachel.kompakt .sk-mehr { white-space: nowrap; }
.sk-bild::after { content: ""; position: absolute; inset: 0; background:
  linear-gradient(180deg, rgba(12,9,14,0) 30%, color-mix(in srgb, var(--farbe) 14%, rgba(12,9,14,.7)) 62%, rgba(12,9,14,.97) 100%),
  linear-gradient(0deg, color-mix(in srgb, var(--farbe) 22%, transparent), transparent 40%); }
.sk-glanz { position: absolute; inset: 0; opacity: 0; transition: opacity .35s; mix-blend-mode: soft-light; pointer-events: none;
  background: radial-gradient(circle at var(--mx) var(--my), rgba(255,255,255,.55), rgba(255,255,255,0) 45%); }
.saal-kachel:hover .sk-glanz { opacity: 1; }
.sk-flaeche { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.sk-flaeche:focus-visible { outline: 2px solid var(--farbe); outline-offset: -4px; }
.sk-neu { position: absolute; z-index: 2; top: .75rem; left: -2.1rem; width: 8rem; transform: rotate(-35deg); text-align: center; padding: .22rem 0; font-size: .66rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase;
  background: var(--farbe); color: #120e14; box-shadow: 0 4px 12px rgba(0,0,0,.5); pointer-events: none; }
.sk-neu.neu { animation: neuGlanz 2.2s ease-in-out infinite; }
@keyframes neuGlanz { 50% { filter: brightness(1.3); box-shadow: 0 0 18px var(--farbe); } }
.sk-text { position: absolute; z-index: 2; left: 0; right: 0; bottom: 0; padding: 1rem 1rem 1.05rem; display: grid; gap: .3rem; justify-items: start; pointer-events: none; transform: translateZ(30px); }
.sk-genre { font-size: .62rem; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #120e14; background: var(--farbe); padding: .12rem .5rem; }
.sk-text b { font-family: var(--display); font-weight: 400; font-size: clamp(1.25rem, 2.4vw, 1.7rem); line-height: 1.02; color: #fff4de; text-shadow: 0 2px 12px rgba(0,0,0,.8); }
.saal-kachel.gross .sk-text b { font-size: clamp(1.7rem, 4vw, 2.7rem); }
.sk-spruch { font-size: .86rem; line-height: 1.35; color: #e6d8bf; text-shadow: 0 1px 6px rgba(0,0,0,.9); }
.saal-kachel.gross .sk-spruch { font-size: 1rem; max-width: 30rem; }
.sk-stand { font-size: .76rem; font-weight: 600; color: var(--farbe); text-shadow: 0 1px 6px rgba(0,0,0,.9); }
.sk-stand.leer { font-weight: 400; font-style: italic; color: #bfb19a; }
.sk-aktionen { display: flex; align-items: center; gap: .7rem; margin-top: .35rem; }
.sk-los { pointer-events: auto; position: relative; z-index: 3; display: inline-flex; align-items: center; padding: .45rem .95rem; background: var(--farbe); color: #120e14; font-weight: 700; font-size: .88rem; text-decoration: none;
  box-shadow: 0 6px 16px rgba(0,0,0,.45); transition: transform .15s, filter .15s; }
.sk-los:hover, .sk-los:focus-visible { transform: translateY(-2px) scale(1.04); filter: brightness(1.12); outline: none; }
.sk-mehr { font-size: .8rem; color: #e6d8bf; opacity: .85; }
@media (hover: hover) and (pointer: fine) {
  .sk-aktionen { opacity: 0; transform: translateY(8px); transition: opacity .3s, transform .3s; }
  .saal-kachel:hover .sk-aktionen, .saal-kachel:focus-within .sk-aktionen { opacity: 1; transform: none; }
}
@media (max-width: 560px) {
  .saal-kachel { min-height: 255px; }
  .saal-kachel.gross { min-height: clamp(290px, 80vw, 360px); }
  .saal-kachel.gross .sk-text { padding: .9rem .9rem .95rem; }
  .saal-kachel.gross .sk-text b { font-size: 1.6rem; }
  .saal-kachel.gross .sk-spruch { font-size: .84rem; -webkit-line-clamp: 2; }
  .sk-text { padding: .7rem .7rem .75rem; gap: .22rem; }
  .sk-text b { font-size: 1.12rem; }
  .sk-spruch { font-size: .74rem; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .sk-stand { font-size: .68rem; }
  .sk-los { padding: .38rem .7rem; font-size: .8rem; }
  .sk-mehr { display: none; }
  .sk-neu { top: .55rem; left: -2.3rem; font-size: .58rem; }
}

/* Ein Spiel */
.saal-leiste { display: flex; align-items: center; gap: .8rem 1rem; flex-wrap: wrap; margin-bottom: 1rem; padding-bottom: .8rem; border-bottom: 1px solid var(--line); }
.saal-leiste[hidden] { display: none; }
.saal-alle { flex: none; display: inline-flex; align-items: center; padding: .5rem .95rem; border: 1px solid var(--ember); color: var(--ember); text-decoration: none; font-size: .92rem; }
.saal-alle:hover, .saal-alle:focus-visible { background: var(--ember); color: var(--night); }
.saal-wahl { flex: 1 1 18rem; min-width: 0; display: flex; gap: .4rem; overflow-x: auto; scrollbar-width: thin; padding: .15rem 0; }
.saal-wahl a { flex: none; display: inline-flex; align-items: center; gap: .45rem; padding: .3rem .75rem .3rem .3rem; border: 1px solid var(--line); border-radius: 999px; color: var(--ash); text-decoration: none; font-size: .84rem; white-space: nowrap; }
.saal-wahl img { width: 1.6rem; height: 1.6rem; border-radius: 50%; object-fit: cover; object-position: top; }
.saal-wahl a:hover { color: var(--vellum); border-color: var(--ash); }
.saal-wahl a[aria-current="page"] { color: var(--ember); border-color: var(--ember); background: rgba(224,160,70,.12); }
@media (max-width: 600px) { .saal-leiste { gap: .6rem; } .saal-wahl { flex-basis: 100%; } }

#taverne .taverne { display: none; }
#taverne.saal-einzeln .taverne { display: grid; grid-template-columns: minmax(0, 1fr); }
#taverne.saal-einzeln .taverne > .tav-karte { display: none; }
#taverne.saal-einzeln .taverne > .tav-karte.saal-aktiv { display: grid; grid-column: 1 / -1; }
#taverne.saal-einzeln .part-head, #taverne.saal-einzeln .bereich-zurueck { display: none; }
/* Titel und Beschreibung stehen schon in Leiste und Vorschau – bei den großen Spielen ausblenden */
#taverne.saal-einzeln :is(#waldlauf, #diebesnacht, #echohort) > :is(.label, h3, .tav-info),
#taverne.saal-einzeln #auftritt > :is(.label, h3) { display: none; }
#taverne.saal-einzeln :is(#waldlauf, #diebesnacht, #echohort) { padding-top: clamp(.8rem, 2vw, 1.2rem); }
#taverne.saal-einzeln .hat-voll > :is(.dn-steuerung, .eh-steuerung) { padding-right: 2.8rem; }
#taverne .heldensturm-karte { display: none !important; }

/* Spielflächen in der Einzelansicht groß, aber ganz im Fenster */
#taverne.saal-einzeln { --sh: calc(100vh - 15rem); }
#taverne.saal-einzeln .wl-buehne, #taverne.saal-einzeln .wl-liste, #taverne.saal-einzeln .wl-fuss,
#taverne.saal-einzeln .eh-buehne, #taverne.saal-einzeln .eh-liste, #taverne.saal-einzeln .eh-fuss { max-width: min(100%, max(240px, calc(var(--sh) * .8))); }
#taverne.saal-einzeln .dn-buehne, #taverne.saal-einzeln .dn-liste, #taverne.saal-einzeln .dn-fuss { max-width: min(100%, max(220px, calc(var(--sh) * ${400 / 560}))); }
/* kleine Handys: Steuerungshinweis kompakter, damit die Spielfläche über die Handy-Leiste passt */
@media (max-width: 420px) { #taverne.saal-einzeln :is(.wl-steuerung, .dn-steuerung, .eh-steuerung) { font-size: .8rem; line-height: 1.35; margin-top: 0; margin-bottom: 0; } }
#taverne.saal-einzeln .wl-fuss, #taverne.saal-einzeln .eh-fuss, #taverne.saal-einzeln .dn-fuss { width: 100%; justify-self: center; }
#taverne.saal-einzeln .at-buehne, #taverne.saal-einzeln .at-liste { max-width: min(100%, 51rem); }
#taverne.saal-einzeln .tav-karte:not(.tav-voll) .at-canvas { height: clamp(300px, var(--sh), 600px); }
#taverne.saal-einzeln #barden-probe, #taverne.saal-einzeln #memory-karte { max-width: 51rem; width: 100%; justify-self: center; }
#taverne.saal-einzeln .tav-karte > .tav-info, #taverne.saal-einzeln .wl-steuerung, #taverne.saal-einzeln .dn-steuerung, #taverne.saal-einzeln .eh-steuerung { max-width: 48rem; }

/* Vorschau-Fenster */
.saal-dialog { --farbe: var(--ember); width: min(66rem, calc(100vw - 2rem)); height: min(calc(100vh - 2rem), 40rem); max-height: calc(100vh - 2rem); padding: 0; border: 1px solid var(--farbe); background: var(--hall, #16121a); color: var(--vellum); box-shadow: 0 30px 80px rgba(0,0,0,.7); overflow: hidden; }
.saal-dialog[open] { display: flex; flex-direction: column; animation: sdEin .25s ease; }
@keyframes sdEin { from { opacity: 0; transform: translateY(14px) scale(.985); } }
.saal-dialog::backdrop { background: rgba(6,5,10,.78); backdrop-filter: blur(3px); }
html.saal-dialog-offen { overflow: hidden; }
.sd-zu-form { position: absolute; top: .5rem; right: .5rem; z-index: 3; margin: 0; }
.sd-zu { width: 2.4rem; height: 2.4rem; border: 1px solid var(--line); border-radius: 50%; background: rgba(9,8,15,.7); color: var(--vellum); font-size: 1.4rem; line-height: 1; cursor: pointer; }
.sd-zu:hover { border-color: var(--ember); color: var(--ember); }
.sd-inhalt { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); flex: 1 1 auto; min-height: 0; overflow: hidden; }
.sd-bilder { position: relative; background: #08070c; }
.saal-dialog { --bh: 100%; }
.sd-bilder { min-height: 0; }
.sd-band { display: flex; height: var(--bh); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; outline: none; }
.sd-band::-webkit-scrollbar { display: none; }
.sd-band figure { flex: 0 0 100%; height: 100%; box-sizing: border-box; margin: 0; scroll-snap-align: center; display: grid; place-items: center; padding: .8rem .8rem 1.8rem; }
.sd-band img { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 10px 30px rgba(0,0,0,.6); }
.sd-pfeil { position: absolute; top: 50%; transform: translateY(-50%); width: 2.6rem; height: 2.6rem; border: 1px solid var(--line); border-radius: 50%; background: rgba(9,8,15,.7); color: var(--vellum); font-size: 1.6rem; line-height: 1; cursor: pointer; }
.sd-pfeil.links { left: .6rem; } .sd-pfeil.rechts { right: .6rem; }
.sd-pfeil:hover { border-color: var(--ember); color: var(--ember); }
.sd-punkte { position: absolute; left: 0; right: 0; bottom: .5rem; display: flex; justify-content: center; gap: .45rem; }
.sd-punkte button { width: .7rem; height: .7rem; padding: 0; border: 1px solid var(--vellum); border-radius: 50%; background: transparent; opacity: .6; cursor: pointer; }
.sd-punkte button[aria-current] { background: var(--farbe); border-color: var(--farbe); opacity: 1; }
.sd-text { display: flex; flex-direction: column; gap: .7rem; min-height: 0; overflow: hidden; padding: clamp(1rem, 2.6vw, 2rem); padding-top: clamp(1.2rem, 3vw, 2.4rem); }
.sd-kopf { display: grid; gap: .55rem; flex: none; }
.sd-genre { padding-right: 2.6rem; }
/* Reiter mit Fortschrittsbalken */
.sd-reiter { display: flex; gap: .3rem; flex: none; border-bottom: 1px solid var(--line); }
.sd-reiter button { position: relative; flex: 1 1 auto; min-width: 0; padding: .45rem .25rem .55rem; border: 0; background: none; color: var(--ash); font: inherit; font-size: .72rem; letter-spacing: .05em; text-transform: uppercase; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sd-reiter button small { font-size: .9em; opacity: .7; text-transform: none; letter-spacing: 0; }
.sd-reiter button[aria-selected="true"] { color: var(--vellum); }
.sd-reiter button i { position: absolute; left: 0; bottom: -1px; height: 2px; width: 0; background: var(--farbe); }
.sd-reiter button[aria-selected="true"] i { animation: sdLauf var(--info-dauer, 7s) linear forwards; }
.saal-dialog.info-pause .sd-reiter button i { animation-play-state: paused; }
@keyframes sdLauf { from { width: 0; } to { width: 100%; } }
/* Infobereich: Seiten liegen übereinander und blenden über */
.sd-info { position: relative; flex: 1 1 auto; min-height: 3rem; overflow: hidden; }
.sd-seite { position: absolute; inset: 0; display: grid; align-content: start; gap: .45rem; opacity: 0; transform: translateY(8px); transition: opacity .45s ease, transform .45s ease; pointer-events: none; overflow: hidden; }
.sd-seite.da { opacity: 1; transform: none; pointer-events: auto; }
.sd-seite.eng { font-size: .9em; } .sd-seite.eng p, .sd-seite.eng li { line-height: 1.38; }
.sd-seite.enger { font-size: .8em; }
.sd-seite.messen { position: absolute; inset: 0 0 auto 0; visibility: hidden; opacity: 0; }
.sd-seite p { margin: 0; color: var(--ash); line-height: 1.6; }
.sd-info .sd-steuer { border: 0; background: none; padding: 0; }
.sd-info .sd-steuer p { font-size: .92rem; }
.saal-dialog.info-pause .sd-info::after { content: "❚❚"; position: absolute; right: 0; bottom: 0; font-size: .7rem; color: var(--ash); opacity: .7; }
.sd-text p { margin: 0; color: var(--ash); line-height: 1.6; }
.sd-genre { font-size: .7rem !important; letter-spacing: .16em; text-transform: uppercase; color: var(--farbe) !important; }
.sd-spruch { font-family: var(--name); font-style: italic; font-size: 1.12rem !important; color: #f3e6cf !important; }
.sd-stand { font-size: .88rem; color: var(--farbe) !important; }
.sd-stand b { color: var(--vellum); }
.sd-band video { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 10px 30px rgba(0,0,0,.6); }
.sd-text h3 { margin: 0; display: flex; align-items: center; gap: .7rem; font-family: var(--name); font-weight: 400; font-size: clamp(1.6rem, 4vw, 2.3rem); line-height: 1.05; color: var(--vellum); padding-right: 2rem; }
.sd-held { flex: none; width: 2.8rem; height: 2.8rem; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid var(--farbe); }
.sd-punkteliste { margin: 0; padding: 0; list-style: none; display: grid; gap: .4rem; }
.sd-punkteliste li { position: relative; padding-left: 1.3rem; color: var(--vellum); font-size: .93rem; line-height: 1.45; }
.sd-punkteliste li::before { content: "✦"; position: absolute; left: 0; color: var(--ember); font-size: .8rem; top: .1rem; }
.sd-steuer { border: 1px solid var(--line); background: rgba(0,0,0,.2); padding: .65rem .8rem; display: grid; gap: .25rem; }
.sd-steuer p { font-size: .85rem; line-height: 1.45; }
.sd-steuer b { color: var(--vellum); font-weight: 600; }
.sd-steuer-titel { font-size: .68rem !important; letter-spacing: .16em; text-transform: uppercase; color: var(--ember) !important; }
.sd-aktionen { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; margin-top: .2rem; flex: none; }
.sd-los { display: inline-flex; align-items: center; gap: .4rem; padding: .75rem 1.6rem; border: 1px solid var(--farbe); background: var(--farbe); color: #120e14; font: inherit; font-size: 1.05rem; font-weight: 700; text-decoration: none; cursor: pointer; }
.sd-los:hover, .sd-los:focus-visible { filter: brightness(1.12); outline: none; box-shadow: 0 0 26px color-mix(in srgb, var(--farbe) 50%, transparent); }
.sd-leise { border: 0; background: none; color: var(--ash); font: inherit; font-size: .9rem; text-decoration: underline; cursor: pointer; padding: .5rem; }
.sd-leise:hover { color: var(--vellum); }
/* W19 Slots: nachrangiger Download-Knopf (Zerstörer) */
.sd-dl { margin: .5rem 0 0; font-size: .82rem; color: var(--ash); flex: none; }
.sd-dl-knopf { display: inline-block; padding: .35rem .9rem; border: 1px solid color-mix(in srgb, var(--farbe) 55%, transparent); color: var(--vellum); text-decoration: none; font-weight: 700; }
.sd-dl-knopf:hover, .sd-dl-knopf:focus-visible { border-color: var(--farbe); outline: none; box-shadow: 0 0 14px color-mix(in srgb, var(--farbe) 35%, transparent); }
.sd-dl small a { color: var(--ash); }

/* Handy: Fenster über den ganzen Bildschirm, Bilder oben zum Wischen, Spielen-Knopf immer sichtbar */
@media (max-width: 760px) {
  .saal-dialog { width: 100vw; max-width: 100vw; height: 100%; max-height: 100%; margin: 0; border: 0; }
  .sd-inhalt { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .sd-band { height: clamp(140px, 31vh, 360px); }
  .sd-band figure { padding: .5rem .5rem 1.5rem; }
  .sd-pfeil { display: none; }
  .sd-text { padding: .9rem 1rem 0; gap: .55rem; }
  .sd-text h3 { font-size: clamp(1.4rem, 6.5vw, 1.9rem); }
  .sd-held { width: 2.3rem; height: 2.3rem; }
  .sd-spruch { font-size: 1rem !important; line-height: 1.4 !important; }
  .sd-aktionen { margin: 0 -1rem; padding: .7rem 1rem calc(.7rem + env(safe-area-inset-bottom, 0px)); background: var(--hall, #16121a); border-top: 1px solid var(--line); }
  .sd-los { flex: 1; justify-content: center; }
}
/* niedrige Fenster (Handy quer, kleine Laptops): kompakter */
@media (max-height: 560px) {
  .saal-dialog { height: calc(100vh - 1rem); max-height: calc(100vh - 1rem); }
  .sd-spruch { display: none; }
  .sd-text { padding-top: 1rem; gap: .45rem; }
  .sd-text h3 { font-size: 1.4rem; }
  .sd-held { width: 2rem; height: 2rem; }
  .sd-los { padding: .5rem 1.2rem; }
}
@media (max-height: 560px) and (max-width: 760px) {
  .sd-inhalt { grid-template-columns: minmax(0, .9fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
  .sd-band { height: 100%; }
}
@media (prefers-reduced-motion: reduce) { .saal-kachel, .saal-dialog[open], .sk-kopf-bild, .sk-kopf-licht, .sk-kopf-titel, .sk-heute, .sk-heute-los, .sk-neu.neu { animation: none !important; } .sk-funken { display: none; } .saal-kachel, .saal-kachel img { transition: none; } }
/* Handheld / Handy quer (flache Querformate, z. B. Anbernic RG353V ~427×320): Kopf und „Heute“ kompakt, damit die Spielkacheln gleich darunter sichtbar sind */
@media (max-height: 500px) and (orientation: landscape) {
  #taverne section.part, section.part#taverne { padding-block: .8rem 1.5rem; }
  #taverne .bereich-zurueck { margin-bottom: .5rem; }
  .saal-kopf { grid-template-columns: minmax(0, 1fr); min-height: 0; padding: .7rem; gap: .7rem; margin-bottom: .8rem; align-items: center; }
  .sk-kopf-text { gap: .35rem; }
  .sk-kopf-label { font-size: .62rem; letter-spacing: .18em; }
  .sk-kopf-titel { font-size: clamp(1.6rem, 6.5vh, 2.3rem); }
  .sk-kopf-satz { display: none; }
  .sk-kopf-chips { gap: .3rem; margin: 0; }
  .sk-kopf-chips span, .sk-ton { padding: .15rem .5rem; font-size: .7rem; }
  .sk-heute { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: .3rem .55rem; padding: .5rem; transform: none; animation: none; align-items: center; }
  .sk-heute-label { grid-column: 1 / -1; font-size: .6rem; letter-spacing: .16em; }
  .sk-heute-bild { grid-row: span 2; aspect-ratio: 4 / 3; }
  .sk-heute-held { width: 1.8rem; height: 1.8rem; left: .3rem; bottom: .3rem; }
  .sk-heute-text b { font-size: 1.05rem; }
  .sk-heute-text i { font-size: .74rem; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .sk-heute-text .sk-stand { font-size: .68rem; }
  .sk-heute-knoepfe { gap: .2rem .4rem; }
  .sk-heute-los { padding: .4rem .7rem; font-size: .78rem; white-space: nowrap; }
  .sk-heute-text i { -webkit-line-clamp: 2; }
  .sk-heute-mehr { font-size: .74rem; padding: .25rem; white-space: nowrap; }
  .saal { gap: .6rem; }
  .saal-kachel, .saal-kachel.gross { min-height: clamp(150px, calc(100vh - 110px), 230px); }
  .sk-text, .saal-kachel.gross .sk-text { padding: .55rem .6rem .6rem; gap: .18rem; }
  .sk-text b, .saal-kachel.gross .sk-text b { font-size: 1.08rem; }
  .sk-spruch, .saal-kachel.gross .sk-spruch { font-size: .72rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .sk-stand { font-size: .66rem; }
  .sk-los { padding: .32rem .65rem; font-size: .78rem; }
  .sk-mehr { display: none; }
  /* Einzelansicht: Leiste einzeilig, Spiel gleich im Bild */
  .saal-leiste { flex-wrap: nowrap; gap: .5rem; margin-bottom: .5rem; padding-bottom: .4rem; }
  .saal-alle { padding: .3rem .6rem; font-size: .8rem; }
  .saal-wahl { flex: 1 1 auto; }
  .saal-wahl a { font-size: .74rem; padding: .15rem .55rem .15rem .15rem; }
  .saal-wahl img { width: 1.2rem; height: 1.2rem; }
  #taverne.saal-einzeln { --sh: calc(100vh - 7rem); }
  /* Vorschau-Fenster: Spielen-Knopf immer im Bild */
  .saal-dialog { height: calc(100vh - .5rem) !important; max-height: calc(100vh - .5rem) !important; }
  .sd-text { padding: .55rem .8rem 0 !important; gap: .3rem !important; }
  .sd-genre { font-size: .58rem !important; }
  .sd-text h3 { font-size: 1.15rem !important; gap: .4rem; }
  .sd-held { width: 1.6rem !important; height: 1.6rem !important; }
  .sd-reiter button { font-size: .62rem; padding: .25rem .2rem .35rem; }
  .sd-seite { font-size: .8em; }
  .sd-seite p { line-height: 1.4; }
  .sd-aktionen { padding: .35rem .8rem calc(.35rem + env(safe-area-inset-bottom, 0px)) !important; margin: 0 -.8rem !important; flex-wrap: nowrap; }
  .sd-los { padding: .4rem 1rem !important; font-size: .9rem; }
  .sd-leise { font-size: .78rem; padding: .3rem; }
  .sd-zu { width: 2rem; height: 2rem; font-size: 1.2rem; }
}
`;
  document.head.appendChild(css);

  /* Für Startseite und Heldenbögen (wegweiser.js): dieselben Daten wie in der Taverne */
  window.ImresSpielesaal = { SPIELE, nachKey, vorhanden, fortschritt, heutigesSpiel, quellen, losHref, gesehen, texte: () => t(), mehr: () => m() };

  /* ---------- Start ---------- */
  kachelnBauen(); kopfBauen();
  ausAdresse();
  /* Direkt per Adresse geöffnetes Spiel: der Browser springt nach dem Laden noch zum Anker (Karte unter der Navigation) – wieder nach oben */
  if (aktiv) { const hoch = () => { if (aktiv && window.scrollY > 0) obenHin(); }; if (document.readyState === "complete") setTimeout(hoch, 60); else window.addEventListener("load", () => setTimeout(hoch, 60), { once: true }); }
  /* Kopf-Clip nur abspielen, wenn er zu sehen ist */
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { const v = kopf.querySelector("video"); if (!v) return; if (es[0].isIntersecting && !kopf.hidden) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } else v.pause(); }, { threshold: .2 }).observe(kopf);
  if (aktiv) obenHin();
  /* Memory erscheint erst, wenn das Bestiarium geladen ist – Kacheln dann neu bauen */
  setTimeout(() => { if (!aktiv) { kachelnBauen(); kopfBauen(); } else leisteBauen((nachKarte(aktiv) || {}).key); }, 1500);
  let letzteSprache = sprache();
  new MutationObserver(() => {
    if (sprache() === letzteSprache) return; letzteSprache = sprache();
    kachelnBauen(); kopfBauen(); if (aktiv) leisteBauen((nachKarte(aktiv) || {}).key); if (offenKey) vorschau(offenKey);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
