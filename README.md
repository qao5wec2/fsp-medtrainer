# FSP MedTrainer

Lern-App (PWA) für medizinisches Deutsch zur Fachsprachprüfung. Kein Build, keine Abhängigkeiten: HTML, CSS, JavaScript, JSON, LocalStorage, Service Worker.

Live: https://qao5wec2.github.io/fsp-medtrainer/

## Funktionen
Karteikarten (wischen, Stern, Audio), MCQ (10/20/50/100, Rückrichtung, Wiederholung falscher Antworten, Fehlerbericht), Tippen, Zuordnen mit Bestzeit, Hören (TTS, Tempo, Autoplay), Vergleich ähnlicher Begriffe, Filter (Fachgebiet, rot/Stern/VIP, unbekannt, falsch, fällig, PDF-Seiten), Leitner-System (1/2/4/8/16 Tage), Statistik, Sicherung/Wiederherstellung, Hell/Dunkel, offline nach dem ersten Laden.

## Daten
`data/` enthält nur eigene Beispieldaten (30 Begriffe). Die vollständige Fachbegriffe-Datenbank aus dem PDF wird hier nicht veröffentlicht, weil die Weitergabe-Rechte unklar sind. Sie wird in der App unter Einstellungen > Datenbank importieren als JSON-Datei geladen und bleibt lokal auf dem Gerät.

Format der Importdatei: `{"terms":[{"id","term","de","dep","page","vip","red","star","ar","en","ex","corr"}]}`. Neue Fachgebiete für die öffentlichen Daten: JSON-Datei in `data/` anlegen und in `data/index.json` eintragen.

## Tests
`node tests/logic.test.cjs`
