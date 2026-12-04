// WebCLAP-Host (#67): Plugins im Format WebCLAP (CLAP nach wasm32) laden und spielen, eigener Code, kein Fremdcode.
// Engine ohne DOM. WCLAP_LIB = Host-Klasse DsWclap (im Hauptthread für Infos/Texte, im AudioWorklet zum Rechnen, in Node für Tests),
// WCLAP_PROC = AudioWorklet-Knoten 'ds-wclap'. Der Worklet-Code wird aus beiden Funktionen als Blob gebaut (WCLAP_SRC) wie FM_WORKLET_SRC.
// Prüfstand: node --expose-gc tests/wclap-host.js · Vergleich mit dem Signalsmith-Host: docs/test/wclap/vergleich.html
function WCLAP_LIB(G) {
	'use strict';
	// ---------- winziges Zwischenmodul: macht JS-Funktionen zu WASM-Funktionen für die Funktionstabelle des Plugins ----------
	const VT = { i: 0x7f, j: 0x7e, d: 0x7c };
	function leb(n, a) { do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; a.push(b); } while (n); }
	function wstr(s, a) { leb(s.length, a); for (let k = 0; k < s.length; k++) a.push(s.charCodeAt(k)); }
	function section(id, body, a) { a.push(id); leb(body.length, a); for (const b of body) a.push(b); }
	// sigs: Liste wie 'ii:i' (Parameter:Ergebnis; i=i32, j=i64, d=f64)
	function trampolineBytes(sigs) {
		const types = [], tix = sigs.map(s => { let k = types.indexOf(s); if (k < 0) { k = types.length; types.push(s); } return k; });
		const a = [0, 0x61, 0x73, 0x6d, 1, 0, 0, 0];
		const ts = []; leb(types.length, ts);
		types.forEach(s => { const [p, r] = s.split(':'); ts.push(0x60); leb(p.length, ts); for (const c of p) ts.push(VT[c]); leb(r.length, ts); for (const c of r) ts.push(VT[c]); });
		section(1, ts, a);
		const im = []; leb(sigs.length, im); sigs.forEach((s, k) => { wstr('h', im); wstr('f' + k, im); im.push(0); leb(tix[k], im); }); section(2, im, a);
		const ex = []; leb(sigs.length, ex); sigs.forEach((s, k) => { wstr('f' + k, ex); ex.push(0); leb(k, ex); }); section(7, ex, a);
		return new Uint8Array(a);
	}
	const TRAMP_MODS = new Map(); // Signatur-Liste → kompiliertes Modul (einmal je Kontext)
	function trampolineModule(sigs) { const key = sigs.join(','); let m = TRAMP_MODS.get(key); if (!m) { m = new WebAssembly.Module(trampolineBytes(sigs)); TRAMP_MODS.set(key, m); } return m; }

	// ---------- CLAP-Strukturen (wasm32, Offsets in Bytes) ----------
	const EV_SIZE = 48, EV_MAX = 512;            // Platz je Ereignis (Note 40, Parameter 48), höchstens pro Block
	const EVT_NOTE_ON = 0, EVT_NOTE_OFF = 1, EVT_PARAM = 5;
	const PARAM_INFO_SIZE = 1320;

	class DsWclap {
		// module: kompiliertes WebAssembly.Module des Plugins; opt: {sampleRate, maxFrames, onSend(bytes), log(msg)}
		constructor(module, opt) {
			opt = opt || {};
			this.sr = opt.sampleRate || 48000; this.maxFrames = opt.maxFrames || 128;
			this.onSend = opt.onSend || null; this.log = opt.log || (() => {});
			this.wantCallback = false; this.dirty = false; this.dead = false;
			this.unknownExt = [];
			// Importe: Speicher (falls das Plugin ihn importiert, z. B. clap-wrapper-Builds) + WASI-Grundfunktionen (Uhr, Log, sonst „nicht vorhanden“)
			const self = this, imports = {}, M = () => self.mem, dvm = () => new DataView(M().buffer);
			const WASI = {
				proc_exit: c => { throw Error('proc_exit(' + c + ')'); },
				clock_time_get: (id, prec, out) => { dvm().setBigUint64(out, BigInt(Math.round((typeof performance !== 'undefined' ? performance.timeOrigin + performance.now() : Date.now()) * 1e6)), true); return 0; },
				fd_write: (fd, iov, n, nw) => { const d = dvm(); let t = 0, s = ''; for (let k = 0; k < n; k++) { const p = d.getUint32(iov + 8 * k, true), l = d.getUint32(iov + 8 * k + 4, true); t += l; if (fd === 1 || fd === 2) for (let j = 0; j < l && s.length < 500; j++) s += String.fromCharCode(d.getUint8(p + j)); } d.setUint32(nw, t, true); if (s.trim()) self.log('[stdout] ' + s.trim()); return 0; },
				environ_sizes_get: (c, sz) => { const d = dvm(); d.setUint32(c, 0, true); d.setUint32(sz, 0, true); return 0; },
				environ_get: () => 0, args_sizes_get: (c, sz) => { const d = dvm(); d.setUint32(c, 0, true); d.setUint32(sz, 0, true); return 0; }, args_get: () => 0,
				fd_prestat_get: () => 8, fd_prestat_dir_name: () => 8, fd_close: () => 8, fd_seek: () => 8, fd_read: () => 8, fd_fdstat_get: () => 8, fd_fdstat_set_flags: () => 8, path_open: () => 76,
				sched_yield: () => 0, random_get: (p, n) => { const u = new Uint8Array(M().buffer, p, n); for (let k = 0; k < n; k++) u[k] = (Math.random() * 256) | 0; return 0; },
			};
			WebAssembly.Module.imports(module).forEach(im => {
				const m = imports[im.module] || (imports[im.module] = {});
				if (im.kind === 'memory') { const d = opt.mem; if (!d) throw Error('Plugin importiert Speicher: Grenzen fehlen (DsWclap.scan)');
					m[im.name] = this.mem = new WebAssembly.Memory({ initial: d.min, maximum: d.max != null ? d.max : 65536, shared: !!d.shared }); return; }
				if (im.kind !== 'function') throw Error('Import nicht unterstützt: ' + im.module + '.' + im.name);
				m[im.name] = im.module === 'wasi_snapshot_preview1' && WASI[im.name] ? WASI[im.name] : (() => 52);
			});
			const inst = this.inst = new WebAssembly.Instance(module, imports);
			const x = inst.exports;
			if (!this.mem) this.mem = x.memory;
			if (!this.mem || !x.__indirect_function_table || !x.malloc || !x.clap_entry) throw Error('Kein WCLAP (memory/table/malloc/clap_entry fehlt)');
			this.table = x.__indirect_function_table; this.malloc = x.malloc;
			if (x._initialize) x._initialize();
			this._views();
			this._hostFunctions();
			this._open();
		}
		_views() { const b = this.mem.buffer; this.buf = b; this.u8 = new Uint8Array(b); this.dv = new DataView(b); this.f32 = new Float32Array(b); }
		_chk() { if (this.mem.buffer !== this.buf) this._views(); }
		_d() { if (this.mem.buffer !== this.buf) this._views(); return this.dv; }   // Speicher kann bei jedem Plugin-Aufruf wachsen (alte Views ungültig)
		fn(idx) { return this.table.get(idx); }
		u32(p) { return this._d().getUint32(p, true); }
		cstr(p, max) { let s = ''; if (!p) return s; this._chk(); for (let k = 0; k < (max || 4096); k++) { const c = this.u8[p + k]; if (!c) break; s += String.fromCharCode(c); } try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }
		alloc(n, align) { const p = this.malloc(n + (align || 8)); this._chk(); const a = align || 8; const q = (p + a - 1) & ~(a - 1); this.u8.fill(0, q, q + n); return q; }
		str(s) { const b = unescape(encodeURIComponent(s)); const p = this.alloc(b.length + 1, 1); for (let k = 0; k < b.length; k++) this.u8[p + k] = b.charCodeAt(k); this.u8[p + b.length] = 0; return p; }

		// ---------- Host-Seite: Funktionen, die das Plugin aufrufen darf ----------
		_hostFunctions() {
			const self = this, H = [];
			const add = (sig, f) => { H.push([sig, f]); return H.length - 1; };
			const F = this.HF = {
				getExt: add('ii:i', (h, id) => self._hostExt(self.cstr(id, 256))),
				reqRestart: add('i:', () => { self.log('request_restart'); }),
				reqProcess: add('i:', () => {}),
				reqCallback: add('i:', () => { self.wantCallback = true; }),
				evSize: add('i:i', () => self.nEv),
				evGet: add('ii:i', (l, k) => (k >>> 0) < self.nEv ? self.evOrder[k] : 0),
				evPush: add('ii:i', () => 1),                         // Ausgangs-Ereignisse brauchen wir nicht
				stateDirty: add('i:', () => { self.dirty = true; }),
				paramsRescan: add('ii:', () => {}), paramsClear: add('iii:', () => {}), paramsFlush: add('i:', () => {}),
				webSend: add('iii:i', (h, p, n) => { if (self.onSend) { self._chk(); self.onSend(self.u8.slice(p, p + n)); } return 1; }),
				logMsg: add('iii:', (h, sev, m) => { self.log('[plugin] ' + self.cstr(m)); }),
				threadMain: add('i:i', () => 1), threadAudio: add('i:i', () => 1),
				ioRead: add('iij:j', (s, p, n) => self._read(p, Number(n))),
				ioWrite: add('iij:j', (s, p, n) => self._write(p, Number(n))),
			};
			const tr = new WebAssembly.Instance(trampolineModule(H.map(h => h[0])), { h: Object.fromEntries(H.map((h, k) => ['f' + k, h[1]])) });
			const base = this.table.length; this.table.grow(H.length);
			H.forEach((h, k) => this.table.set(base + k, tr.exports['f' + k]));
			for (const k in F) F[k] += base;
		}
		_hostExt(id) {
			const e = this.hostExt;
			if (id === 'clap.state') return e.state;
			if (id === 'clap.params') return e.params;
			if (id === 'clap.webview/3') return e.webview;
			if (id === 'clap.log') return e.log;
			if (id === 'clap.thread-check') return e.thread;
			if (!this.unknownExt.includes(id)) this.unknownExt.push(id);
			return 0;
		}
		_open() {
			const F = this.HF, dv = () => this._d();
			// Host-Erweiterungen
			const w1 = (fs) => { const p = this.alloc(4 * fs.length, 4); fs.forEach((f, k) => dv().setUint32(p + 4 * k, f, true)); return p; };
			this.hostExt = { state: w1([F.stateDirty]), params: w1([F.paramsRescan, F.paramsClear, F.paramsFlush]), webview: w1([F.webSend]), log: w1([F.logMsg]), thread: w1([F.threadMain, F.threadAudio]) };
			// clap_host
			const h = this.host = this.alloc(48, 4), nm = this.str('Drumstar'), vd = this.str('Drumstar'), ur = this.str(''), vr = this.str('1');
			[1, 2, 7, 0, nm, vd, ur, vr, F.getExt, F.reqRestart, F.reqProcess, F.reqCallback].forEach((v, k) => dv().setUint32(h + 4 * k, v, true));
			// clap_entry → Factory → Plugin
			const ent = this.entry = this.inst.exports.clap_entry.value;
			if (!this.fn(this.u32(ent + 12))(this.str('/'))) throw Error('clap_entry.init fehlgeschlagen');
			const fac = this.fn(this.u32(ent + 20))(this.str('clap.plugin-factory'));
			if (!fac) throw Error('keine Plugin-Factory');
			const n = this.fn(this.u32(fac))(fac); if (!n) throw Error('Factory ohne Plugins');
			const d = this.fn(this.u32(fac + 4))(fac, 0);
			this.desc = { id: this.cstr(this.u32(d + 12)), name: this.cstr(this.u32(d + 16)), vendor: this.cstr(this.u32(d + 20)), version: this.cstr(this.u32(d + 36)) };
			const pl = this.plugin = this.fn(this.u32(fac + 8))(fac, h, this.u32(d + 12));
			if (!pl) throw Error('create_plugin fehlgeschlagen');
			const P = k => this.fn(this.u32(pl + k));
			this.p = { init: P(8), destroy: P(12), activate: P(16), deactivate: P(20), start: P(24), stop: P(28), reset: P(32), process: P(36), ext: P(40), main: P(44) };
			if (!this.p.init(pl)) throw Error('plugin.init fehlgeschlagen');
			const ext = id => this.p.ext(pl, this.str(id));
			this.xParams = ext('clap.params'); this.xState = ext('clap.state'); this.xWeb = ext('clap.webview/3'); this.xPorts = ext('clap.audio-ports');
			this._process();
		}
		// Ein Process-Struct samt Puffern und Ereignis-Liste, für immer wiederverwendet
		_process() {
			const F = this.HF, mf = this.maxFrames;
			let ch = 2;
			if (this.xPorts) { // Ausgangsport 0: Kanalzahl
				const cnt = this.fn(this.u32(this.xPorts))(this.plugin, 0);
				if (cnt) { const info = this.alloc(280, 8); if (this.fn(this.u32(this.xPorts + 4))(this.plugin, 0, 0, info)) ch = this.u32(info + 264) || 2; }
			}
			this.ch = ch;
			const bufs = this.alloc(4 * ch, 4); this.chPtr = [];
			for (let c = 0; c < ch; c++) { const b = this.alloc(4 * mf, 16); this.chPtr.push(b); this._d().setUint32(bufs + 4 * c, b, true); }
			const ab = this.alloc(24, 8); this._d().setUint32(ab, bufs, true); this._d().setUint32(ab + 8, ch, true);
			const ie = this.alloc(12, 4); this._d().setUint32(ie + 4, F.evSize, true); this._d().setUint32(ie + 8, F.evGet, true);
			const oe = this.alloc(8, 4); this._d().setUint32(oe + 4, F.evPush, true);
			const ps = this.proc = this.alloc(40, 8);
			this._d().setBigInt64(ps, -1n, true); this._d().setUint32(ps + 20, ab, true); this._d().setUint32(ps + 28, 1, true);
			this._d().setUint32(ps + 32, ie, true); this._d().setUint32(ps + 36, oe, true);
			// Transport (Tempo, läuft, Position in Beats) – für Arpeggiator, LFO-/Delay-Sync. clap_event_transport, 104 Bytes
			const tp = this.tp = this.alloc(104, 8); this._d().setUint32(tp, 104, true); this._d().setUint16(tp + 10, 10, true);
			this._d().setUint16(tp + 100, 4, true); this._d().setUint16(tp + 102, 4, true); this._d().setUint32(ps + 12, tp, true);
			this.tpBpm = 120; this.tpPlay = 0; this.tpBeats = 0; this._tpWrite();
			// Ereignis-Speicher + Reihenfolge (nach Zeit sortiert)
			this.evMem = this.alloc(EV_SIZE * EV_MAX, 8); this.evTime = new Int32Array(EV_MAX); this.evOrder = new Int32Array(EV_MAX); this.nEv = 0;
			this.ptrs = new Int32Array(ch); for (let c = 0; c < ch; c++) this.ptrs[c] = this.chPtr[c] >> 2;
			if (!this.p.activate(this.plugin, this.sr, 1, mf)) throw Error('activate fehlgeschlagen');
			if (!this.p.start(this.plugin)) throw Error('start_processing fehlgeschlagen');
			this.active = true;
		}

		// ---------- Transport: bpm, läuft, Position (Beats) zu Beginn des nächsten Blocks. Legt nichts an. ----------
		setTransport(bpm, playing, beats) { this.tpBpm = bpm > 0 ? bpm : 120; this.tpPlay = playing ? 1 : 0; if (beats != null) this.tpBeats = beats; }
		_i64(p, v) { v = Math.round(v); const neg = v < 0; if (neg) v = -v; let hi = Math.floor(v / 4294967296), lo = v - hi * 4294967296;
			if (neg) { lo = (4294967296 - lo) % 4294967296; hi = 4294967295 - hi + (lo === 0 ? 1 : 0); if (hi > 4294967295) hi -= 4294967296; }
			this._d().setUint32(p, lo >>> 0, true); this._d().setUint32(p + 4, hi >>> 0, true); }
		_tpWrite() { const dv = this.dv, p = this.tp, bpm = this.tpBpm, b = this.tpBeats;
			dv.setUint32(p + 16, 1 | 2 | 4 | 8 | (this.tpPlay ? 16 : 0), true);   // Tempo, Beats, Sekunden, Takt, (läuft)
			this._i64(p + 24, b * 2147483648); this._i64(p + 32, b * 60 / bpm * 2147483648);
			dv.setFloat64(p + 40, bpm, true); dv.setFloat64(p + 48, 0, true);
			const bar = Math.floor(b / 4); this._i64(p + 88, bar * 4 * 2147483648); dv.setInt32(p + 96, bar, true); }

		// ---------- Ereignisse (Zeit = Sample im nächsten Block) ----------
		_ev(size, type, time) {
			if (this.nEv >= EV_MAX) return 0;
			this._chk();
			const k = this.nEv++, p = this.evMem + EV_SIZE * k, dv = this.dv;
			dv.setUint32(p, size, true); dv.setUint32(p + 4, time, true); dv.setUint16(p + 8, 0, true); dv.setUint16(p + 10, type, true); dv.setUint32(p + 12, 0, true);
			// einsortieren (stabil): Reihenfolge der Zeiger nach Zeit
			let j = k; while (j > 0 && this.evTime[j - 1] > time) { this.evTime[j] = this.evTime[j - 1]; this.evOrder[j] = this.evOrder[j - 1]; j--; }
			this.evTime[j] = time; this.evOrder[j] = p;
			return p;
		}
		note(on, key, vel, time) {
			const p = this._ev(40, on ? EVT_NOTE_ON : EVT_NOTE_OFF, time | 0); if (!p) return false;
			const dv = this.dv; dv.setInt32(p + 16, -1, true); dv.setInt16(p + 20, 0, true); dv.setInt16(p + 22, 0, true); dv.setInt16(p + 24, key, true); dv.setFloat64(p + 32, on ? vel : (vel || 0), true);
			return true;
		}
		// rohes Ereignis (z. B. vom Signalsmith-Test: dieselben 40 Bytes) – nur Noten
		rawNote(bytes, time) { const d = new DataView(bytes.buffer || bytes, bytes.byteOffset || 0); return this.note(d.getUint16(10, true) === EVT_NOTE_ON, d.getInt16(24, true), d.getFloat64(32, true), time != null ? time : d.getUint32(4, true)); }
		setParam(id, value, time) {
			const p = this._ev(48, EVT_PARAM, time | 0); if (!p) return false;
			const dv = this.dv; dv.setUint32(p + 16, id, true); dv.setUint32(p + 20, 0, true); dv.setInt32(p + 24, -1, true); dv.setInt16(p + 28, -1, true); dv.setInt16(p + 30, -1, true); dv.setInt16(p + 32, -1, true); dv.setFloat64(p + 40, value, true);
			return true;
		}

		// ---------- Rechnen: outs = [Float32Array L, R], frames ≤ maxFrames. Legt nichts an. ----------
		process(outs, frames) {
			if (!this.active) return false;
			this._chk(); this._tpWrite();
			this._d().setUint32(this.proc + 8, frames, true);
			const st = this.p.process(this.plugin, this.proc);
			if (this.tpPlay) this.tpBeats += frames / this.sr * this.tpBpm / 60;
			this.nEv = 0;
			if (this.wantCallback) { this.wantCallback = false; this.p.main(this.plugin); }
			this._chk();
			const f = this.f32, ch = this.ch, P = this.ptrs;
			for (let c = 0; c < outs.length; c++) { const o = outs[c], b = P[c < ch ? c : ch - 1]; for (let s = 0; s < frames; s++) o[s] = f[b + s]; }
			return st !== 0; // 0 = CLAP_PROCESS_ERROR
		}

		// ---------- Presets / Parameter / Zustand (nicht im Audio-Takt aufrufen, legen an) ----------
		webReceive(bytes) { if (!this.xWeb) return false; const p = this.alloc(bytes.length, 8); this.u8.set(bytes, p); const ok = this.fn(this.u32(this.xWeb + 8))(this.plugin, p, bytes.length); if (this.wantCallback) { this.wantCallback = false; this.p.main(this.plugin); } return !!ok; }
		params() {
			if (!this.xParams) return [];
			const X = this.xParams, n = this.fn(this.u32(X))(this.plugin), info = this.infoP || (this.infoP = this.alloc(PARAM_INFO_SIZE, 8)), out = [];
			for (let k = 0; k < n; k++) {
				if (!this.fn(this.u32(X + 4))(this.plugin, k, info)) continue; this._chk();
				out.push({ id: this.u32(info), flags: this.u32(info + 4), name: this.cstr(info + 12, 256), module: this.cstr(info + 268, 1024), min: this._d().getFloat64(info + 1296, true), max: this._d().getFloat64(info + 1304, true), def: this._d().getFloat64(info + 1312, true) });
			}
			return out;
		}
		getParam(id) {
			if (!this.xParams) return null; const X = this.xParams, v = this.valP || (this.valP = this.alloc(8, 8)), t = this.txtP || (this.txtP = this.alloc(256, 1));
			if (!this.fn(this.u32(X + 8))(this.plugin, id, v)) return null; this._chk();
			const value = this._d().getFloat64(v, true); let text = '';
			if (this.fn(this.u32(X + 12))(this.plugin, id, value, t, 256)) { this._chk(); text = this.cstr(t, 256); }
			return { value, text };
		}
		// Wert als Text des Plugins (z. B. „LP24“, „1/8“, „+12 st“) – beliebiger Wert, nicht nur der aktuelle
		fmt(id, value) { if (!this.xParams) return String(value); const t = this.txtP || (this.txtP = this.alloc(256, 1));
			if (!this.fn(this.u32(this.xParams + 12))(this.plugin, id, value, t, 256)) return String(value); this._chk(); return this.cstr(t, 256); }
		// Zustand speichern/laden über clap.state (Strom = ein Puffer)
		_write(p, n) { this._chk(); this._ws.push(this.u8.slice(p, p + n)); return BigInt(n); }
		_read(p, n) { this._chk(); const r = this._rs, m = Math.min(n, r.length - this._rp); if (m <= 0) return 0n; this.u8.set(r.subarray(this._rp, this._rp + m), p); this._rp += m; return BigInt(m); }
		saveState() {
			if (!this.xState) return null; this._ws = []; const os = this.alloc(8, 4); this._d().setUint32(os + 4, this.HF.ioWrite, true);
			if (!this.fn(this.u32(this.xState))(this.plugin, os)) return null;
			const len = this._ws.reduce((a, b) => a + b.length, 0), out = new Uint8Array(len); let o = 0; this._ws.forEach(b => { out.set(b, o); o += b.length; }); this._ws = null; return out;
		}
		loadState(bytes) {
			if (!this.xState) return false; this._rs = bytes; this._rp = 0; const is = this.alloc(8, 4); this._d().setUint32(is + 4, this.HF.ioRead, true);
			// Achtung Oxo 1.1.1: load übernimmt die Werte nur in die Parameterliste, nicht in den Klang (auch gleiche Werte
			// als Ereignis ändern nichts). Für Oxo deshalb Zustand = Preset über die Oberfläche + geänderte Parameter (#67).
			const ok = this.fn(this.u32(this.xState + 4))(this.plugin, is); this._rs = null; return !!ok;
		}

		// ---------- Freigeben: Plugin abbauen, alle Verweise lösen → GC räumt Instanz und Speicher ----------
		destroy() {
			if (this.dead) return; this.dead = true;
			try { if (this.active) { this.p.stop(this.plugin); this.p.deactivate(this.plugin); } this.p.destroy(this.plugin); this.fn(this.u32(this.entry + 16))(); } catch (e) { this.log('destroy: ' + e); }
			this.active = false; this.inst = this.mem = this.table = this.buf = this.u8 = this.dv = this.f32 = this.p = null;
		}
	}
	DsWclap.trampolineBytes = trampolineBytes;
	// Speicher-Import im WASM lesen: {min,max,shared,off} (off = Position des Flag-Bytes) oder null
	DsWclap.scan = function (bytes) {
		const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); let p = 8;
		const u = () => { let r = 0, s = 0, x; do { x = b[p++]; r += (x & 0x7f) * Math.pow(2, s); s += 7; } while (x & 0x80); return r; };
		while (p < b.length) { const id = b[p++], sz = u(), end = p + sz;
			if (id === 2) { const n = u(); for (let i = 0; i < n; i++) { let l = u(); p += l; l = u(); p += l; const k = b[p++];
				if (k === 0) u(); else if (k === 1) { p++; const f = b[p++]; u(); if (f & 1) u(); } else if (k === 3) { p += 2; }
				else if (k === 2) { const off = p, f = b[p++], min = u(), max = (f & 1) ? u() : null; return { min, max, shared: !!(f & 2), off }; } } }
			p = end; }
		return null;
	};
	// Kopie ohne „shared“: läuft ohne Cross-Origin-Isolation (Atomics auf normalem Speicher sind erlaubt; nur Warten wäre ein Fehler)
	DsWclap.unshare = function (bytes, d) { const c = new Uint8Array(bytes); c[d.off] &= ~2; return c; };
	G.DsWclap = DsWclap;
}
function WCLAP_PROC() {
// Knoten: processorOptions {module: WebAssembly.Module | bytes, maxFrames}. Nachrichten (port):
//   {n:[on,key,vel], t?} Note (t = Kontextzeit in s → sample-genau; ohne t = sofort) · {off:1} geplante Noten weg + alle Töne aus
//   {tp:[bpm, läuft, beats?], t?} Transport (mit t ab diesem Block) · {web:ArrayBuffer} an die Plugin-Oberfläche (Oxo: Preset) · {p:[id,wert]} Parameter
//   {q:'ping'|'params'|'param'|'state'|'churn'} Anfragen mit Antwort {a:q, v} · {load:ArrayBuffer} Zustand · {destroy:1}
	const Q_MAX = 1024;
	class DsWclapProcessor extends AudioWorkletProcessor {
		constructor(options) {
			super();
			const o = options.processorOptions || {};
			let mod = o.module; if (!(mod instanceof WebAssembly.Module)) mod = new WebAssembly.Module(mod);
			this.mod = mod; this.mem = o.mem || null; this.maxFrames = o.maxFrames || 128;
			// Warteschlange geplanter Noten (fest angelegt, nichts im Audio-Takt)
			this.qF = new Float64Array(Q_MAX); this.qK = new Int16Array(Q_MAX); this.qV = new Float32Array(Q_MAX); this.qOn = new Uint8Array(Q_MAX); this.qN = 0;
			this.held = new Uint8Array(128); this.tpAt = -1; this.tpV = null;
			try { this.h = new DsWclap(mod, { sampleRate, maxFrames: this.maxFrames, mem: this.mem }); }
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
			else if (d.tp) { if (d.t != null) { this.tpAt = Math.round(d.t * sampleRate); this.tpV = d.tp; } else h.setTransport(d.tp[0], d.tp[1], d.tp[2]); }
			else if (d.q === 'ping') this.port.postMessage({ a: 'ping' });
			else if (d.web) h.webReceive(new Uint8Array(d.web));
			else if (d.p) h.setParam(d.p[0], d.p[1], 0);
			else if (d.load) this.port.postMessage({ a: 'load', v: h.loadState(new Uint8Array(d.load)) });
			else if (d.destroy) { h.destroy(); this.h = null; }
			else if (d.q === 'params') this.port.postMessage({ a: 'params', v: h.params().map(p => Object.assign(p, { value: h.getParam(p.id) })) });
			else if (d.q === 'param') this.port.postMessage({ a: 'param', v: h.getParam(d.id) });
			else if (d.q === 'state') { const s = h.saveState(); this.port.postMessage({ a: 'state', v: s && s.buffer }, s ? [s.buffer] : []); }
			else if (d.q === 'churn') { // Freigabe-Test: n Instanzen anlegen, kurz rechnen, freigeben
				const t0 = Date.now(), L = new Float32Array(128), R = new Float32Array(128);
				for (let k = 0; k < (d.count || 50); k++) { const x = new DsWclap(this.mod, { sampleRate, mem: this.mem }); x.note(true, 60, 0.8, 0); for (let b = 0; b < 10; b++) x.process([L, R], 128); x.destroy(); }
				this.port.postMessage({ a: 'churn', v: { count: d.count || 50, ms: Date.now() - t0 } });
			}
		}
		process(inputs, outputs) {
			const h = this.h; if (!h) return false;
			const out = outputs[0]; if (!out || !out.length) return true;
			const n = out[0].length;
			if (this.tpAt >= 0 && this.tpAt < currentFrame + n) { const v = this.tpV; h.setTransport(v[0], v[1], v[2]); this.tpAt = -1; }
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
}
const WCLAP_SRC = '(' + WCLAP_LIB + ')(globalThis);\n(' + WCLAP_PROC + ')();\n';
WCLAP_LIB(globalThis);
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.DsWclap;
// ---------- Laden (Hauptthread) ----------
const WCLAP_MODS = {};   // URL → Promise<WebAssembly.Module>
const WCLAP_MEM = new WeakMap(); // Modul → Speicher-Import {min,max,shared} (null = Plugin hat eigenen Speicher)
function wclapModule(url) { return WCLAP_MODS[url] || (WCLAP_MODS[url] = fetch(url).then(r => { if (!r.ok) throw Error(url + ' ' + r.status); return r.arrayBuffer(); })
	.then(async buf => { let b = new Uint8Array(buf); const d = DsWclap.scan(b);
		// Geteilter Speicher braucht Cross-Origin-Isolation (gibt es auf GitHub Pages nicht) → ohne „shared“ laden
		if (d && d.shared && !globalThis.crossOriginIsolated) { b = DsWclap.unshare(b, d); d.shared = false; }
		const m = await WebAssembly.compile(b); WCLAP_MEM.set(m, d); return m; })
	.catch(e => { delete WCLAP_MODS[url]; throw e; })); }
function wclapMem(mod) { return WCLAP_MEM.get(mod) || null; }
function wclapCtxReady(ctx) { if (!ctx._wclap) ctx._wclap = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WCLAP_SRC], { type: 'application/javascript' }))).catch(e => { ctx._wclap = null; throw e; }); return ctx._wclap; }
// Knoten anlegen (Instanz startet im Audio-Thread, ~50 ms bei Oxo → nicht während der Wiedergabe)
async function wclapNode(ctx, mod) {
	await wclapCtxReady(ctx);
	const n = new AudioWorkletNode(ctx, 'ds-wclap', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { module: mod, mem: wclapMem(mod) } });
	await new Promise((res, rej) => { n.port.onmessage = e => { if (e.data.ready) res(); else if (e.data.err) rej(Error(e.data.err)); }; });
	n.port.onmessage = null; return n;
}
// Antwort abwarten (Nachrichten laufen der Reihe nach: danach ist alles Vorherige angekommen)
function wclapAsk(node, q, extra) { return new Promise(res => { const h = e => { if (e.data.a === q) { node.port.removeEventListener('message', h); res(e.data.v); } }; node.port.addEventListener('message', h); node.port.start(); node.port.postMessage(Object.assign({ q }, extra)); }); }
