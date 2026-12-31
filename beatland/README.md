# Beatland (Arbeitstitel)

Erster Software-Prototyp für ein Gadget, dem man sagt, welchen Beat man hören will.
Jedes Wort baut ein Stück Landschaft, der Beat lässt sie pulsieren.

Es gibt 52 Orte in sieben Gruppen: Berge, Flüsse und Meer, Wälder, Weite, Unterwegs (Straße, Autobahn, im Auto), Drinnen
(vier Studios, Plattenladen, Späti) und Städte von Tokio bis Santorini. Jeder hat eigenes Gelände, Licht, Wetter und einen
eigenen Raumklang. Es soll ruhig bleiben: ein besonderes Ding je Ort und alle halbe Minute eine kleine Begebenheit, zum
Beispiel Vögel, ein Heißluftballon oder eine Sternschnuppe. Alle 64 Takte zieht der Beat beim Drop weiter und bekommt eine
neue Melodie. Erst wenn alle Orte dran waren, wiederholt sich einer.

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
- Orte: „Tokio“, „Drill auf dem Schiff“, „anderes Studio“, „in die Berge“, „andere Welt“, „bleib hier“. Der Knopf „Orte“ zeigt alle.
- Wetter: „mehr Regen“, „Gewitter“, „kein Regen“
- Ablauf: „Drop“, „Stopp“, „weiter“, „was Neues“
- Jeder andere Satz ergibt einen eigenen Beat. Derselbe Satz ergibt immer denselben Beat.

Rock und Gesang gehen noch nicht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `genres.js` | Genres: Tempo, Harmonien, Zeichen am Himmel, passende Welten |
| `worlds.js` | die 52 Orte: Licht, Farben, Boden, Wetter, Raumklang, Wörter |
| `places.js` | was an jedem Ort steht, fährt und passiert |
| `meshes.js` | einfache Grundformen, aus denen alles gebaut ist |
| `shaders.js` | Gelände, Himmel, Wasser, Materialien (GLSL) |
| `words.js` | macht aus einem Satz Änderungen am Beat |
| `sound.js` | komponiert und spielt die Beats, ohne Samples und ohne Cloud |
| `world.js` | setzt den Ort zusammen und zeichnet ihn (WebGL 2, keine Bibliothek) |
| `app.js` | verbindet Mikrofon, Knopf, Beat und Bild |

Tests: `node --test words.test.mjs`

Schrift: Saira Extra Condensed, SIL Open Font License (`saira-LICENSE.txt`).
