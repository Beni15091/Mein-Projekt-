# Lernvideo: Abrechnung mit der Direktion – einfach erklärt

Animiertes Erklärvideo (ca. 2½ Minuten, 16:9, Full HD) mit KI-Sprecherstimme und leiser Hintergrundmusik.
Beispielunternehmen im ganzen Video: **Versicherungsagentur Nordlicht**.

## Ergebnisse

| Datei | Inhalt |
|---|---|
| `export/Abrechnung_mit_der_Direktion.mp4` | Fertiges Video, 1920×1080, 30 fps, 2:28 min, Stimme und Musik |
| `index.html` | Interaktive Präsentation. Läuft automatisch mit Ton und funktioniert offline. |
| `export/Folien_Abrechnung_mit_der_Direktion.pdf` | Alle Folien als PDF (Handout, Druck) |
| `SPRECHERTEXT.md` | Vollständiger Sprechertext mit Zeitmarken |
| `content/narration.json` | Quelle für den Sprechertext. Hier ändern und dann neu bauen. |
| `audio/soundtrack.m4a` | Abgemischte Tonspur (Stimme und Musik) |

## Präsentation abspielen

`index.html` im Browser öffnen und auf **▶ Video starten** klicken.
Steuerung: Leertaste = Pause, ← → = Folie wechseln, F = Vollbild, Schieberegler zum Spulen.
Fehlt die Tonspur, läuft die Präsentation trotzdem stumm mit derselben Zeitsteuerung ab.

## Folien

1. Titel
2. Was bedeutet Abrechnung mit der Direktion? (Kunde → Agentur → Direktion, Provision und Inkasso)
3. Die wichtigsten Konten und die Regeln für Soll und Haben
4. Beispiel 1: Provision 1.200 € (Ford. gg. Direktion an Provisionserlöse)
5. Beispiel 2: Inkasso 6.000 € (Bank an Verbindlichkeiten gg. Direktion)
6. Beispiel 3 und 4: Verrechnung 1.200 € und Überweisung 4.800 €
7. Beispiel 5 und 6: Provision 800 € sowie Storno 150 € (zusammengesetzter Buchungssatz)
8. T-Konten (Bank-Endbestand 1.850 €, Forderungen und Verbindlichkeiten bei 0 €)
9. Gewinn 1.850 € und Bilanz (Aktiva = Passiva = 1.850 €)
10. Fehler-Alarm (falsch und richtig) und Merksatz

**Checkliste aus der Aufgabe:** 6 Buchungssätze, davon 1 zusammengesetzter (Nr. 6). Zu jedem Buchungssatz gibt es eine Begründung mit Konto, Kontenart, Zu- oder Abnahme und Seite. Jeder Satz ist vollständig, mit Beträgen in Euro, und im Bild zu sehen. Die T-Konten haben eine eigene Folie. Auswirkung auf Gewinn (GuV) und Bilanz wird bei jedem Beispiel gezeigt. Dazu kommen ein Fehler-Alarm und ein Merksatz.

## KI-Stimme (ohne API-Schlüssel)

Die Stimme wird **lokal und offline** mit [Piper TTS](https://github.com/rhasspy/piper) erzeugt.
Verwendet wird die Stimme `de_DE-thorsten-high`. Es ist **kein API-Schlüssel und kein Cloud-Dienst nötig.**
Beträge wie „1.200 €“ werden für die Sprachausgabe automatisch in Zahlwörter umgewandelt.
Das Sprechtempo stellt `--length-scale` in `build.sh` ein (größer = langsamer).

Die Hintergrundmusik wird von `tools/make_music.py` synthetisch erzeugt und ist damit frei von Rechten Dritter.
Während die Stimme spricht, wird die Musik automatisch leiser (Ducking).

## Neu bauen (z. B. nach Textänderungen)

```bash
pip install piper-tts numpy        # einmalig
./build.sh                         # Stimme → Musik → Mix → MP4 → PDF
```

Benötigt werden Python 3, Node.js mit Playwright (Chromium) und ffmpeg.
Beim ersten Lauf lädt `build.sh` das Stimmmodell von huggingface.co herunter (ca. 110 MB).

## Technik

- Jede Animation ist eine reine Funktion der Zeit (`renderAt(t)` in `assets/js/engine.js`). Dadurch sehen Live-Wiedergabe und Video-Export bildgenau gleich aus.
- `tools/build_audio.py` synthetisiert den Text abschnittsweise und schreibt die Startzeiten in `assets/js/timing.js`. Die Elemente der Folien erscheinen über `data-cue` genau dann, wenn die Stimme den passenden Satz spricht.
- `tools/render_video.js` rendert die Bilder mit 4 parallelen Chromium-Seiten. Kodiert wird mit ffmpeg in H.264.
- Schrift: Nunito (SIL Open Font License), liegt in `assets/fonts`.
