# Pokerrunde

Poker, Blackjack und ein Lügenspiel für eine private Runde. Reines HTML, CSS und JavaScript, kein Build-Schritt.

- **Card Table:** Das iPad ist der Host und zeigt Board, Pot und Bets. Jeder hat seine Karten auf dem Handy. Bots (Easy, Medium, Hard) füllen freie Plätze.
- **Chip Bank:** Ihr spielt mit echten Karten, die App verwaltet Stacks, Blinds, Side Pots, Rebuys, Cash-outs und Abrechnung.
- **Blackjack:** Das iPad ist der Dealer, alle spielen am Handy dagegen (Hit, Stand, Double, Split).
- **Liar's Table:** Lügen, anzweifeln, abdrücken. Mit Karten oder Würfeln, als Duell oder klassisch. Gespielt wird in einem 3D-Raum: Jeder wählt eine von neun Figuren, schaut vom eigenen Platz auf den Tisch und zielt durch Wischen oder durch Bewegen des Handys. Ohne WebGL oder nach „3D ausschalten“ im Menü gibt es eine flache Ansicht.

Die erste Version ohne die neuen Spiele liegt unter `v1/` bereit (Stand von Commit `ef04bd7`). Sie speichert getrennt.

## Ohne Claude-Konto spielen

Den Ordner (ohne `test/` und `tools/`) auf einen beliebigen Webspace mit **https** legen, z. B. GitHub Pages, Netlify oder Cloudflare Pages. Alle Geräte öffnen dieselbe Adresse, das iPad zeigt den QR-Code.

Die Geräte verbinden sich auf zwei Wegen gleichzeitig, der erste funktionierende trägt das Spiel:

1. **Direkt (WebRTC).** Zum Kennenlernen dient der öffentliche Server von PeerJS (`0.peerjs.com`).
2. **Über einen Vermittlungsserver (MQTT über WebSocket).** Nötig, wenn Safari auf iPhone oder iPad die anderen Geräte nicht direkt findet. Voreingestellt sind die kostenlosen öffentlichen Server von shiftr.io und EMQX, ohne Verfügbarkeitsgarantie. Karten, Namen und Züge sind Ende-zu-Ende verschlüsselt (ECDH, AES-GCM).

Internet ist also nötig. Eigene Server stellt man vor den Skripten in `index.html` ein: `window.POKER_PEER = { host: '…', port: 443, path: '/', secure: true }` und `window.POKER_RELAYS = ['wss://name:passwort@…']`.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/engine.js` | Regeln, Pots, Handbewertung, Abrechnung |
| `js/blackjack.js`, `js/liar.js` | Regeln und Bots der beiden Spiele |
| `js/games.js` | Oberfläche der beiden Spiele |
| `js/table3d.js`, `js/figures.js` | 3D-Raum, Figurenwahl und die neun Figuren (three.js, wird erst bei Bedarf geladen) |
| `models/` | Fertige 3D-Daten: Figuren, Bar, vorberechnetes Licht, Oberflächen |
| `bilder/` | Titelbild, Dielenboden, Leder und Filz |
| `tools/` | Bauanleitungen für `models/` und `bilder/`, zum Spielen nicht nötig |
| `js/aim.js` | Zielrichtung aus den Bewegungssensoren, Ton, Vibration |
| `js/bots.js` | Bots, sehen nur eigene und offene Karten |
| `js/host.js` | Spielleitung auf dem iPad |
| `js/net.js` | Verbindung (claude.ai, WebRTC, Vermittlungsserver) |
| `js/store.js` | Speichern von Spielen und Händen |
| `js/app.js` | Oberfläche |

## Zielen durch Bewegen

Alle sitzen um das iPad, in der Reihenfolge, die der Bildschirm zeigt. Jeder richtet sein Handy einmal auf die Mitte des iPads und tippt auf „Ausrichten“. Danach folgt der Blick im 3D-Raum dem Handy. Benutzt werden nur die Bewegungssensoren, keine Kamera. Zeigt der Blick mit der Zeit daneben, hilft „Neu ausrichten“.

## Aussehen

Farben stehen oben in `style.css`, das Skaper-Studios-Zeichen als `#logo` in `index.html`, die App-Symbole in `icons/`.

## Tests

`node test/engine.test.js`, `node test/games.test.js`, `node test/bots.sim.js 4000`, `node test/games.e2e.js bj|deck|dice`, `node test/e2e.js peer|relay|room|chips|solo` (braucht `playwright`, `peer`, `aedes` und `ws`).
- `node test/fit.js` prüft 14 Bildschirmgrößen auf Überlappungen und abgeschnittene Knöpfe (braucht `playwright`), mit `D3=1` die 3D-Ansichten
- `D3=1 node test/games.e2e.js deck` spielt Liar's Table in 3D

## Fremde Bestandteile

three.js (MIT, `vendor/three-LICENSE.txt`), Space Grotesk (OFL, `vendor/space-grotesk-OFL.txt`), PeerJS (MIT) und ein QR-Code-Generator in `vendor/`. Figuren und Raum sind eigene Entwürfe.

## 3D-Daten neu bauen

Nur nötig, wenn Figuren oder Bar geändert werden (Python mit `bpy`, `numpy`, `scipy`, `scikit-image`, `fast_simplification`, `pillow`):

- `python tools/figuren/bauen.py` modelliert Figuren, Hände und Requisiten → `models/figuren.bin`
- `BILD=<Ordner> python tools/raum/raum.py 2048 64` baut die Bar in Blender und berechnet das Licht → `models/raum.bin` und `<Ordner>/licht.npy`, danach `python tools/raum/licht.py <Ordner>/licht.npy` → `models/licht.webp`. Beide gehören immer zusammen.
- `python tools/raum/stoffe.py` und `python tools/raum/bilder.py` erzeugen Oberflächen, Boden, Leder und Filz
- `node tools/raum/titelbild.js 1500 1000` und `… 1100 1500` rendern das Titelbild (braucht `playwright`)
