// Drumstar-WebCLAP-Host (#67): AudioWorklet-Knoten um DsWclap. Vorher ds-wclap.js per addModule laden (gleicher Worklet-Scope).
// processorOptions: {module: WebAssembly.Module | bytes, maxFrames}. Nachrichten (port):
//   {n:[on,key,vel], t?} Note (t = AudioContext-Zeit in s → sample-genau; ohne t = sofort)
//   {web:ArrayBuffer} an die Plugin-Oberfläche (Oxo: Preset) · {p:[id,wert]} Parameter · {off:1} geplante Noten weg + alle Töne aus
//   {q:'params'|'param'|'state'|'churn', ...} Anfragen mit Antwort {a:q, v} · {load:ArrayBuffer} Zustand · {destroy:1}
const Q_MAX = 1024;
class DsWclapProcessor extends AudioWorkletProcessor {
	constructor(options) {
		super();
		const o = options.processorOptions || {};
		let mod = o.module; if (!(mod instanceof WebAssembly.Module)) mod = new WebAssembly.Module(mod);
		this.mod = mod; this.maxFrames = o.maxFrames || 128;
		// Warteschlange geplanter Noten (fest angelegt, nichts im Audio-Takt)
		this.qF = new Float64Array(Q_MAX); this.qK = new Int16Array(Q_MAX); this.qV = new Float32Array(Q_MAX); this.qOn = new Uint8Array(Q_MAX); this.qN = 0;
		this.held = new Uint8Array(128);
		try { this.h = new DsWclap(mod, { sampleRate, maxFrames: this.maxFrames }); }
		catch (e) { this.port.postMessage({ err: String(e && e.message || e) }); this.h = null; }
		this.port.onmessage = e => this.msg(e.data);
		if (this.h) this.port.postMessage({ ready: this.h.desc, unknownExt: this.h.unknownExt });
	}
	queue(on, key, vel, frame) {
		if (this.qN >= Q_MAX) return; const k = this.qN++;
		this.qF[k] = frame; this.qK[k] = key; this.qV[k] = vel; this.qOn[k] = on;
	}
	msg(d) {
		const h = this.h; if (!h) return;
		if (d.n) { const on = d.n[0] ? 1 : 0, key = d.n[1] | 0, vel = d.n[2] || 0;
			if (d.t != null) this.queue(on, key, vel, Math.round(d.t * sampleRate)); else { h.note(!!on, key, vel, 0); this.held[key & 127] = on; } }
		else if (d.off) { this.qN = 0; for (let k = 0; k < 128; k++) if (this.held[k]) { h.note(false, k, 0, 0); this.held[k] = 0; } }
		else if (d.web) h.webReceive(new Uint8Array(d.web));
		else if (d.p) h.setParam(d.p[0], d.p[1], 0);
		else if (d.load) this.port.postMessage({ a: 'load', v: h.loadState(new Uint8Array(d.load)) });
		else if (d.destroy) { h.destroy(); this.h = null; }
		else if (d.q === 'params') this.port.postMessage({ a: 'params', v: h.params().map(p => Object.assign(p, { value: h.getParam(p.id) })) });
		else if (d.q === 'param') this.port.postMessage({ a: 'param', v: h.getParam(d.id) });
		else if (d.q === 'state') { const s = h.saveState(); this.port.postMessage({ a: 'state', v: s && s.buffer }, s ? [s.buffer] : []); }
		else if (d.q === 'churn') { // Freigabe-Test: n Instanzen anlegen, kurz rechnen, freigeben
			const t0 = Date.now(), L = new Float32Array(128), R = new Float32Array(128);
			for (let k = 0; k < (d.count || 50); k++) { const x = new DsWclap(this.mod, { sampleRate }); x.note(true, 60, 0.8, 0); for (let b = 0; b < 10; b++) x.process([L, R], 128); x.destroy(); }
			this.port.postMessage({ a: 'churn', v: { count: d.count || 50, ms: Date.now() - t0 } });
		}
	}
	process(inputs, outputs) {
		const h = this.h; if (!h) return false;
		const out = outputs[0]; if (!out || !out.length) return true;
		const n = out[0].length;
		if (this.qN) { // fällige Noten dieses Blocks sample-genau übergeben (Note-aus vor Note-an bei gleicher Zeit)
			const end = currentFrame + n; let w = 0;
			for (let pass = 0; pass < 2; pass++) for (let k = 0; k < this.qN; k++) {
				if (this.qF[k] >= end || this.qOn[k] !== pass) continue;
				const key = this.qK[k]; h.note(!!pass, key, this.qV[k], Math.max(0, this.qF[k] - currentFrame)); this.held[key & 127] = pass; this.qF[k] = -1;
			}
			for (let k = 0; k < this.qN; k++) if (this.qF[k] >= 0) { this.qF[w] = this.qF[k]; this.qK[w] = this.qK[k]; this.qV[w] = this.qV[k]; this.qOn[w] = this.qOn[k]; w++; }
			this.qN = w;
		}
		h.process(out, n);
		return true;
	}
}
registerProcessor('ds-wclap', DsWclapProcessor);
