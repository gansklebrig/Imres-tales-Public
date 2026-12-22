/* Tests für die Spiel-Updates (inhalt.js). Aufruf: node --test test/   (im Ordner desktop-zerstoerer) */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const I = require('../inhalt');

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function manifest(stand, dateien) {
  const d = {}; for (const [p, inhalt] of Object.entries(dateien)) d[p] = { sha256: sha(Buffer.from(inhalt)), groesse: Buffer.byteLength(inhalt) };
  return { stand, dateien: d };
}
function ordner(dateien, m) {
  const o = fs.mkdtempSync(path.join(os.tmpdir(), 'zs-'));
  for (const [p, inhalt] of Object.entries(dateien)) { fs.mkdirSync(path.dirname(path.join(o, p)), { recursive: true }); fs.writeFileSync(path.join(o, p), inhalt); }
  if (m) { fs.mkdirSync(path.join(o, 'zerstoerer'), { recursive: true }); fs.writeFileSync(path.join(o, I.MANIFEST_REL), JSON.stringify(m)); }
  return o;
}
/* Netz-Attrappe: Inhalte je Pfad; zählt Abrufe. grenze: nach so vielen Datei-Abrufen (ohne Liste) ist das Netz weg (Abbruch) */
function netz(dateien, liste, extra) {
  const n = { abrufe: [], dateien, liste, kaputt: new Set(), lang: new Set(), aus: false, grenze: Infinity, dateiAbrufe: 0 };
  n.holen = async (url, o) => {
    n.abrufe.push(url);
    if (n.aus) throw new Error('offline');
    const u = new URL(url);
    if (decodeURIComponent(u.pathname.slice(1)) !== I.MANIFEST_REL && ++n.dateiAbrufe > n.grenze) throw new Error('offline');
    if (extra && extra.umleiten) return { ok: true, status: 200, url: 'https://boese.example/x', headers: new Map(), arrayBuffer: async () => new ArrayBuffer(0) };
    const p = decodeURIComponent(u.pathname.slice(1));
    let body = p === I.MANIFEST_REL ? JSON.stringify(n.liste) : n.dateien[p];
    if (body === undefined) return { ok: false, status: 404, url, headers: new Map() };
    if (n.kaputt.has(p)) body = body.slice(0, -1) + 'X';   // gleiche Größe, anderer Inhalt
    if (n.lang.has(p)) body = body + 'XXXX';
    const buf = Buffer.from(body);
    return { ok: true, status: 200, url, headers: new Map([['content-length', String(buf.length)]]), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  };
  return n;
}
const ALT = { 'zerstoerer.html': '<html>v1', 'zerstoerer/kern.js': 'kern1', 'amb/a.mp3': 'ton', 'schriften/s.css': 'css' };
function aufbau(neuDateien, extra) {
  const mAlt = manifest(1, ALT);
  const ein = ordner(ALT, mAlt);
  const daten = fs.mkdtempSync(path.join(os.tmpdir(), 'zsd-'));
  const n = netz(neuDateien, manifest(2, neuDateien), extra);
  let t = 1000;
  const v = I.erstellen({ eingebaut: ein, daten, holen: n.holen, basis: 'https://imrestales.de/', zeit: () => ++t });
  v.start();
  return { ein, daten, n, v };
}

test('Pfadsicherheit', () => {
  for (const p of ['zerstoerer.html', 'zerstoerer/kern.js', 'amb/a_feuer1.mp3', 'klang/LIZENZ.txt', 'schriften/x.woff2']) assert.ok(I.relGueltig(p), p);
  for (const p of ['../x.js', 'zerstoerer/../../x.js', '/etc/passwd', 'zerstoerer/.versteckt.js', 'zerstoerer\\..\\x.js', 'C:/x.js', 'index.html', 'zerstoerer/a.exe',
    'zerstoerer//a.js', 'zerstoerer/./a.js', 'zerstoerer/con.js', 'zerstoerer/a b.js', 'zerstoerer/dateien.json', '', 'amb/a.mp3.']) assert.ok(!I.relGueltig(p), p);
  const b = path.join(os.tmpdir(), 'basis');
  assert.strictEqual(I.innerhalb(b, '../x'), null);
  assert.strictEqual(I.innerhalb(b, '/../../etc/passwd'), null);
  assert.strictEqual(I.innerhalb(b, 'a/../../x'), null);
  assert.strictEqual(I.innerhalb(b, ''), null);
  assert.strictEqual(I.innerhalb(b, 'a\0b'), null);
  assert.strictEqual(I.innerhalb(b, '/zerstoerer.html'), path.join(b, 'zerstoerer.html'));
});

test('Liste prüfen: unzulässige Listen werden abgelehnt', () => {
  const gut = manifest(5, { 'zerstoerer.html': 'x' });
  assert.ok(I.manifestPruefen(gut));
  assert.throws(() => I.manifestPruefen(manifest(5, { 'zerstoerer.html': 'x', '../boese.js': 'y' })));
  assert.throws(() => I.manifestPruefen(manifest(5, { 'zerstoerer/a.js': 'x' })), /zerstoerer.html/);
  assert.throws(() => I.manifestPruefen(manifest(5, { 'zerstoerer.html': 'x', 'zerstoerer/A.js': '1', 'zerstoerer/a.js': '2' })), /doppelt/);
  const zuGross = manifest(5, { 'zerstoerer.html': 'x' }); zuGross.dateien['zerstoerer.html'].groesse = I.GRENZE_DATEI + 1;
  assert.throws(() => I.manifestPruefen(zuGross));
  const ohneSha = manifest(5, { 'zerstoerer.html': 'x' }); ohneSha.dateien['zerstoerer.html'].sha256 = 'abc';
  assert.throws(() => I.manifestPruefen(ohneSha));
  assert.throws(() => I.manifestPruefen({ stand: '5', dateien: {} }));
  assert.throws(() => I.manifestPruefen(null));
});

test('gleicher Stand: nichts wird geladen', async () => {
  const { v, n } = aufbau(ALT);
  n.liste = manifest(1, ALT);
  const r = await v.pruefen();
  assert.strictEqual(r.neu, false);
  assert.strictEqual(n.abrufe.length, 1);   // nur die Liste
});

test('nur geänderte und neue Dateien werden geladen, Umschalten erst beim Neustart', async () => {
  const NEU = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2', 'zerstoerer/neu.js': 'neu' });
  const { v, n, ein, daten } = aufbau(NEU);
  const r = await v.pruefen();
  assert.strictEqual(r.neu, true); assert.strictEqual(r.geladen, 2);
  assert.deepStrictEqual(n.abrufe.slice(1).map(u => new URL(u).pathname).sort(), ['/zerstoerer.html', '/zerstoerer/neu.js']);
  for (const u of n.abrufe) { assert.ok(u.startsWith('https://imrestales.de/')); assert.ok(/[?&](t|h)=/.test(u), 'Cache umgehen: ' + u); }
  // laufende Sitzung liefert weiter den alten Stand
  assert.strictEqual(fs.readFileSync(v.datei('/zerstoerer.html'), 'utf8'), '<html>v1');
  // neuer Start: neuer Stand, unveränderte Dateien kommen weiter aus dem Programm
  let t = 5000;
  const v2 = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t });
  assert.strictEqual(v2.start().stand, 2);
  assert.strictEqual(fs.readFileSync(v2.datei('/zerstoerer.html'), 'utf8'), '<html>v2');
  assert.strictEqual(fs.readFileSync(v2.datei('zerstoerer/neu.js'), 'utf8'), 'neu');
  assert.strictEqual(v2.datei('zerstoerer/kern.js'), path.join(ein, 'zerstoerer', 'kern.js'));
  assert.strictEqual(v2.datei('../../etc/passwd'), null);
  // nochmal prüfen: nichts Neues
  n.abrufe.length = 0;
  assert.strictEqual((await v2.pruefen()).neu, false);
  assert.strictEqual(n.abrufe.length, 1);
});

