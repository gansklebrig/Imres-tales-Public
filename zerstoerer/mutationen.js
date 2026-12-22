/* Ezekiel – The Destroyer · Mutationen (W29 Mutationen)
   Nach jedem abgeschlossenen Gebiet wächst im Durchgang ein Wandlungsschrein: 1 von 3 passiven Gaben wählen, höchstens 3 zugleich
   (bei mehr eine ersetzen). Abgrenzung zu den bestehenden Systemen:
     · Segen (daten.js Z.BLESS, Altar im Durchgang): pauschale Kampfwerte (Schaden/Abwehr/Heilung) – bleiben unangetastet.
     · Pakte: freiwillige Erschwernisse gegen Beute · Runen: Gravuren an EINER Waffe · Schriftrollen: Wertepunkte.
   Mutationen sind dagegen BEDINGTE AUSLÖSER, die eine Spielweise belohnen (Hinrichten, Fernkampf auf Abstand, Kontrolle,
   Fähigkeitenketten, Bewegung, Beute) – sie verändern, WIE man kämpft, nicht nur wie stark. Angebot gewichtet nach den
   getragenen Waffen/Fähigkeiten/Werten, mit Abwechslung (zuletzt Gesehenes seltener, drei verschiedene Familien).
   Speicherung: je Spieler P.mut (Koop W27: jede Figur ihre eigenen Gaben), Spiegel für Rückblick Z.run.mut = { p1: [ids] };
   Freischaltungen nur lesend aus Z.meta (Erfolge, Härte-Siege, Bossrausch) – je Spielstand. Kein Blau.
   Prüfhilfe: Z.mut (liste, gib(P,id), weg(P,id), angebot(P), of(P), oeffne()). */
