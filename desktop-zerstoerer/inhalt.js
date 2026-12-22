/* Spiel-Updates ohne Neuinstallation – reine Logik (ohne Electron, deshalb mit Node testbar: test/inhalt.test.js).

   Ablauf:
   - Das Programm bringt die Spieldateien mit (resources/spiel) samt Liste zerstoerer/dateien.json {stand, dateien: {pfad: {sha256, groesse}}}.
   - Im Programmspeicher (userData/inhalt) liegen höchstens ein aktiver Update-Ordner „stand-<n>-<zeit>“ (nur die Dateien, die sich
     vom mitgelieferten Spiel unterscheiden, unter spiel/ – dazu manifest.json, die vollständige Liste dieses Standes) und aktuell.json,
     das auf ihn zeigt. Ausgeliefert wird: zuerst der aktive Update-Ordner, sonst das mitgelieferte Spiel.
   - pruefen(): lädt die Liste von imrestales.de, vergleicht sie mit dem genutzten Stand, lädt NUR geänderte/neue Dateien, prüft jede
     SHA-256 und Größe, schreibt alles in einen neuen Ordner (*.teil) und schaltet erst nach vollständigem Erfolg um
     (Ordner umbenennen, dann aktuell.json atomar ersetzen). Bei jedem Fehler bleibt der alte Stand unverändert.
   - W111 Fortsetzen (langsame Leitung): Bricht ein Update ab (offline, Programm beendet, falsche Prüfsumme), bleibt der *.teil-Ordner
     mit allen bis dahin vollständig geladenen und geprüften Dateien liegen (ziel.json + manifest.json sagen, wofür er ist). Der nächste
     Versuch – auch nach einem Neustart – lädt nur den Rest: jede vorhandene Datei wird erneut per Größe + SHA-256 gegen die AKTUELLE
     Liste geprüft; was nicht passt (halb geschrieben, verändert, nicht mehr in der Liste), wird gelöscht und neu geladen.
     Gehört der Teil-Ordner zu einer anderen Zielfassung, werden nur die Dateien mit gleichem Pfad und gleicher Prüfsumme übernommen,
     der Rest des Ordners wird gelöscht. Fortgesetzt wird datei-weise (Spieldateien sind höchstens ~1 MB; GitHub Pages komprimiert
     Textdateien selbst, Teilabrufe per Range wären dort unzuverlässig). Nach dem Umschalten bleibt kein Teil-Ordner zurück.
   - Wird das Programm selbst erneuert (andere mitgelieferte Liste), gilt der alte Update-Ordner nicht mehr und wird verworfen. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MANIFEST_REL = 'zerstoerer/dateien.json';
const GRENZE_DATEI = 32 * 1024 * 1024;      // keine Spieldatei ist größer als 2 MB – 32 MB ist reichlich Luft
const GRENZE_GESAMT = 600 * 1024 * 1024;    // höchstens so viel auf einmal laden
const GRENZE_LISTE = 8 * 1024 * 1024;
const GRENZE_ANZAHL = 20000;
/* Nur diese Orte und Dateiarten dürfen aus einer Liste kommen */
const ERLAUBT_ORT = [/^zerstoerer\.html$/, /^tonregler\.js$/, /^favicon\.svg$/, /^zerstoerer\/./, /^schriften\/./, /^klang\/./, /^amb\/./];
const ERLAUBT_ART = /\.(html|js|css|json|svg|mp3|ogg|wav|webp|png|jpg|woff2|txt)$/;
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;     // kein „.“/„..“, nichts Verstecktes, keine Leer- oder Sonderzeichen
const WIN_RESERVIERT = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/* ---------- Pfade ---------- */
function relGueltig(rel) {
  if (typeof rel !== 'string' || rel.length === 0 || rel.length > 200) return false;
  const teile = rel.split('/');
  if (teile.some(t => !SEGMENT.test(t) || WIN_RESERVIERT.test(t) || t.endsWith('.'))) return false;
  if (!ERLAUBT_ORT.some(r => r.test(rel))) return false;
  if (!ERLAUBT_ART.test(rel)) return false;
  return rel !== MANIFEST_REL;
}
/* absoluter Pfad unterhalb von basis – oder null, wenn rel hinausführen würde */
function innerhalb(basis, rel) {
  if (typeof rel !== 'string' || rel.includes('\0')) return null;
  const b = path.resolve(basis);
  const z = path.resolve(b, '.' + path.sep + rel.replace(/^[/\\]+/, ''));
  if (z === b || !z.startsWith(b + path.sep)) return null;
  return z;
}