test('„Jetzt neu laden“ schaltet sofort um', async () => {
  const NEU = Object.assign({}, ALT, { 'zerstoerer/kern.js': 'kern2' });
  const { v } = aufbau(NEU);
  await v.pruefen();
  assert.strictEqual(v.status().wartet, true);
  assert.ok(v.umschalten());
  assert.strictEqual(fs.readFileSync(v.datei('zerstoerer/kern.js'), 'utf8'), 'kern2');
  assert.strictEqual(v.status().stand, 2);
});

/* Reste gibt es nur zwischen Abbruch und Fortsetzung: genau ein *.teil-Ordner, kein aktuell.json, kein fertiger Stand */
const nurTeil = daten => { const d = fs.readdirSync(daten); assert.strictEqual(d.length, 1, d.join(',')); assert.ok(/^stand-\d+-\d+\.teil$/.test(d[0]), d[0]); return path.join(daten, d[0]); };
/* nach erfolgreichem Umschalten und Neustart: nur aktuell.json und genau ein Stand-Ordner (ohne ziel.json) */
function keineReste(daten) {
  const d = fs.readdirSync(daten).sort();
  assert.strictEqual(d.length, 2, d.join(','));
  assert.strictEqual(d[0], 'aktuell.json'); assert.ok(/^stand-\d+-\d+$/.test(d[1]), d[1]);
  assert.deepStrictEqual(fs.readdirSync(path.join(daten, d[1])).sort(), ['manifest.json', 'spiel']);
}
const dateiUrls = n => n.abrufe.map(u => decodeURIComponent(new URL(u).pathname.slice(1))).filter(p => p !== I.MANIFEST_REL);

