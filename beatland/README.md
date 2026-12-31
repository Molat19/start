# Beatland (Arbeitstitel)

Erster Software-Prototyp für ein Gadget, dem man sagt, welchen Beat man hören will.
Jedes Wort baut ein Stück Landschaft: schwarzes Wasser, Berge, rotes Neon, Regen. Der Beat lässt sie pulsieren.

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
- Wetter: „mehr Regen“, „Gewitter“, „kein Regen“
- Ablauf: „Drop“, „Stopp“, „weiter“, „was Neues“
- Jeder andere Satz baut eine eigene Welt mit eigenem Beat. Derselbe Satz ergibt immer dasselbe.

Rock und Gesang gehen noch nicht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `genres.js` | Genres: Tempo, Harmonien, Farben, Form der Landschaft |
| `words.js` | macht aus einem Satz Änderungen am Beat |
| `sound.js` | komponiert und spielt die Beats, ohne Samples und ohne Cloud |
| `world.js` | zeichnet die Landschaft (WebGL 2, keine Bibliothek) |
| `app.js` | verbindet Mikrofon, Knopf, Beat und Bild |

Tests: `node --test words.test.mjs`

Schrift: Saira Extra Condensed, SIL Open Font License (`saira-LICENSE.txt`).
