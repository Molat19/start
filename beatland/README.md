# Beatland (Arbeitstitel)

Erster Software-Prototyp für ein Gadget, dem man sagt, welchen Beat man hören will.
Am Anfang ist da ein einzelnes Atom. Jedes Wort bringt ein paar dazu, und daraus baut sich die Welt von allein auf:
Atome, Bindungen, Kristall, Linien, Dinge, Wasser, Luft. Fertig ist sie genau mit dem Drop.

Jeder Ort beginnt mit dem Stoff, der zu ihm passt: das Hochland mit Quarz, der Wald mit Holz, Tokio mit Silizium, der Ozean
mit Salzwasser, der Plattenladen mit Vinyl. Die Gitter sind den echten Strukturen nachgebaut, aber vereinfacht. Beim
Weiterziehen läuft es rückwärts: Der alte Ort zerfällt in Atome, aus denen der nächste entsteht.

Es gibt 52 Orte in sieben Gruppen: Berge, Flüsse und Meer, Wälder, Weite, Unterwegs (Straße, Autobahn, im Auto), Drinnen
(vier Studios, Plattenladen, Späti) und Städte von Tokio bis Santorini. Jeder hat eigenes Gelände, Licht, Wetter und einen
eigenen Raumklang. Es soll ruhig bleiben: ein besonderes Ding je Ort und alle halbe Minute eine kleine Begebenheit, zum
Beispiel Vögel, ein Heißluftballon oder eine Sternschnuppe. Alle 64 Takte zieht der Beat beim Drop weiter und bekommt eine
neue Melodie. Erst wenn alle Orte dran waren, wiederholt sich einer.

## Starten

    cd beatland
    python3 -m http.server 8000

Dann `http://localhost:8000` in Chrome, Edge oder Safari öffnen. Das Mikrofon geht nur über `localhost` oder `https`.

Der runde Knopf neben dem Textfeld ist das Mikro. Steht Text im Feld, wird er zum Pfeil und schickt ab. Hat der Browser keine Spracherkennung, geht am Handy das Mikro auf der Tastatur: Nach dem Diktat startet der Beat von allein.
Schreiben geht überall. Chrome schickt die Sprachaufnahme zur Erkennung an Google.

## Was es versteht

- Genres: Trap, Dark Trap, Drill, House, Techno, Rock
- Tempo: „145“, „schneller“, „ein bisschen langsamer“
- Klang: „mehr Bass“, „härter“, „dunkler“, „mehr Hi-Hats“, „neue Melodie“
- Instrumente: „mit Geige“, „Sitar“, „nur Klavier“, „ohne Orgel“, „andere Klänge“, „andere Drums“. Der Knopf „Klänge“ zeigt alle.
- Spuren: „ohne Drums“, „nur Melodie“, „Bass wieder rein“
- Orte: „Tokio“, „Drill auf dem Schiff“, „anderes Studio“, „in die Berge“, „andere Welt“, „bleib hier“. Der Knopf „Orte“ zeigt alle.
- Wetter: „mehr Regen“, „Gewitter“, „kein Regen“
- Ablauf: „Drop“, „Stopp“, „weiter“, „was Neues“
- Jeder andere Satz ergibt einen eigenen Beat. Derselbe Satz ergibt immer denselben Beat.

Gesang geht noch nicht.

## Klänge

In `klang/` liegen 2962 Aufnahmen: 208 Instrumente, 24 Schlagzeuge, 10 Sätze Percussion und 5 Sätze Effekte, zusammen
37,5 MB. Geladen wird nur, was der Beat gerade braucht. Dazu rechnet `klang.js` für jeden Beat eigene Drums aus. Fehlt eine
Aufnahme oder das Netz, spielt der berechnete Klang weiter.

Alle Quellen erlauben den Verkauf in einem Produkt, siehe `klang/LIZENZEN.md`. Der MIT-Text darin muss mit ausgeliefert werden.
Die Pakete baut `werkzeug/klang_bauen.py` neu, was hineinkommt, steht in `werkzeug/klang_auswahl.py`. Die Quellen selbst
liegen nicht im Repo.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `genres.js` | Genres: Tempo, Harmonien, Zeichen am Himmel, passende Welten |
| `worlds.js` | die 52 Orte: Licht, Farben, Boden, Wetter, Raumklang, Wörter |
| `places.js` | was an jedem Ort steht, fährt und passiert |
| `meshes.js` | einfache Grundformen, aus denen alles gebaut ist |
| `atoms.js` | Atome, Kristallgitter und Bindungen, und welcher Stoff zu welchem Ort gehört |
| `shaders.js` | Gelände, Himmel, Wasser, Materialien (GLSL) |
| `words.js` | macht aus einem Satz Änderungen am Beat |
| `sound.js` | komponiert und spielt die Beats, ohne Cloud |
| `klang.js` | lädt die Klangbibliothek und berechnet eigene Drums |
| `klaenge.js` | welche Instrumente zu welchem Genre passen und wie man sie nennt |
| `world.js` | setzt den Ort zusammen und zeichnet ihn (WebGL 2, keine Bibliothek) |
| `app.js` | verbindet Mikrofon, Knopf, Beat und Bild |

Tests: `node --test words.test.mjs klang.test.mjs`

Schrift: Saira Extra Condensed, SIL Open Font License (`saira-LICENSE.txt`).