test('falsche Prüfsumme: alter Stand bleibt; Geprüftes wartet im Teil-Ordner, beim nächsten Versuch nur der Rest', async () => {
  const NEU = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2', 'zerstoerer/kern.js': 'kern2' });
  const { v, n, daten, ein } = aufbau(NEU);
  n.kaputt.add('zerstoerer/kern.js');
  await assert.rejects(v.pruefen(), /Prüfsumme/);
  n.kaputt.clear(); n.lang.add('zerstoerer/kern.js');
  await assert.rejects(v.pruefen(), /zu groß/);
  const teil = nurTeil(daten);
  assert.ok(!fs.existsSync(path.join(teil, 'spiel', 'zerstoerer', 'kern.js')), 'fehlerhafte Datei wird nie geschrieben');
  assert.strictEqual(fs.readFileSync(path.join(teil, 'spiel', 'zerstoerer.html'), 'utf8'), '<html>v2');
  // Neustart: alter Stand gilt weiter, der Teil-Ordner bleibt zum Fortsetzen
  const v2 = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
  assert.strictEqual(v2.start().ausUpdate, false);
  assert.strictEqual(fs.readFileSync(v2.datei('zerstoerer.html'), 'utf8'), '<html>v1');
  assert.strictEqual(nurTeil(daten), teil);
  // Server wieder in Ordnung: nur kern.js wird geladen
  n.lang.clear(); n.abrufe.length = 0;
  const r = await v2.pruefen();
  assert.deepStrictEqual(dateiUrls(n), ['zerstoerer/kern.js']);
  assert.strictEqual(r.geladen, 1); assert.strictEqual(r.wiederverwendet, 1);
  const v3 = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
  assert.strictEqual(v3.start().stand, 2);
  keineReste(daten);
  assert.strictEqual(fs.readFileSync(v3.datei('zerstoerer/kern.js'), 'utf8'), 'kern2');
});

test('Datei fehlt auf dem Server / offline: alter Stand bleibt', async () => {
  const NEU = Object.assign({}, ALT, { 'zerstoerer/neu.js': 'neu' });
  const { v, n, daten } = aufbau(NEU);
  n.aus = true;
  await assert.rejects(v.pruefen(), /offline/);
  assert.deepStrictEqual(fs.readdirSync(daten), [], 'ohne Liste wird nichts angelegt');
  n.aus = false;
  delete n.dateien['zerstoerer/neu.js'];
  await assert.rejects(v.pruefen(), /HTTP 404/);
  n.aus = true;
  await assert.rejects(v.pruefen(), /offline/);
  nurTeil(daten);
  assert.ok(!fs.existsSync(path.join(daten, 'aktuell.json')));
  assert.strictEqual(v.status().stand, 1); assert.strictEqual(v.status().wartet, false);
  assert.strictEqual(fs.readFileSync(v.datei('zerstoerer.html'), 'utf8'), '<html>v1');
});

