"""W110 Speicher: über viele Gebietswechsel (Überblendung, 3 Gebiete je Runde), Getümmel mit Töten, Meldungsflut,
Menüs auf/zu und Tod → Lager → neuer Lauf wachsen die losgelösten Knoten und Event-Listener nach erzwungener
Müllabfuhr nicht. Gemessen wird ohne die Leinwand-Zwischenspeicher (Sprite-Seiten, Bildchen …): die füllen sich
anfangs absichtlich bis zu ihrer festen Obergrenze und flachen dann ab – geprüft wird ihre Obergrenze getrennt
(Gefahren-Bildchen gefahr88 höchstens 480 – vorher bis 1500 –, alle losgelösten Leinwände zusammen unter 1600).
Zähler statt Zeiten (CI schnell, lokal unter Last): Spielschleife während der Messung angehalten, Müllabfuhr zweimal,
Memory.getDOMCounters minus angehängter Knoten minus lebender losgelöster Leinwände. Gegenprobe: ein künstliches Leck
(200 losgelöste Knoten mit Listener) wird erkannt. Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("speicher110")

# Leinwände (createElement) und Listener auf Leinwänden mitzählen; Spielschleife anhaltbar (window.__s110halt)
INIT = r"""(() => {
  const CV = []; const LIS = new WeakMap();
  const ce = Document.prototype.createElement;
  Document.prototype.createElement = function (n) { const el = ce.apply(this, arguments);
    if (typeof n === 'string' && n.toLowerCase() === 'canvas') CV.push(new WeakRef(el)); return el; };
  const ae = EventTarget.prototype.addEventListener, re = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (t, f) { if (this instanceof HTMLCanvasElement && f) LIS.set(this, (LIS.get(this) || 0) + 1); return ae.apply(this, arguments); };
  EventTarget.prototype.removeEventListener = function (t, f) { if (this instanceof HTMLCanvasElement && f && LIS.get(this)) LIS.set(this, LIS.get(this) - 1); return re.apply(this, arguments); };
  const raf = window.requestAnimationFrame.bind(window), Q = [];
  window.requestAnimationFrame = function (f) { if (window.__s110halt) { Q.push(f); return 0; } return raf(f); };
  window.__s110los = () => { window.__s110halt = false; const q = Q.splice(0); for (const f of q) raf(f); };
  window.__s110zahl = () => {
    let cv = 0, lis = 0;
    for (let i = CV.length - 1; i >= 0; i--) { const el = CV[i].deref(); if (!el) { CV.splice(i, 1); continue; } if (!el.isConnected) { cv++; lis += LIS.get(el) || 0; } }
    let an = 0; const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL); while (w.nextNode()) an++;
    return { cv, lis, an };
  };
})();"""

RUNDEN = max(2, int(os.environ.get("ZS_S110_RUNDEN", "3")))  # gemessene Läufe (lokal länger: ZS_S110_RUNDEN=10)
GEB = ["torhof", "keller", "hallen", "glut", "verlies", "hafen", "glocken", "labor", "schmiede", "see", "wehrgang", "stollen"]

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "s", 1280, 720, init=INIT)
    cdp = pg.context.new_cdp_session(pg)
    zum_lager(pg)
    pg.evaluate("() => { Z.v61omenChance = 0; if (Z.klar89) { Z.klar89.still && Z.klar89.still(); } }")

    def messen():
        pg.evaluate("() => { window.__s110halt = true; }"); pg.wait_for_timeout(150)
        for _ in range(3):
            cdp.send("HeapProfiler.collectGarbage")
        pg.wait_for_timeout(30); cdp.send("HeapProfiler.collectGarbage")
        d = cdp.send("Memory.getDOMCounters"); z = pg.evaluate("__s110zahl()")
        pg.evaluate("__s110los()")
        return {"rest": d["nodes"] - z["an"] - z["cv"], "lis": d["jsEventListeners"] - z["lis"], "knoten": d["nodes"], "listener": d["jsEventListeners"],
                "leinwand": z["cv"], "b96": pg.evaluate("Z.gefahr88 ? Z.gefahr88.bildchen() : 0")}

    g = [0]
    def runde(r):
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start(); }")
        warte(pg, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 10000); pg.wait_for_timeout(500)
        for k in range(3):
            a = GEB[g[0] % len(GEB)]; g[0] += 1
            pg.evaluate("(a) => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); Z.ui.fade(() => { if (!Z.run) Z.newRun(); Z.loadArea(a); }); }", a)
            warte(pg, "Z.level && Z.level.id === '%s'" % a, 6000); pg.wait_for_timeout(300)
            pg.evaluate("""(r) => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player, E = Z.ENEMIES; const ids = Object.keys(E).filter(k => E[k] && !E[k].boss && !E[k].dummy).slice(0, 12);
              for (let i = 0; i < 12; i++) { try { Z.spawnEnemy(ids[(i * 7 + r) % ids.length], P.x + ((i % 6) - 3) * 30, P.y - 10); } catch (e) {} }
              for (let i = 0; i < 5; i++) Z.toast('Probe ' + i + ' <b>Meldung</b>', 700); }""", r)
            pg.wait_for_timeout(800)
            pg.evaluate("() => { for (const e of (Z.enemies || []).slice()) { try { if (!e.dead && !e.boss) { e.hp = 0; Z.killEnemy && Z.killEnemy(e, {}); } } catch (x) {} } }")
            pg.wait_for_timeout(300)
        for m in ["pause", "gear", "codex", "settings", "komfort"]:
            pg.evaluate("(m) => { try { Z.ui.modalOpen && Z.ui.close(); Z.ui[m] && Z.ui[m](); } catch (e) {} }", m); pg.wait_for_timeout(120)
            pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }")
        pg.evaluate("() => { __z.god(false); const P = Z.player; P.hp = 1; P.iframe = 0; try { Z.onPlayerDeath({}); } catch (e) {} }")
        pg.wait_for_timeout(1000)
        pg.evaluate("() => { try { Z.ui.modalOpen && Z.ui.close(); Z.backToCamp ? Z.backToCamp() : Z.loadArea('lager'); } catch (e) {} }")
        warte(pg, "Z.level && Z.level.id === 'lager'", 6000); pg.wait_for_timeout(800)
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }"); pg.wait_for_timeout(300)

    # Aufwärmen: einmalige Dinge (Menüs, Lexikon, erste Gebiete) entstehen in den ersten Runden
    for r in range(2):
        runde(r)
    m0 = messen(); print("Messung nach Aufwärmen", m0, flush=True)
    reihe = [m0]
    for r in range(2, 2 + RUNDEN):
        runde(r)
        if r != 2 or RUNDEN < 3:
            reihe.append(messen()); print("Messung", r, reihe[-1], flush=True)
    m1 = reihe[-1]
    gw = g[0] - 6
    T.check("losgelöste Knoten (ohne Leinwand-Zwischenspeicher) wachsen nicht (%d Gebietswechsel, %d Läufe)" % (gw, RUNDEN),
            m1["rest"] - m0["rest"] <= 60 and max(x["rest"] for x in reihe) - m0["rest"] <= 120, [(x["rest"]) for x in reihe])
    T.check("Event-Listener (ohne Leinwände) wachsen nicht", m1["lis"] - m0["lis"] <= 25, [(x["lis"]) for x in reihe])
    T.check("kein stetiges Wachsen (je Messabschnitt höchstens +40 Knoten im Mittel)",
            sum(max(0, reihe[i + 1]["rest"] - reihe[i]["rest"]) for i in range(len(reihe) - 1)) <= 40 * (len(reihe) - 1) + 40, [x["rest"] for x in reihe])
    T.check("Gefahren-Bildchen im Spiel unter der Obergrenze", max(x["b96"] for x in reihe) <= 480, [x["b96"] for x in reihe])
    # Gefahren-Bildchen (gefahr88): 700 verschiedene Ausholsterne → höchstens 480 bleiben (am längsten Ungenutzte gehen)
    pb = pg.evaluate("Z.gefahr88.b96probe(700)")
    T.check("Gefahren-Bildchen mit fester Obergrenze (700 angelegt → ≤ 480 behalten)", pb["n"] <= pb["max"] <= 480 and pb["n"] >= 400, pb)
    T.check("losgelöste Leinwände insgesamt begrenzt (< 1600)", max(x["leinwand"] for x in reihe) < 1600, [x["leinwand"] for x in reihe])
    # Gegenprobe: die Messung erkennt ein echtes Leck
    pg.evaluate("() => { window.__s110leck = []; for (let i = 0; i < 200; i++) { const d = document.createElement('div'); d.addEventListener('click', () => i); window.__s110leck.push(d); } }")
    mx = messen()
    T.check("Gegenprobe: künstliches Leck (200 Knoten + Listener) wird erkannt", mx["rest"] - m1["rest"] >= 180 and mx["lis"] - m1["lis"] >= 150,
            (mx["rest"] - m1["rest"], mx["lis"] - m1["lis"]))
    pg.evaluate("() => { window.__s110leck = null; }")
    my = messen()
    T.check("Gegenprobe: freigegeben → wieder weg", my["rest"] - m1["rest"] <= 60 and my["lis"] - m1["lis"] <= 25, (my["rest"] - m1["rest"], my["lis"] - m1["lis"]))
    T.keine_seitenfehler()
    T.ende()