/* ---------- Liste prüfen ---------- */
function manifestPruefen(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('Liste: kein Objekt');
  if (!Number.isInteger(m.stand) || m.stand < 0) throw new Error('Liste: Stand fehlt');
  const d = m.dateien;
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Liste: keine Dateien');
  const pfade = Object.keys(d);
  if (!pfade.length || pfade.length > GRENZE_ANZAHL) throw new Error('Liste: Anzahl ungültig');
  const klein = new Set();
  for (const p of pfade) {
    if (!relGueltig(p)) throw new Error('Liste: unzulässiger Pfad ' + JSON.stringify(p).slice(0, 80));
    const k = p.toLowerCase(); if (klein.has(k)) throw new Error('Liste: doppelter Pfad ' + p); klein.add(k);   // Windows unterscheidet keine Groß-/Kleinschreibung
    const e = d[p];
    if (!e || typeof e.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error('Liste: Prüfsumme fehlt bei ' + p);
    if (!Number.isInteger(e.groesse) || e.groesse < 0 || e.groesse > GRENZE_DATEI) throw new Error('Liste: Größe ungültig bei ' + p);
  }
  if (!d['zerstoerer.html']) throw new Error('Liste: zerstoerer.html fehlt');
  return m;
}
/* gleiche Dateien mit gleichem Inhalt? */
function gleich(a, b) {
  if (!a || !b) return false;
  const ka = Object.keys(a.dateien), kb = Object.keys(b.dateien);
  if (ka.length !== kb.length) return false;
  return ka.every(p => b.dateien[p] && b.dateien[p].sha256 === a.dateien[p].sha256 && b.dateien[p].groesse === a.dateien[p].groesse);
}
const shaText = t => crypto.createHash('sha256').update(t).digest('hex');
async function shaDatei(p) {
  const h = crypto.createHash('sha256');
  await new Promise((res, rej) => fs.createReadStream(p).on('data', c => h.update(c)).on('end', res).on('error', rej));
  return h.digest('hex');
}
const lesenJson = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } };
function entfernen(p) { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { } }
/* W111: alle Einträge unterhalb von o als „a/b.js“ (Ordner zuletzt), ohne Verknüpfungen zu folgen */
function alleUnter(o, rel, aus) {
  aus = aus || []; let ds = [];
  try { ds = fs.readdirSync(path.join(o, rel || ''), { withFileTypes: true }); } catch (e) { return aus; }
  for (const d of ds) {
    const r = rel ? rel + '/' + d.name : d.name;
    if (d.isDirectory()) { alleUnter(o, r, aus); aus.push({ rel: r, ordner: true }); } else aus.push({ rel: r, ordner: false });
  }
  return aus;
}
/* W111: liegt unter f genau die erwartete Datei (echte Datei, richtige Größe, richtige Prüfsumme)? */
async function dateiPasst(f, e) {
  try {
    const s = fs.lstatSync(f);
    if (!s.isFile() || s.size !== e.groesse) return false;
    return (await shaDatei(f)) === e.sha256;
  } catch (x) { return false; }
}
const TEIL_NAME = /^stand-\d+-\d+\.teil$/;

/* ---------- Antwort lesen: höchstens n Bytes ---------- */
async function lesenBegrenzt(r, n) {
  const len = +(r.headers && r.headers.get && r.headers.get('content-length'));
  if (len && len > n) throw new Error('zu groß');
  if (r.body && r.body.getReader) {
    const rd = r.body.getReader(), teile = []; let summe = 0;
    for (; ;) {
      const { done, value } = await rd.read();
      if (done) break;
      summe += value.byteLength;
      if (summe > n) { try { rd.cancel(); } catch (e) { } throw new Error('zu groß'); }
      teile.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }
    return Buffer.concat(teile, summe);
  }
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > n) throw new Error('zu groß');
  return b;
}