(function () {
  "use strict";
  const Z = window.Z, U = Z.U, T = Z.TILE, FX = Z.fx, A = Z.audio, L = v => Z.L(v);
  const esc = Z.U.esc;
  const MAXM = 3;
  const FAM = {
    glas: { n: ["Glaskanone", "Glass Cannon"], col: "#e05a3a", ico: "✦" },
    tank: { n: ["Bollwerk", "Bulwark"], col: "#c8a060", ico: "⛨" },
    cc: { n: ["Kontrolle", "Control"], col: "#9a7ac0", ico: "⌁" },
    fern: { n: ["Fernkampf", "Ranged"], col: "#8ab04a", ico: "➶" },
    skill: { n: ["Fähigkeiten", "Skills"], col: "#d89a3a", ico: "✺" },
    beweg: { n: ["Bewegung", "Movement"], col: "#e0c060", ico: "➹" },
    beute: { n: ["Beute", "Loot"], col: "#e8b43a", ico: "●" }
  };
  const M0 = () => Z.meta || {};
  const achOk = id => !!(M0().ach && M0().ach[id]);
  const hSiege = n => { const s = (M0().haerte && M0().haerte.siege) || {}; for (const k in s) if (+k >= n && s[k] > 0) return true; return false; };
  /* Gaben: id, Familie, Name, Wirkung (mit Zahlen), Freischaltung (optional) */
  const G = [
    { id: "henker", f: "glas", n: ["Henker", "Executioner"], d: ["+60 % Schaden gegen Gegner unter 30 % Leben (Bosse +30 %).", "+60% damage to enemies below 30% health (bosses +30%)."] },
    { id: "ruhm", f: "glas", n: ["Ruhmeskette", "Glory Chain"], d: ["Jeder Treffer +3 % Schaden (bis +30 %). Ein erlittener Treffer löscht die Kette.", "Each hit +3% damage (up to +30%). Taking a hit breaks the chain."] },
    { id: "ueberladung", f: "glas", n: ["Überladung", "Overload"], d: ["Jeder 4. Nahkampftreffer explodiert: 60 % Schaden an Gegnern daneben.", "Every 4th melee hit explodes: 60% damage to enemies next to it."] },
    { id: "blutzoll", f: "glas", n: ["Blutzoll", "Blood Toll"], d: ["Jeder Kill in diesem Gebiet +1 % Schaden (bis +30 %).", "Each kill in this area +1% damage (up to +30%)."] },
    { id: "wutstau", f: "glas", n: ["Wutstau", "Pent-up Rage"], d: ["Erlittener Schaden ×3 wird gespeichert und mit dem nächsten Treffer entladen (höchstens +150 %).", "Damage taken ×3 is stored and unleashed with your next hit (at most +150%)."], lock: () => hSiege(1), lockTxt: ["Ein Ende auf Härte I erreichen", "Reach an ending on Hardness I"] },
    { id: "panzerhaut", f: "tank", n: ["Panzerhaut", "Armoured Hide"], d: ["Nach 2,5 s ohne Treffer bildet sich ein Schild über 12 % deines Lebens (bricht er, 8 s Pause).", "After 2.5 s without being hit, a shield worth 12% of your health forms (if it breaks, 8 s pause)."] },
    { id: "gegenstoss", f: "tank", n: ["Gegenstoß", "Riposte Surge"], d: ["Nach einer Parade oder einem Block: nächster Treffer +100 % und betäubt 0,5 s.", "After a parry or block: next hit +100% and stuns for 0.5 s."] },
    { id: "zaeh", f: "tank", n: ["Zähes Fleisch", "Tough Flesh"], d: ["+25 % maximales Leben.", "+25% maximum health."] },
    { id: "letzterstand", f: "tank", n: ["Letzter Stand", "Last Stand"], d: ["Unter 25 % Leben: 40 % weniger erlittener Schaden.", "Below 25% health: 40% less damage taken."], lock: () => achOk("zaeh"), lockTxt: ["Erfolg „Unverwüstlich“ (10-mal gefallen)", "Achievement 'Relentless' (fallen 10 times)"] },
    { id: "eisengriff", f: "cc", n: ["Eisengriff", "Iron Grip"], d: ["Treffer auf betäubte oder gefesselte Gegner verlängern das um 0,4 s (bis +1,2 s).", "Hits on stunned or rooted enemies extend it by 0.4 s (up to +1.2 s)."] },
    { id: "frostbiss", f: "cc", n: ["Frostbiss", "Frostbite"], d: ["Jeder 3. Treffer auf denselben Gegner verlangsamt ihn 2 s (−45 % Tempo).", "Every 3rd hit on the same enemy slows it for 2 s (−45% speed)."] },
    { id: "kettenstoss", f: "cc", n: ["Kettenstoß", "Chain Shove"], d: ["+50 % Rückstoß; Gegner im Rückstoß nehmen +60 % Schaden.", "+50% knockback; enemies being knocked back take +60% damage."] }, /* W54 Balance: +40 → +60 % (waffen54.py, Kurzschwert +2: Einzel-DPS −13 %, Räumen −12 % – der Rückstoß schob Gegner aus der Reichweite) */
    { id: "schrecken", f: "cc", n: ["Schrecken", "Dread"], d: ["Jeder Kill lässt Gegner im Umkreis (120 px) 1,5 s fliehen.", "Each kill makes enemies nearby (120 px) flee for 1.5 s."], lock: () => hSiege(3), lockTxt: ["Ein Ende auf Härte III erreichen", "Reach an ending on Hardness III"] },
    { id: "scharfschuetze", f: "fern", n: ["Scharfschütze", "Marksman"], d: ["Fernkampftreffer aus mehr als 7 Schritt (110 px): +35 % Schaden.", "Ranged hits from more than 7 paces (110 px): +35% damage."] },
    { id: "querschlaeger", f: "fern", n: ["Querschläger", "Ricochet"], d: ["Jeder 4. Fernkampftreffer springt auf einen zweiten Gegner (120 px, 50 % Schaden).", "Every 4th ranged hit jumps to a second enemy (120 px, 50% damage)."] },
    { id: "markierung", f: "fern", n: ["Markierung", "Mark"], d: ["Fernkampftreffer markieren 4 s; dein nächster Nahkampftreffer auf ein markiertes Ziel +40 %.", "Ranged hits mark for 4 s; your next melee hit on a marked target +40%."] },
    { id: "koecher", f: "fern", n: ["Voller Köcher", "Full Quiver"], d: ["Ein Kill mit einer Fernwaffe: die nächsten 3 Fernkampftreffer +30 %.", "A kill with a ranged weapon: your next 3 ranged hits +30%."] },
    { id: "resonanz", f: "skill", n: ["Resonanz", "Resonance"], d: ["Jede Fähigkeit senkt die Restladezeit der anderen um 25 %.", "Each skill cuts the other skill's remaining cooldown by 25%."] },
    { id: "runenhunger", f: "skill", n: ["Runenhunger", "Rune Hunger"], d: ["+6 % Schaden je Rune auf deinen Waffen (bis +30 %).", "+6% damage per rune on your weapons (up to +30%)."] },
    { id: "echo", f: "skill", n: ["Widerhall", "Echo"], d: ["Fähigkeitentreffer schlagen mit 25 % Chance nach 0,4 s noch einmal zu (50 % Schaden).", "Skill hits have a 25% chance to strike again after 0.4 s (50% damage)."], lock: () => !!(M0().bossrausch && (M0().bossrausch.siege | 0) >= 1), lockTxt: ["Einen Bossrausch bestehen", "Complete a Boss Rush"] },
    { id: "kraftquell", f: "skill", n: ["Kraftquell", "Wellspring"], d: ["Jeder Kill senkt die Ladezeit deiner Fähigkeiten um 1 s.", "Each kill cuts your skills' cooldown by 1 s."] },
    { id: "rollschnitt", f: "beweg", n: ["Rollschnitt", "Roll Cut"], d: ["Rollst du durch einen Gegner, erleidet er 40 % eines Waffentreffers (einmal je Rolle und Gegner).", "Rolling through an enemy deals 40% of a weapon hit (once per roll and enemy)."], lock: () => achOk("ausweichen"), lockTxt: ["Erfolg „Unberührbar“ (20 perfekte Ausweichrollen in einem Durchgang)", "Achievement 'Untouchable' (20 perfect dodges in one run)"] },
    { id: "luftjaeger", f: "beweg", n: ["Luftjäger", "Sky Hunter"], d: ["Treffer, während du in der Luft bist: +30 % Schaden.", "Hits while you are airborne: +30% damage."] },
    { id: "schwung", f: "beweg", n: ["Schwung", "Momentum"], d: ["Nach 0,7 s ununterbrochenem Laufen: nächster Treffer +40 %.", "After 0.7 s of running: next hit +40%."] },
    { id: "windlaeufer", f: "beweg", n: ["Windläufer", "Windrunner"], d: ["Nach einem Doppelsprung 2 s lang +25 % Schaden.", "After a double jump: +25% damage for 2 s."] },
    { id: "ausweichkunst", f: "beweg", n: ["Haarscharf", "Hairbreadth"], d: ["Ein perfektes Ausweichen lädt deine Fähigkeiten um 2 s auf.", "A perfect dodge recharges your skills by 2 s."] },
    { id: "zinsen", f: "beute", n: ["Zinsen", "Interest"], d: ["Beim Betreten eines Gebiets +8 % deines Golds (höchstens 120).", "On entering an area +8% of your gold (at most 120)."] },
    { id: "beutejaeger", f: "beute", n: ["Beutejäger", "Spoil Hunter"], d: ["Elites lassen zusätzlich Gold fallen und mit 25 % Chance Schmiedeglut.", "Elites drop extra gold and, with a 25% chance, a forge ember."] },
    { id: "gluecksfund", f: "beute", n: ["Glücksfund", "Lucky Find"], d: ["Gegner lassen mit 6 % Chance einen Heilschluck fallen.", "Enemies have a 6% chance to drop a healing sip."] },
    { id: "goldrausch", f: "beute", n: ["Goldrausch", "Gold Rush"], d: ["Jede aufgesammelte Münzladung +1,5 % Schaden für 8 s (bis +18 %).", "Every coin pickup +1.5% damage for 8 s (up to +18%)."], lock: () => achOk("gold"), lockTxt: ["Erfolg „Echos Liebling“ (1000 Gold in einem Durchgang)", "Achievement 'Echo's Darling' (1,000 gold in one run)"] }
  ];
  const BY = {}; for (const g of G) BY[g.id] = g;
  const offen = g => !g.lock || g.lock();

  /* ---------- Spieler-Zustand ---------- */
  const players = () => { if (Array.isArray(Z.players) && Z.players.length) return Z.players.filter(Boolean); const o = Z.player ? [Z.player] : []; if (Z.koop && Z.koop.p2) o.push(Z.koop.p2); return o; }; /* W27 Koop: Spieler 2 = Z.koop.p2 */
  const of = P => (P && (P.mut || (P.mut = []))) || [];
  const st = P => P.mutS || (P.mutS = {});
  const hat = (P, id) => !!(P && P.mut && P.mut.indexOf(id) >= 0);
  function spiegel() { if (!Z.run) return; const o = {}; players().forEach((P, i) => { o["p" + (i + 1)] = of(P).slice(); }); Z.run.mut = o; }
  function gib(P, id, ersetze) {
    if (!P || !BY[id]) return false; const m = of(P);
    if (m.indexOf(id) >= 0) return false;
    if (ersetze) { const i = m.indexOf(ersetze); if (i >= 0) m.splice(i, 1); }
    if (m.length >= MAXM) return false;
    m.push(id); if (id === "zaeh") Z.recalcPlayer && Z.recalcPlayer();
    Z.stats && ((Z.stats.mutWahl = Z.stats.mutWahl || {})[id] = 1); spiegel(); hud(true); return true;
  }
  function weg(P, id) { const m = of(P), i = m.indexOf(id); if (i < 0) return false; m.splice(i, 1); if (id === "zaeh") Z.recalcPlayer && Z.recalcPlayer(); spiegel(); hud(true); return true; }
  function reset(P) { if (!P) return; P.mut = []; P.mutS = {}; }

  /* ---------- Angebot: gewichtet nach Ausrüstung, drei Familien, Abwechslung ---------- */
  function gewichte(P) {
    const w = { glas: 1, tank: 1, cc: 1, fern: 0.7, skill: 0.6, beweg: 1, beute: 0.9 };
    const sl = P.slots || {};
    for (const s of ["a1", "a2"]) { const it = sl[s], d = it && Z.itemDef(it); if (!d) continue;
      const tg = (d.tags || []).join(" ").toLowerCase();
      if (d.kind === "ranged") w.fern += 2.4; else if (d.kind === "shield") { w.tank += 1.8; w.cc += 0.6; } else { w.glas += 0.8; w.beweg += 0.6; w.cc += 0.3; }
      if (/kontrolle|frost|festhalten|wucht/.test(tg)) w.cc += 1.2;
      if (/panzer|parade|dornen/.test(tg)) w.tank += 1;
      if (/schnell|meuchler|kritisch|glaskanone/.test(tg)) w.glas += 0.8;
      if (/reichweite|abstand|fernkampf|präzision/.test(tg)) w.fern += 0.6;
      if ((it.runes || []).length) w.skill += 0.3 * it.runes.length; }
    if (sl.s1 || sl.s2) w.skill += 1.6 + (sl.s1 && sl.s2 ? 0.8 : 0);
    const s2 = P.stats || {}; w.tank += 0.25 * (s2.ueber || 0); w.beweg += 0.2 * (s2.takt || 0); w.glas += 0.2 * (s2.brut || 0);
    /* W69 Synergie: weitere Familien (synergie69.js) gewichten */ if (Z.mutGewichte) try { Z.mutGewichte(P, w); } catch (_) {} for (const f in FAM) if (!(w[f] > 0)) w[f] = 0.6;
    return w;
  }
  function angebot(P) {
    const besitz = of(P), seen = (Z.run && Z.run.mutSeen) || [];
    const pool = G.filter(g => offen(g) && besitz.indexOf(g.id) < 0);
    const w = gewichte(P), fams = Object.keys(FAM).filter(f => pool.some(g => g.f === f)), out = [];
    while (out.length < 3 && fams.length) {
      let sum = 0; for (const f of fams) sum += w[f]; let r = Z.R() * sum, pick = fams[0];
      for (const f of fams) { r -= w[f]; if (r <= 0) { pick = f; break; } }
      fams.splice(fams.indexOf(pick), 1);
      const cand = pool.filter(g => g.f === pick); let s2 = 0; const cw = cand.map(g => { const v = (seen.indexOf(g.id) >= 0 ? 0.35 : 1) * (g.id === "runenhunger" ? 0.4 + 0.5 * runen(P) : 1); s2 += v; return v; });
      let r2 = Z.R() * s2, gp = cand[0]; for (let i = 0; i < cand.length; i++) { r2 -= cw[i]; if (r2 <= 0) { gp = cand[i]; break; } }
      out.push(gp.id);
    }
    if (Z.run) Z.run.mutSeen = out.slice();
    return out;
  }
  const runen = P => ["a1", "a2"].reduce((n, s) => n + (((P.slots || {})[s] || {}).runes || []).length, 0);

  /* Messzähler (Prüfstand/Bilanz): Grundschaden, Schaden mit Gaben, Zusatztreffer, verhinderter Schaden, Kontrollsekunden, Ladezeit, Gold, Heilfunde */
  const MS = { base: 0, mut: 0, extra: 0, verh: 0, ctrl: 0, cd: 0, gold: 0, heil: 0 };
  /* ---------- Wirkungen: je Gabe ein Block ----------
     staerker(k)  vor dem eigenen Treffer: Schadensfaktor (nichts = 1); darf k.o ändern oder k.dazu (festen Zusatzschaden) setzen
     traf(k)      nach einem Treffer, der Leben gekostet hat
     schutz(P, S, d, o) → d   vor dem Schaden an Ezekiel     verletzt(P, S, verloren)   danach
     sieg(k)      eigener Kill     takt(P, S, dt, t)   jeder Rechenschritt     gebiet(P)   neues Gebiet
     k = { P, S (Zustand der Gaben), e, o, art: melee|ranged|skill, t, boss, dmg } – Reihenfolge der Tafel = Reihenfolge der Wirkung */
  const now = () => (Z.player && Z.player.time) || (Z.run && Z.run.time) || 0, mitte = e => [e.x + e.w / 2, e.y + e.h / 2];
  const pcx = Z.U.mx, PLAETZE = ["s1", "s2"];
  const andere = (e, x, y, r) => Z.enemies.filter(q => q !== e && !q.dead && Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) < r);
  const ladung = (P, k, um) => { if (!(P.cd && P.cd[k] > 0)) return; MS.cd += Math.min(um, P.cd[k]); P.cd[k] = Math.max(0, P.cd[k] - um); };
  const WIRKUNG = {
    henker: { staerker: k => k.e.hp < k.e.hpMax * 0.3 && (k.boss ? 1.3 : 1.6) },
    ruhm: {
      staerker: k => 1 + 0.03 * (k.S.ruhm || 0),
      traf(k) { const S = k.S; if (k.t - (S.ruhmT || -9) > 0.12) { S.ruhm = Math.min(10, (S.ruhm || 0) + 1); S.ruhmT = k.t; } },
      verletzt(P, S) { S.ruhm = 0; }
    },
    blutzoll: { staerker: k => 1 + 0.01 * Math.min(30, k.S.zoll || 0), sieg(k) { k.S.zoll = (k.S.zoll || 0) + 1; } },
    gegenstoss: { staerker(k) { if (!k.S.konter) return 1; k.S.konter = 0; Z.addStatus(k.e, "stun", 0.5); MS.ctrl += 0.5; return 2; } }, /* geladen über den Schild-Haken unten */
    kettenstoss: { staerker(k) { const f = k.e.kbT > 0 ? 1.6 : 1; if (k.o.kb) k.o = Object.assign({}, k.o, { kb: k.o.kb * 1.5 }); return f; } },
    scharfschuetze: { staerker: k => k.art === "ranged" && Math.abs(pcx(k.P) - (k.e.x + k.e.w / 2)) > 110 && 1.35 },
    markierung: { staerker(k) { if (k.art === "ranged") k.e._mutMark = k.t + 4; else if (k.art === "melee" && k.e._mutMark > k.t) { k.e._mutMark = 0; return 1.4; } } },
    kraftquell: { sieg(k) { for (const s of PLAETZE) ladung(k.P, s, 1); } },
    koecher: { staerker(k) { if (k.art === "ranged" && k.S.koecher > 0) { k.S.koecher--; return 1.3; } }, sieg(k) { if (k.e._mutSrc === "ranged") k.S.koecher = 3; } },
    runenhunger: { staerker: k => 1 + Math.min(0.3, 0.06 * runen(k.P)) },
    luftjaeger: { staerker: k => !k.P.onGround && !k.P.climbing && 1.3 },
    letzterstand: { schutz: (P, S, d) => (P.hp < P.hpMax * 0.25 ? d * 0.6 : d) },
    panzerhaut: {
      schutz(P, S, d, o) {
        if (!(S.schild > 0) || (o && o.force && o.fall)) return d;
        const a = Math.min(S.schild, d); S.schild -= a; d -= a; S.ruheT = 0;
        if (S.schild <= 0) { S.schildPause = now() + 8; FX.text(pcx(P), P.y - 14, L(["Schild bricht", "Shield breaks"]), "#c8a060"); }
        if (d <= 0) FX.ring(pcx(P), P.y + 12, 18, "#c8a060", 0.25, 2);
        return d;
      },
      takt(P, S, dt, t) { S.ruheT = (S.ruheT || 0) + dt; if (!(S.schild > 0) && S.ruheT >= 2.5 && !(S.schildPause > t)) { S.schild = Math.round(P.hpMax * 0.12); FX.ring(pcx(P), P.y + 12, 16, "#c8a060", 0.3, 2); } }
    },
    schwung: {
      staerker(k) { if (!k.S.schwung) return 1; k.S.schwung = 0; k.S.runT = 0; return 1.4; },
      takt(P, S, dt) {
        if (P.onGround && Math.abs(P.vx) > 100 && !P.act) { S.runT = (S.runT || 0) + dt; if (S.runT >= 0.7 && !S.schwung) { S.schwung = 1; FX.burst(pcx(P), P.y + P.h, 6, { col: "#e0c060", sp: 50, life: 0.3, size: 2, kind: "spark", add: true }); } }
        else if (!P.act) S.runT = 0;
      }
    },
    windlaeufer: { staerker: k => k.S.wind > k.t && 1.25, takt(P, S, dt, t) { if (!P.onGround && !P.climbing && S.aj != null && P.airJumps < S.aj) { S.wind = t + 2; FX.ring(pcx(P), P.y + P.h, 14, "#e0c060", 0.25, 2); } S.aj = P.airJumps; } },
    ausweichkunst: { takt(P, S) { const ad = (P.st && P.st.adrenalin) || 0; if (ad > 0 && !(S.adr > 0)) for (const s of PLAETZE) ladung(P, s, 2); S.adr = ad; } },
    resonanz: {
      takt(P, S) {
        if (!P.cd) return; const vor = S.cdPrev || {};
        for (const [s, a] of [["s1", "s2"], ["s2", "s1"]]) if (P.cd[s] > (vor[s] || 0) + 0.5 && P.cd[a] > 0) { MS.cd += P.cd[a] * 0.25; P.cd[a] *= 0.75; }
        S.cdPrev = { s1: P.cd.s1 || 0, s2: P.cd.s2 || 0 };
      }
    },
    goldrausch: {
      staerker: k => k.S.gold > 0 && 1 + 0.015 * Math.min(12, k.S.gold),
      takt(P, S, dt, t) { if (P._mutG != null && P.gold > P._mutG) { S.gold = Math.min(12, (S.gold || 0) + 1); S.goldT = t + 8; } if (S.goldT && t > S.goldT) { S.gold = 0; S.goldT = 0; } }
    },
    wutstau: { staerker(k) { if (k.S.wut > 0) { k.dazu = Math.min(k.S.wut, k.dmg * 1.5); k.S.wut = 0; } }, verletzt(P, S, weniger) { S.wut = Math.min((S.wut || 0) + weniger * 3, 400); } },
    eisengriff: { traf(k) { const e = k.e, art = e.st.stun > 0 ? "stun" : e.st.root > 0 ? "root" : ""; if (!art || (e._mutGrip || 0) >= 1.2) return; const mehr = k.boss ? 0.15 : 0.4; e.st[art] += mehr; MS.ctrl += mehr; e._mutGrip = (e._mutGrip || 0) + 0.4; } },
    frostbiss: { traf(k) { const e = k.e; e._mutFrost = (e._mutFrost || 0) + 1; if (e._mutFrost % 3 === 0) { Z.addStatus(e, "slow", 2); MS.ctrl += 2 * 0.45; FX.text(e.x + e.w / 2, e.y - 6, L(["Frost!", "Frost!"]), "#c8d0d8"); } } },
    ueberladung: {
      traf(k) {
        if (k.art !== "melee") return; k.S.ul = (k.S.ul || 0) + 1; if (k.S.ul % 4) return;
        const [x, y] = mitte(k.e); FX.ring(x, y, 48, "#ff8a3a", 0.35, 3); FX.burst(x, y, 14, { col: ["#ff8a3a", "#ffd27a"], sp: 120, life: 0.4, size: 2.4, kind: "spark", add: true }); A.play("explode", { vol: 0.35 });
        for (const q of Z.enemies) if (q !== k.e && !q.dead && !q.dummy && Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) < 48 + q.w / 2) xhit(q, k.dmg * 0.6, { src: "melee", mut: true, kb: 60 });
      }
    },
    querschlaeger: {
      traf(k) {
        if (k.art !== "ranged") return; k.S.qs = (k.S.qs || 0) + 1; if (k.S.qs % 4) return;
        let b = null, bd = 120; for (const q of Z.enemies) { if (q === k.e || q.dead || q.dummy) continue; const d = Math.hypot(q.x - k.e.x, q.y - k.e.y); if (d < bd) { bd = d; b = q; } }
        if (!b) return; const [x, y] = mitte(b);
        if (FX.beam) { const [ex, ey] = mitte(k.e); FX.beam(ex, ey, x, y, "#8ab04a"); } else FX.burst(x, y, 8, { col: "#8ab04a", sp: 80, life: 0.3, size: 2, kind: "spark", add: true });
        xhit(b, k.dmg * 0.5, { src: "ranged", mut: true, kb: 20 });
      }
    },
    rollschnitt: {
      takt(P, S) {
        if (!(P.rollT > 0)) { S.rollHit = null; return; } S.rollHit = S.rollHit || new Set();
        for (const e of Z.enemies) if (!e.dead && !e.dummy && !S.rollHit.has(e) && U.overlap(P, e)) {
          S.rollHit.add(e); const it = P.slots && P.slots.a1; xhit(e, 14 * (it ? Z.itemMul(it) : 1) * 0.4 * 2.2, { src: "melee", mut: true, kb: 40, dir: P.face });
          if (FX.smear) FX.smear({ x: pcx(P), y: P.y + 14, dir: P.face, r: 16, a0: -0.4, a1: 0.4, th: 4 });
        }
      }
    },
    echo: {
      traf(k) { if (k.art === "skill" && Z.R() < 0.25) (k.S.echoQ = k.S.echoQ || []).push({ e: k.e, d: k.dmg * 0.5, t: k.t + 0.4 }); },
      takt(P, S, dt, t) { const Q = S.echoQ || []; for (let i = Q.length - 1; i >= 0; i--) { const q = Q[i]; if (t < q.t) continue; Q.splice(i, 1); if (q.e.dead) continue; const [x, y] = mitte(q.e); FX.ring(x, y, 16, "#d89a3a", 0.25, 2); xhit(q.e, q.d, { src: "skill", mut: true, kb: 10 }); } }
    },
    schrecken: { sieg(k) { for (const q of andere(k.e, k.x, k.y, 120)) if (!(q.def && q.def.boss)) { MS.ctrl += 1.5 - Math.max(0, q.st.fear || 0); q.st.fear = Math.max(q.st.fear || 0, 1.5); } } },
    beutejaeger: { sieg(k) { if (!k.e.elite) return; const n = 4 + 2 * k.tier; if (Z.spawnPickup) for (let i = 0; i < 3; i++) { Z.spawnPickup("gold", k.x, k.y, { n, vx: (Z.R() - 0.5) * 160, vy: -180 }); MS.gold += n; } if (Z.R() < 0.25 && Z.spawnReward) Z.spawnReward("glut", k.x, k.y, { n: 1 }); } },
    gluecksfund: { sieg(k) { if (!(k.e.def && k.e.def.boss) && Z.R() < 0.06 && Z.spawnReward) { Z.spawnReward("heil", k.x, k.y, { drop: true }); MS.heil++; } } },
    zinsen: { gebiet(P) { const g = P.gold > 0 ? Math.min(120, Math.round(P.gold * 0.08)) : 0; if (g > 0) { P.gold += g; MS.gold += g; FX.text(pcx(P), P.y - 16, "+" + g + " ● " + L(["Zinsen", "interest"]), "#e8b43a", true); } } },
    zaeh: { } /* +25 % Leben: siehe recalcPlayer unten */
  };
  /* alle Blöcke des Spielers, die etwas zu „wann“ zu sagen haben, in Tafelreihenfolge */
  const WANN = {}; for (const id in WIRKUNG) for (const w in WIRKUNG[id]) (WANN[w] = WANN[w] || []).push([id, WIRKUNG[id][w]]);
  const jede = (P, wann, tun) => { for (const [id, f] of WANN[wann]) if (hat(P, id)) tun(f); };

  /* ---------- Einhängen ---------- */
  const xhit = (q, d, o) => { const h = q.hp; ohneGaben({ e: q, dmg: d, o }); MS.extra += Math.max(0, h - Math.max(0, q.hp)); }; /* Zusatztreffer: ohne Gaben, sonst Kette ohne Ende */
  /* Fähigkeit? Bomben/Phiolen/Türme fliegen ohne Waffe; Waffen auf einem Fähigkeitsplatz zählen auch */
  const vonPlatz = (P, o) => !!(o.it && P.slots && (o.it === P.slots.s1 || o.it === P.slots.s2));
  const trefferArt = (P, o) => (o.src === "skill" || (o.src === "ranged" && !o.it) || vonPlatz(P, o) ? "skill" : o.src);
  const ohneGaben = Z.treffer("gaben", { vor(h) {
    const { e, dmg } = h, src0 = h.o.src, koop = src0 === "koop" && Z.koop && Z.koop.p2, P = koop ? Z.koop.p2 : Z.player; /* Koop: Treffer von Spieler 2 nutzen SEINE Gaben */
    const o = koop ? Object.assign({}, h.o, { src: h.o.ranged || h.o.proj ? "ranged" : "melee" }) : h.o;
    if (!P || !P.mut || !P.mut.length || e.dummy && !o.mutTest || typeof dmg !== "number" || o.mut || o.self || o.dot || !(o.src === "melee" || o.src === "ranged" || o.src === "skill" || vonPlatz(P, o))) return;
    const k = { P, S: st(P), e, o, art: trefferArt(P, o), t: now(), boss: !!(e.def && e.def.boss), dmg, dazu: 0 };
    let m = 1; jede(P, "staerker", f => { m *= f(k) || 1; });
    /* Deckel: alle Mutationen zusammen höchstens ×2,0 auf einen Treffer (+ Wutstau höchstens bis ×2,5) – Stapeln mit Segen/Runen bleibt im Rahmen */
    m = Math.min(m, 2); const d2 = Math.min(dmg * m + k.dazu, dmg * 2.5); MS.base += dmg; MS.mut += d2;
    h.dmg = d2; h.o = Object.assign({}, k.o, { mutM: m, src: src0 }); h.gabe = [k, e.hp];
  }, immer(n, { e, gabe }) {
    if (gabe && e.hp < gabe[1]) { const k = gabe[0]; e._mutSrc = k.art; jede(k.P, "traf", f => f(k)); }
  } });
  Z.wunde("gaben", {
    vor(h, P) {
      if (!P.mut || !P.mut.length || !(h.dmg > 0)) return;
      const S = st(P), d0 = h.dmg; h.gaben = S; jede(P, "schutz", f => { h.dmg = f(P, S, h.dmg, h.o); });
      MS.verh += d0 - Math.max(0, h.dmg); if (h.dmg <= 0) return false;
    },
    nach(r, { gaben: S, verlust }, P) { if (S) { S.ruheT = 0; jede(P, "verletzt", f => f(P, S, verlust)); } }
  });
  /* Gegenstoß: Parade oder Block über den Schild-Haken (kampf.js ruft Z.shieldHook("parry"|"block", P, o, dmg)) */
  Z.zuvor("shieldHook", function (k, P) { if ((k === "parry" || k === "block") && P && hat(P, "gegenstoss")) st(P).konter = 1; });
  Z.tod("gaben", { nach(r, { e }, P) {
    if (e.dummy || !P || !P.mut || !P.mut.length) return;
    const [x, y] = mitte(e), k = { P, S: st(P), e, x, y, tier: (Z.run && Z.run.tier) || 0 }; jede(P, "sieg", f => f(k));
  } });
  Z.dazu("recalcPlayer", function () { const P = Z.player; if (P && hat(P, "zaeh")) { const ratio = P.hp / P.hpMax; P.hpMax = Math.round(P.hpMax * 1.25); P.hp = Math.max(1, Math.round(P.hpMax * ratio)); } });
  Z.dazu("updatePickups", function (dt) {
    for (const P of players()) {
      if (P.mut && P.mut.length && !P.dead) try { const S = st(P), t = now(); jede(P, "takt", f => f(P, S, dt, t)); } catch (err) { console.error("mutationen", err); }
      P._mutG = P.gold;
    }
  });

  /* ---------- Gebiete: Zinsen, Blutzoll zurücksetzen, Schrein im Durchgang, Lager ---------- */
  const la0 = Z.loadArea;
  Z.loadArea = function (id, opts) {
    const fromNorm = Z.level && !Z.level.hub && !Z.level.passage && !Z.level.arena;
    const r = la0.apply(this, arguments);
    try {
      const lv = Z.level;
      if (lv && lv.hub) { for (const P of players()) reset(P); spiegel(); }
      for (const P of players()) { const S = st(P); S.zoll = 0; S.ruhm = 0; if (lv && !lv.hub && !lv.passage && !lv.arena) jede(P, "gebiet", f => f(P)); }
      if (lv && lv.passage && (fromNorm || (opts && opts.from && opts.from !== "lager")) && Z.run) schrein(lv);
      hud(true);
    } catch (err) { console.error("mutationen", err); }
    return r;
  };
  function schrein(lv) {
    const tx = 8, ty = lv.start ? lv.start.y : 9, x = tx * T + 8, y = (ty + 1) * T;
    lv._mut = { x, y, wahl: {}, t: 0 };
    (Z.interacts = Z.interacts || []).push({ x, y, r: 24, h: 40, mutSchrein: true, label: () => L(["Wandlungsschrein · Gabe wählen", "Shrine of Change · choose a gift"]) + (lv._mut.wahl[pIdx(Z.player)] ? " · " + L(["gewählt", "chosen"]) : ""), ok: () => !lv._mut.wahl[pIdx(Z.player)], use: () => oeffne() });
  }
  const pIdx = P => Math.max(0, players().indexOf(P));

  /* ---------- Wahlfenster: drei Karten, bei vollem Beutel eine ersetzen ---------- */
  let ctx = null;
  function karte(id, i, opts) {
    const g = BY[id], f = FAM[g.f], cls = opts && opts.cls ? " " + opts.cls : "";
    return '<button class="mut-karte' + cls + '" style="--fc:' + f.col + '" data-act="' + (opts && opts.act || "mutNimm") + '" data-arg="' + id + '" data-key="' + (i + 1) + '"' + (i === 0 ? " autofocus" : "") + ">" +
      '<span class="mut-ico">' + f.ico + "</span><b>" + esc(L(g.n)) + '</b><span class="mut-fam">' + esc(L(f.n)) + "</span><small>" + esc(L(g.d)) + "</small>" + (opts && opts.foot ? '<em>' + esc(opts.foot) + "</em>" : "") + (!opts && Z.mutKarteExtra ? Z.mutKarteExtra(id) : "") /* W69 Synergie */ + "</button>";
  }
  function oeffne(Pw) {
    const P = Pw || Z.player, lv = Z.level; /* Koop (W27): oeffne(spieler) – jede Figur wählt einmal je Durchgang */ if (!P || !lv || !lv._mut || lv._mut.wahl[pIdx(P)]) return;
    const k = pIdx(P); lv._mut.angebot = lv._mut.angebot || {}; const ang = lv._mut.angebot[k] || (lv._mut.angebot[k] = angebot(P));
    ctx = { P, lv, ang, nimm: null };
    const voll = of(P).length >= MAXM;
    Z.ui.open('<div class="mutwahl"><h2>' + esc(L(["Wandlungsschrein", "Shrine of Change"])) + '</h2><p class="hinweis">' + esc(L(["Wähle eine Gabe. Höchstens drei wirken zugleich" + (voll ? " – deine Gaben sind voll, du ersetzt danach eine." : "."), "Choose a gift. At most three work at once" + (voll ? " – yours are full, you will replace one next." : ".")])) + "</p>" +
      '<div class="mut-reihe">' + ang.map((id, i) => karte(id, i)).join("") + "</div>" + aktivHTML(P) +
      '<div class="knoepfe"><button data-act="mutSkip">' + esc(L(["Nichts nehmen", "Take nothing"])) + "</button></div></div>", { cls: "breit" });
    A.play("rune", { vol: 0.5 });
  }
  function aktivHTML(P) { const m = of(P); return m.length ? '<p class="mut-aktiv">' + esc(L(["Aktiv: ", "Active: "])) + m.map(id => '<span style="color:' + FAM[BY[id].f].col + '">' + FAM[BY[id].f].ico + " " + esc(L(BY[id].n)) + "</span>").join(" · ") + "</p>" : ""; }
  Z.ui.actions.mutNimm = id => {
    const c = ctx; if (!c || c.ang.indexOf(id) < 0) return;
    if (of(c.P).length >= MAXM) { c.nimm = id; ersetzen(); return; }
    fertig(id, null);
  };
  function ersetzen() {
    const c = ctx, P = c.P, neu = BY[c.nimm];
    Z.ui.open('<div class="mutwahl"><h2>' + esc(L(["Welche Gabe weicht?", "Which gift gives way?"])) + '</h2><p class="hinweis">' + esc(L(["Neu: ", "New: "])) + esc(L(neu.n)) + " – " + esc(L(neu.d)) + "</p>" +
      '<div class="mut-reihe">' + of(P).map((id, i) => karte(id, i, { act: "mutErsetze", cls: "alt", foot: L(["ersetzen", "replace"]) })).join("") + "</div>" +
      '<div class="knoepfe"><button data-act="mutZurueck">' + esc(L(["Zurück", "Back"])) + "</button></div></div>", { cls: "breit" });
  }
  Z.ui.actions.mutErsetze = alt => { const c = ctx; if (!c || !c.nimm) return; fertig(c.nimm, alt); };
  Z.ui.actions.mutZurueck = () => { if (ctx) { const P = ctx.P; ctx.nimm = null; Z.ui.close(); oeffne(P); } }; /* W29 Mutationen: Koop – Zurück bleibt bei der wählenden Figur */
  Z.ui.actions.mutSkip = () => { const c = ctx; if (c) c.lv._mut.wahl[pIdx(c.P)] = "-"; ctx = null; Z.ui.close(); };
  function fertig(id, alt) {
    const c = ctx; if (!c) return;
    if (alt) weg(c.P, alt);
    gib(c.P, id);
    c.lv._mut.wahl[pIdx(c.P)] = id; ctx = null; Z.ui.close();
    const g = BY[id]; A.play("holy", { vol: 0.5 }); FX.burst(pcx(c.P), c.P.y + 10, 18, { col: [FAM[g.f].col, "#fff0c0"], sp: 90, up: 50, life: 0.7, size: 2, kind: "glow", add: true });
    Z.toast && Z.toast(FAM[g.f].ico + " <b>" + esc(L(g.n)) + "</b><small>" + esc(L(g.d)) + "</small>", 3200);
  }

  /* ---------- Zeichnen: Schrein im Durchgang ---------- */
  Z.dazu("drawWorldProps", function (c, t) {
    try {
      const lv = Z.level, s = lv && lv._mut; if (!s) return;
      const x = s.x, y = s.y, done = !!s.wahl[pIdx(Z.player)], tt = t || 0;
      c.save();
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x, y, 14, 3, 0, 0, Math.PI * 2); c.fill();
      /* knorriger Wurzelstock mit Steinschale */
      c.fillStyle = "#4a3428"; c.beginPath(); c.moveTo(x - 12, y); c.quadraticCurveTo(x - 9, y - 12, x - 4, y - 18); c.lineTo(x + 4, y - 18); c.quadraticCurveTo(x + 9, y - 12, x + 12, y); c.closePath(); c.fill();
      c.strokeStyle = "#2a1c16"; c.lineWidth = 1; for (const dx of [-6, 0, 5]) { c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx * 0.4, y - 9, x + dx * 0.2, y - 17); c.stroke(); }
      c.fillStyle = "#5e5250"; c.fillRect(x - 11, y - 21, 22, 4); c.fillStyle = "#3a3030"; c.fillRect(x - 9, y - 19, 18, 2);
      /* drei Samen: Glut, Gold, Violett – erlöschen nach der Wahl */
      const cols = ["#e05a3a", "#e8b43a", "#9a7ac0"];
      for (let i = 0; i < 3; i++) { const sx = x - 6 + i * 6, sy = y - 25 + Math.sin(tt * 2 + i * 2.1) * 1.6, col = done ? "#5a4a40" : cols[i];
        if (!done && Z.draw && Z.draw.glow) { c.save(); c.globalCompositeOperation = "lighter"; Z.draw.glow(c, sx, sy, 7 + Math.sin(tt * 3 + i) * 1.2, i === 0 ? "rgba(224,90,58,.45)" : i === 1 ? "rgba(232,180,58,.45)" : "rgba(154,122,192,.45)"); c.restore(); }
        c.fillStyle = col; c.beginPath(); c.arc(sx, sy, 2.4, 0, Math.PI * 2); c.fill(); }
      c.restore();
    } catch (err) { /* still */ }
  });

  /* ---------- HUD: aktive Gaben unter den Segen ---------- */
  let hudKey = "";
  function hud(force) {
    const box = document.getElementById("bless"); if (!box || !box.parentNode) return;
    let el = document.getElementById("mutbar"); if (!el) { el = document.createElement("div"); el.id = "mutbar"; box.parentNode.insertBefore(el, box.nextSibling); }
    const P = Z.player, m = P && P.mut ? P.mut : [], k = m.join("|") + (Z.settings && Z.settings.lang);
    if (!force && k === hudKey) return; hudKey = k;
    el.innerHTML = m.map(id => { const g = BY[id], f = FAM[g.f]; return '<span class="mut-hud" style="--fc:' + f.col + '" title="' + esc(L(g.n)) + " – " + esc(L(g.d)) + '">' + f.ico + " " + esc(L(g.n)) + "</span>"; }).join("");
    el.hidden = !m.length;
  }
  setInterval(() => { try { hud(false); } catch (_) {} }, 700);

  /* ---------- Lager: Übersicht und Freischaltungen ---------- */
  function liste() {
    const fams = Object.keys(FAM);
    let h = '<div class="mutwahl mutliste"><h2>' + esc(L(["Gaben der Wandlung", "Gifts of Change"])) + '</h2><p class="hinweis">' + esc(L(["Nach jedem Gebiet wächst im Durchgang ein Wandlungsschrein: 1 von 3 Gaben, höchstens drei zugleich. Gesperrte Gaben zeigen, wie man sie freischaltet.", "After every area a Shrine of Change grows in the passage: 1 of 3 gifts, at most three at once. Locked gifts show how to unlock them."])) + "</p>";
    for (const f of fams) {
      h += '<h4 style="color:' + FAM[f].col + '">' + FAM[f].ico + " " + esc(L(FAM[f].n)) + '</h4><div class="mut-reihe klein">';
      for (const g of G.filter(q => q.f === f)) { const ok = offen(g); h += '<div class="mut-karte klein' + (ok ? "" : " zu") + '" style="--fc:' + FAM[f].col + '"><b>' + esc(L(g.n)) + "</b><small>" + esc(ok ? L(g.d) : "🔒 " + L(g.lockTxt)) + "</small></div>"; }
      h += "</div>";
    }
    return h + '<div class="knoepfe"><button data-act="close" autofocus>' + esc(L(["Fertig", "Done"])) + "</button></div></div>";
  }
  function installLager() {
    if (!Z.lager || !Z.lager.station) return false;
    Z.lager.station("mutationen", {
      n: ["Wandlungsbaum", "Tree of Change"],
      label: () => { const n = G.filter(offen).length; return L(["Wandlungsbaum · Gaben ", "Tree of Change · gifts "]) + n + "/" + G.length; },
      use: () => Z.ui.open(liste(), { cls: "breit" }),
      draw: (c, x, y, t) => {
        c.save(); c.fillStyle = "#4a3428"; c.fillRect(x - 2, y - 26, 4, 26); c.fillStyle = "#3a2a20"; c.fillRect(x - 6, y - 2, 12, 2);
        const cols = ["#e05a3a", "#c8a060", "#9a7ac0", "#8ab04a", "#d89a3a", "#e0c060", "#e8b43a"];
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42, r = 13, bx = x + Math.cos(a) * r, by = y - 24 + Math.sin(a) * r * 0.8; c.strokeStyle = "#4a3428"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - 22); c.lineTo(bx, by); c.stroke();
          c.fillStyle = cols[i]; c.beginPath(); c.arc(bx, by + Math.sin((t || 0) * 2 + i) * 0.8, 2.2, 0, Math.PI * 2); c.fill(); }
        c.restore();
      }
    });
    return true;
  }
  if (!installLager()) window.addEventListener("load", installLager);

  /* ---------- Gestaltung ---------- */
  const css = document.createElement("style");
  css.textContent = [
    ".mutwahl .mut-reihe{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin:8px 0}",
    ".mutwahl .mut-karte{flex:1 1 30%;min-width:170px;max-width:240px;text-align:left;display:flex;flex-direction:column;gap:3px;padding:10px 11px;border:1px solid var(--fc);border-top:4px solid var(--fc);background:linear-gradient(180deg,rgba(60,30,22,.95),rgba(26,16,14,.95));color:#efe2c8;border-radius:4px}",
    ".mutwahl .mut-karte .mut-ico{font-size:22px;color:var(--fc);line-height:1}.mutwahl .mut-karte b{color:var(--fc);font-size:15px}",
    ".mutwahl .mut-karte .mut-fam{font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.75}.mutwahl .mut-karte small{font-size:12.5px;line-height:1.35}",
    ".mutwahl .mut-karte em{font-style:normal;color:var(--fc);font-size:11px;margin-top:2px}",
    ".mutwahl .mut-karte:focus,.mutwahl .mut-karte:hover{outline:2px solid var(--fc);background:linear-gradient(180deg,rgba(90,40,26,.98),rgba(36,20,16,.98))}",
    ".mutwahl .mut-karte.klein{min-width:150px;max-width:200px;flex:1 1 22%;padding:6px 8px}.mutwahl .mut-karte.zu{opacity:.55;filter:grayscale(.6)}",
    ".mutwahl .mut-aktiv{font-size:12.5px;text-align:center;opacity:.9}",
    "#mutbar{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}#mutbar .mut-hud{font-size:11px;padding:1px 5px;border:1px solid var(--fc);color:var(--fc);background:rgba(20,12,10,.7);border-radius:3px;white-space:nowrap}",
    "@media (max-width:700px){.mutwahl .mut-karte{min-width:46%;padding:8px}.mutwahl .mut-karte small{font-size:12px}#mutbar .mut-hud{font-size:10px}}"
  ].join("\n");
  document.head.appendChild(css);

  Z.mut = { wirkung: WIRKUNG, mess: () => Object.assign({}, MS), messReset: () => { for (const k in MS) MS[k] = 0; }, liste: G, FAM, gib, weg, of, angebot, oeffne, hat, reset, offen: id => !!BY[id] && offen(BY[id]), MAX: MAXM };
  /* W69 Synergie: weitere Gaben anmelden (synergie69.js) – neu(gabe, [familienId, familie]) */
  Z.mut.neu = (g, fid, fam) => { if (!g || !g.id || BY[g.id]) return false; if (fid && fam && !FAM[fid]) FAM[fid] = fam; if (!FAM[g.f]) return false; G.push(g); BY[g.id] = g; return true; };
})();