/* zehn neue Dateien; das Netz bricht nach N Dateien ab */
const ZEHN = (() => { const d = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2' }); for (let k = 0; k < 9; k++) d['zerstoerer/d' + k + '.js'] = 'inhalt-' + k + '-'.repeat(k); return d; })();

test('W111 Abbruch nach N Dateien: der nächste Start lädt nur den Rest (Zähler der Netzabrufe)', async () => {
  for (const N of [0, 1, 4, 9]) {
    const { v, n, daten, ein } = aufbau(ZEHN);
    n.grenze = N;
    await assert.rejects(v.pruefen(), /offline/);
    const teil = nurTeil(daten);
    // genau die N erfolgreich geladenen Dateien liegen geprüft im Teil-Ordner
    const da = Object.keys(ZEHN).filter(p => fs.existsSync(path.join(teil, 'spiel', p)));
    assert.strictEqual(da.length, N, 'N=' + N);
    // Programm beendet, neu gestartet, Netz wieder da
    n.grenze = Infinity; n.abrufe.length = 0; n.dateiAbrufe = 0;
    let t = 9000;
    const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t });
    w.start();
    assert.strictEqual(nurTeil(daten), teil, 'Teil-Ordner überlebt den Neustart');
    const r = await w.pruefen();
    assert.strictEqual(r.geladen, 10 - N, 'N=' + N);
    assert.strictEqual(r.wiederverwendet, N);
    assert.strictEqual(dateiUrls(n).length, 10 - N);
    for (const p of da) assert.ok(!dateiUrls(n).includes(p), 'schon geladen: ' + p);
    const x = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
    assert.strictEqual(x.start().stand, 2);
    keineReste(daten);
    for (const p of Object.keys(ZEHN)) assert.strictEqual(fs.readFileSync(x.datei(p), 'utf8'), ZEHN[p], p);
  }
});

test('W111 Fortsetzen im selben Programmlauf (ohne Neustart) und mehrfach hintereinander', async () => {
  const { v, n, daten, ein } = aufbau(ZEHN);
  n.grenze = 3;
  await assert.rejects(v.pruefen(), /offline/);
  assert.strictEqual(n.dateiAbrufe, 4);   // 3 geladen + der abgebrochene
  n.grenze = 3; n.dateiAbrufe = 0;        // Netz kurz wieder da: weitere 3
  await assert.rejects(v.pruefen(), /offline/);
  assert.strictEqual(n.dateiAbrufe, 4);
  n.grenze = Infinity; n.dateiAbrufe = 0;
  const r = await v.pruefen();
  assert.strictEqual(r.geladen, 4); assert.strictEqual(r.wiederverwendet, 6);
  assert.strictEqual(n.dateiAbrufe, 4, 'nur, was noch fehlt');
  assert.ok(v.umschalten());
  for (const p of Object.keys(ZEHN)) assert.strictEqual(fs.readFileSync(v.datei(p), 'utf8'), ZEHN[p], p);
  const x = I.erstellen({ eingebaut: ein, daten, holen: n.holen }); x.start();
  keineReste(daten);
});

test('W111 manipulierte, halb geschriebene oder fremde Datei im Teil-Ordner wird verworfen und neu geladen', async () => {
  const { v, n, daten, ein } = aufbau(ZEHN);
  n.grenze = 6;
  await assert.rejects(v.pruefen(), /offline/);
  const teil = nurTeil(daten), sp = path.join(teil, 'spiel');
  const da = Object.keys(ZEHN).filter(p => fs.existsSync(path.join(sp, p)));
  assert.strictEqual(da.length, 6);
  // 1) gleiche Größe, anderer Inhalt   2) halb geschrieben (Absturz beim Schreiben)   3) Datei, die nicht in der Liste steht
  const verfaelscht = da[0], halb = da[1];
  const alt0 = fs.readFileSync(path.join(sp, verfaelscht)); const neu0 = Buffer.from(alt0); neu0[0] ^= 1;
  fs.writeFileSync(path.join(sp, verfaelscht), neu0);
  fs.writeFileSync(path.join(sp, halb), fs.readFileSync(path.join(sp, halb)).subarray(0, 2));
  fs.mkdirSync(path.join(sp, 'zerstoerer', 'fremd'), { recursive: true });
  fs.writeFileSync(path.join(sp, 'zerstoerer', 'fremd', 'boese.js'), 'boese');
  n.grenze = Infinity; n.abrufe.length = 0;
  const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen }); w.start();
  const r = await w.pruefen();
  assert.strictEqual(r.wiederverwendet, 4); assert.strictEqual(r.geladen, 6);
  assert.ok(dateiUrls(n).includes(verfaelscht) && dateiUrls(n).includes(halb));
  const x = I.erstellen({ eingebaut: ein, daten, holen: n.holen }); x.start();
  keineReste(daten);
  for (const p of Object.keys(ZEHN)) assert.strictEqual(fs.readFileSync(x.datei(p), 'utf8'), ZEHN[p], p);
  const stand = fs.readdirSync(daten).find(d => d.startsWith('stand-'));
  assert.ok(!fs.existsSync(path.join(daten, stand, 'spiel', 'zerstoerer', 'fremd')), 'Fremdes wird nicht übernommen');
});

