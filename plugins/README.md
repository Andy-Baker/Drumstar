# Plugins (WebCLAP)

| Ordner | Plugin | Quelle | Lizenz |
|---|---|---|---|
| `oxo-synth2/` | Oxo Synth2 1.1.1 (chab), Synth1-Nachbau, WebCLAP-Port von André Michelle (open-webclap) | `module.wasm` aus dem Bundle `oxo-synth2.wclap.tar.gz`; Herkunft und Bauanleitung in `NOTICES.md` | MIT (`LICENSE`, `NOTICES.md`) |

- `patches.json`: Preset-Banks aus dem Bundle (`ui/patches.json`: „Synth2 Factory“ 51 + „Madame Eljay“ 128).
- `levels.json`: Pegel-Ausgleich je Preset, erzeugt mit `node tools/oxo-levels.js` (nicht von Hand ändern).
- Geladen von `js/synth.js` über den eigenen Host `js/wclap.js` (#67).
| `picoh-101/` | PICOH-101 0.1.2 (Charlie Culbert), Monosynth nach dem Roland SH-101 | `module.wasm` aus `charCulbert/char-wclaps` `PICOH-101.wclap.tar.gz` (Quelle `charCulbert/picoh-101`) | MIT (`LICENSE`, `THIRD_PARTY_NOTICES.md`, `THIRD_PARTY_LICENSES/`, `licenses/`) |

PICOH-101 (#93) ist ein clap-wrapper-Build: importiert seinen Speicher (geteilt, für Threads) und WASI-Grundfunktionen. Der Host liest die Speichergrenzen (`DsWclap.scan`) und lädt ohne Cross-Origin-Isolation (GitHub Pages) eine Kopie ohne „shared“ (`DsWclap.unshare`). In der App als Instrument PICOH (v140): eigene Presets `presets.json` (Parameter-ID: Wert, von Drumstar, keine Werkpresets im Plugin), Pegel `levels.json` aus `tools/picoh-levels.js`.
