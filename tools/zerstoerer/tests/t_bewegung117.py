"""W117 Bewegung (bewegung117.js): seltene Funde der Bugjagd W112 gezielt nachgestellt (deterministische Nachbauten).
1) Leiter unter einer Felsdecke (in rund jedem zweiten Gebiet je Saat: Leiter an der Raumgrenze, oben geht sie über
   1–3 Kacheln Fels weiter): Hochklettern schob den Kopf in die Decke, das W90-Netz drückte ihn je Takt 1 px zurück
   (fuzz90-Fund glut, Saat 115057: 87 Netz-Eingriffe). Jetzt stößt der Kopf an, bleibt an der Leiter, kein Netz-Eingriff,
   nie im Fels; Runter klettert wieder hinab. Gegenprobe Schalter aus: Netz greift dauernd; ohne W90 und W117 steckt der
   Körper tief im Fels (alter Fehler). Spieler 2 (Koop, eigene Leiter-Logik, kein W90-Netz) ebenso; Gegenprobe: Kopf im Fels.
2) Gezeiten-Rücksetzen (W43, erkundung.js) im Kampf: Ezekiel wurde auf den trockenen Platz gesetzt und bekam danach den
   Wasserschaden MIT Standard-Rückstoß (170 px/s seitlich, 150 nach oben) – fuzz98-„tunnel“-Funde in Hafen/See (28–33 px in
   einem Takt, hurt 0,19, vy −138). Jetzt steht er nach dem Rücksetzen still auf dem Platz. Gegenprobe Schalter aus.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("bewegung117")
GZ = open(os.path.join(HIER, "gezielt98.js"), encoding="utf-8").read()
RAF = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__rq = []; window.__manual = false;
  window.requestAnimationFrame = function (cb) { if (window.__manual) { window.__rq.push(cb); return 1; } return raf(cb); };
  window.__pump = function (now) { const q = window.__rq; window.__rq = []; for (const f of q) f(now); }; })();"""

# 1) Prüfstrecke mit Leiter (Spalte cx+4) von ty-1 bis ty-6, Felsdecke ty-7/ty-8, darüber Leiter weiter bis ty-12
LEITER = """([w117, w90, rauf]) => { const w = __w98, P = Z.player, T = Z.TILE, inp = Z.input, lv = Z.world.lv;
  Z.settings.bewegung117 = w117; Z.settings.bewegung90 = w90;
  const [cx, ty] = w.strecke({}); const lx = cx + 4;
  for (let tx = cx - 6; tx <= cx + 12; tx++) { lv.set(tx, ty - 7, 1); lv.set(tx, ty - 8, 1); }
  for (let k = 1; k <= 6; k++) lv.set(lx, ty - k, 4); for (let k = 9; k <= 12; k++) lv.set(lx, ty - k, 4);
  Object.assign(P, { x: lx * T + T / 2 - P.w / 2, y: ty * T - P.h, vx: 0, vy: 0 });
  for (let i = 0; i < 4; i++) { __z.step(1); inp.endFrame(); }
  const n90 = Z.bewegung90.stand().netz, n117 = Z.bewegung117.stand().kopf, decke = (ty - 6) * T; /* Unterkante der Felsdecke */
  let maxIn = 0, minY = P.y, kletternd = 0;
  for (let i = 0; i < rauf; i++) { w.halte({ up: 1 }); __z.step(1); inp.endFrame(); maxIn = Math.max(maxIn, w.tief(P)); minY = Math.min(minY, P.y); if (P.climbing) kletternd++; }
  const oben = { y: +P.y.toFixed(2), kopfUnterDecke: P.y >= decke - 0.01, climbing: !!P.climbing };
  const yOben = P.y; for (let i = 0; i < 40; i++) { w.halte({ down: 1 }); __z.step(1); inp.endFrame(); maxIn = Math.max(maxIn, w.tief(P)); }
  w.leer(); for (let i = 0; i < 4; i++) { __z.step(1); inp.endFrame(); }
  Z.settings.bewegung117 = true; Z.settings.bewegung90 = true;
  return { netz: Z.bewegung90.stand().netz - n90, kopf: Z.bewegung117.stand().kopf - n117, maxIn: +maxIn.toFixed(2), minY: +minY.toFixed(2), decke, oben, kletternd, runter: +(P.y - yOben).toFixed(2) }; }"""

