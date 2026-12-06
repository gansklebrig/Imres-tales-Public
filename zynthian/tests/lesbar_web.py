#!/usr/bin/env python3
"""Lesbarkeits-Prüfung für das Pult (zyn.js) im echten Chrome: sucht im gerade sichtbaren Bild
  • Text über Text (zwei sichtbare Texte überdecken sich, der obere verdeckt den unteren nicht ganz)
  • abgeschnittenen Text (ein Kasten mit overflow:hidden ist zu schmal/niedrig und zeigt kein „…“)
  • Text außerhalb des Bildes (800 × 480)
Wird von menue_test.py/bild_test.py benutzt, wenn IMRES_LESBAR=bericht.json gesetzt ist."""
import json

JS = r"""
() => {
  const W = innerWidth, H = innerHeight, aus = [];
  const sichtbar = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.15) return false; } return true; };
  const name = el => (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') || el.tagName.toLowerCase();
  const texte = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.textContent.trim();
    if (!t || !n.parentElement || !sichtbar(n.parentElement)) continue;
    if (n.parentElement.closest('.zyn-osd, .zyn-echo')) continue;      // kurze Einblendungen, die gleich wieder gehen
    const r = document.createRange(); r.selectNodeContents(n);
    // sichtbarer Teil: abgeschnitten von allen Vorfahren mit overflow ≠ visible (Ellipse „…“, Listen)
    let k = {left: -1e9, top: -1e9, right: 1e9, bottom: 1e9};
    for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) {
      const st = getComputedStyle(e);
      if (st.overflowX !== 'visible' || st.overflowY !== 'visible') { const q = e.getBoundingClientRect();
        k = {left: Math.max(k.left, q.left), top: Math.max(k.top, q.top), right: Math.min(k.right, q.right), bottom: Math.min(k.bottom, q.bottom)}; }
    }
    for (const b0 of r.getClientRects()) {
      const b = {left: Math.max(b0.left, k.left), top: Math.max(b0.top, k.top), right: Math.min(b0.right, k.right), bottom: Math.min(b0.bottom, k.bottom)};
      b.width = b.right - b.left; b.height = b.bottom - b.top;
      if (b.width < 2 || b.height < 2) continue;
      texte.push({t: t.slice(0, 50), el: n.parentElement, b, roh: b0});
    }
  }
  // oben liegt, was elementFromPoint an der Stelle findet
  const oben = (x, y) => { const e = document.elementFromPoint(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y))); return e; };
  const gehoert = (e, el) => e && (e === el || el.contains(e) || e.contains(el));
  // in einer Liste zum Blättern (overflow auto/scroll) darf Text außerhalb liegen – er ist nur weggeblättert
  const blaettert = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e);
      if (/(auto|scroll)/.test(s.overflowX + s.overflowY)) return e; } return null; };
  for (const a of texte) {
    const b = a.b;
    const bl = blaettert(a.el);
    if (bl) { const r = bl.getBoundingClientRect(); if (b.bottom <= r.top + 1 || b.top >= r.bottom - 1 || b.right <= r.left + 1 || b.left >= r.right - 1) { a.weg = true; continue; } }
    if (b.right < 0 || b.bottom < 0 || b.left > W || b.top > H) continue;
    const sb = b;
    if (sb.left < -2 || sb.top < -2 || sb.right > W + 2 || sb.bottom > H + 2)
      aus.push(['aus dem Bild', a.t, name(a.el)]);
  }
  for (let i = 0; i < texte.length; i++) for (let j = i + 1; j < texte.length; j++) {
    const a = texte[i], c = texte[j];
    if (a.weg || c.weg || a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el)) continue;
    const x0 = Math.max(a.b.left, c.b.left), x1 = Math.min(a.b.right, c.b.right);
    const y0 = Math.max(a.b.top, c.b.top), y1 = Math.min(a.b.bottom, c.b.bottom);
    if (x1 - x0 < 3 || y1 - y0 < Math.min(a.b.height, c.b.height) * 0.3) continue;
    // beide an der Überschneidung sichtbar? (sonst verdeckt ein Fenster den unteren – gewollt)
    const e = oben((x0 + x1) / 2, (y0 + y1) / 2);
    if (!e) continue;
    const ga = gehoert(e, a.el), gc = gehoert(e, c.el);
    if (!ga && !gc) continue;
    // der obere hat einen deckenden Hintergrund und verdeckt den unteren an dieser Stelle → gewollt (Fenster, Blase)
    const obenEl = ga ? a.el : c.el;
    let deckt = false;
    for (let e2 = obenEl; e2 && e2 !== document.body; e2 = e2.parentElement) {
      const bg = getComputedStyle(e2).backgroundColor;
      const m = bg.match(/rgba?\(([^)]+)\)/);
      if (m) { const p = m[1].split(',').map(Number); if (p.length < 4 || p[3] > 0.85) {
        const r = e2.getBoundingClientRect();
        const u = ga ? c : a;
        // deckt die (fast) undurchsichtige Fläche den unteren Text an der Überschneidung ab?
        if (r.left <= x0 + 1 && r.right >= x1 - 1 && r.top <= y0 + 1 && r.bottom >= y1 - 1 && !e2.contains(u.el)) { deckt = true; break; } } }
    }
    if (deckt) continue;
    aus.push(['Text über Text', a.t + '  ✕  ' + c.t, name(a.el) + ' / ' + name(c.el)]);
  }
  // abgeschnitten: overflow hidden/clip, Inhalt größer als der Kasten, kein text-overflow: ellipsis
  for (const el of document.querySelectorAll('body *')) {
    if (!el.textContent.trim() || !sichtbar(el)) continue;
    const s = getComputedStyle(el);
    const zu = v => v === 'hidden' || v === 'clip';
    if (!(zu(s.overflowX) || zu(s.overflowY))) continue;
    if (s.textOverflow === 'ellipsis' && el.scrollHeight <= el.clientHeight + 2) continue;
    const breit = zu(s.overflowX) && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== 'ellipsis';
    const hoch = zu(s.overflowY) && el.scrollHeight > el.clientHeight + 2;
    if ((breit || hoch) && el.clientWidth > 0 && el.clientHeight > 0) {
      // nur melden, wenn wirklich Text abgeschnitten wird (nicht nur Bilder/Rahmen)
      const r = el.getBoundingClientRect();
      let weg = false;
      const tw2 = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = tw2.nextNode(); n && !weg; n = tw2.nextNode()) {
        if (!n.textContent.trim() || !sichtbar(n.parentElement)) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const b of rg.getClientRects()) if (b.right > r.right + 2 || b.bottom > r.bottom + 2 || b.left < r.left - 2 || b.top < r.top - 2) { weg = true; break; }
      }
      if (weg) aus.push(['abgeschnitten', el.textContent.trim().slice(0, 60), name(el) + ` ${el.clientWidth}×${el.clientHeight} braucht ${el.scrollWidth}×${el.scrollHeight}`]);
    }
  }
  return aus;
}
"""


class Sammler:
    def __init__(self):
        self.p = {}

    def pruefen(self, seite, name, bilder=None):
        try:
            for art, text, wo in seite.evaluate(JS):
                if (art, name, text) not in self.p and bilder:
                    import os
                    import re
                    os.makedirs(bilder, exist_ok=True)
                    seite.screenshot(path=os.path.join(bilder, re.sub(r"[^\w-]+", "_", f"{art}-{name}-{text}")[:90] + ".png"))
                self.p.setdefault((art, name, text), wo)
        except Exception:
            pass                           # Seite lädt gerade neu

    def bericht(self, datei):
        liste = sorted([[k[0], k[1], k[2], v] for k, v in self.p.items()], key=lambda x: (x[1], x[0], x[2]))
        with open(datei, "w", encoding="utf-8") as f:
            json.dump(liste, f, ensure_ascii=False, indent=1)
        return liste
