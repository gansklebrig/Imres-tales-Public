/* Glut und Asche · W102 Lexikon: Die Welt erklärt sich selbst (lexikon102.js)
   Befund (Erstspieler-Durchgang, leerer Spielstand, 1280×800 Tastatur und 412×860 Touch; Bilder unter test/w102/vorher):
   - Lager: Am Waffenständer steht nur „[E] aufheben · Hand 1 · Hand 2“ – warum dort Waffen liegen und wohin man danach
     soll (Tor rechts), sagt niemand. Was das Lager überhaupt ist, auch nicht.
   - Torhof: Das Ziel des Laufs („Finde einen Ausgang“) kommt einmal als Pop-up (klar89) – nach 4 s ist es weg, danach steht
     es nirgends. Warum Waffen am Boden liegen, steht nur in einem einmaligen Pop-up.
   - Seelensplitter, Gold, Schreine, Händler, Truhen, Fallen, Gefahrenzeichen (Stern, „!“, Bodenklammern aus gefahr88), Tod
     und Koop werden höchstens einmal kurz erwähnt; nachlesen kann man es nirgends.
   Abhilfe – weiterhin in der Welt, dazu ein Nachschlagewerk:
   1) Schilder in der Welt (über schilder.js, W102-Haken Z.schilder.zusatz – Stil, Licht, Lupe am Handy wie alle Schilder):
      Lager: das Waffenständer-Schild heißt „Waffen der Gefallenen“, die Aufheben-Zeile lautet „[E] nimm, was du tragen
      kannst“ (gleiche Höhe wie vorher – darüber hängen Laternen, am Handy braucht die Schild-Lupe den Platz über den
      Meldungen; für einen eigenen Aushang ist das Lager zu eng: alle Plätze zwischen Steg, Gedenkstein, Ständer und Tor belegt). Torhof: Tafel „Tiefer hinein →“ nahe dem Start (Zahl und
      Richtung der Ausgänge) und „Waffen der Gefallenen – sie brauchen sie nicht mehr“ an der ersten liegenden Waffe.
      Ab dem 4. Lauf: Waffenständer-Schild wieder wie früher, Torhof-Tafeln dezent.
   2) Lexikon „Was ist das?“ im Pausemenü: 13 Einträge (Ziel, Lager, Waffen, Gefahrenzeichen, Fallen, Seelensplitter, Gold,
      Truhen, Schriftrollen, Schreine, Händler, Tod, Koop) mit gezeichnetem Bild und 1–2 Sätzen in Barradins Ton, dazu eine
      Zeile „so geht's“ mit Tasten fürs aktuelle Gerät. Einträge schalten sich bei der ersten Begegnung frei (Neu-Marke, auch
      am Pause-Knopf); alte Spielstände bekommen alles frei, was sie nachweislich schon gesehen haben (Läufe, Tode, Splitter,
      Gold, Fallenbuch, Erste-Male aus klar89/einstieg64) – der Spielstand wird nur erweitert (Z.meta.lex102 = { f, g, z, v }).
      Bedienung: Tastatur/Controller über die Menü-Navigation (Pfeile/Steuerkreuz, A/Enter, B/Esc), Touch antippen. Beim
      Wechsel des Eintrags wird nur die rechte Seite neu gesetzt (kein Neuaufbau des Fensters); „Zurück“ führt ins Pausemenü.
   3) Zielzeile unter den Vorräten oben links (außerhalb des Flusses: Meldungen und Lupe rücken nicht nach unten; Handy
      hochkant rechts unter Karte und Tonknöpfen, weil links dort die Meldungen beim Betreten eines Gebiets stehen): „◎ Finde einen Ausgang (3) · Der Torhof“, im Lager „Nimm Waffen vom Ständer“
      bzw. „Durchs Tor rechts in die Feste“, im Durchgang „Rast – dann weiter“, nach dem Boss „Der Weg ist frei“; im
      Bosskampf aus (dort steht die Bossleiste). Einstellung Komfort → „Zielzeile“: automatisch (bis drei Gebiete geschafft
      sind bzw. ab dem 3. Lauf aus) / immer / aus. Neue Lexikon-Einträge zeigen sich dort kurz als „📖 Neu: …“.
   Einstellungen (Komfort): „Die Welt erklärt sich“ (Z.settings.lex102: Zusatzschilder, Neu-Hinweis) · „Zielzeile“
   (Z.settings.lex102ziel). Lage: Zielzeile ist in ebenen99.js eingeordnet (tritt hinter alles andere zurück).
   Keine Spielwerte. Farben: Glut, Gold, Asche, Violett, Grün – kein Blau.
   Prüfhilfe: Z.lexikon102.{stand(), frei(id), oeffnen(id), eintraege(), ziel(), schilder()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.lexikon102) return;
  const L = v => Z.L(v), T = Z.TILE || 16;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  if (Z.settings) {
    if (typeof Z.settings.lex102 !== "boolean") Z.settings.lex102 = true;
    if (["auto", "immer", "aus"].indexOf(Z.settings.lex102ziel) < 0) Z.settings.lex102ziel = "auto";
  }
  const weltAn = () => !Z.settings || Z.settings.lex102 !== false;
  const runs = () => (Z.meta && +Z.meta.runs) || 0;
  const online = () => { const S = Z.online && Z.online.S; return !!(S && (S.playing || S.role)); };

  /* ---------- Tasten fürs aktuelle Gerät (wie klar89) ---------- */
  function geraet() {
    const inp = Z.input; if (!inp) return "keys";
    if (inp.device === "pad") return "pad";
    if (inp.device === "touch" || (Z.ui && Z.ui.touchOn)) return "touch";
    return "keys";
  }
  const TOUCHNAME = { a1: ["Waffe 1", "Weapon 1"], a2: ["Waffe 2", "Weapon 2"], jump: ["Sprung", "Jump"], roll: ["Rolle", "Roll"], potion: ["Trank", "Potion"], use: ["✋", "✋"], map: ["▦", "▦"], s1: ["F1", "F1"], s2: ["F2", "F2"] };
  function taste(a) {
    const g = geraet();
    let n = a;
    try { if (g === "touch") n = L(TOUCHNAME[a] || [a, a]); else { const x = Z.input.label(a); n = x && x !== "–" ? x : a; } } catch (_) {}
    return '<span class="lx-k ' + g + '">' + esc(n) + "</span>";
  }

  /* =====================================================================
     EINTRÄGE (Barradins Ton) – w: „so geht's“ als Liste aus Tasten und Text
     ===================================================================== */
  const B = (de, en) => [de, en];
  const E = [
    { id: "ziel", n: B("Ziel des Laufs", "Goal of a run"),
      t: B("Jedes Gebiet der Feste hat mindestens einen Ausgang – eine Tür, ein Tor, einen Schacht. Finde einen und geh tiefer; ganz unten wartet die Spinne.",
        "Every area of the keep has at least one exit – a door, a gate, a shaft. Find one and go deeper; at the very bottom the Spider waits."),
      w: [["map", B("Karte", "map")], ["use", B("Tür öffnen", "open door")]] },
    { id: "lager", n: B("Das Lager", "The camp"),
      t: B("Unser Feuer vor der Feste. Hier wachst du nach jedem Lauf auf, hier bleiben alle, die du heimgebracht hast – und am Ständer liegen Waffen für den nächsten Versuch.",
        "Our fire before the keep. You wake up here after every run, everyone you brought home stays – and the rack holds weapons for the next attempt."),
      w: [[null, B("Durchs Tor rechts beginnt ein neuer Lauf.", "The gate on the right starts a new run.")]] },
    { id: "waffen", n: B("Waffen – warum liegen die da?", "Weapons – why are they lying there?"), kurz: B("Waffen", "Weapons"),
      t: B("Die Feste ist voller Waffen von Narren, die vor dir hier waren. Sie brauchen sie nicht mehr. Zwei Hände, zwei Waffen – findest du Besseres, tauschst du einfach.",
        "The keep is full of weapons left by fools who came before you. They won't need them. Two hands, two weapons – find something better and just swap."),
      w: [["use", B("aufheben", "pick up")], ["a1", B("Hand 1", "hand 1")], ["a2", B("Hand 2", "hand 2")]] },
    { id: "gefahr", n: B("Gefahrenzeichen", "Danger signs"),
      t: B("Ein Stern an der Waffe heißt: Er holt aus – wird er weiß, kommt der Schlag. Ein „!“ kündigt einen besonderen Angriff an, rote Klammern am Boden zeigen, wo gleich etwas einschlägt.",
        "A star on a weapon means: it's winding up – when it turns white, the blow lands. A “!” announces a special attack, red brackets on the ground mark where something is about to hit."),
      w: [["roll", B("durchrollen – kurz unverwundbar", "roll through – briefly invulnerable")]] },
    { id: "falle", n: B("Fallen", "Traps"),
      t: B("Die Feste beißt zurück: Stacheln, Pendel, Sägen. Sie klicken, glühen oder zittern, bevor sie zuschnappen – kurz warten, dann vorbei.",
        "The keep bites back: spikes, pendulums, saws. They click, glow or tremble before they snap – wait a beat, then pass."),
      w: [["roll", B("Rolle", "roll")]] },
    { id: "splitter", n: B("Seelensplitter ◆", "Soul shards ◆"),
      t: B("Was von Besiegten bleibt, glimmt violett. Am nächsten Durchgang trägt Nundros Rabe die Splitter ins Lager – dort schärft Nundro damit deine Waffen, für immer.",
        "What's left of the fallen glows violet. At the next passage Nundro's raven carries the shards to camp – there Nundro sharpens your weapons with them, for good."),
      w: [[null, B("Stirbst du vorher, sind sie weg.", "Die before that and they're gone.")]] },
    { id: "gold", n: B("Gold ●", "Gold ●"),
      t: B("Glänzt, klimpert – gilt aber nur in diesem Lauf. Gib es bei Händlern aus, bevor die Feste es dir wieder abnimmt.",
        "Shines and jingles – but it only lasts this run. Spend it at merchants before the keep takes it back."),
      w: [[null, B("Kill-Ketten vervielfachen das Gold.", "Kill chains multiply the gold.")]] },
    { id: "truhe", n: B("Truhen", "Chests"),
      t: B("Gold, manchmal eine Waffe. Aufmachen kostet nichts. Manche sind verflucht – mehr drin, aber mit Haken.",
        "Gold, sometimes a weapon. Opening one costs nothing. Some are cursed – more inside, but with a catch."),
      w: [["use", B("öffnen", "open")]] },
    { id: "schrift", n: B("Schriftrollen", "Scrolls"),
      t: B("Schriftrollen der Macht machen dich für den Rest des Laufs stärker. Lies sie gleich – ins nächste Leben nimmst du sie nicht mit.",
        "Scrolls of power make you stronger for the rest of the run. Read them right away – you can't take them into the next life."),
      w: [["use", B("lesen", "read")]] },
    { id: "schrein", n: B("Schreine", "Shrines"),
      t: B("Ein Schrein schenkt dir einen Segen für diesen Lauf – oder Heilung an der Quelle. Nimm, was er gibt; der Segen endet mit dem Lauf.",
        "A shrine grants you a blessing for this run – or healing at the spring. Take what it gives; the blessing ends with the run."),
      w: [["use", B("benutzen", "use")]] },
    { id: "haendler", n: B("Händler", "Merchants"),
      t: B("In den Durchgängen zwischen den Gebieten und in mancher Ecke sitzt jemand, der verkauft: Waffen, Fähigkeiten, Heilung – für Gold aus diesem Lauf.",
        "In the passages between areas and in the odd corner someone sits and sells: weapons, skills, healing – for gold from this run."),
      w: [["use", B("handeln", "trade")]] },
    { id: "tod", n: B("Tod", "Death"),
      t: B("Gehört dazu. Du wachst im Lager auf; Gold, Waffen und Schriftrollen des Laufs sind weg. Abgelieferte Seelensplitter, dein Fundbuch und alle, die du heimgebracht hast, bleiben.",
        "Part of it. You wake up at camp; the run's gold, weapons and scrolls are gone. Delivered soul shards, your ledger and everyone you brought home stay."),
      w: [[null, B("Jeder Lauf beginnt neu – und du kommst jedes Mal weiter.", "Every run starts anew – and every time you get further.")]] },
    { id: "koop", n: B("Koop", "Co-op"),
      t: B("Zu zweit geht's besser: Ein zweiter Controller oder die zweite Tastaturhälfte holt Friedrich oder Echo dazu – am selben Gerät oder online.",
        "Better together: a second controller or the other half of the keyboard brings in Friedrich or Echo – on the same device or online."),
      w: [[null, B("Pausemenü → „Koop: Spieler 2 …“", "Pause menu → “Co-op: player 2 …”")]] }
  ];
  const EID = {}; E.forEach(e => { EID[e.id] = e; });

  /* =====================================================================
     BILDER (einmal gemalt, als Bildadresse zwischengespeichert)
     ===================================================================== */
  const GOLD = "#e8b860", GLUT = "#ff9a3a", ROT = "#c8402a", ASCHE = "#3a2a22", DUNKEL = "#1a100c", HELL = "#f4e6c8", VIOL = "#b070e8";
  function kreis(c, x, y, r, f) { c.beginPath(); c.arc(x, y, r, 0, 6.283); if (f) { c.fillStyle = f; c.fill(); } }
  function schein(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
  function flamme(c, x, y, s) {
    c.fillStyle = GLUT; c.beginPath(); c.moveTo(x, y - 14 * s); c.quadraticCurveTo(x + 8 * s, y - 4 * s, x + 5 * s, y + 2 * s); c.quadraticCurveTo(x, y + 5 * s, x - 5 * s, y + 2 * s); c.quadraticCurveTo(x - 8 * s, y - 4 * s, x, y - 14 * s); c.fill();
    c.fillStyle = "#ffe2a0"; c.beginPath(); c.moveTo(x, y - 7 * s); c.quadraticCurveTo(x + 4 * s, y - 1 * s, x + 2 * s, y + 2 * s); c.quadraticCurveTo(x, y + 3 * s, x - 2 * s, y + 2 * s); c.quadraticCurveTo(x - 4 * s, y - 1 * s, x, y - 7 * s); c.fill();
  }
  function schwert(c, x, y, rot, len, col) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = col || "#d8d0c0"; c.beginPath(); c.moveTo(0, -len); c.lineTo(3, -len + 5); c.lineTo(3, 0); c.lineTo(-3, 0); c.lineTo(-3, -len + 5); c.closePath(); c.fill();
    c.strokeStyle = DUNKEL; c.lineWidth = 1; c.stroke();
    c.fillStyle = GOLD; c.fillRect(-8, 0, 16, 3); c.fillStyle = "#6a4428"; c.fillRect(-2, 3, 4, 9); kreis(c, 0, 13, 2.6, GOLD);
    c.restore();
  }
  const MAL = {
    ziel: c => {
      c.fillStyle = "#4a3a30"; c.fillRect(10, 14, 44, 44); c.fillStyle = "#2a1c16"; for (let i = 0; i < 4; i++) c.fillRect(10, 22 + i * 10, 44, 1.5);
      schein(c, 32, 40, 22, "rgba(255,190,100,.55)");
      c.fillStyle = "#1a0e08"; c.beginPath(); c.moveTo(20, 58); c.lineTo(20, 34); c.arc(32, 34, 12, Math.PI, 0); c.lineTo(44, 58); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,200,120,.75)"; c.beginPath(); c.moveTo(23, 58); c.lineTo(23, 35); c.arc(32, 35, 9, Math.PI, 0); c.lineTo(41, 58); c.closePath(); c.fill();
      c.fillStyle = GOLD; c.beginPath(); c.moveTo(26, 6); c.lineTo(38, 6); c.lineTo(38, 2); c.lineTo(47, 9); c.lineTo(38, 16); c.lineTo(38, 12); c.lineTo(26, 12); c.closePath(); c.fill(); c.strokeStyle = DUNKEL; c.lineWidth = 1; c.stroke();
    },
    lager: c => {
      c.fillStyle = "#6a4a2a"; c.beginPath(); c.moveTo(4, 50); c.lineTo(20, 20); c.lineTo(36, 50); c.closePath(); c.fill(); c.fillStyle = "#3a2414"; c.beginPath(); c.moveTo(16, 50); c.lineTo(20, 34); c.lineTo(24, 50); c.closePath(); c.fill();
      schein(c, 46, 48, 18, "rgba(255,150,60,.6)");
      c.fillStyle = "#5a3a22"; c.save(); c.translate(46, 54); c.rotate(0.35); c.fillRect(-11, -2.5, 22, 5); c.rotate(-0.7); c.fillRect(-11, -2.5, 22, 5); c.restore();
      flamme(c, 46, 50, 1.15);
      c.fillStyle = "#2a3a1a"; c.fillRect(0, 56, 64, 8);
    },
    waffen: c => {
      schein(c, 32, 34, 26, "rgba(255,200,120,.35)");
      schwert(c, 32, 36, -0.6, 30); schwert(c, 32, 36, 0.6, 30, "#c8b8a0");
      c.strokeStyle = "rgba(255,206,120,.85)"; c.lineWidth = 1.6; c.beginPath(); c.ellipse(32, 58, 18, 4, 0, 0, 6.283); c.stroke();
    },
    gefahr: c => {
      c.fillStyle = ASCHE; c.fillRect(6, 52, 52, 6);
      c.strokeStyle = DUNKEL; c.lineWidth = 4; c.beginPath(); c.moveTo(10, 46); c.lineTo(10, 52); c.lineTo(18, 52); c.moveTo(54, 46); c.lineTo(54, 52); c.lineTo(46, 52); c.stroke();
      c.strokeStyle = ROT; c.lineWidth = 2; c.stroke();
      c.save(); c.translate(26, 24);
      c.fillStyle = "#fff4e0"; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 15, a = i * Math.PI / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.strokeStyle = GLUT; c.lineWidth = 1.5; c.stroke(); c.restore();
      c.fillStyle = ROT; c.font = "900 26px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.strokeStyle = DUNKEL; c.lineWidth = 3; c.strokeText("!", 50, 22); c.fillText("!", 50, 22);
    },
    falle: c => {
      c.fillStyle = ASCHE; c.fillRect(4, 50, 56, 10);
      for (let i = 0; i < 5; i++) { const x = 9 + i * 11.5; c.fillStyle = "#c8c0b0"; c.beginPath(); c.moveTo(x - 5, 50); c.lineTo(x, 28); c.lineTo(x + 5, 50); c.closePath(); c.fill(); c.strokeStyle = DUNKEL; c.lineWidth = 1; c.stroke(); c.fillStyle = ROT; c.beginPath(); c.moveTo(x - 1.5, 34); c.lineTo(x, 28); c.lineTo(x + 1.5, 34); c.closePath(); c.fill(); }
      c.strokeStyle = "#8a7060"; c.lineWidth = 2; c.beginPath(); c.moveTo(32, 2); c.lineTo(44, 18); c.stroke(); kreis(c, 46, 20, 6, "#9a9088"); c.strokeStyle = ROT; c.lineWidth = 1.2; c.beginPath(); c.arc(46, 20, 6, 0, 6.283); c.stroke();
    },
    splitter: c => {
      schein(c, 32, 32, 28, "rgba(176,112,232,.55)");
      c.fillStyle = VIOL; c.beginPath(); c.moveTo(32, 8); c.lineTo(48, 32); c.lineTo(32, 56); c.lineTo(16, 32); c.closePath(); c.fill(); c.strokeStyle = "#3a1a4a"; c.lineWidth = 2; c.stroke();
      c.fillStyle = "#e8c8ff"; c.beginPath(); c.moveTo(32, 12); c.lineTo(40, 30); c.lineTo(32, 30); c.closePath(); c.fill();
      c.fillStyle = "#7a3aa8"; c.beginPath(); c.moveTo(32, 52); c.lineTo(44, 34); c.lineTo(32, 34); c.closePath(); c.fill();
    },
    gold: c => {
      schein(c, 32, 40, 24, "rgba(255,200,90,.35)");
      for (let i = 0; i < 4; i++) { const y = 54 - i * 7; c.fillStyle = "#8a6420"; c.beginPath(); c.ellipse(26, y + 2, 13, 5, 0, 0, 6.283); c.fill(); c.fillStyle = i === 3 ? "#ffd870" : "#e8b040"; c.beginPath(); c.ellipse(26, y, 13, 5, 0, 0, 6.283); c.fill(); }
      c.fillStyle = "#8a6420"; c.beginPath(); c.ellipse(46, 50, 10, 10, 0, 0, 6.283); c.fill(); c.fillStyle = "#f0c050"; c.beginPath(); c.ellipse(45, 49, 9, 9, 0, 0, 6.283); c.fill();
      c.fillStyle = "#8a6420"; c.font = "800 11px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("●", 45, 49.5);
    },
    truhe: c => {
      schein(c, 32, 30, 22, "rgba(255,190,100,.4)");
      c.fillStyle = "#6a4020"; c.fillRect(10, 30, 44, 26); c.fillStyle = "#8a5a2a"; c.beginPath(); c.moveTo(10, 30); c.quadraticCurveTo(32, 12, 54, 30); c.closePath(); c.fill();
      c.fillStyle = GOLD; c.fillRect(10, 29, 44, 3); c.fillRect(14, 30, 3, 26); c.fillRect(47, 30, 3, 26); c.fillRect(28, 32, 8, 10); c.fillStyle = DUNKEL; c.fillRect(31, 36, 2, 4);
      c.strokeStyle = DUNKEL; c.lineWidth = 1.2; c.strokeRect(10, 30, 44, 26);
    },
    schrift: c => {
      c.fillStyle = "#e8d8b0"; c.fillRect(14, 14, 36, 36); c.fillStyle = "#c8b080"; kreis(c, 14, 32, 0); c.fillRect(10, 12, 8, 40); c.fillRect(46, 12, 8, 40);
      c.fillStyle = "#a88a58"; c.fillRect(10, 12, 8, 3); c.fillRect(46, 49, 8, 3);
      c.strokeStyle = "#6a4a2a"; c.lineWidth = 1.4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(21, 22 + i * 7); c.lineTo(43 - (i % 2) * 6, 22 + i * 7); c.stroke(); }
      kreis(c, 32, 50, 5, ROT); c.fillStyle = "#ffb070"; c.fillRect(31, 48, 2, 4);
    },
    schrein: c => {
      schein(c, 32, 22, 24, "rgba(255,210,130,.55)");
      c.fillStyle = "#5a4a40"; c.fillRect(14, 36, 36, 8); c.fillRect(20, 44, 24, 14); c.fillStyle = "#3a2e28"; c.fillRect(12, 56, 40, 4);
      c.fillStyle = "#7a6a5a"; c.fillRect(14, 36, 36, 2);
      flamme(c, 32, 32, 1.1);
      c.fillStyle = GOLD; c.beginPath(); c.moveTo(32, 46); c.lineTo(36, 51); c.lineTo(32, 56); c.lineTo(28, 51); c.closePath(); c.fill();
    },
    haendler: c => {
      c.fillStyle = "#6a3a2a"; c.beginPath(); c.moveTo(14, 26); c.quadraticCurveTo(8, 58, 32, 58); c.quadraticCurveTo(56, 58, 50, 26); c.closePath(); c.fill(); c.strokeStyle = DUNKEL; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = "#8a4a32"; c.beginPath(); c.moveTo(20, 26); c.lineTo(26, 14); c.lineTo(38, 14); c.lineTo(44, 26); c.closePath(); c.fill(); c.fillStyle = GOLD; c.fillRect(18, 24, 28, 4);
      kreis(c, 32, 42, 8, "#e8b040"); c.fillStyle = "#8a6420"; c.font = "800 11px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("●", 32, 42.5);
    },
    tod: c => {
      schein(c, 32, 30, 24, "rgba(255,140,80,.25)");
      c.fillStyle = "#e8dcc4"; c.beginPath(); c.arc(32, 28, 17, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(44, 46); c.lineTo(20, 46); c.closePath(); c.fill(); c.strokeStyle = DUNKEL; c.lineWidth = 1.4; c.stroke();
      kreis(c, 25, 30, 5, DUNKEL); kreis(c, 39, 30, 5, DUNKEL); c.fillStyle = GLUT; kreis(c, 25, 31, 1.6, GLUT); kreis(c, 39, 31, 1.6, GLUT);
      c.fillStyle = DUNKEL; c.beginPath(); c.moveTo(32, 36); c.lineTo(35, 41); c.lineTo(29, 41); c.closePath(); c.fill();
      for (let i = 0; i < 4; i++) c.fillRect(24 + i * 5, 46, 2, 5);
      c.fillStyle = "rgba(120,110,100,.8)"; for (let i = 0; i < 6; i++) c.fillRect(10 + i * 9, 56 + (i % 2) * 2, 5, 2);
    },
    koop: c => {
      const fig = (x, col, kopf) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - 9, 58); c.lineTo(x - 7, 34); c.lineTo(x + 7, 34); c.lineTo(x + 9, 58); c.closePath(); c.fill(); kreis(c, x, 26, 7, kopf); c.strokeStyle = DUNKEL; c.lineWidth = 1.2; c.beginPath(); c.arc(x, 26, 7, 0, 6.283); c.stroke(); };
      schein(c, 32, 40, 28, "rgba(255,190,110,.3)");
      fig(21, "#a8282a", "#e0b090"); fig(43, "#3a6a2a", "#d8a880");
      c.strokeStyle = GOLD; c.lineWidth = 2.4; c.beginPath(); c.moveTo(27, 42); c.lineTo(37, 42); c.stroke();
    }
  };
  const BILD = {};
  function bild(id) {
    if (BILD[id]) return BILD[id];
    let url = "";
    try {
      const cv = document.createElement("canvas"); cv.width = cv.height = 128;
      const c = cv.getContext("2d"); c.scale(2, 2); c.lineJoin = "round"; c.lineCap = "round";
      (MAL[id] || MAL.ziel)(c);
      url = cv.toDataURL("image/png");
    } catch (e) { console.error("lexikon102", e); }
    BILD[id] = url; return url;
  }

  /* =====================================================================
     SPIELSTAND (nur erweitern): Z.meta.lex102 = { f: {id:1} frei, g: {id:1} gelesen, z: geschaffte Gebiete, v }
     ===================================================================== */
  function ST() {
    const m = Z.meta || (Z.meta = {});
    let s = m.lex102;
    if (!s || typeof s !== "object" || Array.isArray(s)) { s = m.lex102 = { f: {}, g: {}, z: 0, v: 1 }; migrieren(m, s); }
    if (!s.f || typeof s.f !== "object") s.f = {};
    if (!s.g || typeof s.g !== "object") s.g = {};
    if (typeof s.z !== "number") s.z = 0;
    return s;
  }
  /* alter Spielstand: alles frei, was er nachweislich schon gesehen hat (gilt als gelesen – keine Flut von Neu-Marken) */
  function migrieren(m, s) {
    const auf = id => { s.f[id] = 1; s.g[id] = 1; };
    const r = +m.runs || 0, d = +m.deaths || 0;
    if (r > 0 || d > 0) { auf("ziel"); auf("lager"); auf("waffen"); auf("gefahr"); }
    if (d > 0 || r > 0) auf("tod");
    if ((+m.shards || 0) > 0) auf("splitter");
    if ((+m.totalGold || 0) > 0) auf("gold");
    if (m.fallenSeen && typeof m.fallenSeen === "object" && Object.keys(m.fallenSeen).length) auf("falle");
    const k = m.k89 && m.k89.d, e = m.e64 && m.e64.d;
    const K89 = { ziel: "ziel", waffe: "waffen", fern: "gefahr", falle: "falle", truhe: "truhe", schrein: "schrein", haendler: "haendler", schrift: "schrift", tod: "tod" };
    /* erfahrene Spielstände haben in k89 alles abgehakt, ohne es je gesehen zu haben – dann nur, was Läufe sicher zeigen */
    if (k && typeof k === "object" && r < 4) for (const id in K89) if (k[id]) auf(K89[id]);
    if (e && typeof e === "object") { if (e.splitter) auf("splitter"); if (e.gold) auf("gold"); if (e.truhe) auf("truhe"); if (e.schrift) auf("schrift"); if (e.aufheben || e.staender) auf("waffen"); if (e.tod) auf("tod"); }
    if (r >= 4) { auf("splitter"); auf("gold"); auf("truhe"); auf("falle"); auf("haendler"); auf("schrein"); }
    s.z = r >= 3 ? 3 : 0;
  }
  let sparT = 0, sparPlan = false;
  function speichern() {
    const j = performance.now();
    if (j - sparT < 1500) { if (!sparPlan) { sparPlan = true; setTimeout(() => { sparPlan = false; speichern(); }, 1600); } return; }
    sparT = j; try { Z.saveMeta && Z.saveMeta(); } catch (_) {}
  }
  const istFrei = id => !!ST().f[id];
  const istNeu = id => { const s = ST(); return !!(s.f[id] && !s.g[id]); };
  const neuZahl = () => E.filter(e => istNeu(e.id)).length;
  function frei(id, still) {
    if (!EID[id]) return false;
    const s = ST(); if (s.f[id]) return false;
    s.f[id] = 1; speichern();
    if (!still) meldeNeu(id);
    return true;
  }

  /* =====================================================================
     BEGEGNUNGEN ERKENNEN (≈ 3-mal je Sekunde, nur Lesen)
     ===================================================================== */
  const imBild = (x, y, m) => { const c = Z.cam; m = m || 0; return !!c && x > c.x - m && x < c.x + c.w + m && y > c.y - m && y < c.y + c.h + m; };
  function erkennen() {
    const P = Z.player, lv = Z.level; if (!P || !lv || !Z.meta) return;
    if (lv.hub) frei("lager", true);
    if (Z.run && !lv.hub && (Z.run.time || 0) > 1) frei("ziel");
    if (P.slots && (P.slots.a1 || P.slots.a2)) frei("waffen");
    if ((P.shards | 0) > 0) frei("splitter");
    if (Z.run && (P.gold | 0) > 0) frei("gold");
    if (P.dead) frei("tod");
    for (const p of Z.pickups || []) {
      if (!Number.isFinite(p.x) || !imBild(p.x, p.y, -8)) continue;
      if (p.kind === "item" && !p.held) frei("waffen");
      else if ((p.kind === "chest" || p.kind === "cursed") && !p.open) frei("truhe");
      else if (p.kind === "scroll") frei("schrift");
      else if (p.kind === "shard") frei("splitter");
      else if (p.kind === "gold") frei("gold");
    }
    if (lv.passage && lv.shop) frei("haendler");
    for (const s of lv.props || []) {
      if (s.kind !== "station") continue;
      if (!imBild(s.x * T + 8, (s.y + 1) * T - 16, -8)) continue;
      if (s.id === "M") frei("haendler"); else if (s.id === "S" || s.id === "K") frei("schrein");
    }
    try { const X = Z.erkundung && Z.erkundung(); if (X && X.lv === lv && X.shrines.some(o => imBild(o.x, o.y, -8))) frei("schrein"); } catch (_) {}
    for (const tr of (Z.fallen || []).concat(Z.traps || [])) {
      const x = tr.x != null ? tr.x : tr.ax != null ? tr.ax : ((tr.x0 || 0) + (tr.x1 || 0)) / 2, y = tr.y != null ? tr.y : tr.fy != null ? tr.fy : tr.ay;
      if (tr.k === "feder") continue;
      if (Number.isFinite(x) && Number.isFinite(y) && imBild(x, y, -8)) { frei("falle"); break; }
    }
    if (!istFrei("gefahr")) {
      let g = false;
      for (const p of Z.projs || []) if (p.owner === "e" && imBild(p.x, p.y, -8)) { g = true; break; }
      if (!g) try { const s = Z.gefahr88 && Z.gefahr88.stand(); if (s && ((s.ausholen | 0) + (s.marken | 0) + (s.geschosse | 0)) > 0) g = true; } catch (_) {}
      if (g) frei("gefahr");
    }
    if ((Z.koop && Z.koop.p2) || online()) frei("koop");
  }

  /* =====================================================================
     ZIELZEILE (+ kurz „📖 Neu: …“)
     ===================================================================== */
  const CSS = "#lx102ziel{position:absolute;left:0;top:100%;max-width:100%;margin-top:5px;display:flex;flex-direction:column;align-items:flex-start;gap:3px;pointer-events:none;transition:opacity .35s}" +
    "#lx102ziel[hidden]{display:none}" +
    "#lx102ziel.rechts{position:static;margin-top:0;align-items:flex-end;max-width:min(58vw,250px);text-align:right}#lx102ziel.rechts .lz,#lx102ziel.rechts .ln{border-left:0;border-right:2px solid #e8a040}#lx102ziel.rechts .ln{border-right-color:#b070e8}" +
    "#lx102ziel .lz{display:inline-block;max-width:100%;padding:2px 9px 3px 7px;border-radius:5px;background:rgba(20,10,6,.72);border-left:2px solid #e8a040;" +
    "color:#f4e6c8;font:700 12.5px/1.3 'Alegreya Sans','Trebuchet MS',sans-serif;text-shadow:0 1px 2px #000;opacity:0;transform:translateX(-6px);transition:opacity .35s,transform .35s}" +
    "#lx102ziel .lz.an{opacity:1;transform:none}#lx102ziel .lz b{color:#ffd27a;font-weight:800;margin:0 4px 0 5px}#lx102ziel .lz i{font-style:normal;color:#e8b860;opacity:.85}" +
    "#lx102ziel .ln{display:inline-block;padding:2px 9px 3px 7px;border-radius:5px;background:rgba(40,20,40,.8);border-left:2px solid #b070e8;color:#f0dcff;font:700 12px/1.3 'Alegreya Sans',sans-serif;" +
    "opacity:0;transition:opacity .3s}#lx102ziel .ln.an{opacity:1}" +
    "@media (max-width:520px),(max-height:440px){#lx102ziel .lz,#lx102ziel .ln{font-size:11.5px}#lx102ziel .lz .lzn{display:none}}" +
    "@media (prefers-reduced-motion:reduce){#lx102ziel .lz{transform:none}}" +
    /* Lexikon-Fenster */
    ".mbox.lex102{max-width:min(880px,96vw)}.lex102 h2 small{font-family:'Alegreya Sans',sans-serif;font-size:.5em;color:#c8a878;margin-left:10px;letter-spacing:0}" +
    ".lx-wrap{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:14px;align-items:start}" +
    ".lx-liste{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(58vh,470px);overflow:auto;padding:3px}" +
    ".lx-e{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 8px 4px 4px;text-align:left;position:relative;font:600 14px/1.15 'Alegreya Sans','Trebuchet MS',sans-serif;color:#f4e6c8;" +
    "background:linear-gradient(#3a2a24,#241915);border:1px solid #5e4a3c;border-top-color:#7a624c;border-bottom-color:#160f0c;border-radius:6px;transition:border-color .15s,background .15s}" +
    ".lx-e:hover,.lx-e:focus{border-color:#e8b860;background:linear-gradient(#4a3428,#2c1e16)}.lx-e.hatneu{padding-right:34px}" +
    ".lx-e img{width:36px;height:36px;flex:none;image-rendering:auto}.lx-e.an{border-color:#e8b860;background:linear-gradient(#4a3020,#2a1a12)}" +
    ".lx-e.zu{opacity:.55;border:1px dashed #5a4636;border-radius:6px;color:#a89070;cursor:default}.lx-e.zu .lx-q{width:36px;height:36px;display:flex;align-items:center;justify-content:center;font:800 20px/1 'IM Fell English SC',serif;color:#7a6450;border-radius:5px;background:rgba(0,0,0,.25)}" +
    ".lx-neu{position:absolute;top:2px;right:4px;font:800 10px/1 'Alegreya Sans',sans-serif;color:#1a0e08;background:#ffd27a;border-radius:6px;padding:2px 4px;box-shadow:0 0 6px rgba(255,190,90,.6)}" +
    ".lx-detail{background:linear-gradient(#f2e4c4,#e2cfa4);color:#2a1810;border-radius:6px;padding:12px 14px 12px;border:1px solid #8a6a40;box-shadow:inset 0 0 18px rgba(120,80,30,.25);min-height:220px}" +
    ".lx-detail .lx-bild{display:block;width:96px;height:96px;margin:0 auto 4px;filter:drop-shadow(0 2px 3px rgba(60,30,10,.45))}" +
    ".lx-detail h3{margin:2px 0 6px;font:400 21px/1.15 'IM Fell English SC',Georgia,serif;color:#5a1a12;text-align:center}" +
    ".lx-detail p{margin:0 0 8px;font:500 15px/1.4 'Alegreya Sans','Trebuchet MS',sans-serif}" +
    ".lx-detail .lx-wer{display:block;font:700 11px/1.2 'IM Fell English SC',serif;letter-spacing:.08em;color:#8a5a2a;margin-bottom:2px}" +
    ".lx-detail .lx-wie{display:flex;flex-wrap:wrap;gap:6px 12px;font:700 13.5px/1.5 'Alegreya Sans',sans-serif;color:#4a2a14;border-top:1px solid rgba(120,80,40,.35);padding-top:7px;margin:0}" +
    ".lx-k{display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;padding:0 6px;margin-right:4px;border-radius:4px;background:linear-gradient(#f8ecce,#c9aa72);border:1px solid #5e4524;color:#2a1810;font:800 12.5px/1.45 'Alegreya Sans',sans-serif}" +
    ".lx-k.pad,.lx-k.touch{border-radius:999px}" +
    ".lx-n0{color:#7a6450;font-size:13px;text-align:center;margin-top:4px}" +
    "@media (max-width:620px){.lx-wrap{grid-template-columns:1fr}.lx-detail{order:-1;min-height:0;padding:8px 10px}.lx-detail .lx-bild{width:64px;height:64px;float:left;margin:0 10px 2px 0}.lx-detail h3{text-align:left;font-size:18px}.lx-detail p{font-size:14px}" +
    ".lx-liste{max-height:34vh}.lx-e{font-size:13px;min-height:40px}.lx-e img,.lx-e.zu .lx-q{width:30px;height:30px}}" +
    "@media (max-height:440px){.lx-wrap{grid-template-columns:1fr 1fr}.lx-liste{max-height:52vh;grid-template-columns:1fr}.lx-detail{min-height:0;padding:8px 10px}.lx-detail .lx-bild{width:56px;height:56px;float:left;margin:0 10px 2px 0}.lx-detail h3{text-align:left;font-size:17px}.lx-detail p{font-size:13.5px}}" +
    ".lx-pk{display:inline-block;margin-left:6px;font:800 10.5px/1 'Alegreya Sans',sans-serif;color:#1a0e08;background:#ffd27a;border-radius:6px;padding:2px 5px;vertical-align:1px}";
  let stilDa = false;
  function stil() { if (stilDa) return; stilDa = true; const st = document.createElement("style"); st.id = "lx102-stil"; st.textContent = CSS; document.head.appendChild(st); }

  const ZL = { el: null, lz: null, ln: null, sig: "", neuT: 0, neuQ: [], t: 0, vorher: null };
  /* Hochformat am Handy: links oben erscheinen die Meldungen (gerade beim Betreten eines Gebiets) – dort rechts unter
     Karte und Tonknöpfen, sonst links unter den Vorräten */
  const hoch = () => innerWidth <= 520 && innerHeight > innerWidth;
  let lageT = 0;
  addEventListener("resize", () => { lageT = 0; });
  function zielDom() {
    const jetzt = performance.now();
    if (ZL.el && ZL.el.isConnected && jetzt - lageT < 1000 && jetzt >= lageT) return ZL.el; /* Lage höchstens 1-mal je Sekunde prüfen */
    lageT = jetzt;
    const ziel = document.querySelector(hoch() ? "#hud .hr" : "#hud .hl"); if (!ziel) return null;
    if (ZL.el && ZL.el.isConnected && ZL.el.parentNode === ziel) return ZL.el;
    stil();
    if (!ZL.el) {
      const el = document.createElement("div"); el.id = "lx102ziel"; el.setAttribute("aria-live", "polite");
      el.innerHTML = '<span class="lz"></span><span class="ln" hidden></span>';
      ZL.el = el; ZL.lz = el.children[0]; ZL.ln = el.children[1];
    }
    ZL.el.classList.toggle("rechts", hoch());
    ziel.appendChild(ZL.el); return ZL.el;
  }
  function verstanden() { return ST().z >= 3 || runs() >= 3; }
  function zielText() {
    const lv = Z.level, P = Z.player; if (!lv || !P) return null;
    if (lv.hub) {
      const leer = !(P.slots && (P.slots.a1 || P.slots.a2));
      return leer ? ["◎", L(["Nimm Waffen vom Ständer", "Take weapons from the rack"]), L(["dann durchs Tor →", "then through the gate →"])]
        : ["◎", L(["Durchs Tor rechts in die Feste", "Through the gate on the right into the keep"]), "→"];
    }
    if (!Z.run) return null;
    if (lv.passage) return ["◎", L(["Rast im Durchgang", "Rest in the passage"]), L(["dann weiter →", "then onward →"])];
    if (lv.arena || Z.boss) {
      if (Z.boss && !Z.bossDefeated) return null; /* Bossleiste sagt es */
      return ["◎", L(["Der Weg ist frei", "The way is clear"]), L(["weiter zum Ausgang", "on to the exit"])];
    }
    const n = (lv.doors || []).filter(d => d.kind === "exit").length;
    let name = ""; try { name = Z.areaName ? Z.areaName(lv.id) : ""; } catch (_) {}
    return ["◎", L(["Finde einen Ausgang", "Find an exit"]) + (n > 1 ? " (" + n + ")" : ""), name, "name"];
  }
  function zielTakt(dt) {
    const el = zielDom(); if (!el) return;
    const m = Z.settings ? Z.settings.lex102ziel : "auto";
    const ui = Z.ui;
    let txt = null;
    if (m !== "aus" && (m === "immer" || !verstanden()) && Z.level && !(ui && ui.modalOpen)) txt = zielText();
    const sig = txt ? txt.join("|") : "";
    if (sig !== ZL.sig) {
      ZL.sig = sig;
      if (txt) { ZL.lz.innerHTML = "<i>" + esc(txt[0]) + "</i><b>" + esc(txt[1]) + "</b>" + (txt[2] ? '<i class="' + (txt[3] ? "lzn" : "") + '">· ' + esc(txt[2]) + "</i>" : ""); ZL.lz.classList.add("an"); }
      else ZL.lz.classList.remove("an");
    }
    /* Neu im Lexikon */
    if (ZL.neuT > 0) {
      if (Z.takt104 && !Z.takt104.frage("neu", "neu")) { if (!ZL.ln.classList.contains("t104weg")) ZL.ln.classList.add("t104weg"); } // W104: ein Lern-Hinweis steht – unsichtbar warten, die Zeit steht // W106: nur bei Änderung
      else { if (ZL.ln.classList.contains("t104weg")) ZL.ln.classList.remove("t104weg"); ZL.neuT -= dt; if (ZL.neuT <= 0) ZL.ln.classList.remove("an"); }
    }
    else if (ZL.neuQ.length && !(ui && ui.modalOpen) && Z.level && !(Z.takt104 && !Z.takt104.frage("neu", "neu"))) { // W104: erst, wenn kein Lern-Hinweis steht
      const id = ZL.neuQ.shift(), e = EID[id];
      const erst = !ST().hinweis;
      ZL.ln.innerHTML = "📖 " + esc(L(["Neu: ", "New: "])) + "<b>" + esc(L(e.kurz || e.n)) + "</b>" + (erst ? " · " + esc(L(["Pause → „Was ist das?“", "Pause → “What's that?”"])) : "");
      ST().hinweis = 1;
      ZL.ln.hidden = false; void ZL.ln.offsetWidth; ZL.ln.classList.add("an"); ZL.neuT = erst ? 4.5 : 2.6;
    } else if (!ZL.ln.hidden && !ZL.ln.classList.contains("an")) { ZL.t += dt; if (ZL.t > 0.4) { ZL.ln.hidden = true; ZL.t = 0; } }
    { const h = (!txt && ZL.ln.hidden) || !!(ui && ui.modalOpen); if (el.hidden !== h) el.hidden = h; } // W106: nur bei Änderung schreiben
  }
  function meldeNeu(id) {
    if (!weltAn() || online() || id === "lager") return;
    if (runs() >= 8) return; /* erfahrene Spieler: still freischalten */
    if (ZL.neuQ.indexOf(id) < 0 && ZL.neuQ.length < 4) ZL.neuQ.push(id);
  }

  /* gemeisterte Gebiete zählen (Zielzeile „automatisch“ geht danach aus) */
  function gebietHaken() {
    if (!Z.haken || typeof Z.loadArea !== "function") return setTimeout(gebietHaken, 60);
    Z.haken.nach("loadArea", "lx102-gebiet", () => {
      try {
        const lv = Z.level; if (!lv || !Z.meta) return;
        const war = ZL.vorher; ZL.vorher = lv.hub ? null : lv.id;
        if (lv.hub || lv.passage || !Z.run) return;
        if (war && war !== lv.id) { const s = ST(); if (s.z < 99) { s.z++; speichern(); } }
      } catch (e) { console.error("lexikon102", e); }
    });
  }
  setTimeout(gebietHaken, 0);

  /* =====================================================================
     SCHILDER IN DER WELT (über schilder.js, W102-Haken)
     ===================================================================== */
  const SCH = { n: 0 };
  /* Platz suchen: erst nahe dem Wunschpunkt, dann an begehbaren Stellen in der Umgebung (Burggänge sind eng) */
  function platz(lv, api, def, ax, ay, o, weit) {
    let s = api.place(lv, def, ax, ay, o); if (s) return s;
    if (!Z.standable) return null;
    const kand = [];
    for (let y = Math.max(1, ay - 10); y < Math.min(lv.H - 1, ay + 10); y++) for (let x = Math.max(1, ax - weit); x < Math.min(lv.W - 1, ax + weit); x++) {
      if (!Z.standable(lv, x, y, 2)) continue;
      kand.push([Math.abs(x - ax) + Math.abs(y - ay) * 2, x, y]);
    }
    kand.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < kand.length && i < 60; i += 2) { s = api.place(lv, def, kand[i][1], kand[i][2], { r: 3, dy: 1, dir: o.dir }); if (s) return s; }
    return anDieWand(lv, api, def, ax, ay);
  }
  /* letzte Möglichkeit: als Tafel an die Wand über dem Wunschpunkt (freie Luft dahinter, kein anderes Schild, keine Tür) */
  function anDieWand(lv, api, def, ax, ay) {
    const st = api.BIOME[lv.biome] || ["stein", "efeu"], probe = Object.assign({ style: st[0], grow: st[1], mount: "wand", x: 0, by: 0, gy: 0 }, def);
    const g = api.groesse(probe), w = g[0], h = g[1], gy = (ay + 1) * T;
    const luft = (x0, y0, x1, y1) => { for (let ty = Math.floor(y0 / T); ty <= Math.floor((y1 - 0.01) / T); ty++) for (let tx = Math.floor(x0 / T); tx <= Math.floor((x1 - 0.01) / T); tx++) if (lv.get(tx, ty) !== 0) return false; return true; };
    const andere = api.liste().map(q => q.rect).filter(Boolean), tueren = (lv.doors || []).map(d => [d.x * T - 26, (d.y - 3) * T, d.x * T + 42, (d.y + 1) * T]);
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const lift of [34, 42, 26, 50, 58, 18, 66, 74]) for (const dx of [0, -12, 12, -24, 24, -36, 36, -48, 48, -64, 64, -80, 80]) {
      const x = (ax + 0.5) * T + dx, by = gy - lift, r = [x - w / 2 - 6, by - h - 4, x + w / 2 + 6, by + 3];
      if (r[0] < T || r[2] > (lv.W - 1) * T || r[1] < T) continue;
      if (!luft(x - w / 2 - 1, by - h - 2, x + w / 2 + 1, by)) continue;
      if (andere.some(q => hit(r, [q[0] - 6, q[1] - 4, q[2] + 6, q[3] + 4])) || tueren.some(q => hit(r, q))) continue;
      return api.placeAt(def, x, by, by, { style: st, mount: "wand" });
    }
    return null;
  }
  function schilderZusatz(lv, api) {
    if (!weltAn()) return;
    const sm = api.sm, spaet = () => runs() >= 3;
    if (lv.hub) {
      /* Waffenständer: erzählende Kopfzeile */
      const st = api.liste().find(s => s.id === "staender");
      if (st && !st._w102) {
        st._w102 = 1;
        const c0 = st.content, d0 = st.dyn;
        /* Titel sagt, woher die Waffen stammen, die Aufheben-Zeile, was man tun soll – gleiche Höhe wie vorher (darüber
           hängen Laternen, und am Handy muss die Schild-Lupe über den Meldungen Platz finden) */
        st.content = () => {
          const c = c0();
          if (weltAn() && !spaet()) {
            c.title = L(["Waffen der Gefallenen", "Weapons of the fallen"]);
            const r0 = c.rows && c.rows[0];
            if (r0 && r0.length === 2 && r0[1] === L([" aufheben", " pick up"])) c.rows = [[r0[0], L([" nimm, was du tragen kannst", " take what you can carry"])]].concat(c.rows.slice(1));
          }
          return c;
        };
        st.dyn = () => (d0 ? d0() : "") + (weltAn() && !spaet() ? "w" : "");
        const g = api.groesse(st); st.rect = api.signRect(st.x, st.by, st.gy, g[0], g[1], st.mount);
        SCH.n++;
      }
      return;
    }
    if (lv.biome !== "torhof" || !lv.start || lv.arena || lv.passage) return;
    const st = lv.start;
    /* Tiefer hinein: Zahl und Richtung der Ausgänge */
    const ex = (lv.doors || []).filter(d => d.kind === "exit");
    if (ex.length) {
      const mx = ex.reduce((a, d) => a + d.x, 0) / ex.length, dir = mx >= st.x ? 1 : -1, pf = dir > 0 ? " →" : "← ";
      const s = platz(lv, api, { id: "w102tiefer", kind: "ort", maxW: 84, done: spaet,
        content: () => ({ rows: [[api.IC("schritt"), dir > 0 ? L([" Tiefer hinein", " Deeper in"]) + pf : pf + L([" Tiefer hinein", " Deeper in"])],
          [ex.length > 1 ? L([ex.length + " Ausgänge – finde einen", ex.length + " exits – find one"]) : L(["Finde den Ausgang", "Find the exit"])]] }) },
      st.x + dir * 6, st.y, { dir: dir, r: 12, dy: 3 }, 26);
      if (s) SCH.n++;
    }
    /* Waffen der Gefallenen: an einer der ersten liegenden Waffen nahe dem Start (die nächste, an der Platz ist) */
    const waffen = [];
    for (const p of Z.pickups || []) {
      if (p.kind !== "item" || p.rack || !p.it || p.it.type === "skill" || !Number.isFinite(p.x)) continue;
      const d = Math.abs(p.x / T - st.x) + Math.abs(p.y / T - st.y) * 1.6; if (d < 80) waffen.push([d, p]);
    }
    waffen.sort((a, b) => a[0] - b[0]);
    const wdef = { id: "w102waffen", kind: "ort", maxW: 96, done: () => spaet() || !!(Z.player && Z.player.slots && Z.player.slots.a1 && Z.player.slots.a2 && ST().g.waffen),
      content: () => ({ rows: [[api.IC("waffen"), L([" Waffen der Gefallenen", " Weapons of the fallen"])],
        sm([L(["Die brauchen sie nicht mehr.", "They won't need them."])])] }) };
    let ws = null;
    for (const [, p] of waffen.slice(0, 4)) { ws = platz(lv, api, wdef, Math.floor(p.x / T), Math.floor((p.y - 1) / T), { r: 8, dy: 3, rmin: 2 }, 16); if (ws) break; }
    if (ws) SCH.n++; else if (waffen.length) SCH.fehl = (SCH.fehl || 0) + 1;
  }
  function schilderHaken() {
    if (!Z.schilder || !Array.isArray(Z.schilder.zusatz)) return setTimeout(schilderHaken, 60);
    if (Z.schilder.zusatz.indexOf(schilderZusatz) < 0) Z.schilder.zusatz.push(schilderZusatz);
    try { Z.schilder.neu(); } catch (_) {}
  }
  setTimeout(schilderHaken, 0);

  /* =====================================================================
     LEXIKON-FENSTER
     ===================================================================== */
  const LX = { cur: null };
  function eintragHTML(e) {
    if (!istFrei(e.id)) return '<div class="lx-e zu" aria-hidden="true"><span class="lx-q">?</span><span>' + esc(L(["Noch nicht begegnet", "Not met yet"])) + "</span></div>";
    return '<button type="button" class="lx-e' + (istNeu(e.id) ? " hatneu" : "") + '" data-act="lx102" data-arg="' + e.id + '"><img alt="" src="' + bild(e.id) + '"><span>' + esc(L(e.n)) + "</span>" + (istNeu(e.id) ? '<i class="lx-neu">' + esc(L(["Neu", "New"])) + "</i>" : "") + "</button>";
  }
  function detailHTML(id) {
    const e = EID[id];
    if (!e) return '<p class="lx-n0">' + esc(L(["Noch leer – was dir begegnet, landet hier.", "Still empty – whatever you meet ends up here."])) + "</p>";
    const wie = (e.w || []).map(w => "<span>" + (w[0] ? taste(w[0]) : "") + esc(L(w[1])) + "</span>").join("");
    return '<img class="lx-bild" alt="" src="' + bild(id) + '"><h3>' + esc(L(e.n)) + '</h3><p><span class="lx-wer">Barradin</span>' + esc(L(e.t)) + "</p>" + (wie ? '<div class="lx-wie">' + wie + "</div>" : "");
  }
  function zeigen(id, ohneFokus) {
    const m = document.querySelector("#modal .lex102"); if (!m || !EID[id] || !istFrei(id)) return;
    const d = m.querySelector(".lx-detail");
    if (LX.cur !== id || !d.firstChild) { d.innerHTML = detailHTML(id); LX.cur = id; }
    m.querySelectorAll(".lx-e.an").forEach(b => { if (b.dataset.arg !== id) b.classList.remove("an"); });
    const b = m.querySelector('.lx-e[data-arg="' + id + '"]');
    if (b) { b.classList.add("an"); const n = b.querySelector(".lx-neu"); if (n) { n.remove(); b.classList.remove("hatneu"); } if (!ohneFokus && document.activeElement !== b) try { b.focus({ preventScroll: false }); } catch (_) {} }
    const s = ST(); if (!s.g[id]) { s.g[id] = 1; speichern(); }
  }
  function oeffnen(id) {
    const ui = Z.ui; if (!ui || !ui.open) return false;
    stil(); ST();
    const fr = E.filter(e => istFrei(e.id));
    const start = id && istFrei(id) ? id : (E.find(e => istNeu(e.id)) || fr[0] || {}).id;
    const zahl = fr.length + " / " + E.length;
    let liste = ""; for (const e of E) liste += eintragHTML(e);
    const html = "<h2>📖 " + esc(L(["Was ist das?", "What's that?"])) + "<small>" + esc(L(["Barradins Notizen", "Barradin's notes"])) + " · " + zahl + "</small></h2>" +
      '<div class="lx-wrap"><div class="lx-liste" role="list">' + liste + '</div><div class="lx-detail" aria-live="polite">' + detailHTML(start) + "</div></div>" +
      '<div class="knoepfe"><button data-act="lx102zurueck">' + esc(L(["Zurück", "Back"])) + "</button></div>";
    LX.cur = start || null;
    ui.open(html, { cls: "breit lex102" });
    const m = document.querySelector("#modal .lex102");
    if (m && start) {
      const b = m.querySelector('.lx-e[data-arg="' + start + '"]');
      if (b) { b.setAttribute("autofocus", ""); b.classList.add("an"); }
      const s = ST(); if (!s.g[start]) { s.g[start] = 1; speichern(); const n = b && b.querySelector(".lx-neu"); if (n) { n.remove(); b.classList.remove("hatneu"); } }
    }
    return true;
  }
  /* Fokuswechsel (Tastatur, Controller, Maus) setzt nur die rechte Seite neu */
  document.addEventListener("focusin", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest(".lex102 .lx-e[data-arg]") : null;
    if (b) zeigen(b.dataset.arg, true);
  });
  document.addEventListener("pointerover", ev => {
    if (ev.pointerType && ev.pointerType !== "mouse") return;
    const b = ev.target && ev.target.closest ? ev.target.closest(".lex102 .lx-e[data-arg]") : null;
    if (b && b.dataset.arg !== LX.cur) zeigen(b.dataset.arg, true);
  });

  /* =====================================================================
     PAUSEMENÜ, KOMFORT-EINSTELLUNGEN
     ===================================================================== */
  function pauseKnopf() {
    const k = document.querySelector("#modal .pausenmenue .knoepfe"); if (!k || k.querySelector('[data-act="lx102auf"]')) return;
    const b = document.createElement("button"); b.dataset.act = "lx102auf";
    const n = neuZahl();
    b.innerHTML = "📖 " + esc(L(["Was ist das?", "What's that?"])) + (n ? '<span class="lx-pk">' + n + " " + esc(L(["neu", "new"])) + "</span>" : "");
    const nach = k.querySelector('[data-act="ctrl"]');
    if (nach && nach.nextSibling) k.insertBefore(b, nach.nextSibling); else k.appendChild(b);
  }
  function menue() {
    const ui = Z.ui; if (!ui || !ui.pause || !ui.actions || !ui.komfort) return setTimeout(menue, 60);
    stil();
    const p0 = ui.pause;
    ui.pause = function () { const r = p0.apply(this, arguments); try { pauseKnopf(); } catch (e) { console.error("lexikon102", e); } return r; };
    ui.actions.lx102auf = () => { Z.ui.close(); oeffnen(); };
    ui.actions.lx102 = arg => zeigen(arg);
    ui.actions.lx102zurueck = () => { Z.ui.close(); if (Z.level) Z.ui.pause(); };
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="lex102"]')) return r;
        const seg = (act, cur, v, n) => '<button class="k-seg' + (cur === v ? " an" : "") + '" role="radio" aria-checked="' + (cur === v) + '" data-act="' + act + '" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const w = String(weltAn()), zm = (Z.settings && Z.settings.lex102ziel) || "auto";
        const zeilen = '<div class="k-zeile" data-k="lex102"><div class="k-text"><b>' + esc(L(["Die Welt erklärt sich", "The world explains itself"])) + "</b><small>" +
          esc(L(["Erklärschilder im Lager und im Torhof (Waffenständer, Tiefer hinein, Waffen der Gefallenen) und kurz „📖 Neu: …“.", "Explanation signs in camp and gate yard (weapon rack, deeper in, weapons of the fallen) and a brief “📖 New: …”."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("lx102set", w, "true", ["an", "on"]) + seg("lx102set", w, "false", ["aus", "off"]) + "</div></div>" +
          '<div class="k-zeile" data-k="lex102ziel"><div class="k-text"><b>' + esc(L(["Zielzeile", "Goal line"])) + "</b><small>" +
          esc(L(["Oben links, was gerade zu tun ist („Finde einen Ausgang“). Automatisch: bis du drei Gebiete geschafft hast.", "Top left, what to do right now (“Find an exit”). Automatic: until you've cleared three areas."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("lx102ziel", zm, "auto", ["auto", "auto"]) + seg("lx102ziel", zm, "immer", ["immer", "always"]) + seg("lx102ziel", zm, "aus", ["aus", "off"]) + "</div></div>";
        const vor = box.querySelector('[data-k="klar89"]') || box.querySelector('[data-k="einstieg64"]') || box.querySelector('[data-k="lerntipps"]');
        if (vor) vor.insertAdjacentHTML("afterend", zeilen); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeilen); else box.insertAdjacentHTML("beforeend", zeilen); }
      } catch (e) { console.error("lexikon102", e); }
      return r;
    };
    const wahl = btn => { const w = btn && btn.closest(".k-wahl"); if (w) w.querySelectorAll(".k-seg").forEach(x => { const an = x === btn; x.classList.toggle("an", an); x.setAttribute("aria-checked", an); }); };
    ui.actions.lx102set = (arg, btn) => { Z.settings.lex102 = String(arg) === "true"; Z.saveSettings && Z.saveSettings(); wahl(btn); try { Z.schilder && Z.schilder.neu(); } catch (_) {} if (!Z.settings.lex102) ZL.neuQ.length = 0; };
    ui.actions.lx102ziel = (arg, btn) => { Z.settings.lex102ziel = ["auto", "immer", "aus"].indexOf(arg) >= 0 ? arg : "auto"; Z.saveSettings && Z.saveSettings(); wahl(btn); ZL.sig = "-"; };
  }
  menue();

  /* =====================================================================
     TAKT
     ===================================================================== */
  let tPrev = 0, erkT = 0;
  function haken() {
    if (!Z.haken) return setTimeout(haken, 50);
    Z.haken.nach("drawAfterLight", "lx102", () => {
      try {
        const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, tPrev ? now - tPrev : 0)); tPrev = now;
        erkT -= dt; if (erkT <= 0) { erkT = 0.3; erkennen(); }
        zielTakt(dt);
      } catch (e) { console.error("lexikon102", e); }
    });
  }
  haken();
  /* Titel/Fenster: Zielzeile nicht stehen lassen */
  setInterval(() => { try { if (ZL.el && (!Z.level || (Z.ui && Z.ui.modalOpen)) && ZL.sig) { ZL.sig = ""; ZL.lz.classList.remove("an"); ZL.el.hidden = true; } } catch (_) {} }, 400);

  Z.lexikon102 = {
    stand: () => { const s = ST(); return { welt: weltAn(), ziel: Z.settings && Z.settings.lex102ziel, frei: Object.keys(s.f), neu: E.filter(e => istNeu(e.id)).map(e => e.id), z: s.z, verstanden: verstanden(), offen: !!document.querySelector("#modal .lex102"), cur: LX.cur, schilder: SCH.n, fehl: SCH.fehl || 0 }; },
    frei: id => frei(id), oeffnen, zeigen, eintraege: () => E.map(e => ({ id: e.id, n: e.n, t: e.t, w: e.w })),
    ziel: () => (ZL.el && !ZL.el.hidden && ZL.lz.classList.contains("an") ? ZL.lz.textContent : ""),
    zielRect: () => (ZL.el && !ZL.el.hidden ? ZL.el.getBoundingClientRect().toJSON() : null),
    schilder: () => (Z.schilder ? Z.schilder.liste().filter(s => /^w102/.test(s.id) || (s.id === "staender" && s._w102)).map(s => ({ id: s.id, x: s.x, by: s.by, h: s.h, w: s.w, a: s.a })) : []),
    bild, _migrieren: m => { const s = { f: {}, g: {}, z: 0, v: 1 }; migrieren(m, s); return s; }
  };
})();
