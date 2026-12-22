# Pokerrunde

Texas Hold'em für eine private Runde. Reines HTML, CSS und JavaScript, kein Build-Schritt.

- **Card Table:** Das iPad ist der Host und zeigt Board, Pot und Bets. Jeder hat seine Karten auf dem Handy. Bots (Easy, Medium, Hard) füllen freie Plätze.
- **Chip Bank:** Ihr spielt mit echten Karten, die App verwaltet Stacks, Blinds, Side Pots, Rebuys und Abrechnung.

## Ohne Claude-Konto spielen

Den Ordner (ohne `test/`) auf einen beliebigen Webspace mit **https** legen, z. B. GitHub Pages, Netlify oder Cloudflare Pages. Alle Geräte öffnen dieselbe Adresse, das iPad zeigt den QR-Code.

Die Geräte verbinden sich dann direkt per WebRTC. Nur zum Kennenlernen nutzen sie den kostenlosen öffentlichen Vermittlungsserver von PeerJS (`0.peerjs.com`); Internet ist also nötig. Einen eigenen Server stellt man vor den Skripten in `index.html` ein: `window.POKER_PEER = { host: '…', port: 443, path: '/', secure: true }`.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/engine.js` | Regeln, Pots, Handbewertung, Abrechnung |
| `js/bots.js` | Bots, sehen nur eigene und offene Karten |
| `js/host.js` | Spielleitung auf dem iPad |
| `js/net.js` | Verbindung (claude.ai oder WebRTC) |
| `js/store.js` | Speichern von Spielen und Händen |
| `js/app.js` | Oberfläche |

## Tests

`node test/engine.test.js`, `node test/bots.sim.js 4000`, `node test/e2e.js peer|room|chips|solo` (braucht `playwright` und `peer`).