# 1b) dasselbe für Spieler 2 (Koop, eigene Leiter-Logik in koop.js, kein W90-Netz)
LEITER2 = """(w117) => { const w = __w98, P = Z.player, T = Z.TILE, inp = Z.input, lv = Z.world.lv, K = Z.koop;
  Z.settings.bewegung117 = w117; const [cx, ty] = w.strecke({}); const lx = cx + 4;
  for (let tx = cx - 6; tx <= cx + 12; tx++) { lv.set(tx, ty - 7, 1); lv.set(tx, ty - 8, 1); }
  for (let k = 1; k <= 6; k++) lv.set(lx, ty - k, 4); for (let k = 9; k <= 12; k++) lv.set(lx, ty - k, 4);
  if (!K.p2) K.join('G', { kind: 'net' }); const Q = K.p2;
  for (let i = 0; i < 4; i++) { __z.step(1); inp.endFrame(); }
  Object.assign(Q, { x: lx * T + T / 2 - Q.w / 2, y: ty * T - Q.h, vx: 0, vy: 0, down: false, hp: Q.hpMax, climbing: false, act: null, rollT: 0 });
  P.x = (cx - 4) * T; for (const k in K.held) K.held[k] = false;
  let maxIn = 0, minY = Q.y, kl = 0;
  for (let i = 0; i < 240; i++) { K.held.up = true; __z.step(1); inp.endFrame(); maxIn = Math.max(maxIn, w.tief(Q)); minY = Math.min(minY, Q.y); if (Q.climbing) kl++; }
  K.held.up = false; const r = { maxIn: +maxIn.toFixed(2), minY: +minY.toFixed(2), decke: (ty - 6) * T, kletternd: kl, climbing: !!Q.climbing };
  K.leave(); Z.settings.bewegung117 = true; return r; }"""

