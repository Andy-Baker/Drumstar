# Entscheidungen & Lektionen — MRM-44 / Drumstar

Zusammengeführt am 28.10.2026 aus DECISIONS-2/-3, ARCHITECTURE-11/-12 und ROADMAP-15 (Stand v41–v50, früher im Claude-Projekt), bereinigt auf den Stand v65. Was durch spätere Versionen überholt ist, steht nicht mehr hier. Änderungshistorie: `CHANGES-v61-v68.md` (neu) und `docs/history/`.

## Gilt weiter

**Arbeitsweise**
- Mockups immer als interaktive HTML-Seiten (klickbar, bei Musik-Funktionen mit Ton), nicht als Bilder/Artboards. Erst Mockup, dann Umbau.
- Vergleiche an bestehenden Bildschirmen (vorher/nachher) immer 1:1 im Look der App, nicht nachgebaut: echte App (`../../index.html`) im Mockup einbetten und die Änderung dort zur Laufzeit anwenden, mit Schalter „Geänderte markieren“ (Beispiel `docs/mockups/issue-19.html`, vom Nutzer als Vorlage bestätigt).
- Schrift (31.10., #19): Untergrenze 11 px (12 px verglichen, 11 gewählt).
- Klang und Performance vor neuen Funktionen. Kostet ein Feature eines davon, vorher Bescheid geben.
- Fremdänderungen (andere KI, eigene Edits) prüfen: Diff, Syntaxcheck, Nebenwirkungen auf geteilten Zustand.
- Dient es Qualität und Sound, keine Rücksicht auf alte Patterns (keine Migrationspflicht).
- Kein Autosave des Arbeitsstands (nicht erneut vorschlagen).
- Regler (23.11., #16): Schieber statt Drehregler, Drehregler gehen am Handy schlecht. Gilt für neue Regler und Mockups.
- Zusatzfunktionen kritisch prüfen (23.11.): Ergibt das am Handy musikalisch Sinn? Jede neue Einstellung muss auch bedient werden. Im Zweifel weglassen und im Vorschlag den Nutzen ehrlich nennen.

**Bedienung & Layout**
- Eine Transportleiste, immer bündig oben (Play, BPM, Pattern-Taste, Zahnrad). Kein Logo im Header; Logo mittig ganz unten, darunter Impressum/Datenschutz.
- Master/Swing/Humanize im Einstellungs-Sheet (Zahnrad), nicht in der Transportleiste.
- Keine Pop-up-/Toast-Meldungen außer Undo-Toasts (z. B. `hmConvert`). Rückgängig ist global.
- Länge gehört zum Pattern (Beats-Ansicht). Kein „Folgen“-Schalter: Ansicht blättert mit, manuelles Blättern fixiert bis Stopp/Tippen.
- Neuer Beat (29.10., Mockup `neuer-beat-mockup.html` Variante B): Beats-Fenster oben Karte „Aktueller Beat“, darunter Bibliothek mit „Neuer Beat“. Auswahl „Leer, gleicher Klang“ / „Leer, Standard“, keine Rückfrage, Undo-Toast. Speichern überschreibt den geladenen Beat, „Als Kopie“ legt neu an. Oranger Punkt neben dem Namen = ungespeichert.
- Zurücksetzen (29.10., Mockup `zuruecksetzen-mockup.html` B): kein versteckter Doppeltipp mehr. Verstellter Regler zeigt seinen Wert als Taste mit ↺, Antippen = nur dieser Regler auf Standard (je Spur eigener Standard), Rückgängig im Toast.
- Step-Stärke über Pinsel (Ghost leise, Ghost, Normal, Akzent), nicht Tipp-Zyklus.
- Drum-Spuren (#68, 09.11.): PERC ist eine zweite Drum-Spur mit eigenem Kit/Set, keine Sonderform. Kein „Wie Drums“; alte Beats bekommen für PERC dasselbe Kit. Eigene Sets gehören zu einer Spurart (Zeilen verschieden); Kits mit eigenen Zeilen für jede Spur erst mit #13. Verworfen: ein Picker mit Reitern DRUMS/PERC (Variante B).
- Kit nur bei Drums/Perc; Fill nur bei Drums (Icon-Taste + Sheet), steuert nur BD/SD/Toms/Becken/Hats. Perc-Fill evtl. später als eigene Version.
- Design braucht Raum; Sticky-Elemente am Rand dürfen keinen Spalt zum Chassis lassen (Safe-Area im Element selbst auffangen).
- Querformat nur für Spielflächen (Step-Raster, Pads, Noteneditor); Mixer, Song und Vollbild-Overlays bleiben Hochformat und scrollen.

**Klang & Instrumente**
- Samples bleiben in den Drums erlaubt (Drum-Rack-Prinzip: Pad = Container für Synth oder Sample). Ein ausgebauter Sampler ist ein zweites Werkzeug.
- Pro Spur eigener Grundton und eigene Skala.
- Sampler (11.11., #8, Mockup `issue-8.html` Variante A): eigene Melodiespur „SAMPLER“ über „Spur hinzufügen“ (nicht ab Werk, zählt zu den 7). Die SAMPLE-Spur entfällt (wurde nicht genutzt; ein Sample auf einer Taste kann dasselbe, rhythmische One-Shots gehen über Drum-Zeilen mit eigenem Sample); alte Stände werden zur Sampler-Spur „SAMPLE“. Grundton gehört zum Sample (Bibliothekseintrag), einstellbar nur im Klang-Sheet (− / + / Erkennen). Transponieren nur per Tonhöhe (Länge ändert sich mit), Time-Stretch und Modus „Pads“ (Sample in Stücke) erst mit #11. Wiedergabe-Art kommt aus dem Sample-Editor (Einmal/Halten/Schleife). Drei synthetisierte Werksamples (VOX, GLAS, BASS), damit die Spur ohne eigene Aufnahme klingt. Verworfen: Variante B (SAMPLE-Spur umschaltbar Raster ↔ Tasten).
- Sampler-Werk-Instrumente (11.11., #61): STREICHER und PIZZICATO aus VSCO 2 CE, KONTRABASS (gezupft) und BASS ARCO aus Karoryfer Meatbass, als Multisample (Töne × Lautstärken × Varianten). Standard-Klang einer neuen Sampler-Spur = STREICHER. Laden erst bei Benutzung, unbenutzte freigeben. Synth-Werksamples (VOX/GLAS/SYNTH-BASS) bleiben vorerst. Eigene Multisample-Instrumente aus eigenen Aufnahmen = nächste Stufe (eigenes Issue, erst Mockup).
- Piano Roll (6.11., #59): „Nur Skalentöne“ ab Werk aus, damit die Klaviatur-Leiste schwarze Tasten zeigt; Fremdtöne als dunkle Zeilen. Schalter bleibt in den Optionen.
- Cosmic klingt gut und bleibt so; Performance auf dem Handy spürbar, läuft aber.
- Realistische Drums über Samples statt Synthese: Studio Kit (SM Drums, Public Domain), mindestens 4 Lautstärke-Layer je Stimme (= 4 Velocity-Stufen), Round Robin. Nur frei lizenzierte Bibliotheken (Public Domain/CC0; CC-BY mit Nennung), kein CC-BY-SA. Kits laden erst bei Auswahl. Im Hörtest übernommen: Studio 67, Hybrid, Rusty, Vintage 73; verworfen: Besen (Swirly, Kick klingt nach Snare). Mehrmikrofon-Bibliotheken nur zeitlich ausgerichtet und polaritätskorrigiert mischen.
- Kits mit variabler Stimmenzahl (Mockup `docs/mockups/kit-stimmen-mockup.html`, entschieden 28.10.):
  - Mischform: eine Zeile pro Instrument; nur Hi-Hat (zu, locker, offen, Pedal) und Ride (Fläche, Bell) bekommen Spielweisen pro Step. Snare-Rimshot/Sidestick und Becken bleiben eigene Zeilen. Hi-Hat würgt sich dadurch automatisch selbst ab.
  - Jede Stimme hat eine Rolle (Kick, Snare, Hi-Hat, Tom, Becken, Perc); Fill, Würfeln und Kit-Wechsel arbeiten über die Rolle statt über feste IDs.
  - Kit-Wechsel: Noten ohne passende Stimme im neuen Kit werden gemerkt (nicht gelöscht) und kommen beim Zurückwechseln wieder; gespeichert wird nur, was hörbar ist.
  - Höchstens 16 Stimmen pro Kit.
  - Umgesetzt in v72 (Schritt 1): Ride als neue Drum-Zeile (Fläche/Bell), Hi-Hat mit Zu/Locker/Pedal. Spielweise liegt im sonst leeren `tr.notes[s]` der Drum-Spuren (zieht überall mit). Offene Hi-Hat bleibt eigene Zeile (entschieden 17.12., #84, siehe „Verworfen“). Noch offen (Schritt 2): Issue #2.
  - Crash bekommt doch Spielweisen (5.11., #56): Crash · Kurz · 1/16 · 1/8 = frei ausklingen bzw. mit der Hand abstoppen, Greifzeit folgt dem Tempo. Beim späten Greifen klingt der Hall weiter (wie im Raum), nur „Kurz“ duckt die Sends.
  - „Locker“ = halb offen. Studio hat keine halb offene Aufnahme → offene Hi-Hat abgedämpft.

**Effekte** (30.10., Mockup `docs/mockups/effekte-mockup.html`, Issue #16/#35)
- Drei Ebenen: Insert-Effekte pro Spur, gemeinsame Sends (nur Hall + Delay, vorerst keine weiteren), Master-Effekte in der Master-Spalte des Mixers.
- Höchstens 4 Insert-Effekte pro Kanal. Reihenfolge umsortierbar, mit sinnvoller Standardreihenfolge. (Die früher notierte Reihenfolge EQ → Kompressor → Filter → Distortion → Reverb → Delay war nur eine Aufzählung gewünschter Effekte, keine Festlegung.)
- Delay: Notenwert inkl. punktiert/Triole, Mono/Ping-Pong, Feedback, Ton, Pegel, Presets.
- Dieselben Geräte-Ansichten aus Klang-Sheet und Mixer erreichbar.
- Mix & FX (Klang) = Kanal-Einstellungen im Mixer, gleicher Inhalt: Laut, Pan, Sends (über den Effekten), Effektkette, EQ und Groove eingeklappt. Dort nur Übersicht (an/aus, Preset), Details erst im Effekt- bzw. Send-Gerät – nach Gehör arbeiten.
- EQ (30.10.): eigenes Gerät mit Kurve, fest als erstes Glied jeder Spur-Kette (kein Effekt-Platz). Bänder Tiefen-Filter, Tiefen, Mitten (Lage wählbar), Höhen; Punkte auf der Kurve ziehen oder Regler; Spektrum beim Abspielen; Mini-Kurve in der Übersicht. Die EQ-Knöpfe im Mixer-Kanal entfallen.
- Regler in Effekt-/Send-Geräten ohne Zahlenwerte (nach Gehör); Wert nur kurz beim Ziehen im Label, Zurücksetzen als Symbol-Knopf nur bei Abweichung.
- Entschieden 30.10. (Mockup v7): Sends-Regler wie alle anderen Regler; Name antippen öffnet Hall-/Delay-Gerät. Sends und Effekte im Klang-Sheet immer offen (keine Klapp-Karten). Jeder Effekt nur einmal pro Kanal. Mixer: Hall/Delay scrollen am Ende mit, nur Master fest; Drums als Gruppe, startet zugeklappt (Issue #36).
- Umgesetzt in v79 (30.10.): alles oben außer Effekten im Sample-Editor. Sends zapfen jetzt nach EQ und Effekten ab (vorher vor dem EQ) – EQ und Effekte wirken also auch auf Hall/Delay.
- Effekte im Sample-Editor (23.11., #16, Mockup v2): wie ein Audio-Editor (Wavelab) – ein Effekt, Presets + höchstens 2 Schieber, Anwenden = fest ins Sample (Rückgängig/Original). Nutzen: Klang hängt am Sample (Pads, Tasten, Sets), Sound-Design durch Nacheinander-Anwenden, Rückwärts-Hall (geht über den Mixer nicht). Fünf Effekte: Filter, Verzerrung, Kompressor, Hall (Normal | Rückwärts), Delay; EQ weggelassen (Filter reicht grob). Verworfen: Kette mit 4 Plätzen und Reglern wie in Mix & FX (Mockup v1, zu viel), nicht zerstörend gespeichert (Variante B: Laden müsste async werden).
- Wah (21.12., #99): Alles im Effekt-Gerät (über Klang und Mixer erreichbar), Finger-Fläche und Kippen, Pedal bleibt stehen, zuerst nur Melodiespuren und live. Mix 100 % = nur Wah (wie ein echtes Pedal; erste Fassung ließ 15 % Original durch und fiel sofort auf). Verworfen: Pedal-Knopf auf der Pattern-Seite (B), Leiste über allen Tabs (C) – erst, wenn beim Spielen wirklich etwas anderes bedient werden soll; Schütteln, seitlich kippen. Später: Bewegung aufnehmen (mit #15).
- Alle Regler behalten das Zurücksetzen (Wert ≠ Standard → Wert wird zum Knopf).
- Mixer: alle Kanäle volle Höhe; sichtbar nur Fader, Meter, M/S und ein Knopf, der die Kanal-Einstellungen als Sheet öffnet. Gruppen, Hall/Delay und Master optisch leicht abgesetzt.
- UX: Je mehr Regler, desto wichtiger ist Ordnung. Bereiche klar abgegrenzt, Details eingeklappt, selbsterklärend. Schriftgrößen wie in der App, nicht größer. Außergewöhnliches Design ist zentral für den Erfolg der App.

**Technik**
- Schriften lokal (`fonts/`, `fonts.css`), kein Google.
- Code in mehreren Dateien ohne Build (v89, #25): `css/app.css` + `js/*.js` als klassische Skripte im globalen Scope (vorher eine IIFE in `index.html`). Grund: kleinere Dateien sind für Claude/Agenten lesbar und editierbar, Diffs pro Bereich; „was im Repo liegt, läuft“ bleibt. ES-Module erst, wenn der globale Zustand ohnehin aufgeräumt wird (z. B. mit #13); TypeScript/Build-Schritt nicht nötig (Pages liefert gzip, kein Kompilat, Debuggen am Handy einfach). Typprüfung später ggf. per JSDoc + `tsc --noEmit` im Test.
- Service Worker: App (index.html + verlinkte js/css) wird nur als Ganzes aktualisiert (Start aus dem Cache, Hintergrund-Prüfung von index.html, alles oder nichts); Liste aus index.html; Cache zuerst für Schriften/Bilder; `CACHE` + `?v=` bei jedem Deploy erhöhen.
- Pinch-Zoom erlaubt (kein `user-scalable=no`).
- Weitere Drum-/Perc-Spuren (10.11., #70, Variante B): Kit + Zeilen im Sheet wählen (alle vorausgewählt), höchstens 3 zusätzliche. Zeile `bd_2` spielt Stimme `bd` (kein neues Stimmen-Modell). Fill nur einmal (von DRUMS) und auf weitere Drum-Spuren mit Noten geschichtet, statt pro Spur neu zu würfeln. Hi-Hat würgt nur innerhalb der eigenen Spur ab. DRUMS/PERC ab Werk bleiben (nicht löschbar/umbenennbar), weil Altstände, Fill und Sets daran hängen. Zeilen nachträglich ergänzen: mit #2.
- Freie Melodiespuren (10.11., #13 Stufe 1, Variante C): „Spur hinzufügen“ im Spur-Menü und im Song, gleiches Sheet; Original-Spuren ACID/COSMIC/KEYS dürfen gelöscht und umbenannt werden („werden nicht immer gebraucht“); höchstens 7 Melodiespuren (Handy-Last). Ein Beat/Song legt beim Laden genau seine Melodiespuren an (ältere Stände = die drei ab Werk). Beat-Reiter bleiben je Instrument, nicht je Spur. Zweite Drum-/Perc-Spur = Stufe 2.
- Instrument-Register (10.11., #24, Weg „A+“): Unterschiede Acid/Cosmic/Keys stehen nur in `INSTR` (inkl. Verweisen auf die bestehenden Klang-/Live-Funktionen), nicht als verstreute ID-Abfragen. Bewusst noch ohne eigenes Instrument-Feld an der Spur und ohne neues Speicherformat; das kommt mit #13 (`tr.inst`). Verworfen: nur Eigenschafts-Tabelle (müsste für #13 erneut umgebaut werden) und gleich Instrument-Objekt pro Spur (Formatwechsel ohne heutigen Nutzen). Folge: Acid/Keys speichern keine fremden Cosmic-Felder mehr; ein Pattern ohne eine Melodiespur lädt diese leer mit Werksklang (galt vorher nur für Cosmic/Keys).
- Sample zerschneiden (17.11., #11): jedes Stück = eigener Bibliothekseintrag `<Original>.s<n>` mit `src`/`slice`, kein Eintrag mit Schnittmarken (Pads, Sampler, Drum-Sets, Export bleiben unverändert; Stück einzeln bearbeitbar). Original merkt sich `cuts`; erneutes Schneiden ersetzt die Stücke dieses Originals (gleiche IDs, Überzählige gelöscht) — bewusst, sonst doppelte „Loop 3“. Bibliothek zeigt Stücke eingeklappt unter dem Original. 12 Pads (3×4). Reihenfolge: erst Schneiden (kein Klangrisiko), Tonhöhe/Tempo danach (Variante B, nicht zerstörend; Standard „wie Plattenspieler“).
- Tonhöhe/Tempo (17.11., #11 Stufe 2, Variante B): Werte `semi`/`tempo`/`art` im Bibliothekseintrag, gerechnet beim Laden (`ptEntry`) und Vorhören. Drei Arten: Plattenspieler (Standard, sauberster Klang), Beats (Anschläge unverändert, Lücken wachsen/schrumpfen — keine verdoppelten Anschläge beim Verlangsamen), Töne (WSOLA). WSOLA-Fenster 4096/50 % statt 1536: an einer Fläche gemessen deutlich weniger „phasig“ (Spektral-Abstand bei 2× 6,0 statt 8,0 dB, Original 5,1); 75 % Überlappung war schlechter. Stücke erben die Werte des Originals.

- Akkordfolgen (17.12., #109, Variante B): Speichern und Akkordwechsel auf der Harmonie-Karte, Sheet „Folgen“ nur Liste (Meine | Vorlagen). Gespeichert in Stufen, passt in jede Tonart. Verworfen: Einteilung nach Stimmung/Stil (Stufen-Anzeige reicht); alles im Vorlagen-Sheet (zu lang).
- Akkord-Rhythmus (17.12., #110, Variante B): acht Muster als Kacheln mit Bild (Akkord/Bass auf 16 Steps), alle acht bleiben, kein Regler für Länge oder Stärke. Verworfen: nur Namen als Tasten.
- Stücke auf Tasten (22.11., #76, Mockup `docs/mockups/issue-76.html` v6): Sampler-Spur mit zweiter Art „Jede Taste eigenes Sample“ (Originaltonhöhe), keine eigene Spurart und keine neuen Fenster. Bearbeitet wird nur in der Piano Roll an der Klaviatur links (Halten = Taste-Sheet, Halten + Ziehen = verschieben samt Noten, belegte Taste tauscht); der Spielmodus bleibt zum Spielen. Ziehen relativ mit Zielbalken, Mitscrollen nur in Zugrichtung und zeilenweise (erste Fassung lief am Rand davon). Klang-Sheet nur Überblick, Umschalten über die Sound-Auswahl (Belegung bleibt gespeichert). Harmonie geht bei Tastenbelegung aus. Verworfen: eigene Stücke-Spur mit umschaltbaren Ansichten Raster | Pads | Piano Roll (zu viel fürs Handy); Belegung als Liste im Klang-Sheet; Bearbeiten im Spielmodus. Pads aufnehmen → #77, Sample direkt aufnehmen → #78.

- Teilen (3.12., #32): zuerst Stufe 1 = Link ohne Server/Konto (Daten komprimiert hinter dem #, Standard-Beat ≈ 1,4 KB), eigene Samples reisen nicht mit (nur Hinweis), Empfang lädt als Entwurf mit Rückgängig oder speichert in die Bibliothek; Beats und Songs. Karte „Aktueller Beat“: Tasten Icon über Text (wie Import/Export). Galerie/Backend (Konten, Likes, Moderation, Datenschutz #30) erst später.
- App-Wechsel während der Wiedergabe (3.12., #32): Beat läuft weiter (Stoppen verworfen). Im Hintergrund 2 s im Voraus planen statt 0,12 s, damit das kurze Einfrieren der Seite keine Aussetzer macht; Stopp direkt nach der Rückkehr blendet den Ausgang aus, bis der Rückstau vorbei ist. Anzeige zeichnet verpasste Steps nicht nach (war das Hängen).
- Speicherverlust und Backup-Erinnerung (28.12., #125, Variante A): Nach einem Verlust fragt ein Fenster beim Start, Demo-Beats kommen nie mehr still; Erinnerung ruhig im Beats-Fenster ab 3 ungesicherten. Verworfen (B): Balken über der Pattern-Seite (nimmt Platz), Meldung nach jedem Speichern (nervt, wird weggeklickt).
- Pad-Sets (20.12., #117, Mockup `issue-117.html` A): eigene Set-Auswahl für die 12 Pads, Speichern von Hand wie Beats/Kits (Punkt, Speichern-Knopf, Abfrage beim Wechseln), Wechsel ersetzt alle Pads. Set speichert Delay mit, Quantize nicht. Pads bleiben global: Beats/Songs merken sich kein Pad-Set. Werk-Sets vielleicht später. Verworfen: Variante B (jede Änderung sofort im Set).
- Werk-Pad-Sets (20.12., #118): Klänge selbst synthetisiert statt fremder Packs (keine Lizenzfragen, kein Download nötig); vier Sets, Werk-Sets nur laden, Änderungen als eigenes Set. Ohne eigenes Mockup gebaut (Abschnitt wie „Standard“ in der Kit-Auswahl). Kein automatisches Laden beim ersten Start.
- Song (14.12., #104, Mockup `issue-104.html` A): Clips bleiben immer eigenständige Kopien („ein Song ist ein Song“), Buchstaben zeigen nur gleichen Inhalt. Gleiche Clips mitändern nur bewusst beim Zurückschreiben („Nur diesen“ / „Alle gleichen“). Tabs dienen der Übersicht, Takt bearbeiten = im Pattern-Tab, der danach den bearbeiteten Takt zeigt und ihn als neuen Beat speichern kann. Der Ursprungs-Beat in der Bibliothek wird durch Arbeit im Song nie verändert. Verworfen: C (Bearbeiten als Sheet im Song-Tab); B (dauerhaft verknüpfte Muster wie FL/Cubase Shared Copy) vorerst nicht.
- MIDI-Keyboard (13.12., #73/#79): Stufe 1 = live spielen (Melodiespuren, Drums/Perc nach GM) + Echtzeit-Einspielen in der Piano Roll mit festem Ausgleich (Standard 70 ms, Schieber). Alle Eingänge gleichzeitig, Einstellungen geräteweit (nicht im Beat), eigenes Sheet unter Einstellungen → Werkzeuge, Lampe am Zahnrad. Tastatur teilen Variante B: links eine feste Spur, rechts immer die gewählte. Einspielen nur in die Spur, die in der Piano Roll offen ist (andere Seite klingt nur live). Haltepedal mit Teilung nur rechts. Später: Step-Eingabe (eigene Stufe), Drums aufnehmen (eigenes Mockup).

- Triolen/Quintolen (16.12., #81, Mockup `issue-81.html` A): ein Raster je Beat für alle Drums/Perc, Gerade 4 · Triole 6 · Quintole 5 Felder je Schlag. Verworfen: 3 Felder je Schlag (Umschalten verliert 16tel, Halftime-Shuffle nur mit doppeltem Tempo), Raster pro Schlag (#46, zu kompliziert). Umschalten warnt nur, wenn Schläge zusammenfallen. Technik: 16tel-Uhr bleibt, Felder nur mit Zeitversatz, statt alles auf Ticks umzubauen. Piano Roll: eigenes Noten-Raster mit festen Werten, kein „frei“; Quintole (1/16Q) am selben Tag ergänzt (#107). Es folgt dem Raster des Beats, sonst passen Melodie und Drums in der kleinsten Einheit nicht zusammen; von Hand umstellbar. Melodien beim Umschalten (#108): kurze Frage statt automatisch mitrücken, weil Raster und Quantisieren üblicherweise getrennt sind (FL, Ableton, Cubase, Logic) und Mischen ein Stilmittel ist. Eigene Taste „Quantisieren“ vorerst weggelassen.

### Architektur-Regel: Klang-Engine von der Oberfläche trennen (24.11., Ziel native iPad-App)
Ziel (#26, Stufe 2/3): später Klang nativ (Core Audio/C++/Swift bzw. JUCE) für iPad-Latenz und AUv3/AUM; Oberfläche ggf. weiter Web. Damit das ohne Neuanfang geht, gilt ab jetzt bei jeder Entwicklung:
1. **Engine-Dateien ohne DOM**: Klang-/Audio-Code (`audio`, `fx`, `voices`, `events`, `scheduler`, `wav-export`, künftige) greift nie auf `document`/`$id`/HTML zu. Rückmeldungen an die Oberfläche nur über Ereignisse (wie `transportOn`).
2. **Oberfläche baut keine Audio-Knoten**: UI-Dateien (`sheets`, `editor`, `pianoroll`, `mixer`-UI, `sample-editor`, …) rufen Engine-Funktionen auf (z. B. Note anspielen, Parameter setzen, Sample laden) statt `audioCtx.create…` selbst.
3. **Ein Datenmodell**: Song/Pattern/Spuren/Klang sind reine Daten (= Speicherformat, JSON-fähig). Die Engine liest nur das Modell; die Oberfläche ändert das Modell über Funktionen. Keine Klangzustände nur in DOM-Elementen oder Audio-Knoten.
4. **Schmale Schnittstelle**: Befehle Oberfläche → Engine (play/stop/seek, noteOn/noteOff, setParam(Spur, Parameter, Wert), loadSample, export) und Ereignisse Engine → Oberfläche (Step, Pegel, Spitzen, Ladezustand). So kann die Engine später hinter einer nativen Brücke (Nachrichten) liegen.
5. **Klang als nachbaubare Rechenvorschrift**: Eigene Synthese/Effekte möglichst als einfache Mathematik in AudioWorklets (portierbar nach C++); bei eingebauten Web-Audio-Knoten (Biquad, Compressor, Convolver …) Parameter und Verhalten dokumentieren. Referenz-Renderings aus `tests/test-audio.py`/WAV-Export dienen später als Vergleich, ob die native Engine gleich klingt.
6. **Zeit unabhängig vom Browser**: Sequencer rechnet in Steps/Sekunden (wie `scheduler` ohne DOM); keine Timing-Logik in UI-Code.
7. **Daten neutral**: Samples als Audiodateien + JSON-Karten (wie `sampler-werk.js`, `samples/`), keine Browser-spezifischen Formate.
Stand 24.11.: `audio`, `fx`, `voices`, `events`, `scheduler`, `wav-export`, `tracks` ohne DOM ✓. Gemischt (aufräumen, schrittweise, nicht in einem Rutsch): `sampler`, `kits`, `sample-fx` (DOM in Engine-Datei), `sample-editor` (erzeugt Audio-Knoten in UI). Erledigt 25.11. (#80): Live-Stimmen in `events` (`liveAcidOn/Off/Filter/Reso`, `liveCosmicOn`, `livePianoOn`), `editor`/`pianoroll` ohne Audio-Knoten. Entschieden: Engine-Funktionen neutral benennen (nicht nach dem UI-Ort), Engine-Ereignisse über einen gemeinsamen Kanal `engineOn(name,fn)` (kommt mit dem ersten Ereignis), UI-Teile gemischter Dateien in eigene `*-ui.js`. Siehe Issue „Architektur: Klang-Engine von der Oberfläche trennen“.

## Verworfen / bewusst nicht gebaut
- Gemeinsamer Grundton/gemeinsame Skala für Acid und Cosmic; „Wie Cosmic“-Taste; Schalter „Cosmic sparsam“.
- Logo im Header (alle Varianten), Logo-Startbild.
- Master-Regler in der Transportleiste; dauerhafter „Folgen“-Schalter; gestrichelter Rand der Random-Leiste.
- Eigenes Pattern-Sheet für Name + Länge.
- Sample-Quellen aus den Drums streichen (höchstens Aufräumschritt, nachdem der Sampler steht).
- Farben/Themes wählbar machen (1.11., Mockup Presets bzw. Presets + Anpassen; liegt in der Git-Historie, #47).
- Piano/Rhodes-Klangvarianten (15.11., #3, Hörvergleich `docs/mockups/issue-3.html`: Filz-Anschlag, Anschlag-Dynamik, Saiten, Rhodes-Bark, Stereo-Tremolo): Originalklang gefällt am besten, bleibt so.
- Offene Hi-Hat als Spielweise der Hi-Hat-Zeile statt eigener Zeile (17.12., #84, Mockup `docs/mockups/issue-84.html`): OH bleibt eigene Zeile mit eigenem Mixer-Kanal. Gründe: getrennte Lautstärke wird genutzt (in 5 von 8 Werks-Beats mit OH-Noten verstellt), Wechsel Zu/Offen bräuchte am Handy jedes Mal die Spielweisen-Taste, eigene Zeile ist übersichtlicher, GM-MIDI trennt Zu (42) und Offen (46) ebenfalls; dazu Umbau-Risiko (Laden, Song-Clips, Sets) ohne Klanggewinn. Auch verworfen: „Offen“ zusätzlich zur OH-Zeile (zwei Wege für dasselbe).
- Eigenes Sampler-Instrument aus vielen Aufnahmen bauen (23.11., #72, Mockup `docs/mockups/issue-72.html`): am Handy nicht sinnvoll (Mikro, viele Aufnahmen); abgedeckt durch Werk-Instrumente (#71), Tastenbelegung (#76) und gestimmtes Einzelsample. Stattdessen Keyboard-Teilung (#79).

## Lektionen
- Dekodierte Sample-Kits sind groß (Studio ≈ 45 MB als Float). Nicht benutzte Kits freigeben (`smpFree`); Tests mit vielen WAV-Exporten brauchen frische Seiten bzw. `gc()`, sonst stürzt Chromium ab.
- Geteilter Zustand ist Fehlerquelle Nr. 1 (früher `xyTrack()`, ein Generator-Panel für zwei Spuren, der `type:'arp'`-Mischzustand): Spur-Bezug immer explizit übergeben.
- Generator-/Harmonie-Ausgaben müssen im Editor erreichbar sein (Notenbereich ↔ sichtbares Fenster).
- `exponentialRampToValueAtTime` nie auf 0.
- Patches per Script mit `assert count==1`, danach Playwright (390×844).
- Playwright findet echte Fehler (Solo ohne Muting, NaN im Fill, FM-Operator-Pegel, Choke vom Hall verdeckt, Swing-Timing). Klang und Last sind headless nicht beurteilbar.
- Playwright: Service Worker nur über `http://localhost` testbar; „offline“ blockiert Anfragen des Service Workers nicht (Server abschalten); emulierter Doppeltipp erzeugt kein `dblclick`.
- Messung Cosmic: eine Note ≈ 1,4× ein Kick-Schlag (≈ 12 neue Knoten pro Note). Wirksam wäre nur Stimmen-Wiederverwendung (Klang könnte sich ändern) → vorerst nicht gewünscht.
- CSS: Flex-Items in scrollenden Containern mit `min-height` brauchen `flex-shrink:0`; gleiche Spezifität → spätere Regel gewinnt; Fixed-Elemente in einem Element mit `z-index` kommen nicht über Geschwister außerhalb (Sheets deshalb außerhalb von `#panelContent`).
- JS: Funktionsdeklarationen sind hoisted, `const`-Hilfen nicht. Seit der Aufteilung (v89) gilt Hoisting nur innerhalb einer Datei: Code auf oberster Ebene, der eine Funktion aus einer späteren Datei aufruft oder als Wert übergibt (`addEventListener('click',f)`), wirft beim Laden `ReferenceError`.
- Cache-Nummer nie zweimal ausliefern (v99 ging für Crash und Klaviatur raus → Handy behielt die erste v99). `tests/run.py` vergleicht jetzt mit `origin/main`: App-Dateien geändert ohne höhere `CACHE`-Nummer = FAIL.
- Mehrere Skriptdateien + Service Worker: Ohne `?v=` an den Links nimmt Chromium beim Neuladen Skripte evtl. aus dem Speicher-Cache, obwohl der Service Worker schon die neuen hat → neue index.html mit alten Skripten.
- Native `<select>` mit `<optgroup>` funktioniert auf Android.
- Mockups, die dem Nutzer als einzelne Datei geschickt werden, brauchen eingebettete Schriften (sonst Ersatzschrift in der Handy-Vorschau).
- Manifest-Änderungen (z. B. `orientation`) greifen in der installierten App oft erst nach Neu-Hinzufügen zum Homescreen.
- Tempo erkennen (v98): Saubere synthetische Beats beweisen nichts. Log-Kompression je FFT-Bin mit fester Verstärkung (`log1p(1000·|X|)`) macht jedes Grundrauschen zu vollen Ausschlägen (Log-Schwankung von Rauschen hängt nicht vom Pegel ab) → übers Handy-Mikro Zufallstempo. Erst Bänder mitteln, dann dB relativ zum Pegel mit Boden. Prüfen mit echter Musik + Handy-Simulation: `python3 tests/tempo-bench.py`.
- Mitklicken/Phase vom Mikro: Eingangs-, Basis- und Ausgangs-Latenz abziehen (Android zusammen oft 0,1–0,3 s), Zeitstempel aus dem Worklet (`currentFrame`), nicht `currentTime` beim Eintreffen der Nachricht.

- Stimmgerät (#97): Saiten-Obertöne sind gestreckt (Inharmonizität), Handy-Mikros schlucken den Grundton → Periode aus allen Obertönen misst tiefe Saiten bis +20 ct zu hoch. Fein nur mit Teiltönen 1–4 messen (`tuneSpec`). Die pitchYin-Kette vom Einpfeifen taugt zum Stimmen nicht.
- Fremde Verfahren erst im eigenen Prüfstand gegeneinander laufen lassen (`tests/tuner-vergleich.js`: pitchy, pitchfinder, aubio). Bestes fremdes (aubio fcomb, spektral) war genauer, aber mit Notenfehlern; Kombination NSDF-Grobsuche + spektrale Feinmessung schlägt alle. GPL-Code (aubio, pitchfinder) nur vergleichen, Idee nachbauen.
- Ein AudioWorkletNode kostet ab dem Anlegen in jedem Audio-Block einen JS-Aufruf, auch wenn er nur auf seinen Start wartet; native Quellen (BufferSource, Oscillator) vor dem Start dagegen fast nichts. Bei weiter Vorausplanung (Hintergrund 2 s) summierte sich das zu Überlast/Kratzen (#101; 64 wartende FM-Knoten ≈ 21 % Echtzeit am Server-Kern). Live deshalb ein Sammel-Knoten je Bus, Noten per Port-Nachricht.
- #101 Handytest mit `docs/test/hintergrund.html`: ohne Zusatzlast im Hintergrund sauber, +25 % geht, +50 % → 57 Aussetzer/14 s, Audio-Uhr 6,8 s zurück, danach holt Chrome im Vordergrund im Schnellgang auf („läuft zu schnell“). Im Hintergrund hat das Handy nur einen Bruchteil der Rechenleistung → Grundlast zählt. Faltungshall und Delay-Schleife rechnen auch bei Stille dauernd (Abhängen der Eingänge hilft nicht, nur des Ausgangs). Messen: WAV-Export-Rechenzeit / Dauer (deterministisch), nicht Thread-CPU (±2 % Rauschen).

## Bekannte Einschränkungen
- iOS-Stummschalter kann Web Audio stumm halten; Gerätetasten regeln nur die Systemausgabe.
- Sample-Quellen in Drums einstimmig (eine Note pro Step); der Sampler (#8) ist mehrstimmig.
- Grundton erkennen trifft bei Glocken/unharmonischen Klängen evtl. daneben (dann − / +).
- Schriftgrößen < 11 px an vielen Stellen (entschieden: auf 11 px anheben, #19).
- Rechtstexte (Impressum/Datenschutz) nicht anwaltlich geprüft.
- **Latenz Browser/Handy (24.11., #73, Testseite `docs/test/latenz.html`)** – Testgerät Android 10, Chrome 157, Lautsprecher/Mikro:
  - Chrome meldet 27 ms (Puffer 4 + Ausgabe 23); Mikro-Schleife gemessen **137 ms hin+zurück** (Ausgabe ≈ 40–70 ms), Schwankung 0–0,2 ms.
  - Modus „Minimum“ (latencyHint 0): 142 ms → kein Gewinn. Engpass liegt unter Drumstar (Chrome-Puffer und/oder Android/Gerät), nicht im Code.
  - Vergleich (Quellen: Google/Superpowered): iPad mit nativer App ca. 7–13 ms, Android nativ Ø 39 ms (Top-20-Handys 2021), „natürlich“ fühlt sich < 10 ms an.
  - Folgen: Sequencer, Song, Piano-Roll-Wiedergabe sind nicht betroffen (Töne werden vorausgeplant). Betroffen ist nur Live-Spiel (Touch/Keyboard → Ton). Live auf diesem Gerät spürbar; Einspielen brauchbar mit Latenz-Ausgleich (Verzug ist konstant).
  - Kein Hebel: latencyHint, WebAssembly (nur Rechenleistung), App-Hülle/TWA/WebView (gleiche Chrome-Audio-Engine). Nur native Audio-Engine (Oboe/AAudio bzw. Core Audio) wäre schneller – großer Umbau.
  - iOS: Safari/iOS-Browser ohne Web MIDI → Keyboard am iPad nur mit eigener App.
  - Offen (später): OboeTester auf dem Testgerät (Gerät vs. Chrome trennen), Testseite auf iPad/Safari und Laptop/Chrome.
- **Plugins und Zusammenspiel im Browser (24.11., #67, Testseite `docs/test/wclap/`)**:
  - Möglich: Plugin-Standards fürs Web gibt es – **WebCLAP** (CLAP nach WebAssembly, im AudioWorklet; openDAW lädt sie seit Okt. 2026) und **Web Audio Modules 2.0** (WAM, „VSTs fürs Web“, Export u. a. aus Faust/iPlug2). Test mit Oxo Synth2 am Handy: Rechenlast meist 3–4 %, höchstens ~13 % eines Kerns bei 8 Stimmen → CPU kein Hindernis, Klang sehr gut.
  - Nicht möglich: VST2/VST3/AU/AAX (native Programme, im Browser nicht ladbar).
  - Grenzen gegenüber iPad/AUM: (1) gleiche Latenz wie oben – Plugins laufen durch denselben Chrome/Android-Audioweg; (2) kein Austausch zwischen Apps – Plugins leben nur innerhalb einer Webseite, kein gemeinsamer Audio-/MIDI-Weg wie AUv3/AUM unter iOS; (3) Plugin-Oberflächen für Maus/Desktop gebaut → Regler in Drumstar nachbauen (Mockup `docs/mockups/issue-67.html`).
  - Offen vor App-Einbau: Lizenz der WebCLAP-Host-Bibliothek (Signalsmith fragen), Host gibt Instanzen nicht frei, Threads nur mit Cross-Origin-Isolation, Pegel mancher Presets > 0 dBFS (Trim −6 dB).
  - **Eigener JS-Host (2.12., #67)**: `docs/test/wclap/ds-wclap.js` statt Signalsmith-Host (keine Lizenzdatei; wclap-host-js ebenso; openDAW AGPL). Ergebnis: Klang bitgleich, Last gleich, Instanzen werden freigegeben, keine zusätzliche Latenz (gleicher Worklet-Block). Entscheidungen: Variante B (eigene SYNTH-Spur), Stufe 1 nur Oxo, Pegel per gemessener Tabelle je Preset, Zustand = Preset + Diff (Oxo-`clap.state` taugt nicht, s. README der Testseite).
  - **Stufe 1 eingebaut (v136, 3.12.)**: Reiter SOUND Variante B (Bereiche), Arpeggiator als eigener Bereich (Nutzerwunsch), Farbe Pink. Host liegt jetzt in `js/wclap.js` (Prüfstand und `tools/oxo-levels.js` nutzen ihn; `docs/test/wclap/ds-wclap*.js` = eingefrorener Prototyp für Vergleichsseite und Mockup). Pegel: Tabelle je Preset + `SYN_TRIM` −3 dB (Median ≈ KEYS). Später: eigene Sounds #85, Experten-Ansicht #86.
- **Einordnung Plattformen (24.11.)**:
  - Browser/Handy (Drumstar): komponieren, arrangieren, Sequencer – ja; Live-Spiel mit Keyboard nur eingeschränkt (Latenz geräteabhängig, Testgerät spürbar); Keyboard per Web MIDI nur Android/Desktop-Chrome.
  - iPad + native Apps: Live-Instrument in der Praxis (AUM als Mixer/Host, AUv3-Instrumente, Keyboard-Splits, ~7–13 ms Roundtrip). Drumstar dort nur als eigene App mit MIDI.
  - Laptop + Chrome: vermutlich bester Ort für Drumstar mit Keyboard (noch messen).
  - Vorbild für Konzepte: AUM (Mixer/Host, Sessions, MIDI-Routing), openDAW (Browser-DAW, Modular-System, WebCLAP).

## Offene Punkte
Aufräumen, Struktur und spätere Vorhaben stehen seit 29.10.2026 als GitHub Issues (Labels `aufräumen`, `aufgabe`, `idee`), nicht mehr hier.
