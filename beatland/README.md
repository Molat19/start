# Beatland (Arbeitstitel)

Erster Software-Prototyp für ein Gadget, dem man sagt, welchen Beat man hören will.
Jedes Wort baut ein Stück Landschaft, der Beat lässt sie pulsieren.

Es gibt acht Welten: Regenland, Neonstadt, Tiefsee, Wüste, Eiswelt, Nachtwald, Mond und Vulkan. Jede hat eigenen Boden,
Himmel, eigenes Wetter und einen eigenen Raumklang. Alle 32 Takte zieht der Beat beim Drop in die nächste Welt und bekommt
eine neue Melodie. Erst wenn alle acht dran waren, wiederholt sich eine.

## Starten

    cd beatland
    python3 -m http.server 8000

Dann `http://localhost:8000` in Chrome, Edge oder Safari öffnen. Das Mikrofon geht nur über `localhost` oder `https`.
Schreiben geht überall. Chrome schickt die Sprachaufnahme zur Erkennung an Google.

## Was es versteht

- Genres: Trap, Dark Trap, Drill, House, Techno
- Tempo: „145“, „schneller“, „ein bisschen langsamer“
- Klang: „mehr Bass“, „härter“, „dunkler“, „mehr Hi-Hats“, „neue Melodie“
- Spuren: „ohne Drums“, „nur Melodie“, „Bass wieder rein“
- Welten: „ab in die Wüste“, „Drill unter Wasser“, „andere Welt“, „bleib hier“, „reise weiter“
- Wetter: „mehr Regen“, „Gewitter“, „kein Regen“
- Ablauf: „Drop“, „Stopp“, „weiter“, „was Neues“
- Jeder andere Satz ergibt einen eigenen Beat. Derselbe Satz ergibt immer denselben Beat.

Rock und Gesang gehen noch nicht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `genres.js` | Genres: Tempo, Harmonien, Zeichen am Himmel, passende Welten |
| `worlds.js` | die acht Welten: Farben, Boden, Wetter, Raumklang |
| `words.js` | macht aus einem Satz Änderungen am Beat |
| `sound.js` | komponiert und spielt die Beats, ohne Samples und ohne Cloud |
| `world.js` | zeichnet die Landschaft (WebGL 2, keine Bibliothek) |
| `app.js` | verbindet Mikrofon, Knopf, Beat und Bild |

Tests: `node --test words.test.mjs`

Schrift: Saira Extra Condensed, SIL Open Font License (`saira-LICENSE.txt`).
