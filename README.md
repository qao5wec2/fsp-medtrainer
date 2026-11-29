# FSP MedTrainer

Lern-App (PWA) für medizinisches Deutsch zur Fachsprachprüfung. Kein Build, keine Abhängigkeiten: HTML, CSS, JavaScript, JSON, LocalStorage, Service Worker.

Live: https://qao5wec2.github.io/fsp-medtrainer/

## Funktionen
Karteikarten (wischen, Stern, Audio), MCQ (10/20/50/100, Rückrichtung, Wiederholung falscher Antworten, Fehlerbericht), Tippen, Zuordnen mit Bestzeit, Hören (TTS, Tempo, Autoplay), Vergleich ähnlicher Begriffe, Filter (Fachgebiet, rot/Stern/VIP, unbekannt, falsch, fällig, PDF-Seiten), Leitner-System (1/2/4/8/16 Tage), Statistik, Sicherung/Wiederherstellung, Hell/Dunkel, offline nach dem ersten Laden.

## Daten
`data/db.json` enthält nur Inhalt aus dem PDF "Mainz - Fachbegriffe 11/2023" (deutsche Begriffe, Definitionen, Abteilung, Seite, rot/gelb/Stern-Markierungen). Keine Übersetzungen, keine Beispielsätze. Die frühere Version mit KI-Zusätzen liegt im Tag `v2-with-ai-content` (Branch `archive/v2-with-ai-content`).

Format der Importdatei: `{"terms":[{"id","term","de","dep","page","vip","red","star"}]}`.

## Tests
`node tests/logic.test.cjs`
