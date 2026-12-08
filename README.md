# Post für dich – Einladung zu Manus 40.

Digitale, handgezeichnete Postkarte fürs Handy. Vorne: kleines Ski-Sprung-Spiel, hinten: Einladung, Zusage und Highscore.

**Spielen:** Tippen startet · gedrückt halten = Hocke/Schuss · loslassen = Absprung & Fliegen · bei der Landung wieder drücken (sonst Sturz, keine Punkte). Kurz vor dem Aufsetzen drücken = Telemark +10.

## Aufbau
- `index.html`, `style.css` – Postkarte (Vorder- und Rückseite)
- `game.js` – Szene im Skizzen-Stil + Sprungphysik
- `invite.js` – Rückseite: Zusage-Formular, Highscore, Kalender
- `store.js` – Speichern über Supabase (oder lokal im Demo-Modus)
- `config.js` – **Datum, Ort, Motto und Supabase-Zugang hier ändern**
- `supabase.sql` – Tabellen + Funktionen (einmal im Supabase SQL-Editor ausführen)

## Wer hat zugesagt?
Supabase → Table Editor → View `zusagen` (oder Tabelle `guests`).
Gäste selbst können keine Zusagen lesen, nur die Highscore (Name + Punkte).

## Lokal testen
```
python3 -m http.server 8000
```
Dann http://localhost:8000 öffnen.

Schrift: Caveat (SIL Open Font License, siehe `fonts/OFL.txt`).
