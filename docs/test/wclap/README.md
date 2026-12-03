# WebCLAP-Machbarkeitstest (#67)
Testseite: https://andy-baker.github.io/Drumstar/docs/test/wclap/ – kein Teil der App.

Fremdcode (unverändert, nur für diesen Test):
- `vendor/clap-audionode/` aus github.com/WebCLAP/browser-test-host @ b42ade6 (Geraint Luff / Signalsmith Audio) – **keine Lizenzdatei im Repo, vor einem Einbau in die App klären**
- `vendor/clap-audionode/wclap-js/` aus github.com/WebCLAP/wclap-js @ c9ffa8c (Version, gegen die `host.wasm` gebaut ist); `es6/targz.mjs` MIT; `es6/wasi/` aus WebCLAP/wasi.wasm @ bf488c5, MIT
- `plugins/oxo-synth2.wclap.tar.gz` + `oxo-synth2-patches.json`: Oxo Synth2 (chab, MIT), Build aus github.com/andremichelle/open-webclap; flach neu gepackt (`module.wasm` oben), weil der Loader dieser Host-Version keinen Unterordner findet
- `plugins/clack_plugin_polysynth.wasm`: clack-Beispiel (MIT/Apache) aus WebCLAP/examples

Eigenes: `index.html`, `note-feeder.js` (schickt CLAP-Noten-Events über `globalThis.clapRouting` an den Host-Prozessor im selben AudioWorklet).
Lektionen: Host-Knoten braucht einen (stillen) Eingang, sonst rechnet Chrome ihn nach dem Laden nie mehr. Live-CPU im Worklet ohne Cross-Origin-Isolation unbrauchbar (keine genaue Uhr) → Rechenlast per OfflineAudioContext (Renderzeit / Audiodauer). Host gibt Plugin-Instanzen nie frei (kein destroyPlugin) → pro Messung nur eine Instanz, Stufen per suspend()/resume() im selben Durchlauf (vorher 3 Instanzen je Messung → Absturz am Handy nach wenigen Messungen).

## Eigener Host (2.12.2026)
`ds-wclap.js` (Engine ohne DOM, AudioWorklet + Node) und `ds-wclap-proc.js` (AudioWorklet-Knoten): eigener WebCLAP-Host in reinem JS, kein Fremdcode, ersetzt `vendor/clap-audionode/` (Lizenz ungeklärt).
- Jede Plugin-Instanz = eigene `WebAssembly.Instance`, `destroy()` gibt frei. Host-Funktionen per winzigem, zur Laufzeit erzeugtem WASM-Zwischenmodul in die Funktionstabelle des Plugins.
- `process()` legt nichts an (kein GC im Audio-Takt). Noten/Parameter als Ereignisse mit Sample-Zeit im Block.
- Vergleich mit Signalsmith: [vergleich.html](https://andy-baker.github.io/Drumstar/docs/test/wclap/vergleich.html) – Klang bitgleich (6 Presets), Last gleich (~3 % bei 8 Stimmen). Signalsmith gibt Noten eines Blocks in umgekehrter Reihenfolge weiter (bei Akkorden andere Stimmenverteilung, sonst gleich).
- Prüfstand: `node --expose-gc tests/wclap-host.js`.
- Zuordnung: Preset-Wert `values[k]` = Parameter-ID k (k < 99, geprüft); ID 99 = volume.
- Pegel-Tabelle `plugins/oxo-synth2-levels.json` (dB je Preset) erzeugt `node tools/oxo-levels.js` (Ziel = Median-Lautheit, 8 Töne ≤ −3 dBFS; Ziel später an KEYS angleichen).
- `ds-wclap-proc.js`: Noten mit `t` (AudioContext-Zeit) sample-genau, `{off:1}` beim Stopp.
- Oxo 1.1.1 Eigenheiten: Preset über die Oberfläche (Nachricht 8) wirkt auf den Klang, aber `get_value` meldet danach alte Werte; `clap.state`-Laden setzt nur die Parameterliste, nicht den Klang. → Drumstar führt Werte selbst: Preset + geänderte Parameter (Diff) als Ereignisse (bitgleich wiederherstellbar). Anlegen einer Instanz ~50 ms (Init im Plugin) → nicht während der Wiedergabe im Audio-Thread anlegen.

## Eingebaut (v136)
Maßgeblich ist jetzt `js/wclap.js` (Host) + `js/synth.js` (SYNTH-Spur) + `plugins/oxo-synth2/`. `ds-wclap.js`/`ds-wclap-proc.js` hier bleiben als eingefrorener Prototyp für `vergleich.html` und das Mockup `docs/mockups/issue-67.html`.