test('W111 Teil-Ordner für eine andere Zielfassung: nur passende Dateien (Pfad + Prüfsumme) übernommen, Ordner gelöscht', async () => {
  const { v, n, daten, ein } = aufbau(ZEHN);
  n.grenze = 6;
  await assert.rejects(v.pruefen(), /offline/);
  const alterTeil = nurTeil(daten);
  const da = Object.keys(ZEHN).filter(p => fs.existsSync(path.join(alterTeil, 'spiel', p)));
  // inzwischen gibt es Stand 3: eine der geladenen Dateien hat sich geändert, eine ist weggefallen
  const V3 = Object.assign({}, ZEHN); V3[da[0]] = 'geaendert-in-v3'; delete V3[da[1]];
  n.dateien = V3; n.liste = manifest(3, V3); n.grenze = Infinity; n.abrufe.length = 0;
  let t = 7000;
  const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t }); w.start();
  const r = await w.pruefen();
  assert.strictEqual(r.stand, 3);
  assert.ok(!fs.existsSync(alterTeil), 'alter Teil-Ordner ist weg');
  assert.strictEqual(r.wiederverwendet, 4);   // 6 geladen − 1 geändert − 1 weggefallen
  assert.ok(dateiUrls(n).includes(da[0]), 'geänderte Datei wird neu geladen');
  for (const p of da.slice(2)) assert.ok(!dateiUrls(n).includes(p), 'gleich gebliebene Datei nicht noch einmal: ' + p);
  const x = I.erstellen({ eingebaut: ein, daten, holen: n.holen }); assert.strictEqual(x.start().stand, 3);
  keineReste(daten);
  assert.strictEqual(fs.readFileSync(x.datei(da[0]), 'utf8'), 'geaendert-in-v3');
  const stand = fs.readdirSync(daten).find(d => d.startsWith('stand-'));
  assert.ok(!fs.existsSync(path.join(daten, stand, 'spiel', da[1])), 'weggefallene Datei nicht übernommen');
});

test('W111 überholter Teil-Ordner: Server hat wieder den genutzten Stand → Teil-Ordner wird gelöscht', async () => {
  const { v, n, daten, ein } = aufbau(ZEHN);
  n.grenze = 2;
  await assert.rejects(v.pruefen(), /offline/);
  nurTeil(daten);
  n.liste = manifest(1, ALT); n.grenze = Infinity;
  const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen }); w.start();
  assert.strictEqual((await w.pruefen()).neu, false);
  assert.deepStrictEqual(fs.readdirSync(daten), []);
});

test('W111 Teil-Ordner einer anderen Programmfassung (Programm-Update dazwischen) wird beim Start gelöscht', async () => {
  const { v, n, daten, ein } = aufbau(ZEHN);
  n.grenze = 5;
  await assert.rejects(v.pruefen(), /offline/);
  nurTeil(daten);
  fs.writeFileSync(path.join(ein, I.MANIFEST_REL), JSON.stringify(manifest(4, Object.assign({}, ALT, { 'zerstoerer.html': '<html>v1' }))) + ' ');
  const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
  w.start();
  assert.deepStrictEqual(fs.readdirSync(daten), []);
});

test('Umleitung auf fremden Host wird abgelehnt', async () => {
  const { v } = aufbau(Object.assign({}, ALT, { 'zerstoerer.html': 'v2' }), { umleiten: true });
  await assert.rejects(v.pruefen(), /fremde/);
});

