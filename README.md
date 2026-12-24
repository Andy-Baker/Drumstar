# Browser DAW 🎛️ MRM-44 · Drumstar

An experiment in AI-assisted music software development — built from a smartphone.

This project started as a personal experiment: How far can I get building a real application using only a smartphone, Claude, and free tools?

The result is a browser-based DAW (Digital Audio Workstation) that runs directly in the browser and is published via GitHub Pages. The goal is not only to build a useful music tool, but also to explore what modern web technologies and AI-assisted development can achieve without a traditional development environment.

Another important goal is to push the current boundaries of audio in the browser — from timing, sequencing and sound generation to more advanced features that traditionally required dedicated desktop software.

The project will evolve over time. A backend is planned for features such as saving and sharing beats, patterns and complete songs.

Built with: JavaScript, Web Audio API (AudioWorklet), WebAssembly (C++ synths via WebCLAP), HTML/CSS, GitHub Pages & Claude.

**▶ Try it live:** [andy-baker.github.io/Drumstar](https://andy-baker.github.io/Drumstar/) — runs in any modern browser, made for the phone, installable as an app (PWA) and usable offline.

<p align="center">
  <a href="https://andy-baker.github.io/Drumstar/docs/promo/drumstar-promo.mp4"><img src="docs/promo/drumstar-promo-preview.webp" alt="Drumstar promo video" width="300"></a><br>
  <sub>🎬 Promo video (44 s) – tap to play with sound</sub>
</p>

<p align="center"><img src="docs/screenshots/hero.png" alt="Drumstar: piano roll, step sequencer and song editor" width="100%"></p>

---

## Features at a glance

| | |
|---|---|
| 🥁 **Drums & Percussion** | Step sequencer with velocity levels (ghost, normal, accent), rolls per step, fills, swing and humanize. Straight, triplet and quintuplet grids. Several drum kits plus sample kits and your own drum sets. |
| 🎹 **Melodic tracks** | Acid bass, Cosmic and Keys out of the box, plus free extra tracks (up to 7), each with its own sound, mix and key/scale. |
| 🎼 **Piano roll** | Full note editor with zoom, snap (1/8 … 1/32, triplets, quintuplets), velocity lane and live recording. |
| 🎶 **Harmony & chord progressions** | Pick a key and a chord progression — tracks can follow it as chord, chord + bass, root or arpeggio. |
| 🎚️ **Synth plugins (WebCLAP)** | Own WebCLAP host running real synths compiled to WebAssembly: Oxo Synth2 (179 presets) and PICOH-101. |
| 🎻 **Sampler** | Real recorded instruments (strings, pizzicato, double bass, harp, e-piano, vibraphone, marimba …) or your own samples — one sample across the keyboard or one sample per key. |
| ✂️ **Sample editor** | Record from the mic or load files, trim, loop with crossfade, slice, pitch/tempo, effects — then use the result on pads, sampler keys or drum rows. |
| 🧩 **Song editor** | Arrange patterns into sections (intro, verse, chorus …), up to 256 bars, with loop range and “same content = same letter” clips. |
| 🎛️ **Mixer & effects** | Channel strips with EQ, reverb and delay sends, group buses and a master chain. |
| 🎹 **MIDI keyboard** | USB or Bluetooth via Web MIDI, with keyboard split, sustain pedal and recording into the piano roll. |
| 🛠️ **Tools** | Tempo detection, whistle-to-notes, chromatic tuner, metronome (incl. 5/4, 7/4, 9/4). |
| 💾 **Save & share** | Beats and songs stored locally, JSON import/export, full backup, share via link, WAV export. |

---

## Screenshots

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/step-sequencer.png" alt="Step sequencer" width="240"><br><sub><b>Step sequencer</b><br>Drums with velocity levels and rolls</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/piano-roll.png" alt="Piano roll" width="240"><br><sub><b>Piano roll</b><br>Edit, snap and record notes</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/harmony.png" alt="Harmony panel" width="240"><br><sub><b>Harmony</b><br>Key, chord progression, play style</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/song-editor.png" alt="Song editor" width="240"><br><sub><b>Song editor</b><br>Sections, clips, loop</sub></td>
    <td align="center"><img src="docs/screenshots/mixer.png" alt="Mixer" width="240"><br><sub><b>Mixer</b><br>Channels, groups, master</sub></td>
    <td align="center"><img src="docs/screenshots/acid-sound.png" alt="Acid sound sheet" width="240"><br><sub><b>Sound</b><br>Acid filter, envelope, accent</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/synth-plugin.png" alt="Synth plugin" width="240"><br><sub><b>Synth plugin</b><br>Oxo Synth2 via WebCLAP</sub></td>
    <td align="center"><img src="docs/screenshots/sampler.png" alt="Sampler" width="240"><br><sub><b>Sampler</b><br>Recorded instruments or own samples</sub></td>
    <td align="center"><img src="docs/screenshots/xy-pad.png" alt="XY pad" width="240"><br><sub><b>XY pad</b><br>Play acid live, cutoff × pitch</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/beats.png" alt="Beats" width="240"><br><sub><b>Beats</b><br>Save, load, share, export</sub></td>
    <td align="center"><img src="docs/screenshots/metronome.png" alt="Metronome" width="240"><br><sub><b>Metronome</b><br>Odd meters, tap tempo</sub></td>
    <td align="center"><img src="docs/screenshots/tuner.png" alt="Tuner" width="240"><br><sub><b>Tuner</b><br>Tune your guitar via mic</sub></td>
  </tr>
</table>

---

## Quick start

The interface is in German — here's how to find your way around.

1. **Open the app** in your phone's browser and tap **Play** (top left). Tap once first: browsers only allow audio after a user gesture.
2. **Load a beat:** tap the beat name in the top bar → *Gespeicherte Beats* → ▶. A set of example beats is included.
3. **Program drums:** in **PATTERN**, choose a track group (*DRUMS*, *PERC*, *ACID* …) and tap the grid. The buttons *Ghost leise · Ghost · Normal · Akzent* set the velocity, *Wirbel* adds rolls.
4. **Write melodies:** pick *ACID*, *COSMIC* or *KEYS* and tap the preview to open the **piano roll**. Pencil = draw, keyboard icon = play, red dot = record.
5. **Add harmony:** open the **HARMONIE** card, pick a chord progression and choose how each track follows it (*Akkord*, *Akkord + Bass*, *Grundton*, *Arpeggio*).
6. **Shape the sound:** the slider icon next to a track opens *Klang* with the tabs *Sound*, *Mix & FX* and *Tonart*.
7. **Arrange a song:** switch to **SONG**, tap an empty spot to place the current pattern, add sections and set a loop.
8. **Mix:** **MIXER** shows all channels, groups and the master.
9. **Save & share:** in the beat window use *Speichern*, *WAV* or *Teilen* (link). *Backup* saves everything at once.
10. **More tools:** the gear icon (*Einstellungen*) → *Werkzeuge* for tuner, metronome and MIDI keyboard.

---

## Under the hood

- Plain HTML, CSS and JavaScript — no framework, no build step. What's in the repo runs as is.
- Web Audio API with AudioWorklets; sample-accurate scheduler.
- Own WebCLAP plugin host, written from scratch in plain JavaScript: loads open-source C++ synths compiled to WebAssembly, runs them inside an AudioWorklet and bridges host callbacks through a tiny WASM module generated at runtime.
- Service worker for offline use; data stays in the browser (IndexedDB / localStorage).
- Automated UI and audio tests with Playwright in [`tests/`](tests/).
