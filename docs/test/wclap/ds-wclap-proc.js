// Drumstar-WebCLAP-Host (#67): AudioWorklet-Knoten um DsWclap. Vorher ds-wclap.js per addModule laden (gleicher Worklet-Scope).
// processorOptions: {module: WebAssembly.Module | bytes, maxFrames}. Nachrichten (port):
//   {n:[on,key,vel]} Note · {web:ArrayBuffer} an die Plugin-Oberfläche (Oxo: Patch) · {p:[id,wert]} Parameter
//   {q:'params'|'state'|'desc'|'churn', ...} Anfragen mit Antwort {a:q, v} · {load:ArrayBuffer} Zustand · {destroy:1}
class DsWclapProcessor extends AudioWorkletProcessor {
	constructor(options) {
		super();
		const o = options.processorOptions || {};
		let mod = o.module; if (!(mod instanceof WebAssembly.Module)) mod = new WebAssembly.Module(mod);
		this.mod = mod; this.maxFrames = o.maxFrames || 128;
		try { this.h = new DsWclap(mod, { sampleRate, maxFrames: this.maxFrames }); }
		catch (e) { this.port.postMessage({ err: String(e && e.message || e) }); this.h = null; }
		this.port.onmessage = e => this.msg(e.data);
		if (this.h) this.port.postMessage({ ready: this.h.desc, unknownExt: this.h.unknownExt });
	}
	msg(d) {
		const h = this.h; if (!h) return;
		if (d.n) h.note(!!d.n[0], d.n[1], d.n[2] || 0, 0);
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
		h.process(out, out[0].length);
		return true;
	}
}
registerProcessor('ds-wclap', DsWclapProcessor);
