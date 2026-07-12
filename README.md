# ATELIER — Erzählkunst

Ein interaktives Lernsystem, um die **Kunst des Erzählens** zu lernen: wie Kunst
gemacht wird, wie Geschichten wirken — und wie du erzählst, *wie noch kein anderer.*

Gebaut aus der Notiz-Idee:

> „die Kunstform lernen · sehen, wie Kunst gemacht wird · wie Geschichten erzählt
> werden · und wie ich Geschichten erzählen kann, wie noch kein anderer."

Alles läuft **offline in einer einzigen HTML-Datei**. Kein Server, kein Login,
keine Cloud. Dein Fortschritt und alles, was du schreibst, bleibt lokal in
deinem Browser (`localStorage`).

## Starten

Öffne `index.html` in einem beliebigen Browser — fertig. Zum Teilen oder für den
Zugriff von überall kannst du die Datei z. B. über GitHub Pages veröffentlichen.

## Was drin ist

**Der Lernpfad — 16 Module in 5 Phasen**

| Phase | Module |
|------|--------|
| I · Das Fundament | 01 Warum wir Geschichten erzählen · 02 Die Anatomie einer Geschichte |
| II · Die Struktur | 03 Die großen Formen (3-Akt, Heldenreise, Story Circle, Kishōtenketsu) · 04 Konflikt, Spannung & Einsatz · 05 Anfang & Ende |
| III · Das Herz | 06 Figuren, die leben (Wollen/Brauchen/Lüge) · 07 Thema |
| IV · Das Handwerk | 08 Die Szene (zeigen statt sagen) · 09 Dialog (Subtext) · 10 Perspektive · 11 Weltenbau · 12 Rhythmus · 13 Deine Stimme |
| V · Die Kunst | 14 Wie Kunst gemacht wird · 15 Überarbeiten · 16 Wie noch kein anderer |

Jedes Modul folgt dem Rhythmus **Lernen → Übung → Merksatz**. Deine Antworten
werden automatisch gesichert und ins Notizbuch übernommen.

**Die Werkstatt — Werkzeuge zum Bauen**

- **Ideen-Kreuzung** — würfelt Story-Funken aus ungewohnten Kombinationen (sperr-
  bare Elemente, neu würfeln). Das Prinzip hinter „wie noch kein anderer".
- **Figuren-Schmiede** — baut eine Figur aus Wollen, Brauchen, Lüge & Wunde und
  formuliert ihren Bogen.
- **Story Circle** — schickt eine eigene Geschichte durch Dan Harmons acht Schritte.
- **Szenen-Check** — prüft eine Szene gegen die sechs Fragen, die fast jede Szene
  besser machen.

**Weiteres**

- **Tägliche Übung** — ein neuer Schreib-Funke pro Tag, baut eine Serie (Streak) auf.
- **Notizbuch** — sammelt alles Geschriebene; als `.txt` exportierbar.
- **Fortschritt** — XP, Ränge (Lehrling → Meister:in der Kreuzung), Abzeichen.
- **Hell & Dunkel** — beide Themes; Umschalter oben rechts.

## Technik

- Eine einzige, eigenständige `index.html` — reines HTML/CSS/Vanilla-JS, keine
  Abhängigkeiten, keine externen Requests.
- Fortschritt in `localStorage` (Schlüssel `atelier.v1`).
- Responsiv ab 320 px, Tastatur-Fokus, `prefers-reduced-motion` respektiert.

## Weiterentwickeln

Die Inhalte stehen als Datenstrukturen am Anfang des `<script>`-Blocks in
`index.html`: `PHASES` (Module & Übungen), `DAILY` (tägliche Funken),
`CROSSER` (Ideen-Kreuzung), `LEVELS` und `BADGES`. Neue Module oder Übungen
lassen sich dort einfach ergänzen.
