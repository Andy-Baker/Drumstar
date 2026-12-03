# Plugins (WebCLAP)

| Ordner | Plugin | Quelle | Lizenz |
|---|---|---|---|
| `oxo-synth2/` | Oxo Synth2 1.1.1 (chab), Synth1-Nachbau, WebCLAP-Port von André Michelle (open-webclap) | `module.wasm` aus dem Bundle `oxo-synth2.wclap.tar.gz`; Herkunft und Bauanleitung in `NOTICES.md` | MIT (`LICENSE`, `NOTICES.md`) |

- `patches.json`: Preset-Banks aus dem Bundle (`ui/patches.json`: „Synth2 Factory“ 51 + „Madame Eljay“ 128).
- `levels.json`: Pegel-Ausgleich je Preset, erzeugt mit `node tools/oxo-levels.js` (nicht von Hand ändern).
- Geladen von `js/synth.js` über den eigenen Host `js/wclap.js` (#67).
