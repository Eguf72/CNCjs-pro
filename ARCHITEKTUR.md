# Andock-Vertrag CNCjs (Referenz)

Rekonstruiert aus `cncjs-pendant-boilerplate` und dem aktuellen `cncjs` (v1.12.0).
Dies ist der Kontrakt, über den das neue UI mit dem **bestehenden** Server kommuniziert.
> Wichtig: Event-Namen immer gegen die tatsächlich laufende cncjs-Version prüfen;
> v1.12 nutzt **Socket.IO 2.x** – die Client-Seite muss dieselbe Major-Version
> (`socket.io-client` v2) verwenden, sonst passt das Handshake-Protokoll nicht.

## 1. Verbindung (Socket.IO)

- Transport: `ws://<HOST>:<PORT>` (Default-Port `8000`), WebSocket.
- Auth: **JWT** im Query-Parameter: `?token=<JWT>`.
- JWT wird erzeugt mit dem Secret aus `~/.cncrc` (`config.secret`):
  ```js
  const token = jwt.sign({ id: '', name: 'cncjs-pro-pendant' }, secret, { expiresIn: '30d' });
  ```
- Verbindung:
  ```js
  const io = require('socket.io-client');          // v2.x, passend zum Server
  const socket = io.connect('ws://HOST:8000', { query: 'token=' + token });
  ```

## 2. Port öffnen

Beim `connect` wird der Serial-Port geöffnet:
```js
socket.on('connect', () => {
  socket.emit('open', port, { baudrate: 115200, controllerType: 'Grbl' });
});
```

## 3. Empfangene Events (Auszug)

### Serial / Verbindung (Controller-übergreifend)
- `serialport:open`   – Port erfolgreich geöffnet
- `serialport:error`  – Fehler beim Öffnen
- `serialport:read`   – rohe Lesedaten von der Maschine
- `serialport:write`  – rohe Schreibaufträge an die Maschine
- `error`, `close`    – Verbindungsfehler / -schließung

### Grbl-spezifisch (die wichtigsten)
- `grbl:connected`    – Grbl-Startup/Handshake abgeschlossen
- `grbl:unlocked`     – e-Stop gelöst
- `grbl:reset`        – Maschine zurückgesetzt
- `grbl:alert`, `grbl:feedback`, `grbl:report`, `grbl:exception`
- `grbl:status` / `status:changed` – **DRO**: Position `$` (X Y Z …)
- `grbl:feed`         – Feed-Override
- `grbl:spindle`      – Spindel-Override
- `grbl:probe:complete` – Z-Probe beendet
- `grbl:settings:load` / `:save` / `:changed`
- `console:log` / `console:clear` / `console:close` – Konsole
- `controller:change`  – Controller-Typ gewechselt

### G-Code-Lauf
- `gcode:progress`    – zeilenweiser Fortschritt während des Laufs
- Acks für `gcode:start/stop/resume/pause/unload`

## 4. Commands senden (Server → Maschine)

Commands werden als Event `command` mit dem Command-Namen emittiert:
```js
socket.emit('command', 'gcode:load',   name, gcodeSource, context, cb);
socket.emit('command', 'gcode:unload', cb);
socket.emit('command', 'gcode:start',  cb);
socket.emit('command', 'gcode:stop',   cb);
socket.emit('command', 'gcode:pause',  cb);
socket.emit('command', 'gcode:resume', cb);
// zusätzlich je nach Controller:
// 'gcode:jog', 'grbl:setFeedOverride', 'grbl:setSpindleOverride', 'grbl:zero', ...
```
Vollständige Command-Liste je Controller: in `cncjs-controller` / cncjs-Quellcode.

## 5. REST-API (Server)

Der Server exponiert zusätzlich REST-Endpoints (Auth, Config, Dateien, Nutzer),
die das Pendant für Konfiguration/Dateienutzung nutzt. Endpunkte je nach Version;
Grundlagen: `GET/POST /api/config`, `/api/users`, File-Upload/Download.

## 6. Web-Pendant vs. Node-Pendant

- **Web-Pendant** (empfohlen für Touchscreen): statische, moderne Web-App,
  gemountet via `cncjs --mount /pendant:/pfad/zu/app`, im Browser des Displays.
  Nutzt `socket.io-client` v2 im Browser.
- **Node-Pendant** (Boilerplate): eigener Node-Prozess (auch als Electron/Desktop-App),
  verbindet sich ebenfalls per Socket.IO+JWT.

## 7. Konfiguration des Bestands-Servers

In `~/.cncrc` (siehe cncjs-README) eintragen, damit das Pendant gemountet wird:
```json
{
  "mountPoints": [
    { "route": "/pendant", "target": "/absoluter/pfad/zu/CNCjs-pro/pendant/dist" }
  ]
}
```
Und für Remote-Anbindung ggf. `allowRemoteAccess: true`.