/* ---------- Verwalter ----------
   opt: { eingebaut: Ordner der mitgelieferten Spieldateien, daten: Ordner im Programmspeicher,
          holen(url, {signal}) → Promise<Response> (fetch-artig), basis: 'https://imrestales.de/', zeit?: () => Zahl } */
function erstellen(opt) {
  const BASIS = opt.basis || 'https://imrestales.de/';
  const HOST = new URL(BASIS).host;
  const jetzt = opt.zeit || Date.now;
  const D = opt.daten;
  const AKT = path.join(D, 'aktuell.json');
  const eingebautText = (() => { try { return fs.readFileSync(path.join(opt.eingebaut, MANIFEST_REL), 'utf8'); } catch (e) { return null; } })();
  let eingebaut = null; try { eingebaut = eingebautText && manifestPruefen(JSON.parse(eingebautText)); } catch (e) { eingebaut = null; }
  const basisHash = eingebautText ? shaText(eingebautText) : '';
  const st = { aktiv: null, aktivManifest: null, wartend: null, wartendManifest: null, laeuft: null };

  /* gültigen Update-Ordner aus aktuell.json lesen (oder null) */
  function ausAktuell() {
    const a = lesenJson(AKT);
    if (!a || typeof a.ordner !== 'string' || !/^stand-\d+-\d+$/.test(a.ordner) || a.basis !== basisHash) return null;
    const o = path.join(D, a.ordner);
    const m = lesenJson(path.join(o, 'manifest.json'));
    try { manifestPruefen(m); } catch (e) { return null; }
    return { ordner: o, name: a.ordner, manifest: m };
  }
  /* W111: Teil-Ordner eines abgebrochenen Updates lesen – nur gültig mit ziel.json zu DIESER Programmfassung und gültiger Liste */
  function teilLesen(n) {
    if (!TEIL_NAME.test(n)) return null;
    const o = path.join(D, n);
    const z = lesenJson(path.join(o, 'ziel.json'));
    if (!z || z.basis !== basisHash) return null;
    const m = lesenJson(path.join(o, 'manifest.json'));
    try { manifestPruefen(m); } catch (e) { return null; }
    return { ordner: o, name: n, manifest: m, zeit: +n.split('-')[2].split('.')[0] };
  }
  function teilNamen() { let n = []; try { n = fs.readdirSync(D); } catch (e) { } return n.filter(x => TEIL_NAME.test(x)); }
  /* beim Programmstart: Stand wählen, Reste aufräumen – ein passender Teil-Ordner (abgebrochenes Update) bleibt zum Fortsetzen */
  function start() {
    try { fs.mkdirSync(D, { recursive: true }); } catch (e) { }
    const a = ausAktuell();
    if (!a) { try { fs.rmSync(AKT, { force: true }); } catch (e) { } }
    st.aktiv = a ? a.ordner : null; st.aktivManifest = a ? a.manifest : null; st.wartend = null; st.wartendManifest = null;
    let namen = []; try { namen = fs.readdirSync(D); } catch (e) { }
    /* W111: höchstens den neuesten gültigen Teil-Ordner behalten – und nur, wenn er nicht schon dem genutzten Stand entspricht */
    let teil = null;
    for (const n of namen) { const t = teilLesen(n); if (t && (!teil || t.zeit > teil.zeit)) teil = t; }
    if (teil && gleich(teil.manifest, st.aktivManifest || eingebaut)) teil = null;
    for (const n of namen) if (n !== 'aktuell.json' && (!a || n !== a.name) && (!teil || n !== teil.name)) entfernen(path.join(D, n));
    return status();
  }
  function status() {
    const m = st.aktivManifest || eingebaut;
    return { stand: m ? m.stand : 0, ausUpdate: !!st.aktiv, wartet: !!st.wartend, wartendStand: st.wartendManifest ? st.wartendManifest.stand : null, eingebautStand: eingebaut ? eingebaut.stand : 0 };
  }
  /* Datei für die Auslieferung: zuerst aktiver Update-Ordner, sonst mitgeliefert */
  function datei(rel) {
    if (st.aktiv) {
      const u = innerhalb(path.join(st.aktiv, 'spiel'), rel);
      if (u && fs.existsSync(u)) return u;
    }
    return innerhalb(opt.eingebaut, rel);
  }
  /* wartenden Stand sofort benutzen (Knopf „Jetzt neu laden“) */
  function umschalten() {
    if (!st.wartend) return false;
    st.aktiv = st.wartend; st.aktivManifest = st.wartendManifest; st.wartend = null; st.wartendManifest = null;
    return true;
  }

  function urlFuer(rel, extra) {
    const u = new URL(rel.split('/').map(encodeURIComponent).join('/'), BASIS);
    if (extra) u.search = extra;
    if (u.protocol !== 'https:' || u.host !== HOST) throw new Error('fremde Adresse');
    return u.href;
  }
  async function abruf(url, ms) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), ms) : null;
    try {
      const r = await opt.holen(url, { signal: ac && ac.signal, cache: 'no-store', redirect: 'follow', headers: { 'Cache-Control': 'no-cache' } });
      if (r.url) { const z = new URL(r.url); if (z.protocol !== 'https:' || z.host !== HOST) throw new Error('Umleitung zu fremder Adresse'); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r;
    } finally { if (t) clearTimeout(t); }
  }

  async function pruefenIntern() {
    if (!eingebaut) throw new Error('mitgelieferte Liste fehlt');
    const r = await abruf(urlFuer(MANIFEST_REL, 't=' + jetzt()), 20000);
    const neu = manifestPruefen(JSON.parse((await lesenBegrenzt(r, GRENZE_LISTE)).toString('utf8')));
    const genutzt = st.aktivManifest || eingebaut;
    /* W111: nichts mehr zu laden → ein liegengebliebener Teil-Ordner ist überholt */
    if (gleich(neu, genutzt)) { teilNamen().forEach(n => entfernen(path.join(D, n))); return { neu: false, stand: neu.stand }; }
    if (st.wartendManifest && gleich(neu, st.wartendManifest)) { teilNamen().forEach(n => entfernen(path.join(D, n))); return { neu: true, wartet: true, stand: neu.stand, geladen: 0 }; }

    /* Plan: was mitgeliefert gleich ist, bleibt weg; was schon in einem Update-Ordner liegt, wird kopiert; der Rest geladen */
    const quellen = [[st.wartend, st.wartendManifest], [st.aktiv, st.aktivManifest]].filter(q => q[0] && q[1]);
    const aufgaben = []; let summe = 0;
    for (const p of Object.keys(neu.dateien).sort()) {
      const e = neu.dateien[p];
      const ein = eingebaut.dateien[p];
      if (ein && ein.sha256 === e.sha256 && ein.groesse === e.groesse) continue;
      let von = null;
      for (const [o, m] of quellen) { const x = m.dateien[p]; const f = innerhalb(path.join(o, 'spiel'), p); if (x && x.sha256 === e.sha256 && f && fs.existsSync(f)) { von = f; break; } }
      aufgaben.push({ p, e, von, fertig: false });
    }
    /* vorab (ohne bereits Geladenes) – eine unsinnig große Liste legt gar nicht erst einen Teil-Ordner an */
    for (const a of aufgaben) if (!a.von) summe += a.e.groesse;
    if (summe > GRENZE_GESAMT) throw new Error('Update zu groß');

    /* W111: Teil-Ordner wählen. Gleiche Zielfassung → dort weitermachen. Sonst neuer Ordner; aus älteren Teil-Ordnern werden nur
       Dateien mit gleichem Pfad und gleicher Prüfsumme übernommen (unten noch einmal geprüft), der Rest wird gelöscht. */
    const alteTeile = teilNamen().map(n => teilLesen(n) || { ordner: path.join(D, n), name: n, manifest: null, zeit: 0 }).sort((x, y) => y.zeit - x.zeit);
    const fort = alteTeile.find(t => t.manifest && gleich(t.manifest, neu)) || null;
    const name = fort ? fort.name.replace(/\.teil$/, '') : 'stand-' + neu.stand + '-' + jetzt();
    const teil = path.join(D, name + '.teil');
    const spiel = path.join(teil, 'spiel');
    if (!fort) {
      entfernen(teil);
      fs.mkdirSync(spiel, { recursive: true });
      /* zuerst festhalten, wofür dieser Ordner ist – erst dann kommen Dateien hinein */
      fs.writeFileSync(path.join(teil, 'manifest.json'), JSON.stringify(neu));
      fs.writeFileSync(path.join(teil, 'ziel.json'), JSON.stringify({ basis: basisHash, stand: neu.stand }));
    } else fs.mkdirSync(spiel, { recursive: true });
    for (const t of alteTeile) {
      if (t.ordner === teil) continue;
      if (t.manifest) for (const a of aufgaben) {
        const x = t.manifest.dateien[a.p];
        if (a.von || !x || x.sha256 !== a.e.sha256 || x.groesse !== a.e.groesse) continue;
        const q = innerhalb(path.join(t.ordner, 'spiel'), a.p), z = innerhalb(spiel, a.p);
        if (!q || !z || fs.existsSync(z)) continue;
        try { fs.mkdirSync(path.dirname(z), { recursive: true }); fs.renameSync(q, z); } catch (e) { }
      }
      entfernen(t.ordner);
    }
    /* was schon im Teil-Ordner liegt, gegen die AKTUELLE Liste prüfen: passt → bleibt, sonst weg (halb, verändert, überzählig) */
    const plan = new Map(aufgaben.map(a => [a.p, a]));
    let wiederverwendet = 0;
    for (const v of alleUnter(spiel)) {   // Ordner kommen nach ihrem Inhalt – leere werden gleich mit entfernt
      const f = innerhalb(spiel, v.rel);
      if (!f) continue;
      if (v.ordner) { try { if (!fs.readdirSync(f).length) fs.rmdirSync(f); } catch (e) { } continue; }
      const a = plan.get(v.rel);
      if (a && await dateiPasst(f, a.e)) { a.fertig = true; wiederverwendet++; }
      else entfernen(f);
    }

    let geladen = 0, bytes = 0, fehler = null, i = 0;
    const arbeiter = async () => {
      while (!fehler) {
        const a = aufgaben[i++]; if (!a) return;
        if (a.fertig) continue;
        try {
          const ziel = innerhalb(spiel, a.p);
          if (!ziel) throw new Error('unzulässiger Pfad');
          fs.mkdirSync(path.dirname(ziel), { recursive: true });
          let buf;
          if (a.von) buf = fs.readFileSync(a.von);
          else {
            const rr = await abruf(urlFuer(a.p, 'h=' + a.e.sha256.slice(0, 12)), 60000);
            buf = await lesenBegrenzt(rr, Math.min(a.e.groesse, GRENZE_DATEI));
            geladen++; bytes += buf.length;
          }
          if (buf.length !== a.e.groesse) throw new Error('Größe passt nicht: ' + a.p);
          if (shaText(buf) !== a.e.sha256) throw new Error('Prüfsumme passt nicht: ' + a.p);
          fs.writeFileSync(ziel, buf);   // nur geprüfte Dateien landen im Teil-Ordner (ein Absturz mitten im Schreiben fällt beim Fortsetzen durch die Prüfung)
          a.fertig = true;
        } catch (e) { if (!fehler) fehler = e; return; }
      }
    };
    /* W111: bei einem Fehler nehmen die anderen keine neuen Dateien mehr an, laufende werden noch fertig – erst dann geht es zurück;
       der Teil-Ordner bleibt mit allem Geprüften liegen, damit der nächste Versuch fortsetzt */
    await Promise.all([arbeiter(), arbeiter(), arbeiter(), arbeiter()]);
    if (fehler) throw fehler;
    fs.writeFileSync(path.join(teil, 'manifest.json'), JSON.stringify(neu));
    const fertig = path.join(D, name);
    fs.renameSync(teil, fertig);   // misslingt das, bleibt der Teil-Ordner und wird beim nächsten Mal fortgesetzt
    entfernen(path.join(fertig, 'ziel.json'));
    const tmp = AKT + '.neu';
    fs.writeFileSync(tmp, JSON.stringify({ ordner: name, basis: basisHash, stand: neu.stand, zeit: jetzt() }));
    fs.renameSync(tmp, AKT);   // atomar: entweder alter oder neuer Stand
    /* alter wartender Ordner wird nicht mehr gebraucht (der laufende aktive bleibt bis zum Neustart) */
    if (st.wartend && st.wartend !== st.aktiv) entfernen(st.wartend);
    st.wartend = fertig; st.wartendManifest = neu;
    return { neu: true, wartet: true, stand: neu.stand, geladen, bytes, wiederverwendet, dateien: aufgaben.length };
  }
  /* nie zwei Prüfungen gleichzeitig */
  function pruefen() {
    if (!st.laeuft) st.laeuft = pruefenIntern().finally(() => { st.laeuft = null; });
    return st.laeuft;
  }
  return { start, status, datei, pruefen, umschalten, _st: st };
}

