# Beatland (Arbeitstitel)

Erster Software-Prototyp für ein Gadget, dem man einzelne Sounds sagt. Jeder Sound wird eine eigene Spur mit eigenem Muster
in einem Loop, und mit jedem wächst genau ein neuer Teil einer Welt. Daraus baut sich Spur für Spur ein Beat.
Nichts kommt von allein dazu und nichts verschwindet von allein.

Ein Beispiel: „tiefe Kick“ bringt den Boden, „dunkle 808“ das Wasser, „Geige“ die Bäume, „Chor“ den Himmel. Jeder Teil
entsteht sichtbar aus dem Stoff, der zum Sound passt: Atome, Bindungen, Kristall, Linien, Flächen. Spielt der Sound, leuchtet
sein Teil kurz auf. Ist er stumm, bleibt nur ein Drahtgitter. Nimmt man ihn raus, löst sich der Teil auf.

Es gibt 52 Orte in sieben Gruppen: Berge, Flüsse und Meer, Wälder, Weite, Unterwegs (Straße, Autobahn, im Auto), Drinnen
(vier Studios, Plattenladen, Späti) und Städte von Tokio bis Santorini. Wer keinen nennt, bekommt einen zum ersten Sound.
Sagt man einen anderen Ort, läuft der Loop weiter und die Welt baut sich dort neu auf.

## Starten

    cd beatland
    python3 -m http.server 8000

Dann `http://localhost:8000` in Chrome, Edge oder Safari öffnen. Das Mikrofon geht nur über `localhost` oder `https`.

Am iPhone macht der Stummschalter Webseiten stumm. Darum läuft dort `still.mp3` mit, eine leere Aufnahme: So zählt die Seite als Musik.

## Bedienung

Alles geht auf drei Wegen: antippen, schreiben oder sagen.

- Unten stehen Sounds zum Antippen, vorn die, die noch fehlen. „Alle Klänge“ zeigt die ganze Liste mit Suche: antippen spielt vor, „Dazu“ nimmt den Klang mit.
- Jede Zeile im Loop ist ein Sound. Der Punkt links macht ihn an und aus, der Name öffnet ihn.
- Offener Sound, **Muster**: Bei Trommeln malt man Schläge ins Raster, bei allem mit Tönen eine Melodie, oben ist höher. Schiefe Töne gibt es nicht, und die Melodie wandert mit den Akkorden. „Würfeln“ macht ein neues Muster, „Leeren“ ein leeres.
- Offener Sound, **Klang**: Regler für Lautstärke, Tonhöhe, Klang, Härte, Hall, Echo, Dichte und Tonlänge. Doppelt auf einen Regler tippen stellt ihn zurück. „Tauschen“ wechselt den Klang im laufenden Loop, Muster und Teil der Welt bleiben.
- Die BPM-Zahl oben öffnet den ganzen Loop: Stil, Tempo, Lautstärke, Härte, Klang, Schwung, Tonart.
- Der Pfeil oben nimmt jede Änderung zurück, bis zu achtzig Schritte. „Wiederholen“ holt sie wieder.
- Der Ort oben links wechselt die Welt. Ein Tipp in die Landschaft blendet alles andere aus.
- Der rote Regler unten rechts: drehen macht den Loop härter, drücken macht den Drop.
- Der Stapel oben öffnet „Meine Loops“: benennen, öffnen, löschen, neu anfangen, als Video oder Paket mitnehmen.

Das Mikro bleibt an, bis man es wieder antippt oder „Fertig“ sagt. Nach jedem Satz passiert sofort etwas, solange man spricht wird der Loop
leiser. Nach einer Minute ohne ein Wort geht es von allein aus. Ist ein Sound offen, gelten „tiefer“ oder „mehr Hall“ für ihn.
Steht Text im Feld, wird das Mikro zum Pfeil und schickt ab. Hat der Browser keine Spracherkennung, geht am Handy das Mikro auf der
Tastatur: Nach dem Diktat geht es von allein los. Schreiben geht überall. Chrome schickt die Sprachaufnahme zur Erkennung an Google.

## Behalten und mitnehmen

Ab zwei Sounds speichert sich ein Loop nach jeder Änderung von selbst, und der letzte steht beim nächsten Besuch wieder da. Gespeichert
wird im Browser. Läuft die Seite in Claude, liegen die Loops zusätzlich beim eigenen Konto und sind auf jedem Gerät da, sehen kann sie nur man selbst.

