/* Glut und Asche · W69 Synergie: Entscheidungen beim Ausrüsten sollen sich lohnen und erkennbar sein.
   1) Anzeige „⟡ Passt zu …“: Fundkarte (auch Waren), volle und kurze Ausrüstungskarte im Pausenmenü, Schriftrollen-Wahl
      und Wandlungsschrein zeigen kurz, mit welchem getragenen Teil ein Gegenstand zusammenwirkt – Paarungen
      (kampfkunst.js, Z.SYNERGIES; durch Probe-Ausrüsten ermittelt), Krit-Bedingungen (Glutaxt ↔ Brandquelle), Reaktionen
      (unten) und Gaben. Im Pausenmenü sind aktive Verbindungen je Waffe markiert, unter „Ezekiel“ stehen bereite Reaktionen.
   2) Reaktionen zwischen Zuständen (immer an, moderat, je Gegner mit Abklingzeit, kein Blau):
      · Splitterbruch – Frost + schwerer Treffer: das Eis zerspringt, Splitter treffen Gegner daneben (40 %) und verlangsamen.
      · Giftbrand – Gift ab 3 Stapeln + Brand: der Giftnebel verpufft, Schaden nach Giftstapeln, Nachbarn vergiftet und entzündet.
      · Aderlass – Blutung ab 2 Stapeln + kritischer Treffer: Sofortschaden nach Blutungsstapeln, Blutung beginnt neu.
      Erste Auslösung je Spielstand: kurze Meldung (Z.meta.reakt69, nur Erweiterung).
   3) Vier Gaben für Build-Richtungen (mutationen.js, Familie „Zustände“ neu): Zunder (Brand), Alchemist (Reaktionen),
      Fallensteller (Fallen/Fesseln), Hetzjagd (Fernkampf gegen Zustände).
   Schichten über Z.haken (außen): hitEnemy, killEnemy, addStatus, cardExtraHTML. Online-Gast rechnet keine Reaktionen.
   Abschalten (Prüfstand „vorher“): Z.syn69.an = false. Prüfhilfe: Z.syn69.{stat, hinweise(it), aktiv(slot), bereit(), gibt(it)}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.syn69 || !Z.haken) return;
  const U = Z.U, FX = Z.fx, A = Z.audio, L = v => Z.L(v);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const S69 = (Z.syn69 = { an: true, stat: { splitter: 0, giftbrand: 0, aderlass: 0, zunder: 0, hinweis: 0, karte: 0 } });
  const GOLD = "#ffd27a";
  const SLOTS = ["a1", "a2", "s1", "s2"];

  /* ---------- Reaktionen ---------- */
  const R = {
    splitter: { n: ["Splitterbruch", "Shatter"], col: "#e4f0e8", ico: "❄",
      d: ["Frost + schwerer Treffer: das Eis zerspringt, Splitter treffen Gegner daneben (40 %) und verlangsamen sie.", "Frost + heavy hit: the ice shatters, shards hit nearby foes (40%) and slow them."],
      k: ["Frost + schwerer Treffer", "frost + heavy hit"] },
    giftbrand: { n: ["Giftbrand", "Toxic Blaze"], col: "#c0d050", ico: "✹",
      d: ["Gift (ab 3 Stapeln) + Brand: der Giftnebel verpufft – Schaden nach Giftstapeln, Nachbarn werden vergiftet und entzündet.", "Poison (3+ stacks) + burn: the venom flashes – damage by poison stacks, neighbours get poisoned and ignited."],
      k: ["Gift + Brand", "poison + burn"] },
    aderlass: { n: ["Aderlass", "Bloodletting"], col: "#e0545a", ico: "♦",
      d: ["Blutung (ab 2 Stapeln) + kritischer Treffer: die Wunde reißt auf – Sofortschaden nach Blutungsstapeln, Blutung beginnt neu.", "Bleed (2+ stacks) + critical hit: the wound tears open – instant damage by bleed stacks, bleeding restarts."],
      k: ["Blutung + Krit", "bleed + crit"] }
  };
  S69.R = R;
  const gast = () => !!(Z.online && Z.online.S && Z.online.S.role === "guest" && Z.online.S.playing);
  const now = () => (Z.player && Z.player.time) || (Z.run && Z.run.time) || 0;
  const alive = e => e && !e.dead && !e.dummy && !(e.intro > 0);
  const mutHat = (P, id) => !!(Z.mut && Z.mut.hat && P && Z.mut.hat(P, id));
  const spielerVon = o => (o && o.src === "koop" && Z.koop && Z.koop.p2) || Z.player;
  const cx = e => e.x + e.w / 2, cy = e => e.y + e.h / 2;
  function nachbarn(e, r, n) {
    const out = [];
    for (const q of Z.enemies) if (q !== e && alive(q) && Math.hypot(cx(q) - cx(e), cy(q) - cy(e)) < r + q.w / 2) out.push(q);
    out.sort((a, b) => Math.hypot(cx(a) - cx(e), cy(a) - cy(e)) - Math.hypot(cx(b) - cx(e), cy(b) - cy(e)));
    return n ? out.slice(0, n) : out;
  }
  function entdeckt(id) {
    const M = Z.meta; if (!M) return;
    const k = M.reakt69 || (M.reakt69 = {});
    if (k[id]) { k[id]++; return; }
    k[id] = 1;
    const r = R[id];
    if (Z.toast) Z.toast('<b style="color:' + GOLD + '">⟡ ' + L(["Reaktion entdeckt: ", "Reaction discovered: "]) + esc(L(r.n)) + "</b><br><small>" + esc(L(r.d)) + "</small>", 4200);
  }
  function zeig(e, id, gross) {
    const r = R[id];
    FX.text(cx(e), e.y - 14, L(r.n) + "!", r.col, !!gross);
  }
  /* Stärke und Abklingzeit (Gabe Alchemist: +25 %, Abklingzeit −30 %; W69-Prüfstand: mit +40 % und halber Abklingzeit hob Drachenzahn + Brandrune den Index von 1,27 auf 1,49) */
  const kraft = P => (mutHat(P, "alchemie") ? 1.25 : 1);
  const abkl = (P, s) => (mutHat(P, "alchemie") ? s * 0.7 : s);
  function bereitAm(e, id, P, s) {
    const t = now(), m = e._r69 || (e._r69 = {});
    if (m[id] && t < m[id]) return false;
    m[id] = t + abkl(P, s); return true;
  }
  function splitter(e, dmg, P, hit) {
    const x = cx(e), y = cy(e), k = kraft(P);
    S69.stat.splitter++;
    FX.ring(x, y, 54, "#e4f0e8", 0.32, 3);
    FX.ring(x, y, 34, "#a8d8c0", 0.26, 2);
    FX.burst(x, y, 22, { col: ["#ffffff", "#e4f0e8", "#b8e0cc", "#c8d0cc"], sp: 230, life: 0.55, size: 2.4, kind: "shard", g: 420 });
    A.play("glass", { vol: 0.55, rate: 0.7, x });
    zeig(e, "splitter", true); entdeckt("splitter");
    for (const q of nachbarn(e, 64)) {
      hit(q, Math.max(1, dmg * 0.4 * k), { src: "skill", r69: true, kb: 90, dir: U.sign(cx(q) - x) || 1 });
      if (!q.dead) { Z.addStatus(q, "slow", 2.5); FX.burst(cx(q), cy(q), 6, { col: ["#ffffff", "#b8e0cc"], sp: 90, life: 0.35, size: 1.8, kind: "shard", g: 300 }); }
    }
  }
  function giftbrand(e, P, hit) {
    const st = e.st, n = st.poisonN || 0, base = e.dotBase || 5, k = kraft(P), x = cx(e), y = cy(e);
    S69.stat.giftbrand++;
    FX.burst(x, y, 16, { col: ["#8aa040", "#b8d04a", "#6a7a30"], sp: 70, life: 1.0, size: 5, kind: "smoke", g: -40 });
    FX.burst(x, y, 18, { col: ["#ffb040", "#ff7a2a", "#d8e070"], sp: 180, life: 0.45, size: 2.4, kind: "spark", add: true });
    FX.ring(x, y, 50, "#c0d050", 0.3, 3);
    A.play("explode", { vol: 0.35, rate: 1.25, x });
    zeig(e, "giftbrand", true); entdeckt("giftbrand");
    hit(e, Math.max(1, 0.7 * n * base * k), { src: "skill", r69: true, kb: 40, col: "#c0d050" }); /* W69-Prüfstand: 0,8 → 0,7 (Drachenzahn + Brandrune + Alchemist lag bei Index 1,50) */
    for (const q of nachbarn(e, 54)) {
      hit(q, Math.max(1, 0.35 * n * base * k), { src: "skill", r69: true, kb: 60, dir: U.sign(cx(q) - x) || 1 });
      if (!q.dead) { Z.addStatus(q, "poison", 2); Z.addStatus(q, "burn", 1); }
    }
  }
  function aderlass(e, n, P, hit) {
    const base = e.dotBase || 5, k = kraft(P), x = cx(e), y = cy(e);
    S69.stat.aderlass++;
    FX.burst(x, y, 16, { col: ["#e0545a", "#a01818", "#ff8a7a"], sp: 160, life: 0.45, size: 2, kind: "drop", g: 380 });
    FX.ring(x, y, 26, "#e0545a", 0.25, 2);
    zeig(e, "aderlass", false); entdeckt("aderlass");
    hit(e, Math.max(1, 0.9 * n * base * k), { src: "skill", r69: true, kb: 0, col: "#e0545a" });
    if (!e.dead && e.st) e.st.bleed = 4;
  }

  /* ---------- Treffer-Schicht: Reaktionen und neue Gaben ---------- */
  Z.haken.aussen("hitEnemy", "w69synergie", function (a, weiter) {
    const e = a[0], o = a[2] || {};
    if (!S69.an || !e || e.dead || typeof a[1] !== "number" || o.dot || o.r69 || gast()) return weiter(a);
    const P = spielerVon(o), st = e.st || {};
    const vorFrost = e.frozenT > 0, vorBlut = st.bleedN || 0, vorRoot = st.root || 0, vorSlow = st.slow || 0;
    const ding = o.it && P && P.slots && (o.it === P.slots.s1 || o.it === P.slots.s2);
    const skill = o.src === "skill" || ding || (o.src === "ranged" && !o.it);
    let m = 1;
    if (P && P.mut && P.mut.length && !e.dummy) {
      if (mutHat(P, "zunder") && st.burn > 0) m *= 1.2;
      if (mutHat(P, "fallensteller") && skill && (vorRoot > 0 || vorSlow > 0 || e.frozenT > 0)) m *= 1.35;
      if (mutHat(P, "hetzjagd") && o.src === "ranged" && o.it && !ding && (st.burn > 0 || st.poison > 0 || st.bleed > 0 || st.slow > 0 || e.frozenT > 0)) {
        m *= 1.2; if (st.burn > 0) st.burn = Math.min(4, st.burn + 0.5); if (st.poison > 0) st.poison = Math.min(6, st.poison + 0.5); if (st.bleed > 0) st.bleed = Math.min(5, st.bleed + 0.5);
      }
    }
    if (m !== 1) { a = a.slice(); a[1] = a[1] * m; }
    const self = this, dmg = a[1];
    const r = weiter(a);
    try {
      const hit = (q, d, oo) => Z.hitEnemy.call(self, q, d, oo);
      if (P && mutHat(P, "fallensteller") && e.st && !e.dead) {
        if ((e.st.root || 0) > vorRoot + 0.05) e.st.root += 0.5;
        if ((e.st.slow || 0) > vorSlow + 0.05) e.st.slow += 0.5;
      }
      /* Splitterbruch: gefrorener Gegner, schwerer Treffer (Eis zerspringt in werkzeuge.js) */
      if (vorFrost && o.heavy && !(e.frozenT > 0)) splitter(e, dmg, P, hit);
      /* Giftbrand: Gift ab 3 Stapeln trifft auf Brand */
      if (!e.dead && e.st && e.st.burn > 0 && (e.st.poisonN || 0) >= 3 && bereitAm(e, "giftbrand", P, 3)) giftbrand(e, P, hit);
      /* Aderlass: kritischer Treffer auf schon Blutende */
      if (!e.dead && o.crit && vorBlut >= 2 && e.st && e.st.bleed > 0 && bereitAm(e, "aderlass", P, 2.5)) aderlass(e, vorBlut, P, hit);
    } catch (err) { console.error("synergie69", err); }
    return r;
  });
  /* Zunder: Brand springt beim Tod auf bis zu zwei Nachbarn über */
  Z.haken.aussen("killEnemy", "w69zunder", function (a, weiter) {
    const e = a[0], brennt = e && !e.dead && e.st && e.st.burn > 0, lvl = brennt ? e.st.burnLvl || 1 : 0;
    const r = weiter(a);
    try {
      const P = Z.player;
      if (S69.an && brennt && !gast() && !e.dummy && P && mutHat(P, "zunder")) {
        const ns = nachbarn(e, 100, 2);
        for (const q of ns) { Z.addStatus(q, "burn", lvl); FX.burst(cx(q), cy(q), 8, { col: ["#ff8a3a", "#ffd27a"], sp: 90, life: 0.4, size: 2.2, kind: "glow", add: true }); }
        if (ns.length) { S69.stat.zunder++; FX.ring(cx(e), cy(e), 40, "#ff8a3a", 0.3, 2); }
      }
    } catch (err) { console.error("synergie69", err); }
    return r;
  });
  /* Fallensteller: Fesseln und Verlangsamung von Fallen/Fähigkeiten halten 0,5 s länger (Aufrufe über Z.addStatus) */
  Z.haken.aussen("addStatus", "w69fallen", function (a, weiter) {
    const t = a[0], k = a[1];
    if (S69.an && !a[3] && (k === "root" || k === "slow") && t && t.st && Z.player && mutHat(Z.player, "fallensteller") && typeof a[2] === "number") { a = a.slice(); a[2] += 0.5; }
    return weiter(a);
  });

  /* ---------- Was ein Gegenstand kann (für die Anzeige) ---------- */
  const IDS = {
    burn: ["glutaxt", "feuerkugel", "phiolen", "brandtopf", "feuerturm", "lavaschild", "sprengphiole", "pulverfass", "klebebombe", "streubombe"],
    poison: ["drachenzahn", "giftwolke", "drachenatem", "saeurephiole", "demonenklaue"],
    bleed: ["sicheln", "krallen", "krummsaebel", "messerfaecher", "kraehenfuesse", "blinkstein", "wurfmesser", "splittergranate", "zweihaender"],
    frost: ["frostgranate", "frostschild", "eiszapfen"],
    root: ["netzdruese", "ranken", "baerenfalle", "kraehenfuesse"],
    slow: ["frostschild", "eiszapfen", "kraehenfuesse", "bolzenwerfer"]
  };
  const SCHWER = ["kriegshammer", "riesenkeule", "flegel", "steinfaust", "zweihaender", "anker", "sense"];
  const ZN = { burn: ["Brand", "burn"], poison: ["Gift", "poison"], bleed: ["Blutung", "bleed"], frost: ["Frost", "frost"], root: ["Fesseln", "roots"], slow: ["Verlangsamung", "slow"], stun: ["Betäubung", "stun"] };
  const ZADJ = { burn: ["Brennende", "burning foes"], poison: ["Vergiftete", "poisoned foes"], bleed: ["Blutende", "bleeding foes"], stun: ["Betäubte", "stunned foes"] };
  const KRIT = { burning: ["burn"], poisoned: ["poison"], bleeding: ["bleed"], stunned: ["stun", "root", "frost"] };
  const def = it => (it && Z.itemDef ? Z.itemDef(it) : null);
  const name = it => { const d = def(it); return Z.itemTitle ? Z.itemTitle(it) : d ? L(d.n) : "?"; };
  const runeHat = (it, r) => !!(it && it.runes && it.runes.indexOf(r) >= 0);
  const affHat = (it, a) => !!(it && it.aff && it.aff.indexOf(a) >= 0);
  function gibt(it) {
    const d = def(it), o = {}; if (!d) return o;
    const add = e => { if (e) for (const k in e) if (e[k] && ZN[k]) o[k] = 1; };
    add(d.eff); if (d.shoot) add(d.shoot.eff); if (d.shield) add(d.shield.bashEff); if (d.combo) d.combo.forEach(c => add(c.eff));
    for (const k in IDS) if (IDS[k].indexOf(it.id) >= 0) o[k] = 1;
    const tg = (d.tags || []).join(" ");
    if (/Feuer/.test(tg)) o.burn = 1; if (/Gift/.test(tg)) o.poison = 1; if (/Blutung|blutung/.test(tg)) o.bleed = 1; if (/Frost/.test(tg)) o.frost = 1;
    if (affHat(it, "brennend") || runeHat(it, "brand")) o.burn = 1;
    if (affHat(it, "giftig") || runeHat(it, "gift")) o.poison = 1;
    if (affHat(it, "blutig")) o.bleed = 1;
    if (affHat(it, "betaeubend")) o.stun = 1;
    return o;
  }
  const waffe = it => { const d = def(it); return !!(d && it.type !== "skill" && d.kind !== "shield" && (d.combo || d.shoot)); };
  const schwer = it => { const d = def(it); return !!(d && it.type !== "skill" && d.kind === "melee" && (SCHWER.indexOf(it.id) >= 0 || d.superArmor || runeHat(it, "wucht") || affHat(it, "wuchtig"))); };
  function kritAuf(it) {
    const d = def(it), o = {}; if (!waffe(it)) return o;
    const cs = [d.crit].concat(d.combo ? d.combo.map(c => c.crit) : []);
    for (const c of cs) if (c && KRIT[c]) for (const k of KRIT[c]) o[k] = c;
    return o;
  }
  function kritStark(it) {
    const d = def(it); if (!waffe(it)) return false;
    const cs = [d.crit].concat(d.combo ? d.combo.map(c => c.crit) : []);
    return cs.some(c => c === "always" || c === "afterRoll" || c === "backstab" || c === "bleeding") || affHat(it, "kritisch") || affHat(it, "meuchelnd") || runeHat(it, "krit");
  }
  S69.gibt = gibt;

  /* Beziehungen zwischen x (Kandidat oder getragen) und y (anderes getragenes Teil) */
  function bezug(x, y) {
    const out = [], gx = gibt(x), gy = gibt(y), kx = kritAuf(x), ky = kritAuf(y);
    const krit = (w, q, k) => out.push({ art: "krit", p: 2, ohneMit: 1, t: L(["{w} trifft {z} kritisch ({q}: {s})", "{w} crits {z} ({q}: {s})"]).replace("{w}", name(w)).replace("{z}", L(ZADJ[k === "frost" || k === "root" ? "stun" : k] || ZADJ.stun)).replace("{q}", name(q)).replace("{s}", L(ZN[k])) });
    for (const k in ky) if (gx[k]) { krit(y, x, k); break; }
    for (const k in kx) if (gy[k]) { krit(x, y, k); break; }
    const re = id => out.push({ art: "reakt", p: 3, id, t: L(R[id].n) + " – " + L(R[id].k) });
    if ((gx.frost && schwer(y)) || (gy.frost && schwer(x))) re("splitter");
    if ((gx.poison && gy.burn) || (gx.burn && gy.poison)) re("giftbrand");
    if ((gx.bleed && kritStark(y)) || (gy.bleed && kritStark(x))) re("aderlass");
    return out;
  }
  /* Paarungen (kampfkunst.js), die mit x im Platz s aktiv wären / sind, mit den nötigen Partnern */
  function paarungen(P, x, s) {
    const SYN = Z.SYNERGIES || [], out = [];
    if (!P || !P.slots || !SYN.length) return out;
    const alt = P.slots[s], ok = q => { try { return !!q.ok(); } catch (_) { return false; } };
    let mit = [];
    try {
      P.slots[s] = x; const an = SYN.filter(ok);
      for (const q of an) {
        const partner = [];
        for (const k of SLOTS) { if (k === s || !P.slots[k]) continue; const y = P.slots[k]; P.slots[k] = null; const weg = !ok(q); P.slots[k] = y; if (weg) partner.push(y); }
        P.slots[s] = null; const ohne = ok(q); P.slots[s] = x;
        if (!ohne) mit.push({ q, partner });
      }
    } finally { P.slots[s] = alt; }
    for (const m of mit) out.push(m);
    return out;
  }
  const ALLG = { klingenwechsel: 1, fernmeister: 1 };
  const kurzD = q => L(q.d).replace(/^[^:]{0,60}:\s*/, "");
  /* Gaben, die zu x passen */
  function gabenBezug(P, x) {
    const out = [], g = gibt(x), d = def(x); if (!P || !P.mut || !P.mut.length || !d) return out;
    const gb = (id, txt) => { const G = Z.mut.liste.filter(q => q.id === id)[0]; if (G && mutHat(P, id)) out.push({ art: "gabe", p: 1, t: L(["Gabe ", "Gift "]) + L(G.n) + " – " + txt }); };
    if (g.burn) gb("zunder", L(["Brand springt über", "burn spreads"]));
    if ((g.root || g.slow || g.frost) && x.type === "skill") gb("fallensteller", L(["+35 % auf Gefesselte", "+35% vs rooted"]));
    if (d.kind === "ranged" && x.type !== "skill") { gb("hetzjagd", L(["+20 % gegen Zustände", "+20% vs afflicted"])); gb("scharfschuetze", L(["+35 % auf Abstand", "+35% at range"])); }
    if (g.frost || g.stun || g.root) gb("eisengriff", L(["Kontrolle hält länger", "control lasts longer"]));
    if ((g.burn || g.poison || g.bleed) && Z.has && Z.has("giftmeister") && Z.BLESS && Z.BLESS.giftmeister) out.push({ art: "gabe", p: 1, t: L(["Segen ", "Blessing "]) + L(Z.BLESS.giftmeister.n) + " – " + L(["Zustände doppelt", "afflictions doubled"]) });
    return out;
  }
  /* Hinweise für einen Kandidaten (nicht getragen): beste Ziel-Hand, neue Paarungen, Bezüge zu Getragenem */
  function hinweise(it) {
    const P = Z.player, d = def(it); if (!P || !P.slots || !d) return [];
    const plaetze = it.type === "skill" ? ["s1", "s2"] : ["a1", "a2"];
    if (plaetze.some(s => P.slots[s] === it)) return aktivVon(plaetze.filter(s => P.slots[s] === it)[0]);
    const out = [], seen = {};
    const SYN = Z.SYNERGIES || [], jetzt = {}; for (const q of SYN) if (Z.synActive && Z.synActive(q.id)) jetzt[q.id] = 1;
    for (const s of plaetze) for (const m of paarungen(P, it, s)) {
      if (jetzt[m.q.id] || seen["p" + m.q.id]) continue; seen["p" + m.q.id] = 1;
      const partner = m.partner.filter(y => y !== P.slots[s]);
      out.push({ art: "paar", p: ALLG[m.q.id] ? 1.5 : 4, mit: partner.length ? partner.map(name).join(" + ") : "", t: L(["Paarung ", "Pairing "]) + L(m.q.n) + " – " + kurzD(m.q), statt: P.slots[s] && m.partner.indexOf(P.slots[s]) < 0 ? s : null });
    }
    for (const s of SLOTS) { const y = P.slots[s]; if (!y || y === it) continue; for (const b of bezug(it, y)) { const k = b.art + (b.id || b.t); if (seen[k]) continue; seen[k] = 1; b.mit = b.ohneMit ? "" : name(y); out.push(b); } }
    for (const b of gabenBezug(P, it)) out.push(b);
    out.sort((a, b) => b.p - a.p);
    return out;
  }
  /* aktive Verbindungen eines getragenen Teils */
  function aktivVon(s) {
    const P = Z.player, it = P && P.slots && P.slots[s]; if (!it) return [];
    const out = [], seen = {};
    for (const m of paarungen(P, it, s)) if (Z.synActive && Z.synActive(m.q.id)) out.push({ art: "paar", p: 4, an: 1, mit: m.partner.map(name).join(" + "), t: L(["Paarung ", "Pairing "]) + L(m.q.n) + " – " + kurzD(m.q) });
    for (const k of SLOTS) { const y = P.slots[k]; if (!y || k === s) continue; for (const b of bezug(it, y)) { const kk = b.art + (b.id || b.t); if (seen[kk]) continue; seen[kk] = 1; b.mit = b.ohneMit ? "" : name(y); b.an = 1; out.push(b); } }
    /* Reaktion allein aus diesem Teil (z. B. Sicheln: Blutung + Krit) */
    const g = gibt(it);
    if (g.bleed && kritStark(it) && !seen.reaktaderlass) out.push({ art: "reakt", p: 3, an: 1, id: "aderlass", mit: "", t: L(R.aderlass.n) + " – " + L(R.aderlass.k) });
    if (g.poison && g.burn && !seen.reaktgiftbrand) out.push({ art: "reakt", p: 3, an: 1, id: "giftbrand", mit: "", t: L(R.giftbrand.n) + " – " + L(R.giftbrand.k) });
    for (const b of gabenBezug(P, it)) { b.an = 1; out.push(b); }
    out.sort((a, b) => b.p - a.p);
    return out;
  }
  S69.hinweise = hinweise; S69.aktiv = aktivVon;
  /* bereite Reaktionen mit der jetzigen Ausrüstung */
  function bereit() {
    const P = Z.player; if (!P || !P.slots) return [];
    const its = SLOTS.map(s => P.slots[s]).filter(Boolean), g = {}; its.forEach(it => Object.assign(g, gibt(it)));
    const o = [];
    if (g.frost && its.some(schwer)) o.push("splitter");
    if (g.poison && g.burn) o.push("giftbrand");
    if (g.bleed && its.some(kritStark)) o.push("aderlass");
    return o;
  }
  S69.bereit = bereit;

  /* ---------- Darstellung ---------- */
  const ART_ICO = { paar: "⟡", reakt: "✦", krit: "✧", gabe: "◇" };
  function zeile(b) {
    const col = b.art === "reakt" && b.id ? R[b.id].col : GOLD;
    return '<li class="s69-' + b.art + (b.an ? " an" : "") + '"><b style="color:' + col + '">' + ART_ICO[b.art] + "</b> " + (b.mit ? '<i>' + esc(b.mit) + ":</i> " : "") + esc(b.t) + (b.statt ? ' <small>(' + esc(L(["statt ", "instead of "])) + esc(name(Z.player.slots[b.statt])) + ")</small>" : "") + "</li>";
  }
  function block(list, kopf, max) {
    if (!list.length) return "";
    const n = max || 3, mehr = list.length - n;
    return '<div class="syn69"><div class="s69-kopf">⟡ ' + esc(kopf) + '</div><ul>' + list.slice(0, n).map(zeile).join("") + (mehr > 0 ? '<li class="s69-mehr">+' + mehr + L([" weitere", " more"]) + "</li>" : "") + "</ul></div>";
  }
  /* Fundkarte */
  Z.haken.aussen("cardExtraHTML", "w69synergie", function (a, weiter) {
    const h = weiter(a) || "";
    try {
      const it = a[0]; if (!it || !it.id || !Z.player || !Z.run) return h;
      const P = Z.player, getragen = SLOTS.some(s => P.slots && P.slots[s] === it);
      const l = getragen ? [] : hinweise(it);
      if (!l.length) return h;
      S69.stat.hinweis++;
      return h + block(l, L(["Passt zu deiner Ausrüstung", "Fits your gear"]), 3);
    } catch (err) { console.error("synergie69", err); return h; }
  });
  /* Pausenmenü: volle und kurze Karte (ui.js ruft Z.syn69.karteHTML / kurzHTML) */
  S69.karteHTML = function (it, s) {
    try { const l = aktivVon(s); if (!l.length) return ""; S69.stat.karte++; return block(l, L(["Wirkt zusammen", "Works together"]), 4); } catch (err) { console.error("synergie69", err); return ""; }
  };
  S69.kurzHTML = function (it, s) {
    try { const l = aktivVon(s); if (!l.length) return ""; const b = l[0]; return '<div class="as-z s69-kurz"><b>⟡</b> ' + esc(b.art === "paar" ? b.t.replace(/ – .*$/, "") : b.art === "reakt" ? L(R[b.id].n) : b.mit ? b.mit : b.t.replace(/ – .*$/, "")) + (l.length > 1 ? " +" + (l.length - 1) : "") + "</div>"; } catch (err) { return ""; }
  };
  S69.selbstHTML = function () {
    try {
      const b = bereit(); if (!b.length) return "";
      return "<h4>" + esc(L(["Reaktionen bereit", "Reactions ready"])) + '</h4><ul class="ag-liste syn69-liste">' + b.map(id => '<li><b style="color:' + R[id].col + '">' + R[id].ico + " " + esc(L(R[id].n)) + "</b>: " + esc(L(R[id].d)) + "</li>").join("") + "</ul>";
    } catch (err) { return ""; }
  };
  /* Wandlungsschrein: passt die Gabe zur Ausrüstung? (mutationen.js ruft Z.mutKarteExtra(id)) */
  const GABE_PASST = {
    zunder: () => bereitGibt("burn"), alchemie: () => bereit().length > 0, fallensteller: () => ["s1", "s2"].some(s => { const g = gibt(Z.player.slots[s]); return g.root || g.slow || g.frost; }),
    hetzjagd: () => ["a1", "a2"].some(s => { const d = def(Z.player.slots[s]); return d && d.kind === "ranged"; }) && (bereitGibt("burn") || bereitGibt("poison") || bereitGibt("bleed") || bereitGibt("frost")),
    scharfschuetze: () => ["a1", "a2"].some(s => { const d = def(Z.player.slots[s]); return d && d.kind === "ranged"; }),
    querschlaeger: () => ["a1", "a2"].some(s => { const d = def(Z.player.slots[s]); return d && d.kind === "ranged"; }),
    frostbiss: () => bereitGibt("frost"), eisengriff: () => bereitGibt("stun") || bereitGibt("root") || bereitGibt("frost"),
    gegenstoss: () => ["a1", "a2"].some(s => { const d = def(Z.player.slots[s]); return d && d.kind === "shield"; }),
    resonanz: () => !!(Z.player.slots.s1 && Z.player.slots.s2), runenhunger: () => ["a1", "a2"].some(s => (((Z.player.slots[s] || {}).runes) || []).length > 0)
  };
  function bereitGibt(k) { const P = Z.player; return !!(P && P.slots && SLOTS.some(s => P.slots[s] && gibt(P.slots[s])[k])); }
  Z.mutKarteExtra = function (id) {
    try { const f = GABE_PASST[id]; if (!S69.an || !f || !Z.player || !f()) return ""; return '<em class="s69-gabe">⟡ ' + esc(L(["Passt zu deiner Ausrüstung", "Fits your gear"])) + "</em>"; } catch (err) { return ""; }
  };
  /* Schriftrollen-Wahl: Paarung, deren Teile alle in dieser Farbe sind */
  if (Z.ui && Z.ui.scrollChoice) {
    const sc0 = Z.ui.scrollChoice;
    Z.ui.scrollChoice = function () {
      const r = sc0.apply(this, arguments);
      const mal = () => {
        const box = document.querySelector("#modal .rollenwahl"); if (!box || box.dataset.s69) return !!box; box.dataset.s69 = "1";
        const P = Z.player; if (!P || !P.slots) return true;
        const syn = (Z.SYNERGIES || []).filter(q => Z.synActive && Z.synActive(q.id));
        box.querySelectorAll(".rollen button[data-arg]").forEach(b => {
          const st = b.dataset.arg, teile = [];
          for (const q of syn) {
            const its = []; for (const s of SLOTS) { const y = P.slots[s]; if (!y) continue; P.slots[s] = null; let weg = false; try { weg = !q.ok(); } catch (_) {} P.slots[s] = y; if (weg) its.push(y); }
            if (its.length >= 2 && its.every(y => Z.itemStat(y) === st)) teile.push(L(q.n));
          }
          const re = bereit().filter(id => { const its = SLOTS.map(s => P.slots[s]).filter(Boolean).filter(y => { const g = gibt(y); return id === "splitter" ? g.frost || schwer(y) : id === "giftbrand" ? g.poison || g.burn : g.bleed || kritStark(y); }); return its.length >= 2 && its.every(y => Z.itemStat(y) === st); }).map(id => L(R[id].n));
          const alle = teile.concat(re); if (!alle.length) return;
          const sm = document.createElement("small"); sm.className = "s69-rolle"; sm.textContent = "⟡ " + L(["stärkt beide Teile: ", "boosts both parts: "]) + alle.join(", "); b.appendChild(sm);
        });
        return true;
      };
      if (!mal()) { let n = 0; const iv = setInterval(() => { if (mal() || ++n > 40) clearInterval(iv); }, 250); }
      return r;
    };
  }
  /* Gestaltung: Gold/Glut, kein Blau */
  const css = document.createElement("style");
  css.textContent = [
    ".syn69{margin:5px 0 2px;padding:4px 7px 4px;border-left:2px solid #e5b454;background:linear-gradient(90deg,rgba(229,180,84,.11),rgba(229,180,84,0));border-radius:0 6px 6px 0}",
    ".syn69 .s69-kopf{font-size:11px;letter-spacing:.05em;color:#ffd27a;font-weight:800;text-transform:uppercase}",
    ".syn69 ul{list-style:none;margin:2px 0 0;padding:0;font-size:12px;line-height:1.3}.syn69 li{margin:1px 0;color:#efe2c8}.syn69 li i{font-style:normal;color:#e8c890}.syn69 li small{color:#b8a890}",
    ".syn69 li.an b{text-shadow:0 0 6px rgba(255,170,80,.7)}.syn69 .s69-mehr{color:#b8a890;font-size:11px}",
    "body.kampfnah #card>.syn69{display:none}",
    ".s69-kurz{color:#ffd27a}.s69-kurz b{color:#ff9a4a}",
    ".s69-rolle{display:block;color:#ffd27a;font-weight:700;margin-top:2px}",
    ".mutwahl .mut-karte .s69-gabe{color:#ffd27a;font-size:11.5px;font-style:normal}",
    ".syn69-liste li{font-size:12.5px}"
  ].join("\n");
  document.head.appendChild(css);

  /* ---------- Gaben (mutationen.js: Z.mut.neu) ---------- */
  if (Z.mut && Z.mut.neu) {
    Z.mut.neu({ id: "zunder", f: "elem", n: ["Zunder", "Tinder"], d: ["Treffer auf Brennende +20 %. Stirbt ein Brennender, springt sein Brand auf bis zu 2 Gegner daneben über.", "Hits on burning foes +20%. When a burning foe dies, its fire jumps to up to 2 nearby foes."] },
      "elem", { n: ["Zustände", "Afflictions"], col: "#d0708a", ico: "✹" });
    Z.mut.neu({ id: "alchemie", f: "elem", n: ["Alchemist", "Alchemist"], d: ["Reaktionen (Splitterbruch, Giftbrand, Aderlass) wirken 25 % stärker und laden 30 % schneller nach.", "Reactions (Shatter, Toxic Blaze, Bloodletting) are 25% stronger and recharge 30% faster."] });
    Z.mut.neu({ id: "fallensteller", f: "cc", n: ["Fallensteller", "Trapper"], d: ["Gefesselte, verlangsamte oder gefrorene Gegner nehmen +35 % Schaden von Fähigkeiten; Fesseln und Verlangsamung halten 0,5 s länger.", "Rooted, slowed or frozen foes take +35% damage from skills; roots and slows last 0.5 s longer."] });
    Z.mut.neu({ id: "hetzjagd", f: "fern", n: ["Hetzjagd", "Hounding"], d: ["Fernkampftreffer auf Gegner mit Brand, Gift, Blutung oder Frost: +20 %, der Zustand hält etwas länger.", "Ranged hits on foes with burn, poison, bleed or frost: +20%, and the affliction lasts a little longer."] });
  }
  /* Angebot: Zustands-Gaben häufiger, wenn Zustandsquellen getragen werden */
  Z.mutGewichte = function (P, w) {
    if (!P || !P.slots) return;
    let n = 0; for (const s of SLOTS) { const g = gibt(P.slots[s]); if (g.burn || g.poison || g.bleed || g.frost) n++; }
    w.elem = (w.elem || 0.5) + 0.9 * n;
  };
})();
