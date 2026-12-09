# Post für dich – Einladung zu Manus 40.

Digitale, handgezeichnete Postkarte fürs Handy. Vorne: kleines Ski-Sprung-Spiel, hinten: Einladung, Zusage und Highscore.

**Spielen:** Tippen startet · gedrückt halten = Hocke/Schuss · loslassen = Absprung & Fliegen · bei der Landung wieder drücken (sonst Sturz, keine Punkte). Punkte = Weite in Metern. Hocke = Tempo, Absprung ganz knapp vor der Kante = maximaler Auftrieb (je später und sauberer, desto weiter. Sehr gut: in die Hütte gekracht; perfekt: auf dem Dach gelandet; das Beste: über die Hütte geflogen).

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

## Änderungen veröffentlichen
Bei jeder Änderung die Zahl in `version.json` **und** `var V` in `index.html` (plus die `?v=`-Endungen) hochzählen – dann laden alle Gäste automatisch die neue Version, auch wenn ihr Browser die alte zwischengespeichert hat.
