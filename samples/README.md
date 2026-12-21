# Sample-Kits – Quellen und Aufbereitung

Alle Aufnahmen sind frei nutzbar (Public Domain bzw. CC0, keine Namensnennung nötig). Wir nennen die Quellen trotzdem.

| Kit (Ordner) | Quelle | Lizenz |
|---|---|---|
| STUDIO KIT (`studio`), STUDIO 67 (`s67`), HYBRID (`hyb`) | **SM Drums** („Deeply Sampled Free Drums“) von Scott McLean, Tod Stillwell, Suleiman Ali – github.com/sfzinstruments/SMDrums | Public Domain |
| RUSTY KIT (`rusty`) | **Big Rusty Drums**, Karoryfer Samples – github.com/sfzinstruments/karoryfer.big-rusty-drums | CC0 1.0 |
| LATIN PERC (`latin`, #60) – Conga, Tumba, Bongos, Timbales, Schellenkranz | **Virtuosity Drums** (Versilian Studios; Aux-Percussion aus VSCO 2 Pro, Timbales von Karoryfer) – github.com/sfzinstruments/virtuosity_drums; Bongos gedämpft und Schellenkranz Schlag/Wirbel aus **VCSL** – github.com/sgossner/VCSL | CC0 1.0 |
| VINTAGE 73 (`vintage`) | **Gogodze Phu Vol II**, Karoryfer Samples – github.com/sfzinstruments/karoryfer.gogodze-phu-vol-ii | CC0 1.0 |

| Metronom-Klang Cowbell (`metronom`, #100) – gedämpfte Kuhglocke (Cowbell1 Muted v3/v2), `tools/build-metronom.py` | **VCSL**, Versilian Studios – github.com/sgossner/VCSL | CC0 1.0 |
| Sampler-Instrumente (`instr`, #61) – STREICHER, PIZZICATO (Celli/Bratschen/Violinen) | **VSCO 2 Community Edition**, Versilian Studios – github.com/sgossner/VSCO-2-CE | CC0 1.0 |
| Sampler-Instrumente (`instr`, #61) – KONTRABASS, BASS ARCO | **Meatbass**, Karoryfer Samples (Otto Rubner 1958) – github.com/sfzinstruments/karoryfer.meatbass | CC0 1.0 |
| Sampler-Instrumente (`instr`, #71) – HARFE, E-PIANO (Yamaha TX81Z FM Piano), VIBRAPHON (weiche Schlägel), MARIMBA, GLOCKENSPIEL, KALIMBA (Tansania) | **VCSL**, Versilian Studios – github.com/sgossner/VCSL | CC0 1.0 |
| Pad-Sets FUNK / BOOM BAP (`pads/fk`, `pads/bb`) – E-Bass | **Black and Blue Basses** („darkblack“, Staccato + Ghost Notes), Karoryfer Samples – github.com/sfzinstruments/karoryfer.black-and-blue-basses | CC0 1.0 |
| Pad-Sets FUNK / BOOM BAP – Baritonsax, Altsax | **Bear Sax** (Conn 1926) und **Weresax**, Karoryfer Samples – github.com/sfzinstruments/karoryfer.bear-sax, …/karoryfer.weresax | CC0 1.0 |
| Pad-Sets FUNK / BOOM BAP – Tenorsax, Clavisynth, FM Piano, Kawai-Flügel, Bass Drum, Snares, Hi-Hat, Tamburin, Shaker, Claps, Cowbell | **VCSL**, Versilian Studios – github.com/sgossner/VCSL | CC0 1.0 |
| Pad-Sets SOUNDSYSTEM, RISER & IMPACTS, RETRO GAME, TEXTUREN (`pads/ss` `ri` `rg` `tx`) | eigene Synthese, `tools/build-padsets.py` | – |

## Format
`<kit>/<stimme>.mp3`, mono 44,1 kHz, LAME VBR q4: Sync-Klick bei 0 s, ab 0,1 s zwölf Slots
(Layer 1–4 × Round Robin 1–3) zu je `SMP_LEN[stimme]` Sekunden (bd 0,9 · sd 0,7 · rs 0,6 · ch 0,5 · hl 0,9 · hf 0,6 · oh 2,5 · lt 2,0 · ht 1,8 · cy 4,0 · rd 3,5 · rb 3,5).
Spielweisen (v72): hl = Hi-Hat locker, hf = Hi-Hat Pedal, rd = Ride Fläche, rb = Ride Bell.
Layer 1–4 = Ghost leise, Ghost, Normal, Akzent.

## Aufbereitung (`tools/build-samples.py`)
- Layer nach Spitzenpegel gewählt (Ziel −19 / −12 / −5 / 0 dB unter dem lautesten Schlag), danach Abstände nach Lautheit (60 ms) höchstens so groß wie das Ziel.
- Mehrere Mikrofone (Rusty, Vintage): auf das Nahmikro zeitlich ausgerichtet und Polarität korrigiert (Kreuzkorrelation), dann gemischt. Snare-Unterfell ist umgepolt.
- Jede Stimme auf die Lautheit der Studio-Stimme abgeglichen (60 ms ab Anschlag, Becken 400 ms). Wo das die Spitze übersteuern würde, Peak-Limiter (je Stufe relativ zur eigenen Spitze, max. 6 dB).
- Ende ausgeblendet (letzte 40 %).
- Studio 67: 1967er Ludwig-Snare (Snare67_NR), lockere Hi-Hat, Tom 2/3, Crash 17". Hybrid: Snare_HyB 1–3 als Round Robin, Hybrid-Rimshot, Crash 15". Fehlende Stimmen kommen aus dem Studio Kit (`samples.fallback`).
- Vintage: Kick-/Snare-/Front-/Overhead-Mikro, ohne Retro- und Fenster-Mikro. Hat keine Becken (Crash und Ride aus Studio).
- Ride/Pedal/locker (v72): Studio = Ride 17" + Bell, Hat Foot; „locker“ = offene Hi-Hat, nach 0,18 s abgedämpft (SM Drums hat keine halb offene, „02 Hat, Loose“ klingt fast wie zu). Rusty = ride_22 rd/bl, hihat_14 chik und lc. Vintage = hf, hl. Studio 67/Hybrid nehmen diese Stimmen aus Studio. Einzelne Stimmen neu bauen: `VOICES=hl python3 tools/build-samples.py studio`.

## Latin Perc (`latin`, #60, `tools/build-latin.py`)
Kein Drum-Kit zur Auswahl (`hidden`), nur Quelle beim Stimmen-Tauschen im Set-Editor. Stimmen (Spielweisen = eigene Dateien):
cgh Conga offen · cgm Conga gedämpft · tu Tumba · bgh/bgm Bongo hoch offen/gedämpft · bgl/bglm Bongo tief offen/gedämpft ·
tih/til Timbal 13″/14″ · tb Schellenkranz schütteln · tbh Schlag · tbr Wirbel.
Virtuosity: Nah- + Mittel-Mikro ausgerichtet gemischt (Timbales: Overhead), 8 bzw. 4 Round Robins (3 je Stufe genutzt, Stufen nehmen verschiedene).
Lautheit der Akzent-Stufe wie die Studio-Stimme (Congas/Tumba wie Low Tom, Bongos wie High Tom, Timbales wie Snare, Schellenkranz wie Hi-Hat),
Peak-Limiter höchstens 3 dB (Bongos, Conga gedämpft), damit der Anschlag knackig bleibt. Neu bauen: `VD=… VCSL=… python3 tools/build-latin.py [stimmen]`.

## Sampler-Instrumente (`instr`, #61, `tools/build-instr.py`)
Eine MP3 je Instrument (`<id>-<hash>.mp3`, Hash = neuer Dateiname bei Neubau, wegen Cache), Karte in `js/sampler-werk.js`.
STREICHER: Ensemble gestrichen (susvib), Celli bis F3, Bratschen bis F4, Violinen darüber, 16 Töne C2–D6, 2 Lautstärken, Schleife eingebacken.
PIZZICATO: dieselben Töne gezupft, 2 Lautstärken × 2 Varianten. KONTRABASS: Meatbass pizz, 12 Töne C1–A3 (kleine Terzen), 4 Lautstärken × 2 Varianten.
BASS ARCO: Meatbass arco (Abstrich), 12 Töne, 3 Lautstärken, Schleife eingebacken. Je Ton gleiche Lautheit der lautesten Stufe, Stimmung je Aufnahme gemessen (Cent in der Karte).
HARFE: 15 Töne D2–D6, mf/f. E-PIANO: 16 Töne C1–C6 (große Terzen), 3 Lautstärken, endet mit der Note. VIBRAPHON: 11 Töne F3–E6, 2 Lautstärken, endet mit der Note.
MARIMBA: 10 Töne F2–C7, 3 Lautstärken. GLOCKENSPIEL: 6 Töne G5–C8, 3 Lautstärken (G7 laut = mittel). KALIMBA: 19 Zungen G2–C#7, Stimmung je Zunge bis ±63 Cent ausgeglichen.
Neu bauen: `VSCO=… MB=… VCSL=… python3 tools/build-instr.py [id,…]` (blobless Klone).

Pad-Sets: `python3 tools/build-padsets.py` (Synthese) bzw. `KARO=… VCSL=… python3 tools/build-padsets-groove.py` (Aufnahmen, blobless Klone; Riffs, Breaks und Akkorde dort selbst gesetzt).
