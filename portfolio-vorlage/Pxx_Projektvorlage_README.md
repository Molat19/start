# Pxx – [Projektname]

**Steuerung:** [S7-1500 (PLCSIM) / S7-1200 real / CODESYS / TwinCAT 3] · **Sprachen:** [SCL, KOP, GRAPH] · **Dauer:** [x Wochen] · **Status:** [fertig / in Arbeit]
**Video (2 min):** [Link]

## 1. Aufgabenstellung
Was soll die Anlage tun? 3–5 Sätze. Welche Anforderungen wurden selbst gesetzt (Taktzeit, Betriebsarten, Störverhalten)?

## 2. Anlagenbeschreibung
Skizze oder Screenshot der Anlage (Factory I/O / realer Aufbau). Kurz: Aktoren, Sensoren, Antriebe.

## 3. I/O-Liste
| Adresse | Symbol | Typ | Beschreibung |
|---|---|---|---|
| %I0.0 | S_Start | BOOL | Taster Start (Schließer) |
| %I0.1 | S_NotHalt | BOOL | Not-Halt (Öffner, 2-kanalig) |
| %Q0.0 | M_Foerderband | BOOL | Förderband Motor ein |
| %IW64 | AI_Fuellstand | INT | Füllstand 4–20 mA |

## 4. Steuerungskonzept
- Programmstruktur: OB1 (zyklisch), OB100 (Anlauf), OB35 (Regler 100 ms), OB82/OB86 (Diagnose), OB121 (Programmierfehler)
- Bausteine: FB_Betriebsarten, FB_Schrittkette, FB_Antrieb (Multiinstanz), FC_Skalierung, DB_HMI
- Schrittkette: [GRAPH-Screenshot oder Zustandsdiagramm]
- Betriebsarten: Hand / Automatik / Einrichten, Umschaltung nur im Stillstand

## 5. Störungsbehandlung
Welche Störungen werden erkannt (Zeitüberwachung, Sensorplausibilität, Kommunikationsausfall), wie werden sie gemeldet (HMI-Alarm, Sammelstörung), wie quittiert?

## 6. Visualisierung
Screenshots der HMI-Bilder: Übersicht, Hand-Betrieb, Alarme, Rezepturen.

## 7. Testprotokoll
| Nr. | Testfall | Erwartetes Verhalten | Ergebnis |
|---|---|---|---|
| T1 | Start ohne Freigabe | Kein Anlauf, Meldung | OK |
| T2 | Not-Halt im Automatik | Sofortiger Stopp, Alarm, Quittierung nötig | OK |
| T3 | Sensor klemmt | Zeitüberwachung löst nach 5 s aus | OK |

## 8. Lessons learned
3–5 Punkte: was war schwierig, was würde ich im nächsten Projekt anders machen (ehrlich, konkret).

## 9. Dateien
- `Code/Pxx.zap21` – TIA-Projektarchiv
- `Code/src/*.scl` – exportierte SCL-Quellen
- `Doku/Funktionsbeschreibung.pdf`, `Doku/Schaltplan.pdf`, `Doku/IO-Liste.xlsx`