test('bösartige Liste vom Server: nichts wird geschrieben', async () => {
  const { v, n, daten } = aufbau(ALT);
  n.liste = manifest(9, { 'zerstoerer.html': 'x', '../../ausbruch.js': 'boese' });
  await assert.rejects(v.pruefen(), /unzulässig/);
  n.liste = manifest(9, { 'zerstoerer.html': 'x', 'index.html': 'boese' });
  await assert.rejects(v.pruefen(), /unzulässig/);
  assert.deepStrictEqual(fs.readdirSync(daten), []);
});

test('Folge-Update: schon geladene Dateien werden kopiert statt neu geladen, alter Ordner wird beim Start aufgeräumt', async () => {
  const V2 = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2', 'zerstoerer/neu.js': 'neu' });
  const { n, ein, daten } = aufbau(V2);
  let t = 2000;
  const a = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t });
  a.start(); await a.pruefen();
  const b = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t });
  b.start();
  const V3 = Object.assign({}, V2, { 'zerstoerer/kern.js': 'kern3' });
  n.dateien = V3; n.liste = manifest(3, V3); n.abrufe.length = 0;
  const r = await b.pruefen();
  assert.strictEqual(r.geladen, 1);   // nur kern.js – zerstoerer.html und neu.js kommen aus dem alten Update-Ordner
  const c = I.erstellen({ eingebaut: ein, daten, holen: n.holen, zeit: () => ++t });
  assert.strictEqual(c.start().stand, 3);
  assert.strictEqual(fs.readdirSync(daten).filter(x => x.startsWith('stand-')).length, 1);
  assert.strictEqual(fs.readFileSync(c.datei('zerstoerer/neu.js'), 'utf8'), 'neu');
  assert.strictEqual(fs.readFileSync(c.datei('zerstoerer/kern.js'), 'utf8'), 'kern3');
});

test('neue Programm-Fassung (andere mitgelieferte Liste) verwirft alte Updates', async () => {
  const V2 = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2' });
  const { n, ein, daten, v } = aufbau(V2);
  await v.pruefen();
  // Programm-Update: neues mitgeliefertes Spiel
  fs.writeFileSync(path.join(ein, 'zerstoerer.html'), '<html>v4');
  fs.writeFileSync(path.join(ein, I.MANIFEST_REL), JSON.stringify(manifest(4, Object.assign({}, ALT, { 'zerstoerer.html': '<html>v4' }))));
  const w = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
  const s = w.start();
  assert.strictEqual(s.ausUpdate, false); assert.strictEqual(s.stand, 4);
  assert.deepStrictEqual(fs.readdirSync(daten), []);
  assert.strictEqual(fs.readFileSync(w.datei('zerstoerer.html'), 'utf8'), '<html>v4');
});

test('halb geschriebener Stand (Absturz beim Laden) wird ignoriert und aufgeräumt', () => {
  const { ein, daten, n } = aufbau(ALT);
  fs.mkdirSync(path.join(daten, 'stand-2-1.teil', 'spiel'), { recursive: true });   // ohne ziel.json: nicht fortsetzbar
  fs.mkdirSync(path.join(daten, 'stand-2-2.teil', 'spiel'), { recursive: true });   // ziel.json einer anderen Programmfassung
  fs.writeFileSync(path.join(daten, 'stand-2-2.teil', 'ziel.json'), JSON.stringify({ basis: 'anders', stand: 2 }));
  fs.writeFileSync(path.join(daten, 'stand-2-2.teil', 'manifest.json'), JSON.stringify(manifest(2, { 'zerstoerer.html': 'x' })));
  fs.mkdirSync(path.join(daten, 'stand-2-3'), { recursive: true });                 // fertig umbenannt, aber aktuell.json nie geschrieben
  fs.writeFileSync(path.join(daten, 'aktuell.json.neu'), '{}');
  fs.writeFileSync(path.join(daten, 'aktuell.json'), '{kaputt');
  const v = I.erstellen({ eingebaut: ein, daten, holen: n.holen });
  assert.strictEqual(v.start().ausUpdate, false);
  assert.deepStrictEqual(fs.readdirSync(daten), []);
});

test('zwei gleichzeitige Prüfungen laden nur einmal', async () => {
  const NEU = Object.assign({}, ALT, { 'zerstoerer.html': '<html>v2' });
  const { v, n } = aufbau(NEU);
  const [a, b] = await Promise.all([v.pruefen(), v.pruefen()]);
  assert.strictEqual(a, b);
  assert.strictEqual(n.abrufe.length, 2);
});