- **Paket fürs Musikprogramm**: ein ZIP mit dem ganzen Loop als WAV, jeder Spur einzeln als WAV und den Noten als MIDI. Vier Takte, die nahtlos
  im Kreis laufen. Tempo und Tonart stehen im Dateinamen. Im Musikprogramm legt man die eigenen Plugins auf die MIDI-Spuren.
- **Video**, hoch oder quer: Der Beat baut sich Sound für Sound auf, die Welt wächst mit, dann kommt der Drop. Chrome am Computer und Safari
  nehmen MP4 auf, das auch Instagram nimmt. Kann der Browser das nicht, sagt die Seite es. Während der Aufnahme muss sie offen bleiben.

## Was es versteht

- Sounds: „Kick“, „Snare mit Hall“, „schnelle Hi-Hats“, „dunkle 808“, „Geige“, „Sitar“, „Regen“, „Herzschlag“. „Alle Klänge“ zeigt die Liste.
- Mehrere auf einmal: „Kick, Snare und Klavier“. Bis zu zwölf Sounds laufen zusammen.
- Eigenschaften: tief, hoch, dunkel, hell, hart, weich, schnell, langsam, kurz, lang, leise, laut, „mit Hall“, „mit Echo“
- Ändern: „Geige lauter“, „andere Snare“, „anderes Muster für die Kick“, „nur Chor“, „Hi-Hats stumm“, „Geige raus“, „alles weg“
- Der ganze Loop: „schneller“, „145“, „härter“, „dunkler“, „Drop“, „Pause“, „Weiter“, „Rückgängig“, „Meine Loops“, „Neuer Loop“
- Stil: „Techno“ stellt Tempo und Muster aller Spuren um, selbst Gemaltes bleibt. „Techno-Kick“ gilt nur für die eine. Es gibt Trap, Dark Trap, Drill, House, Techno und Rock.
- Orte: „nach Tokio“, „auf dem Schiff“, „anderer Ort“

Beschreibungen ganzer Songs nimmt es nicht an, es bittet dann um einzelne Sounds. Kennt es einen Klang nicht, kann Claude ihn in
bekannte Sounds übersetzen, wenn die Seite in Claude läuft und man das erlaubt.

Gesang geht noch nicht.

## Klänge

In `klang/` liegen 2962 Aufnahmen: 208 Instrumente, 24 Schlagzeuge, 10 Sätze Percussion und 5 Sätze Effekte, zusammen
37,5 MB. Geladen wird nur, was der Loop gerade braucht. Dazu rechnet `klang.js` für jeden Loop eigene Drums aus. Fehlt eine
Aufnahme oder das Netz, spielt der berechnete Klang weiter.

Alle Quellen erlauben den Verkauf in einem Produkt, siehe `klang/LIZENZEN.md`. Der MIT-Text darin muss mit ausgeliefert werden.
Die Pakete baut `werkzeug/klang_bauen.py` neu, was hineinkommt, steht in `werkzeug/klang_auswahl.py`. Die Quellen selbst
liegen nicht im Repo.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `genres.js` | Stile: Tempo, Harmonien, passende Orte |
| `loop.js` | Tonart und Muster: was jede Spur auf den sechzehn Schritten spielt |
| `teile.js` | aus welchen Teilen ein Ort besteht und welcher Sound welchen bringt |
| `worlds.js` | die 52 Orte: Licht, Farben, Boden, Wetter, Raumklang, Wörter |
| `places.js` | was an jedem Ort steht, fährt und passiert |
| `meshes.js` | einfache Grundformen, aus denen alles gebaut ist |
| `atoms.js` | Atome, Kristallgitter und Bindungen der Stoffe |
| `shaders.js` | Gelände, Himmel, Wasser, Materialien (GLSL) |
| `words.js` | macht aus einem Satz Spuren und Änderungen am Loop |
| `sound.js` | spielt den Loop, jede Spur mit eigenem kleinen Mischpult, ohne Cloud |
| `klang.js` | lädt die Klangbibliothek und berechnet eigene Drums |
| `klaenge.js` | wie man die Instrumente nennt und was sie im Loop spielen |
| `world.js` | lässt die Teile wachsen und zeichnet sie (WebGL 2, keine Bibliothek) |
| `merken.js` | merkt sich Loops im Browser und beim Konto, prüft alles beim Laden |
| `mitnehmen.js` | rechnet das Paket (WAV, MIDI, ZIP) aus und nimmt Videos auf |
| `app.js` | Bedienung: verbindet Mikrofon, Tippen, Regler, Klang und Bild |

Tests: `node --test words.test.mjs klang.test.mjs mitnehmen.test.mjs`

Schrift: Saira Extra Condensed, SIL Open Font License (`saira-LICENSE.txt`).
