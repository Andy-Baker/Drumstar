// Prüfstand eigener WebCLAP-Host (#67): node --expose-gc tests/wclap-host.js   (Node ≥ 18, ohne Browser)
// Lädt Oxo Synth2 aus docs/test/wclap/plugins mit docs/test/wclap/ds-wclap.js und prüft:
// Laden · Parameter · Klang · Preset über die Plugin-Oberfläche · Preset + Diff wiederherstellen · deterministisch ·
// clap.state · Freigeben (200 Instanzen, Speicher bleibt flach) · Rechenlast 8 Stimmen.
// Vergleich mit dem Signalsmith-Host (bitgleich, Last im Browser): docs/test/wclap/vergleich.html
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'docs/test/wclap');
const DsWclap = require(path.join(ROOT, 'js/wclap.js'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function wasmFromTarGz(file) {
	const tar = zlib.gunzipSync(fs.readFileSync(file));
	for (let o = 0; o + 512 <= tar.length;) {
		const name = tar.subarray(o, o + 100).toString().replace(/\0.*$/s, ''); if (!name) break;
		const size = parseInt(tar.subarray(o + 124, o + 136).toString().replace(/\0.*$/s, '').trim() || '0', 8);
		if (name.replace(/^\.\//, '') === 'module.wasm') return tar.subarray(o + 512, o + 512 + size);
		o += 512 + Math.ceil(size / 512) * 512;
	}
	throw Error('module.wasm fehlt');
}
const mod = new WebAssembly.Module(wasmFromTarGz(path.join(DIR, 'plugins/oxo-synth2.wclap.tar.gz')));
const patches = JSON.parse(fs.readFileSync(path.join(DIR, 'plugins/oxo-synth2-patches.json'))).banks.flatMap(b => b.patches);
function patchBuf(p) { const name = Buffer.from(p.name), b = new Uint8Array(4 + name.length + 99 * 4 + 2), v = new DataView(b.buffer);
	v.setUint8(0, 8); v.setUint16(2, name.length, true); b.set(name, 4);
	for (let k = 0; k < 99; k++) v.setInt32(4 + name.length + 4 * k, p.values[k] ?? 0, true); v.setUint16(4 + name.length + 99 * 4, p.ver || 0, true); return b; }
const L = new Float32Array(128), R = new Float32Array(128), SR = 48000, CHORD = [48, 55, 60, 63];
// Rendern: Akkord an, nach hold Blöcken aus; Ergebnis = Float32Array (links)
function render(h, keys, blocks, hold) {
	const out = new Float32Array(blocks * 128); keys.forEach(k => h.note(true, k, 0.8, 0));
	for (let b = 0; b < blocks; b++) { if (b === hold) keys.forEach(k => h.note(false, k, 0, 0)); h.process([L, R], 128); out.set(L, b * 128); }
	return out; }
const peak = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

const h = new DsWclap(mod, { sampleRate: SR });
ok(h.desc.name === 'Oxo Synth2' && h.ch === 2, `geladen: ${h.desc.name} ${h.desc.version}, ${h.ch} Kanäle`);
ok(h.unknownExt.every(x => x === 'clap.param-hovered/1'), 'Host-Erweiterungen bedient (unbekannt: ' + (h.unknownExt.join(', ') || '–') + ')');
const ps = h.params(); ok(ps.length === 100 && ps[0].name === 'osc1 shape', `${ps.length} Parameter, erster „${ps[0].name}“ = ${h.getParam(ps[0].id).text}`);
const a = render(h, CHORD, 375, 200); ok(peak(a) > 0.05, 'Klang: Spitze ' + peak(a).toFixed(3));
h.setParam(ps[0].id, 0, 0); h.process([L, R], 128); ok(h.getParam(ps[0].id).value === 0, 'Parameter per Ereignis gesetzt: ' + h.getParam(ps[0].id).text);
h.destroy();

// Preset + Diff. Drumstar speichert Oxo als Preset (über die Oberfläche) + geänderte Parameter, nicht über clap.state:
// Oxo 1.1.1 übernimmt clap.state-load nur in die Parameterliste, nicht in den Klang.
const PRM = ps.find(p => p.name === 'filter freq');
function viaDiff(p, diff) { const x = new DsWclap(mod, { sampleRate: SR }); if (!x.webReceive(patchBuf(p))) ok(false, 'Preset ' + p.name); for (const id in diff) x.setParam(+id, diff[id], 0); x.process([L, R], 128); return x; }
const h2 = viaDiff(patches[1], {}); const orig = h2.getParam(PRM.id).value, val = orig - PRM.min > 20 ? orig - 20 : orig + 20;
h2.setParam(PRM.id, val, 0); h2.process([L, R], 128);
// Oxo 1.1.1: nach einem Preset über die Oberfläche meldet get_value nicht mehr den Klangwert (bleibt stehen) → Werte führt Drumstar selbst
console.log(`     Preset „${patches[1].name}“, „${PRM.name}“ → ${val} (Plugin meldet danach ${h2.getParam(PRM.id).value})`);
const b1 = render(h2, CHORD, 300, 150);
const h3 = viaDiff(patches[1], { [PRM.id]: val }); h3.process([L, R], 128); const b2 = render(h3, CHORD, 300, 150);
ok(same(b1, b2), 'Preset + Diff wiederhergestellt = Original (bitgleich)');
const h4 = viaDiff(patches[1], {}); h4.process([L, R], 128); const b0 = render(h4, CHORD, 300, 150); ok(!same(b0, b1), 'Diff wirkt (ohne Diff anderer Klang)');
const h5 = viaDiff(patches[1], {}); h5.process([L, R], 128); ok(same(b0, render(h5, CHORD, 300, 150)), 'deterministisch (zweite Instanz bitgleich)');
[h2, h3, h4, h5].forEach(x => x.destroy());
const hs = viaDiff(patches[20], {}), st = hs.saveState(); hs.destroy();
const hl = new DsWclap(mod, { sampleRate: SR }), okLoad = hl.loadState(st), s2 = hl.saveState(); hl.destroy();
ok(okLoad && st.length === s2.length && st.every((v, i) => v === s2[i]), `clap.state: ${st.length} Bytes, speichern → laden → speichern gleich`);

// Freigeben
const rss = () => process.memoryUsage().rss / 1e6, gc = global.gc || (() => {});
gc(); const m0 = rss(); let mMax = m0, tMk = 0;
for (let r = 0; r < 200; r++) { const t0 = performance.now(); const x = new DsWclap(mod, { sampleRate: SR }); tMk += performance.now() - t0; x.note(true, 60, 0.8, 0); for (let b = 0; b < 10; b++) x.process([L, R], 128); x.destroy(); if (r % 20 === 19) { gc(); mMax = Math.max(mMax, rss()); } }
ok(mMax - m0 < 150, `200 Instanzen angelegt + freigegeben: Speicher ${m0.toFixed(0)} → max. ${mMax.toFixed(0)} MB` + (global.gc ? '' : ' (ohne --expose-gc ungenau)'));
console.log(`     Anlegen je Instanz: ${(tMk / 200).toFixed(0)} ms (Init des Plugins)`);
// Last
const h6 = viaDiff(patches[1], {}); [48, 55, 60, 63, 67, 70, 74, 79].forEach(k => h6.note(true, k, 0.8, 0));
const n = Math.round(SR * 5 / 128); let t = process.hrtime.bigint(); for (let b = 0; b < n; b++) h6.process([L, R], 128); t = Number(process.hrtime.bigint() - t) / 1e6;
ok(t / 5000 < 0.5, `Rechenlast 8 Stimmen (${patches[1].name}): ${(t / 50).toFixed(2)} % eines Kerns`); h6.destroy();
// Zweites Plugin mit importiertem (geteiltem) Speicher und WASI-Uhr: PICOH-101 (clap-wrapper-Build). Ohne „shared“ wie im Browser.
{ const raw = fs.readFileSync(path.join(ROOT, 'plugins/picoh-101/module.wasm')), d = DsWclap.scan(raw);
  ok(d && d.shared && d.max === 32768, 'PICOH-101: Speicher-Import erkannt ' + JSON.stringify(d && { min: d.min, max: d.max, shared: d.shared }));
  const pm = new WebAssembly.Module(DsWclap.unshare(raw, d)); d.shared = false;
  const x = new DsWclap(pm, { sampleRate: SR, mem: d }), xp = x.params();
  ok(x.desc.name === 'PICOH-101' && xp.length === 32 && x.fmt(12, 800) === '800 Hz', `PICOH-101 geladen: ${xp.length} Parameter, Texte vom Plugin`);
  const y = render(x, [45], 200, 100); ok(peak(y) > 0.05, 'PICOH-101 klingt: Spitze ' + peak(y).toFixed(3)); x.destroy(); }
console.log(fails ? `\n${fails} FEHLER` : '\nalles bestanden'); process.exit(fails ? 1 : 0);