/* ---------- W111: Reste der Programm-Updates (electron-updater) aufräumen ----------
   electron-updater legt im Zwischenspeicher-Ordner (Windows %LOCALAPPDATA%\zerstoerer-updater, Linux ~/.cache/zerstoerer-updater) ab:
   - pending/<Datei> + pending/update-info.json: das fertig geladene Programm-Update. Wird es nicht gleich installiert, nimmt
     electron-updater es beim nächsten Start nach SHA-512-Prüfung wieder (kein neuer Download) – das bleibt also liegen, bis es installiert ist.
   - pending/temp-<Datei>: ein abgebrochener Download. electron-updater setzt ihn nie fort, löscht ihn aber erst beim nächsten Download.
   - installer.exe (nur Windows): Kopie, die der Installer bei JEDER Installation von sich selbst anlegt – nur für Differenz-Downloads
     gedacht, die es hier nicht gibt (differentialPackage: false, keine .blockmap im Release).
   Aufgeräumt wird: temp-*, ein schon installiertes Update (Windows: gleiche SHA-512 wie installer.exe = der Installer der laufenden
   Fassung; Linux: die AppImage wurde beim Installieren verschoben, übrig ist nur update-info.json) und installer.exe.
   Ein geladenes, noch nicht installiertes Update bleibt. Rückgabe: Liste der gelöschten Namen. */