# 2) Gezeiten: Gebiet mit Flutbecken und trockenem Stehplatz im Flutbereich suchen, Ezekiel dort halten (Kampf-Zweig:
#    _flutT frisch → Schaden statt kostenlosem Rücksetzen), Takte bis das Wasser steigt und ihn zurücksetzt
FLUT = """(w117) => { const T = Z.TILE, inp = Z.input, W = Z.world; Z.settings.bewegung117 = w117; let td = null;
  const stehen = (t, x, y) => (W.solidT(Z.level.get(x, y + 1)) || W.isPlat(x, y + 1)) && !W.solidT(Z.level.get(x, y)) && !W.solidT(Z.level.get(x, y - 1)) && (y + 1) * T - 3 < t.yw * T + 2 && (y + 1) * T - 3 > t.yw * T - (t.lmax || 2) * T + 4;
  for (let s = 0; s < 40 && !td; s++) for (const a of ['hafen', 'see', 'verlies', 'keller']) { Z.newRun(); Z.run.seed = (117000 + s * 7919) >>> 0; Z.run.route = []; Z.loadArea(a); Z.ui.modalOpen && Z.ui.close(); for (const t of Z.level.tides || []) if (t.rows.some(([x, y]) => stehen(t, x, y))) { td = t; break; } if (td) break; }
  if (!td) return { flut: false };
  const P = Z.player; /* Z.newRun legt einen neuen Ezekiel an */
  let zelle = null; for (const [x, y] of td.rows) if (stehen(td, x, y)) { zelle = [x, y]; break; }
  const fuss = (zelle[1] + 1) * T - 3; /* P.y + P.h - 3 wie in tideTick */
  Z.enemies.length = 0; Z.projs.length = 0; Z.hazards.length = 0; Z.godMode = false; Z.paused = false; w98leer();
  const halte = () => Object.assign(P, { x: zelle[0] * T + T / 2 - P.w / 2, y: fuss + 3 - P.h, vx: 0, vy: 0, h: 28, crouch: false, act: null, rollT: 0, ledge: null, climbing: false, iframe: 0, _hzRT: null, _flutT: P.time || 0, hp: P.hpMax });
  let reset = null, n = 0;
  for (; n < 3000 && !reset; n++) { halte(); const hx = P.x; __z.step(1); inp.endFrame(); if (Math.abs(P.x - hx) > 6) reset = { x: P.x, y: P.y, vx: P.vx, vy: P.vy }; }
  if (!reset) { Z.godMode = true; Z.settings.bewegung117 = true; Z.paused = true; return { flut: true, reset: false, n, gebiet: Z.level.id }; }
  let maxDx = 0, minY = reset.y; for (let i = 0; i < 30; i++) { P.hp = P.hpMax; __z.step(1); inp.endFrame(); maxDx = Math.max(maxDx, Math.abs(P.x - reset.x)); minY = Math.min(minY, P.y); }
  Z.godMode = true; Z.settings.bewegung117 = true; Z.paused = true;
  return { flut: true, reset: true, gebiet: Z.level.id, n, nach: { vx: reset.vx, vy: reset.vy }, maxDx: +maxDx.toFixed(2), hoch: +(reset.y - minY).toFixed(2) }; }""".replace("w98leer()", "__w98.leer()")

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 960, 540, init=RAF)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(400)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.paused = true; window.__manual = true"); pg.wait_for_timeout(200)
    pg.evaluate(GZ)
    T.check("Modul geladen", pg.evaluate("!!Z.bewegung117 && typeof Z.bewegung117.leiterKopf === 'function'"))

    # ---------- 1) Leiter unter Felsdecke ----------
    r = pg.evaluate(LEITER, [True, True, 240])
    T.check("Leiter unter Felsdecke: Kopf stößt an, bleibt an der Leiter, kein Netz-Eingriff, nie im Fels",
            r["netz"] == 0 and r["kopf"] > 50 and r["maxIn"] <= 0.5 and r["oben"]["kopfUnterDecke"] and r["minY"] >= r["decke"] - 0.01 and r["oben"]["climbing"], r)
    T.check("Leiter unter Felsdecke: Runter klettert wieder hinab", r["runter"] > 20, r)
    r0 = pg.evaluate(LEITER, [False, True, 240])
    T.check("Gegenprobe Schalter aus: W90-Netz greift dauernd (alter Fehler)", r0["netz"] > 50 and r0["kopf"] == 0, r0)
    r00 = pg.evaluate(LEITER, [False, False, 240])
    T.check("Gegenprobe ohne W90 und W117: Körper klettert tief in den Fels (alter Fehler)", r00["maxIn"] > 8 and r00["decke"] - r00["minY"] > 20, r00)

    r = pg.evaluate(LEITER2, True)
    T.check("Koop: Spieler 2 an der Leiter unter Felsdecke – Kopf stößt an, nie im Fels", r["kletternd"] > 60 and r["maxIn"] <= 0.5 and r["minY"] >= r["decke"] - 0.01, r)
    r0 = pg.evaluate(LEITER2, False)
    T.check("Gegenprobe Schalter aus: Spieler 2 klettert in den Fels (alter Fehler)", r0["maxIn"] > 8 and r0["decke"] - r0["minY"] > 20, r0)

    # ---------- 2) Gezeiten-Rücksetzen ohne Rückstoß ----------
    r = pg.evaluate(FLUT, True)
    T.check("Gezeiten-Rücksetzen im Kampf: steht danach still auf dem trockenen Platz (kein Rückstoß, kein Hüpfer)",
            r.get("reset") and r["nach"]["vx"] == 0 and r["nach"]["vy"] == 0 and r["maxDx"] <= 2 and r["hoch"] <= 1, r)
    r0 = pg.evaluate(FLUT, False)
    T.check("Gegenprobe Schalter aus: Rückstoß wirft ihn vom Platz (alter Fehler)", r0.get("reset") and abs(r0["nach"]["vx"]) >= 150 and r0["nach"]["vy"] < -100 and r0["maxDx"] > 10, r0)

    pg.evaluate("window.__manual = false; __pump(performance.now())")
    T.keine_seitenfehler()
    b.close()
T.ende()