test('Manifest im Repo ist gültig und passt zu manifest.py', () => {
  const p = path.join(__dirname, '..', '..', I.MANIFEST_REL);
  if (!fs.existsSync(p)) return;
  const m = JSON.parse(fs.readFileSync(p, 'utf8'));
  I.manifestPruefen(m);
  assert.ok(m.stand > 0);
});

/* W111: Reste der Programm-Updates (electron-updater-Zwischenspeicher) */
const sha512 = b => crypto.createHash('sha512').update(b).digest('base64');
function updaterCache(o) {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'zsu-'));
  const pend = path.join(c, 'pending'); fs.mkdirSync(pend);
  if (o.datei !== undefined) fs.writeFileSync(path.join(pend, 'Zerstoerer-Setup.exe'), o.datei);
  fs.writeFileSync(path.join(pend, 'update-info.json'), JSON.stringify({ fileName: 'Zerstoerer-Setup.exe', sha512: sha512(o.info), isAdminRightsRequired: false }));
  if (o.temp) fs.writeFileSync(path.join(pend, 'temp-Zerstoerer-Setup.exe'), 'halb');
  if (o.installer !== undefined) fs.writeFileSync(path.join(c, 'installer.exe'), o.installer);
  return c;
}
test('W111 Programm-Update-Reste: installiertes Update, abgebrochene Downloads und installer.exe werden gelöscht', async () => {
  // Windows, Update 1.5 ist installiert (installer.exe = derselbe Installer)
  let c = updaterCache({ datei: 'setup-1.5', info: 'setup-1.5', temp: true, installer: 'setup-1.5' });
  let w = await I.programmResteAufraeumen(c, true);
  assert.deepStrictEqual(fs.readdirSync(path.join(c, 'pending')), []);
  assert.ok(!fs.existsSync(path.join(c, 'installer.exe')));
  assert.ok(w.includes('installer.exe') && w.includes('pending/temp-Zerstoerer-Setup.exe'));
  // Windows, Update 1.6 geladen, aber noch nicht installiert (läuft noch 1.5) → bleibt zum Installieren, nur Reste weg
  c = updaterCache({ datei: 'setup-1.6', info: 'setup-1.6', temp: true, installer: 'setup-1.5' });
  await I.programmResteAufraeumen(c, true);
  assert.deepStrictEqual(fs.readdirSync(path.join(c, 'pending')).sort(), ['Zerstoerer-Setup.exe', 'update-info.json']);
  assert.ok(!fs.existsSync(path.join(c, 'installer.exe')));
  // ohne installer.exe lässt sich nicht beweisen, dass es installiert ist → bleibt (electron-updater ersetzt es beim nächsten Update)
  c = updaterCache({ datei: 'setup-1.6', info: 'setup-1.6' });
  await I.programmResteAufraeumen(c, true);
  assert.strictEqual(fs.readdirSync(path.join(c, 'pending')).length, 2);
  // Linux: AppImage beim Installieren verschoben → nur update-info.json übrig → weg
  c = updaterCache({ info: 'app-1.5', temp: true });
  await I.programmResteAufraeumen(c, false);
  assert.deepStrictEqual(fs.readdirSync(path.join(c, 'pending')), []);
  // Linux: geladen, noch nicht installiert → bleibt; installer.exe wird unter Linux nicht angefasst
  c = updaterCache({ datei: 'app-1.6', info: 'app-1.6', installer: 'x' });
  await I.programmResteAufraeumen(c, false);
  assert.strictEqual(fs.readdirSync(path.join(c, 'pending')).length, 2);
  assert.ok(fs.existsSync(path.join(c, 'installer.exe')));
  // kein Zwischenspeicher / kaputte update-info.json
  assert.deepStrictEqual(await I.programmResteAufraeumen(path.join(os.tmpdir(), 'gibt-es-nicht-zs'), true), []);
  c = updaterCache({ datei: 'a', info: 'a' }); fs.writeFileSync(path.join(c, 'pending', 'update-info.json'), JSON.stringify({ fileName: '../../x', sha512: 'y' }));
  await I.programmResteAufraeumen(c, true);
  assert.deepStrictEqual(fs.readdirSync(path.join(c, 'pending')), []);   // ungültiger Name gilt als erledigt → weg; nichts außerhalb angefasst
});