function sha512b64(p) {
  const h = crypto.createHash('sha512');
  return new Promise((res, rej) => fs.createReadStream(p, { highWaterMark: 1024 * 1024 }).on('data', c => h.update(c)).on('end', () => res(h.digest('base64'))).on('error', rej));
}
async function programmResteAufraeumen(o, windows) {
  const weg = [];
  if (!o || !fs.existsSync(o)) return weg;
  const pend = path.join(o, 'pending');
  let namen = []; try { namen = fs.readdirSync(pend); } catch (e) { }
  for (const n of namen) if (/^(\d+-)?temp-/.test(n)) { entfernen(path.join(pend, n)); weg.push('pending/' + n); }
  const info = lesenJson(path.join(pend, 'update-info.json'));
  const datei = info && typeof info.fileName === 'string' && path.basename(info.fileName) === info.fileName ? path.join(pend, info.fileName) : null;
  const inst = path.join(o, 'installer.exe');
  let installiert = false;
  if (info && (!datei || !fs.existsSync(datei))) installiert = true;   // Update-Datei schon weg (Linux: beim Installieren verschoben)
  else if (windows && datei && typeof info.sha512 === 'string' && fs.existsSync(inst)) {
    try { installiert = fs.statSync(inst).size === fs.statSync(datei).size && (await sha512b64(inst)) === info.sha512; } catch (e) { installiert = false; }
  }
  if (installiert) { try { for (const n of fs.readdirSync(pend)) { entfernen(path.join(pend, n)); weg.push('pending/' + n); } } catch (e) { } }
  if (windows && fs.existsSync(inst)) { entfernen(inst); weg.push('installer.exe'); }
  return weg;
}

module.exports = { erstellen, manifestPruefen, relGueltig, innerhalb, gleich, shaDatei, programmResteAufraeumen, MANIFEST_REL, GRENZE_DATEI };
