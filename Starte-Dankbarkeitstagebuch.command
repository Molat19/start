#!/bin/bash
# Doppelklick auf diese Datei startet das Dankbarkeitstagebuch auf deinem Mac.
# Beim ersten Mal fragt macOS eventuell nach – siehe LIESMICH / README.

cd "$(dirname "$0")" || exit 1
PORT=8756

# Prüfen, ob der Port schon belegt ist (App läuft bereits) – dann nur Browser öffnen.
if lsof -i ":$PORT" >/dev/null 2>&1; then
  open "http://localhost:$PORT/index.html"
  echo "Dankbarkeitstagebuch läuft bereits – Browser wird geöffnet."
  exit 0
fi

echo "🌳  Dankbarkeitstagebuch wird gestartet ..."
echo "    Adresse: http://localhost:$PORT"
echo "    Dieses Fenster offen lassen, solange du die App nutzt."
echo "    Zum Beenden: dieses Fenster schließen oder Ctrl+C drücken."
echo ""

# Browser kurz nach dem Serverstart öffnen.
( sleep 1; open "http://localhost:$PORT/index.html" ) &

# Kleiner lokaler Webserver – nötig für Installation & Benachrichtigungen.
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "$PORT"
else
  echo "python3 wurde nicht gefunden. Bitte installiere Python 3 (https://www.python.org)."
  echo "Alternativ kannst du index.html einfach direkt im Browser öffnen."
  read -r -p "Drücke Enter zum Schließen."
fi
