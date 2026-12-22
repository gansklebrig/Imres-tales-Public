/* W101 gezielte Aufbauten zu den drei unbestätigten W98-Beobachtungen (braucht gezielt98.js: Prüfstrecke) – Schritt-Modus,
   Messung je Spieltakt (vor Z.updateProjs): tiefste Überlappung mit Fels, Luftzeit, Treffer.
   window.__g101.alle() → { fall: Messwerte } */
window.__g101 = (() => {
  const T = Z.TILE, W = Z.world, C = Z.PC, w = window.__w98;
  let mess = null;
  Z.haken.vor("updateProjs", "g101-takt", function () { if (mess) try { mess(); } catch (e) { mess = null; console.error("G101", e); } });
  const step = n => { for (let i = 0; i < n; i++) { __z.step(1); Z.input.endFrame(); } };
  function messen(P, takte, jeTakt) {
    const m = { maxIn: 0, luft: 0, maxLuft: 0, takte: 0, treffer: 0, hp0: P.hp, xs: [] };
    const hp = { v: P.hp };
    mess = () => {
      m.takte++;
      if (!P.shadowForm && !P._mist) m.maxIn = Math.max(m.maxIn, w.tief(P));
      if (P.onGround || P.climbing || P.ledge) m.luft = 0; else { m.luft++; m.maxLuft = Math.max(m.maxLuft, m.luft); }
      if (P.hp < hp.v) m.treffer++; hp.v = P.hp;
      if (jeTakt) jeTakt(m);
    };
    step(takte); mess = null;
    m.maxIn = +m.maxIn.toFixed(2); m.maxLuft = +(m.maxLuft / 120).toFixed(2); m.x = +P.x.toFixed(2); m.feet = +(P.y + P.h).toFixed(2); m.g = !!P.onGround;
    return m;
  }
  /* a) Torhof: Kerbe unter der Decke – Decke 4 Kacheln über dem Boden, links daneben ein Block bis 3 Kacheln über dem Boden.
     Ezekiel springt in die Kerbe (Kopfstoß) und wird genau im Kopfstoß-Takt (oder ±2 Takte) getroffen: Rückstoß von beiden
     Seiten, kb 170–340, kbUp 0–460, mit und ohne force; dazu eine Variante mit Kante (Block oben frei). */
  function kerbe() {
    const R = { faelle: 0, maxIn: 0, schlimm: [] };
    for (const frei of [false, true]) for (const off of [-2, -1, 0, 1, 2]) for (const seite of [-1, 1]) for (const kb of [170, 340]) for (const kbUp of [0, 230, 460]) for (const force of [false, true]) {
      const [cx, ty] = w.strecke({});
      const lv = W.lv, P = Z.player;
      for (let tx = cx - 21; tx <= cx + 21; tx++) for (let k = 4; k <= 12; k++) lv.set(tx, ty - k, 1); /* Decke 4 Kacheln über dem Boden */
      lv.set(cx - 1, ty - 3, 1); /* Block unter der Decke links neben der Kerbe */
      if (frei) { lv.set(cx - 1, ty - 4, 0); lv.set(cx - 2, ty - 4, 0); lv.set(cx - 1, ty - 5, 0); } /* über dem Block frei: Kante greifbar */
      Z.godMode = false; P.hp = P.hpMax; P.iframe = 0;
      Object.assign(P, { x: cx * T, y: ty * T - P.h, vx: 0, vy: 0, face: -1 });
      step(4);
      Z.input.held.jump = true; Z.input.pressed.jump = true; Z.input.held.left = true; Z.input.pressed.left = true;
      let bump = -1, n = 0, getroffen = false; const prevVy = { v: 0 };
      const m = messen(P, 150, mm => {
        n++;
        if (bump < 0 && prevVy.v < -50 && Math.abs(P.vy) < 1 && !P.onGround) bump = n;
        prevVy.v = P.vy;
        if (!getroffen && bump >= 0 && n === bump + 2 + off) { getroffen = true; P.iframe = 0; P.hp = P.hpMax; Z.hurtPlayer(1, { x: P.x + P.w / 2 + seite * 10, kb, kbUp, force }); }
        if (n > 20) { Z.input.held.jump = false; Z.input.held.left = false; }
      });
      Z.input.held.jump = false; Z.input.held.left = false; Z.godMode = true;
      R.faelle++; if (m.maxIn > R.maxIn) R.maxIn = m.maxIn;
      if (m.maxIn > 0.6 && R.schlimm.length < 6) R.schlimm.push({ frei, off, seite, kb, kbUp, force, bump, getroffen, maxIn: m.maxIn });
    }
    return R;
  }
  /* a2) Kante hochziehen + Treffer mit force (Gefahren treffen auch an der Kante) in jedem Takt des Hochziehens */
  function kanteTreffer() {
    const R = { faelle: 0, maxIn: 0, gegriffen: 0, schlimm: [] };
    for (const hw of [4, 5]) for (const decke of [0, 2]) for (let off = 0; off < 30; off += 3) for (const seite of [-1, 1]) for (const kbUp of [0, 460]) {
      const [cx, ty] = w.strecke({ ceil: decke ? 8 : 0 });
      const lv = W.lv, P = Z.player;
      for (let tx = cx + 2; tx <= cx + 8; tx++) for (let k = 1; k <= hw; k++) lv.set(tx, ty - k, 1); /* Absatz hw Kacheln hoch */
      Z.godMode = false; P.hp = P.hpMax; P.iframe = 0;
      Object.assign(P, { x: cx * T + 2, y: ty * T - P.h, vx: 0, vy: 0, face: 1 });
      step(3);
      let n = 0, g0 = -1, done = false;
      Z.input.held.right = true; Z.input.pressed.right = true; Z.input.held.jump = true; Z.input.pressed.jump = true;
      const m = messen(P, 140, () => {
        n++; if (n > 25) Z.input.held.jump = false;
        if (P.ledge && g0 < 0) { g0 = n; R.gegriffen++; }
        if (!done && g0 >= 0 && n === g0 + off) { done = true; P.iframe = 0; P.hp = P.hpMax; Z.hurtPlayer(1, { x: P.x + P.w / 2 + seite * 10, kb: 340, kbUp, force: true, hazard: true }); }
      });
      Z.input.held.right = false; Z.input.held.jump = false; Z.godMode = true;
      R.faelle++; if (m.maxIn > R.maxIn) R.maxIn = m.maxIn;
      if (m.maxIn > 0.6 && R.schlimm.length < 6) R.schlimm.push({ hw, decke, off, seite, kbUp, g0, maxIn: m.maxIn });
    }
    return R;
  }
  /* b) Keller: schmale Stachelgrube (1 Kachel breit, Wand rechts) – hineinfallen, mit/ohne Unverwundbarkeit, mit Rolle/Hochschlag:
     nie länger als 1,5 s in der Luft, höchstens ein Treffer je 1,1 s, nie im Fels */
  function grube() {
    const R = { faelle: 0, maxLuft: 0, maxIn: 0, schlimm: [] };
    for (const ifr of [0, 0.5, 1.2]) for (const aktion of ["nichts", "rolle", "hoch", "rechts"]) for (const dx of [0, 3, 4]) {
      const [cx, ty] = w.strecke({});
      const lv = W.lv, P = Z.player;
      /* Grube: Boden ty, links Fels bis ty-2 (Rand), Grube bei cx (2 tief), Stacheln (3) auf dem Grubenboden, rechts Wand bis ty-6 */
      for (let tx = cx - 6; tx < cx; tx++) { lv.set(tx, ty - 1, 1); lv.set(tx, ty - 2, 1); }
      lv.set(cx, ty - 1, 3); lv.set(cx, ty - 2, 0);
      for (let k = 1; k <= 6; k++) lv.set(cx + 1, ty - k, 1);
      Z.godMode = false; P.hp = P.hpMax; P.iframe = 0;
      P.lastSafe = { x: (cx - 3) * T + T / 2 - P.w / 2, y: (ty - 2) * T - C.H };
      Object.assign(P, { x: cx * T + dx, y: (ty - 5) * T, vx: 0, vy: 0, iframe: ifr });
      let n = 0, letzt = -1e9, minAbst = 1e9; const hpv = { v: P.hp };
      const m = messen(P, 720, () => {
        n++; if (P.hp < hpv.v) { minAbst = Math.min(minAbst, n - letzt); letzt = n; } P.hp = Math.max(P.hp, P.hpMax * 0.5); hpv.v = P.hp;
        if (aktion === "rolle" && n % 40 === 5) { Z.input.pressed.roll = true; Z.input.held.roll = true; }
        else if (aktion === "hoch" && n % 30 === 5) { Z.input.held.up = true; Z.input.pressed.a1 = true; Z.input.held.a1 = true; }
        else if (aktion === "rechts") Z.input.held.right = true;
        else { Z.input.held.roll = false; Z.input.held.a1 = false; Z.input.held.up = false; }
      });
      for (const a of ["roll", "a1", "up", "right"]) Z.input.held[a] = false;
      Z.godMode = true;
      const abst = minAbst < 1e8 ? +(minAbst / 120).toFixed(3) : null; /* kürzester Abstand zweier Stachel-Treffer (s) */
      R.faelle++; R.maxLuft = Math.max(R.maxLuft, m.maxLuft); R.maxIn = Math.max(R.maxIn, m.maxIn); R.treffer = (R.treffer || 0) + m.treffer;
      if (abst != null) R.minAbstand = Math.min(R.minAbstand == null ? 99 : R.minAbstand, abst);
      if ((m.maxLuft > 1.5 || (abst != null && abst < 1.09) || m.maxIn > 0.6) && R.schlimm.length < 6) R.schlimm.push({ ifr, aktion, dx, luft: m.maxLuft, treffer: m.treffer, abst, maxIn: m.maxIn, feet: m.feet, x: m.x });
    }
    return R;
  }
  /* c) Schlund: auf einer Planke (2) und auf einer Leiter-Spitze (4) stehen, Füße 0–1,5 px tief (Rundung, Landung aus großer Höhe),
     ohne Runter: nie hindurchfallen; mit kurzen Sprüngen, Angriffen, Rolle, Treffer mit Rückstoß nach oben */
  function planke() {
    const R = { faelle: 0, durch: 0, schlimm: [] };
    for (const art of [2, 4]) for (const tiefe of [0, 0.4, 0.6, 0.82, 0.95]) for (const akt of ["stehen", "schub", "angriff", "rolle", "sprung", "treffer", "links"]) {
      const [cx, ty] = w.strecke({});
      const lv = W.lv, P = Z.player, pk = 4;
      for (let tx = cx - 3; tx <= cx + 3; tx++) lv.set(tx, ty - pk, art === 4 && tx !== cx ? 2 : art);
      if (art === 4) for (let k = 1; k < pk; k++) lv.set(cx, ty - k, 4); /* Leiter darunter, Spitze als Plattform */
      const top = (ty - pk) * T;
      Object.assign(P, { x: cx * T + T / 2 - P.w / 2, y: top - P.h + tiefe, vx: 0, vy: 0, onGround: true, onPlat: true, iframe: 0 });
      Z.godMode = false; P.hp = P.hpMax;
      let n = 0, minFeet = 1e9, maxFeet = 0;
      const m = messen(P, 240, () => {
        n++;
        const h = Z.input.held, p = Z.input.pressed;
        if (akt === "angriff" && n % 20 === 3) { p.a1 = true; h.a1 = true; } else h.a1 = false;
        if (akt === "rolle" && n % 50 === 3) { p.roll = true; h.roll = true; } else h.roll = false;
        if (akt === "sprung" && n % 60 === 3) { p.jump = true; h.jump = true; } else if (akt === "sprung" && n % 60 === 6) h.jump = false;
        if (akt === "treffer" && n % 100 === 3) { P.iframe = 0; P.hp = P.hpMax; Z.hurtPlayer(1, { x: P.x + P.w / 2 + 10, kb: 170, kbUp: 0 }); }
        if (akt === "links") h.left = n < 12;
        if (akt === "schub" && n === 2) P.vy = 4; /* kleiner Abwärtsschub (Schwerkraft eines Teilschritts, Rückstoß-Ende, Schwebe-Ende) */
        if (P.onGround) { maxFeet = Math.max(maxFeet, P.y + P.h); minFeet = Math.min(minFeet, P.y + P.h); }
      });
      for (const a of ["a1", "roll", "jump", "left"]) Z.input.held[a] = false;
      Z.godMode = true;
      const unten = P.y + P.h > top + 4 && Math.abs(P.x + P.w / 2 - (cx * T + T / 2)) < 3 * T;
      R.faelle++; if (unten) { R.durch++; if (R.schlimm.length < 8) R.schlimm.push({ art, tiefe, akt, feet: +(P.y + P.h).toFixed(2), top, x: +P.x.toFixed(1) }); }
    }
    return R;
  }
  /* c2) Leiter hochklettern bis oben und oben stehen bleiben (Leiter-Spitze ist eine Plattform): Füße genau auf der Kante? */
  function leiter() {
    const R = { faelle: 0, maxVersatz: 0, durch: 0, schlimm: [] };
    for (const hoch of [3, 4, 6]) for (const loslassen of [0, 6, 20]) for (const dt of [1, 2]) {
      const [cx, ty] = w.strecke({});
      const lv = W.lv, P = Z.player;
      for (let k = 1; k <= hoch; k++) lv.set(cx, ty - k, 4);
      for (let tx = cx - 4; tx <= cx + 4; tx++) if (tx !== cx) lv.set(tx, ty - hoch, 2);
      const top = (ty - hoch) * T;
      Object.assign(P, { x: cx * T + T / 2 - P.w / 2, y: ty * T - P.h, vx: 0, vy: 0, iframe: 0 });
      step(2);
      let n = 0, oben = -1, vers = 0;
      Z.input.held.up = true; Z.input.pressed.up = true;
      const m = messen(P, 300, () => {
        n++;
        if (oben < 0 && P.onGround && !P.climbing && P.y + P.h <= top + 1.5) oben = n;
        if (oben >= 0 && n === oben + loslassen) Z.input.held.up = false;
        if (oben >= 0 && P.onGround && !P.climbing) vers = Math.max(vers, Math.abs(P.y + P.h - top));
        if (oben >= 0 && n === oben + loslassen + 5 && dt === 2) P.vy = Math.max(P.vy, 3);
      });
      Z.input.held.up = false;
      const unten = oben >= 0 && P.y + P.h > top + 4;
      R.faelle++; R.maxVersatz = Math.max(R.maxVersatz, +vers.toFixed(3)); if (unten) R.durch++;
      if ((unten || vers > 0.01) && R.schlimm.length < 8) R.schlimm.push({ hoch, loslassen, dt, oben, vers: +vers.toFixed(3), feet: +(P.y + P.h).toFixed(2), top, cl: !!P.climbing });
    }
    return R;
  }
  function alle() { const s = Z.player; Z.settings.einstieg64 = false; const r = { kerbe: kerbe(), kanteTreffer: kanteTreffer(), grube: grube(), planke: planke(), leiter: leiter() }; Z.godMode = true; return r; }
  return { alle, kerbe, kanteTreffer, grube, planke, leiter };
})();
