/* W83 HUD: Spielbildschirm-Oberfläche klarer, ruhiger und hochwertiger – nur Optik, keine Spielmechanik.
   - Lebensbalken: bei wenig Leben (höchstens 30 %) pulsiert ein Glutschein um den Balken, die Zahl wird hell;
     bei „Bewegung reduzieren“ (prefers-reduced-motion) steht der Schein still.
   - Ruhe: kein Gegner wach, kein Boss, volles Leben – nach 2,5 s treten Gold/Splitter-Zeile, Minikarte, Ton-Knöpfe und
     die Waffenleiste etwas zurück; jeder Kampf, Treffer oder Bosskampf holt sie sofort voll zurück.
   - Zahlen: Gold/Splitter auf dunkler Plakette (Kontrast auf hellem Glanz-Hintergrund), Ziffern gleich breit
     (tabular-nums) auch in Laufzeit, Bossname, Herausforderungen und Weltschildern.
   - Touch: Musik-/Ton-Knöpfe stehen links neben der rechten HUD-Spalte (vorher lagen sie im Bosskampf und bei kleiner
     Höhe auf ▦/⏸); Bossleiste beachtet die Safe-Area (Notch) links.
   - Kleine Höhe (bis 430 px): Minikarte, Gebietsname und Herausforderungs-Kasten kompakter.
   - Einheitliche Rahmen: Minikarte und Ton-Knöpfe im gleichen Eisenring wie Lebens- und Bossbalken.
   Farben: Glut, Gold, Asche – kein Blau. Abschalten: Einstellungen → „Ruhiges HUD“ (Z.settings.hud83). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.hud83) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const S = () => Z.settings || {};
  if (Z.settings && typeof Z.settings.hud83 !== "boolean") Z.settings.hud83 = true;
  const an = () => S().hud83 !== false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const CSS = [
    /* Zahlen gleich breit */
    "body.h83 #hud,body.h83 #hfzeile,body.h83 .wl,body.h83 #bossname{font-variant-numeric:tabular-nums}",
    /* Gold/Splitter auf dunkler Plakette: lesbar auf hellem Glanz */
    "body.h83 #hud .res{width:max-content;max-width:100%;margin-top:8px;padding:2px 9px 2px 6px;border-radius:10px;background:rgba(14,8,10,.55);box-shadow:0 0 0 1px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,220,160,.05);font-size:14px;line-height:20px;transition:opacity .6s ease}",
    "body.h83 #hud #area small{text-shadow:0 1px 2px #000,0 0 6px #000;color:#c8b8a6}",
    "body.h83 #hud #area{text-shadow:0 2px 4px #000,0 0 10px rgba(0,0,0,.8)}",
    /* einheitlicher Eisenring wie die Balken */
    "body.h83 #hud #minimap{border-radius:3px;box-shadow:0 0 0 1px var(--eisen3),0 0 0 2px #000,0 4px 12px rgba(0,0,0,.5);transition:opacity .6s ease}",
    "body.h83 #hud .hr{gap:8px}",
    "body.h83 #hud .hr .ton-regler{transition:opacity .6s ease}body.h83 #hud .hr .ton-regler button{border:1px solid var(--eisen3);border-radius:6px;box-shadow:0 0 0 1px #000;background:rgba(14,9,11,.7)}",
    /* Lebensbalken: Gefahr */
    "@keyframes h83puls{0%,100%{box-shadow:0 0 0 1px var(--eisen3),0 0 0 2px #000,inset 0 2px 4px rgba(0,0,0,.7),0 0 4px 0 rgba(255,90,40,.25)}50%{box-shadow:0 0 0 1px #ff7a3a,0 0 0 2px #000,inset 0 2px 4px rgba(0,0,0,.7),0 0 14px 3px rgba(255,90,40,.6)}}",
    "body.h83 #hpbar.h83-gefahr{animation:h83puls 1.1s ease-in-out infinite}",
    "body.h83 #hpbar.h83-gefahr #hptxt{color:#ffe0c8}",
    "@media (prefers-reduced-motion:reduce){body.h83 #hpbar.h83-gefahr{animation:none;box-shadow:0 0 0 1px #ff7a3a,0 0 0 2px #000,0 0 10px 2px rgba(255,90,40,.5)}}",
    /* Ruhe: Nebensachen treten zurück, Lebensbalken bleibt voll sichtbar */
    "body.h83 #hud .hb{transition:opacity .6s ease}",
    "body.h83 #hud.h83-ruhe .res,body.h83 #hud.h83-ruhe #minimap,body.h83 #hud.h83-ruhe .hr .ton-regler{opacity:.62}",
    "body.h83 #hud.h83-ruhe .hb{opacity:.8}",
    "body.h83 #hud.h83-ruhe .res:hover,body.h83 #hud.h83-ruhe .hb:hover{opacity:1}",
    /* Touch: Ton-Knöpfe links neben die rechte Spalte (nicht mehr auf ▦/⏸) */
    "body.h83.h83-touch #hud .hr .ton-regler{position:absolute;top:0;right:calc(100% + 8px);flex-direction:row}",
    /* Touch: Bossleiste nicht in die Notch (Wappen ragt 34 px nach links) */
    "@media (pointer:coarse){body.h83:not(.w31-koop2) #hud #bossbar{margin-left:max(0px,calc(env(safe-area-inset-left,0px) / var(--hud,1)))}}",
    /* kleine Höhe: kompakter */
    "@media (max-height:430px){body.h83 #hud #minimap{max-width:110px}body.h83 #hud #area{font-size:15px}body.h83 #hud .hr{gap:6px}" +
      "body.h83 #hud #hfzeile{font-size:11px;padding:3px 7px;line-height:1.25}body.h83 #hud #hfzeile h4{font-size:13px;margin-bottom:1px}body.h83 #hud #hfzeile .hz{padding:1px 0}" +
      "body.h83 #hud .res{margin-top:6px;font-size:13px;line-height:18px}}",
    /* Einstellungsschalter */
    ".h83-einst{display:flex;flex-direction:column;gap:.15em;margin:.35em 0;padding:.35em .5em;border-left:2px solid #e5b454;background:rgba(80,50,20,.18)} .h83-einst .h83-kopf{font-size:.9em;color:#f0c870;letter-spacing:.04em}"
  ].join("\n");
  try { const st = document.createElement("style"); st.id = "hud83-stil"; st.textContent = CSS; document.head.appendChild(st); } catch (_) {}

  const stat = { gefahr: false, ruhe: false, touch: false, takte: 0 };
  let ruhigSeit = 0, letzteHp = -1;

  function kampf() {
    if (Z.boss && !Z.bossDefeated) return true;
    const E = Z.enemies || [];
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (e && !e.dead && e.hp > 0 && (e.aware || e.alertT > 0)) return true; }
    return false;
  }
  function takt() {
    stat.takte++;
    const b = document.body, hud = document.getElementById("hud"), hp = document.getElementById("hpbar"), tc = document.getElementById("touch");
    if (!b || !hud || !hp) return;
    const ein = an();
    b.classList.toggle("h83", ein);
    const touch = ein && !!tc && !tc.hidden; if (touch !== stat.touch) { stat.touch = touch; b.classList.toggle("h83-touch", touch); }
    const P = Z.player, imLauf = !!(Z.level && !Z.level.hub && P && P.hpMax > 0);
    const gef = ein && imLauf && P.hp > 0 && P.hp <= P.hpMax * 0.3;
    if (gef !== stat.gefahr) { stat.gefahr = gef; hp.classList.toggle("h83-gefahr", gef); }
    const jetzt = performance.now();
    const hpNow = P ? P.hp : 0;
    const unruhig = !ein || !P || kampf() || hpNow < letzteHp || (P.hpMax > 0 && P.hp < P.hpMax * 0.999) || !!(Z.ui && Z.ui.modalOpen);
    letzteHp = hpNow;
    if (unruhig) ruhigSeit = jetzt;
    const ruhe = ein && jetzt - ruhigSeit > 2500;
    if (ruhe !== stat.ruhe) { stat.ruhe = ruhe; hud.classList.toggle("h83-ruhe", ruhe); }
  }
  setInterval(function () { try { takt(); } catch (err) { console.error("W83", err); } }, 150);

  /* Schalter in den Einstellungen */
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.settings !== "function") return setTimeout(menue, 60);
    const s0 = ui.settings;
    ui.settings = function () {
      const r = s0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .einst"); if (!box || box.querySelector(".h83-einst")) return r;
        const html = '<div class="h83-einst"><b class="h83-kopf">' + esc(L(["Anzeige im Spiel", "In-game display"])) + '</b><label class="schalter"><input type="checkbox" data-h83="1"' +
          (an() ? " checked" : "") + "> " + esc(L(["Ruhiges HUD (Nebensachen treten in Ruhe zurück, Lebensbalken glüht bei wenig Leben)", "Calm HUD (extras fade back when calm, health bar glows when low)"])) + "</label></div>";
        const vor = box.querySelector(".w77-wucht");
        if (vor) vor.insertAdjacentHTML("afterend", html); else box.insertAdjacentHTML("beforeend", html);
        const c = box.querySelector("[data-h83]");
        if (c) c.onchange = () => { Z.settings.hud83 = c.checked; Z.saveSettings && Z.saveSettings(); takt(); };
      } catch (err) { console.error("W83", err); }
      return r;
    };
  }
  menue();

  Z.hud83 = { stand: () => Object.assign({ an: an() }, stat), takt: takt };
})();
