// Pegel-Tabelle für Oxo-Presets (#67): node tools/oxo-levels.js  →  docs/test/wclap/plugins/oxo-synth2-levels.json
// Je Preset offline mit dem eigenen Host: Akkord (4 Töne, Vel 0,8) 1,5 s halten + 1 s Ausklang, außerdem 8 Töne für die Spitze.
// Ausgleich g (linear): Lautheit (RMS während des Haltens) auf den Median aller Presets, höchstens so laut,
// dass 8 Töne nicht über −3 dBFS gehen; nie mehr als +12 dB. Sehr leise Presets (Pads mit langem Attack) zählen über den Haltebereich.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'docs/test/wclap');
const DsWclap = require(path.join(DIR, 'ds-wclap.js'));
function wasmFromTarGz(file) {
	const tar = zlib.gunzipSync(fs.readFileSync(file));
	for (let o = 0; o + 512 <= tar.length;) { const name = tar.subarray(o, o + 100).toString().replace(/\0.*$/s, ''); if (!name) break;
		const size = parseInt(tar.subarray(o + 124, o + 136).toString().replace(/\0.*$/s, '').trim() || '0', 8);
		if (name.replace(/^\.\//, '') === 'module.wasm') return tar.subarray(o + 512, o + 512 + size); o += 512 + Math.ceil(size / 512) * 512; }
	throw Error('module.wasm fehlt'); }
const mod = new WebAssembly.Module(wasmFromTarGz(path.join(DIR, 'plugins/oxo-synth2.wclap.tar.gz')));
const patches = JSON.parse(fs.readFileSync(path.join(DIR, 'plugins/oxo-synth2-patches.json'))).banks.flatMap(b => b.patches);
function patchBuf(p) { const name = Buffer.from(p.name), b = new Uint8Array(4 + name.length + 99 * 4 + 2), v = new DataView(b.buffer);
	v.setUint8(0, 8); v.setUint16(2, name.length, true); b.set(name, 4);
	for (let k = 0; k < 99; k++) v.setInt32(4 + name.length + 4 * k, p.values[k] ?? 0, true); v.setUint16(4 + name.length + 99 * 4, p.ver || 0, true); return b; }
const SR = 48000, L = new Float32Array(128), R = new Float32Array(128);
function measure(p, keys, holdS, tailS) {
	const x = new DsWclap(mod, { sampleRate: SR }); x.webReceive(patchBuf(p)); x.process([L, R], 128);
	keys.forEach(k => x.note(true, k, 0.8, 0));
	const hb = Math.round(holdS * SR / 128), tb = Math.round(tailS * SR / 128); let pk = 0, s = 0, n = 0;
	for (let b = 0; b < hb + tb; b++) { if (b === hb) keys.forEach(k => x.note(false, k, 0, 0)); x.process([L, R], 128);
		for (let i = 0; i < 128; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > pk) pk = a; if (b < hb) { s += L[i] * L[i] + R[i] * R[i]; n += 2; } } }
	x.destroy(); return { pk, rms: Math.sqrt(s / Math.max(1, n)) };
}
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
const rows = patches.map((p, i) => { const c = measure(p, [48, 55, 60, 63], 1.5, 1), e = measure(p, [36, 48, 55, 60, 63, 67, 70, 74], 1.5, 0.5); return { i, name: p.name, rms: c.rms, pk4: c.pk, pk8: e.pk }; });
const med = rows.map(r => db(r.rms)).sort((a, b) => a - b)[rows.length >> 1];
rows.forEach(r => { let g = med - db(r.rms); g = Math.min(g, -3 - db(r.pk8), 12); r.g = Math.round(g * 10) / 10; });
const out = { plugin: 'Oxo Synth2 1.1.1', ziel: 'RMS Akkord ' + med.toFixed(1) + ' dBFS, 8 Töne ≤ −3 dBFS', gen: 'tools/oxo-levels.js',
	presets: rows.map(r => ({ name: r.name, db: r.g, rms: +db(r.rms).toFixed(1), spitze8: +db(r.pk8).toFixed(1) })) };
fs.writeFileSync(path.join(DIR, 'plugins/oxo-synth2-levels.json'), JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{'));
const over = rows.filter(r => r.pk8 > 1).length;
console.log(`${rows.length} Presets, Ziel-RMS ${med.toFixed(1)} dBFS, ohne Ausgleich über 0 dBFS bei 8 Tönen: ${over}`);
console.log('Ausgleich min/max:', Math.min(...rows.map(r => r.g)), '/', Math.max(...rows.map(r => r.g)), 'dB');
