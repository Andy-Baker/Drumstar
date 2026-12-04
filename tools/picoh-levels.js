// Pegel-Tabelle für PICOH-101-Presets (#93): node tools/picoh-levels.js  →  plugins/picoh-101/levels.json
// Wie tools/oxo-levels.js, nur einstimmig: je Preset A2 und A3 nacheinander 1,5 s halten (Transport läuft, wegen Arpeggio).
// Lautheit = lautestes 100-ms-Fenster (sonst würden kurze Plucks/Acid stark hochgezogen).
// Ziel = dieselbe Lautheit wie der Oxo-Median (plugins/oxo-synth2/levels.json „zielDb“), Spitze ≤ −3 dBFS, höchstens ±12 dB.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'plugins/picoh-101');
const DsWclap = require(path.join(ROOT, 'js/wclap.js'));
const raw = fs.readFileSync(path.join(DIR, 'module.wasm')), d = DsWclap.scan(raw);
const mod = new WebAssembly.Module(DsWclap.unshare(raw, d)); d.shared = false;
const presets = JSON.parse(fs.readFileSync(path.join(DIR, 'presets.json'))).presets;
const oxo = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugins/oxo-synth2/levels.json')));
const target = oxo.zielDb != null ? oxo.zielDb : parseFloat(/RMS Akkord (-?[\d.]+)/.exec(oxo.ziel)[1]);
const SR = 48000, L = new Float32Array(128), R = new Float32Array(128), db = v => 20 * Math.log10(Math.max(v, 1e-9));
const rows = presets.map(p => {
	const x = new DsWclap(mod, { sampleRate: SR, mem: d }); x.setTransport(120, 1, 0);
	for (const id in p.v) x.setParam(+id, p.v[id], 0); x.process([L, R], 128);
	let s = 0, n = 0, pk = 0, best = 0; const hb = Math.round(1.5 * SR / 128), W = 4800;
	for (const k of [45, 57]) { x.note(true, k, 0.8, 0);
		for (let b = 0; b < hb + 60; b++) { if (b === hb) x.note(false, k, 0, 0); x.process([L, R], 128);
			for (let i = 0; i < 128; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > pk) pk = a; s += L[i] * L[i] + R[i] * R[i]; n += 2; if (n >= 2 * W) { best = Math.max(best, Math.sqrt(s / n)); s = 0; n = 0; } } } }
	x.destroy(); const rms = best;
	let g = target - db(rms); g = Math.max(-12, Math.min(g, -3 - db(pk), 12));
	return { name: p.name, db: Math.round(g * 10) / 10, rms: +db(rms).toFixed(1), spitze: +db(pk).toFixed(1) };
});
fs.writeFileSync(path.join(DIR, 'levels.json'), JSON.stringify({ plugin: 'PICOH-101 0.1.2', ziel: 'RMS ' + target.toFixed(1) + ' dBFS wie Oxo-Median, Spitze ≤ −3 dBFS', zielDb: target, gen: 'tools/picoh-levels.js', presets: rows }, null, 0).replace(/\},\{/g, '},\n{'));
rows.forEach(r => console.log(r.name.padEnd(14), 'RMS', r.rms, 'Spitze', r.spitze, '→', r.db, 'dB'));
