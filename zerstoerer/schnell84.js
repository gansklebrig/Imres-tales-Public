/* Glut und Asche · W84 Schnell: Hintergrund nur dort malen, wo er durch die Mauer zu sehen ist (schnell84.js)
   Die Kachel-Chunks (Rückwand, Mauern, Fels) sind undurchsichtig – außer an Himmelskacheln und Fenster-/Gewölbeöffnungen,
   die beim Bau ausgestanzt werden. Liegen im Ausschnitt große Mauerflächen (Torhof: fast alles), wurden Himmel, ferne
   Ebene, Bilderbuchseite, Mittelgrund und Tierchen trotzdem über den ganzen Bildschirm gemalt und danach vollständig
   überdeckt. Jetzt: aus der Kachelkarte (Öffnungsmaske aus bild.js, um eine Kachel nach allen Seiten erweitert) wenige
   große Rechtecke in Bildschirmpixeln bestimmen (Zeilen-Spannen, gleiche Nachbarzeilen zusammengefasst, gecacht je
   Gebiet und Kachelausschnitt) und den Hintergrund nur darin malen (ein Clip aus ganzzahligen Rechtecken). Was außerhalb
   liegt, deckt die Mauer ohnehin vollständig – das Bild bleibt gleich. Viele kleine Öffnungen, wenig verdeckt, gedreht
   oder fremde Zeichenzustände: wie bisher (kein Clip).
   Schalter: gemeinsam mit „Schneller zeichnen (gleiches Bild)“ (Z.settings.schnell78); zusätzlich schaltet
   Z.settings.schnell84 = false nur diese Stufe ab (Prüfhilfe). Prüfhilfe: Z.schnell84.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.schnell84 || !Z.gfx) return;
  const G = Z.gfx;
  if (Z.settings && typeof Z.settings.schnell84 !== "boolean") Z.settings.schnell84 = true;
  const an = () => !Z.settings || (Z.settings.schnell84 !== false && Z.settings.schnell78 !== false);
  const RAND = 2; /* Bildschirmpixel Rand je Rechteck: Chunks liegen auf ganzen Pixeln, vergrößert mit weichen Kanten */
  const MAXR = 8, MIN_SPAR = 0.12; /* höchstens 8 Rechtecke; lohnt erst, wenn mindestens 12 % des Bildes verdeckt sind */
  const st = { clip: 0, voll: 0, aus: 0, rechtecke: 0, anteil: 0, speicherTeil: 0, speicherNachgeholt: 0 };

  /* Öffnungsmaske je Gebiet: 1 = Hintergrund kann hier durchscheinen. Himmelskacheln werden um eine Kachel nach allen
     Seiten erweitert (ausgebrochene Kanten des Nachbarfelses, Kachel-Haken), Bogen-/Gewölbefenster bleiben in ihren
     Kacheln (dort wird nur innerhalb ausgestanzt), Höhlenlöcher (runde Pinselstriche) wieder um eine Kachel erweitert. */
  let MK = null;
  function maske(PR, lv) {
    if (MK && MK.pr === PR && MK.lv === lv) return MK.m;
    const W = PR.W, H = PR.H, m = new Uint8Array(W * H), cl = PR.clear, wi = PR.win;
    const hoehle = (PR.comps || []).some(o => o.mode === "cave");
    const um = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) m[yy * W + xx] = 1; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (cl[i] || (y === 0 && lv.out)) um(x, y);
      else if (wi[i]) { if (hoehle) um(x, y); else m[i] = 1; }
    }
    MK = { pr: PR, lv, m }; return m;
  }

  /* Rechtecke (in Kacheln) der Bereiche, in denen der Hintergrund sichtbar sein kann – gecacht je Ausschnitt */
  let RC = null;
  function rechtecke(PR, lv, tx0, ty0, tx1, ty1) {
    if (RC && RC.pr === PR && RC.lv === lv && RC.k === tx0 + "," + ty0 + "," + tx1 + "," + ty1) return RC;
    const m = maske(PR, lv), W = PR.W, H = PR.H, rs = [];
    let prev = null, offen = 0;
    for (let y = ty0; y <= ty1; y++) {
      const sp = []; let s = -1;
      for (let x = tx0; x <= tx1 + 1; x++) {
        const on = x <= tx1 && (x < 0 || y < 0 || x >= W || y >= H || m[y * W + x] === 1);
        if (on) offen++;
        if (on && s < 0) s = x; else if (!on && s >= 0) { sp.push(s, x); s = -1; }
      }
      /* gleiche Spannen wie die Zeile darüber → Rechtecke nach unten verlängern */
      if (prev && prev.sp.length === sp.length && prev.sp.every((v, i) => v === sp[i])) { for (const r of prev.r) r[3] = y + 1; }
      else { const r = []; for (let i = 0; i < sp.length; i += 2) { const q = [sp[i], y, sp[i + 1], y + 1]; r.push(q); rs.push(q); } prev = { sp, r }; }
    }
    const n = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
    /* zu viele Rechtecke: schrittweise die zwei zusammenfassen, deren umfassendes Rechteck am wenigsten Fläche hinzufügt */
    const fl = r => (r[2] - r[0]) * (r[3] - r[1]);
    while (rs.length > MAXR) {
      let bi = 0, bj = 1, bz = 1e18;
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i], b = rs[j], u = (Math.max(a[2], b[2]) - Math.min(a[0], b[0])) * (Math.max(a[3], b[3]) - Math.min(a[1], b[1])) - fl(a) - fl(b);
        if (u < bz) { bz = u; bi = i; bj = j; }
      }
      const a = rs[bi], b = rs[bj];
      rs[bi] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; rs.splice(bj, 1);
    }
    /* Überlappungen zählen doppelt – für die Entscheidung „lohnt sich“ reicht diese obere Schranke */
    offen = 0; for (const r of rs) offen += fl(r);
    const list = rs;
    RC = { pr: PR, lv, k: tx0 + "," + ty0 + "," + tx1 + "," + ty1, list, spar: 1 - Math.min(1, offen / n) };
    return RC;
  }

  /* vor dem Hintergrund: Clip setzen (true) oder nichts tun (false) */
  let cur = null; /* Clip dieses Bildes in Bildschirmpixeln [x0, y0, x1, y1] (für die Zwischenspeicher in schnell79.js) */
  function vor(c, cam) {
    cur = null;
    if (!an()) { st.aus++; return false; }
    const PR = G.pr84 && G.pr84(), lv = Z.level, T = Z.TILE;
    if (!PR || !lv || PR.W !== lv.W || PR.H !== lv.H || !cam || !c || !c.canvas || c.canvas.id !== "cv") { st.voll++; return false; }
    const m = c.getTransform();
    if (m.b || m.c || !(m.a > 0) || Math.abs(m.d - m.a) > 1e-6 || c.globalAlpha !== 1 || c.globalCompositeOperation !== "source-over") { st.voll++; return false; }
    const tx0 = Math.floor(cam.x / T) - 1, ty0 = Math.floor(cam.y / T) - 1, tx1 = Math.floor((cam.x + cam.w) / T) + 1, ty1 = Math.floor((cam.y + cam.h) / T) + 1;
    const R = rechtecke(PR, lv, tx0, ty0, tx1, ty1);
    if (R.spar < MIN_SPAR) { st.voll++; return false; }
    const cw = c.canvas.width, ch = c.canvas.height, a = m.a * T, scr = [];
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    let n = 0;
    for (const r of R.list) {
      const X0 = Math.max(0, Math.floor(a * r[0] + m.e) - RAND), Y0 = Math.max(0, Math.floor(a * r[1] + m.f) - RAND);
      const X1 = Math.min(cw, Math.ceil(a * r[2] + m.e) + RAND), Y1 = Math.min(ch, Math.ceil(a * r[3] + m.f) + RAND);
      if (X1 > X0 && Y1 > Y0) { c.rect(X0, Y0, X1 - X0, Y1 - Y0); scr.push([X0, Y0, X1, Y1]); n++; }
    }
    if (!n) c.rect(0, 0, 0, 0);
    c.clip();
    cur = { f: G.frame, r: scr };
    c.setTransform(m);
    st.clip++; st.rechtecke = n; st.anteil = +(1 - R.spar).toFixed(3);
    return true;
  }
  function nach(c) { c.restore(); cur = null; }

  /* ---------- Zwischenspeicher (schnell79.js) ----------
     Neu malen kostet am meisten (Himmel, ferne Ebene, Bilderbuchseite samt Belebung: bis 15-mal je Sekunde). Liegt
     gerade ein Clip, wird auch der Speicher nur in diesen Rechtecken (plus Rand R) neu gemalt; beim Kopieren in den
     folgenden Bildern wird geprüft, ob alles, was jetzt durchscheinen kann, im gemalten Bereich liegt – sonst sofort
     vollständig neu (gleiches Bild wie bisher). bereich(): Rechtecke dieses Bildes oder null (= ganzer Bildschirm). */
  const bereich = () => (cur && cur.f === G.frame ? cur.r : null);
  /* liegt das Rechteck q vollständig in der Vereinigung der Rechtecke reg? (wenige Rechtecke: Streifen je x-Grenze) */
  function bedeckt(q, reg) {
    const xs = [q[0], q[2]];
    for (const r of reg) { if (r[0] > q[0] && r[0] < q[2]) xs.push(r[0]); if (r[2] > q[0] && r[2] < q[2]) xs.push(r[2]); }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) {
      const xa = xs[i], xb = xs[i + 1]; if (xb <= xa) continue;
      const iv = []; for (const r of reg) if (r[0] <= xa && r[2] >= xb && r[3] > q[1] && r[1] < q[3]) iv.push([r[1], r[3]]);
      iv.sort((a, b) => a[0] - b[0]);
      let y = q[1]; for (const v of iv) { if (v[0] > y) break; if (v[1] > y) y = v[1]; }
      if (y < q[3]) return false;
    }
    return true;
  }
  /* braucht = Bildschirm-Rechtecke dieses Bildes (null = alles), dx/dy = Versatz Bildschirm → Speicher */
  function reicht(reg, braucht, dx, dy, cw, ch) {
    const need = braucht || [[0, 0, cw, ch]];
    for (const r of need) if (!bedeckt([r[0] + dx, r[1] + dy, r[2] + dx, r[3] + dy], reg)) return false;
    return true;
  }
  /* Clip für das Neumalen eines Speichers (Versatz RAND des Speichers, Rand M): gibt die gemalten Rechtecke zurück */
  function speicherClip(g, RANDp, M, W, H) {
    const b = bereich(); if (!b) return null;
    const reg = b.map(r => [Math.max(0, r[0] + RANDp - M), Math.max(0, r[1] + RANDp - M), Math.min(W, r[2] + RANDp + M), Math.min(H, r[3] + RANDp + M)]);
    g.save(); g.beginPath(); for (const r of reg) g.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); if (!reg.length) g.rect(0, 0, 0, 0); g.clip();
    st.speicherTeil++;
    return reg;
  }

  Z.schnell84 = {
    an, vor, nach, bereich, reicht, speicherClip, nachgeholt: () => { st.speicherNachgeholt++; },
    leeren: () => { MK = null; RC = null; },
    rechtecke: () => (RC ? RC.list.map(r => r.slice()) : null),
    stand: () => ({ an: an(), clip: st.clip, voll: st.voll, aus: st.aus, rechtecke: st.rechtecke, sichtbarAnteil: st.anteil, speicherTeil: st.speicherTeil, speicherNachgeholt: st.speicherNachgeholt })
  };
})();
