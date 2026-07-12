# Dankbarkeitstagebuch 🌳

Ein kleines, privates Dankbarkeitstagebuch für deinen **Mac** und dein **iPhone**.
Jeden Tag fragt es dich, wofür du dankbar bist – und aus deinen Antworten wächst mit
der Zeit ein **Dankbarkeitsbaum**: eine positive Welt, auf die du zurückblicken kannst.

Alles bleibt **privat auf deinem Gerät**. Es gibt keinen Server, kein Konto und kein Tracking.

![Konzept](icons/icon.svg)

---

## Was die App kann

- **Täglicher Impuls** – jeden Tag eine sanfte Frage („Wofür bist du heute dankbar?“) und eine warme Rückmeldung, wenn du etwas festhältst.
- **Wachsender Baum** – jeder Eintrag wird ein Blatt. Nach einer Woche kommen Blüten 🌸, nach je 50 Momenten goldene Früchte 🍎. Tippe ein Blatt an, um dich zu erinnern.
- **Rückblick** – Statistiken, eine Tage-Serie (Streak 🔥), eine Kalender-Übersicht und alle deine Momente durchsuchbar.
- **Erinnerungen** – tägliche Benachrichtigung zur Wunschzeit (auf Mac & iPhone, siehe unten).
- **Sicherung** – Export/Import als Datei, damit deine Momente dir gehören.
- **Hell & Dunkel**, Deutsch, funktioniert **offline**.

---

## Schnellstart am Mac

**Variante A – Doppelklick (empfohlen):**
1. Lade dir diesen Ordner auf den Mac.
2. Doppelklicke auf **`Starte-Dankbarkeitstagebuch.command`**.
   - Beim ersten Mal: Rechtsklick → **Öffnen** → **Öffnen** (macOS-Sicherheitsnachfrage einmalig bestätigen).
   - Falls „keine Rechte“: einmal im Terminal `chmod +x Starte-Dankbarkeitstagebuch.command` ausführen.
3. Der Browser öffnet die App unter `http://localhost:8756`.

**Variante B – ganz ohne Server:** Öffne einfach **`index.html`** per Doppelklick im Browser.
Das Tagebuch und der Baum funktionieren sofort. *(Installation als App und Benachrichtigungen
brauchen aber Variante A – deshalb dafür den Starter nutzen.)*

### Als echte App ins Dock legen
- **Google Chrome:** Menü ⋮ → *Streamen, speichern und teilen* → **App installieren**.
- **Safari (macOS Sonoma+):** Menü **Ablage → Zum Dock hinzufügen …**

Danach hast du ein eigenes App-Fenster mit Icon – wie ein normales Mac-Programm.

---

## Auf dem iPhone nutzen

1. Öffne die App-Adresse in **Safari** (am einfachsten: den Ordner z. B. über iCloud teilen,
   oder die App wie unten beschrieben online stellen).
2. Tippe auf **Teilen** → **Zum Home-Bildschirm**.
3. Öffne sie vom Home-Bildschirm. Jetzt ist sie eine App.

> **Benachrichtigungen am iPhone** funktionieren ab **iOS 16.4** nur, wenn die App
> **zum Home-Bildschirm hinzugefügt** wurde. Danach in der App unter *Mehr → Tägliche Erinnerung*
> aktivieren und die Erlaubnis bestätigen.

---

## Tägliche Erinnerung einrichten

In der App unten auf **Mehr** → **Tägliche Erinnerung**:
1. Schalter **aktivieren** und Benachrichtigungen **erlauben**.
2. **Uhrzeit** wählen.
3. Mit **Test-Benachrichtigung** ausprobieren.

Am zuverlässigsten sind die Erinnerungen, wenn die App **installiert** ist (Dock/Home-Bildschirm)
und du sie ab und zu öffnest. Für eine garantierte Zustellung rund um die Uhr bräuchte es einen
kleinen Push-Server – sag Bescheid, wenn du das möchtest (siehe unten).

---

## Deine Daten

- Alles liegt lokal im Browser-Speicher deines Geräts.
- **Sicherung exportieren** (unter *Mehr → Deine Daten*) speichert eine `.json`-Datei.
- **Sicherung laden** bringt deine Momente auf ein anderes Gerät oder nach einem Neustart zurück.

---

## Technik & mögliche Erweiterungen

Reines HTML/CSS/JavaScript, ohne externe Bibliotheken. Als **PWA** (Progressive Web App)
installierbar; ein Service Worker sorgt für Offline-Betrieb und Benachrichtigungen.

Optional möglich (auf Wunsch):
- **Echter Push-Server** (Web Push mit VAPID), damit Erinnerungen auch bei komplett
  geschlossener App zuverlässig auf Mac **und** iPhone ankommen.
- **iCloud/Sync** zwischen deinen Geräten.
- **Native macOS-App** (SwiftUI) mit systemeigenen Mitteilungen.

## Dateien

| Datei | Zweck |
|------|------|
| `index.html` | Aufbau der App |
| `styles.css` | Design (hell/dunkel) |
| `app.js` | Logik: Einträge, Baum, Statistik, Erinnerungen |
| `service-worker.js` | Offline & Benachrichtigungen |
| `manifest.webmanifest` | App-Installation (PWA) |
| `icons/` | App-Symbole |
| `Starte-Dankbarkeitstagebuch.command` | Doppelklick-Starter für den Mac |

Mit 💚 gebaut – für deine kleinen und großen Momente.
