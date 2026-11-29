// Mock-cncjs-Server zum Testen des Pendants OHNE echte Maschine.
// Simuliert den cncjs-Socket-Vertrag (Socket.IO 2.x) und spielt das gebaute
// Pendant (dist/) als statische Dateien aus.
//
//   node dev/mock-cncjs.js [distPfad] [port]
//   node dev/mock-cncjs.js ../dist 8000
//
// Dann im Browser: http://localhost:8000/pendant/
// Achtung: cncjs nutzt Socket.IO 2.x – hier passend socket.io@2 als Server.

const http = require('http');
const fs = require('fs');
const path = require('path');
const socketIO = require('socket.io');

// Robuste Argumente: 1) nur Port (numerisch)  2) dist-Pfad + Port
// Default dist = <repo>/dist (build:mount schreibt nach ../dist, d.h. hier dist).
const arg2 = process.argv[2];
const arg3 = process.argv[3];
const arg2IsPort = arg2 !== undefined && /^\d+$/.test(arg2);
const DIST = path.resolve(
  arg2IsPort ? path.join(__dirname, '..', 'dist')
             : (arg2 || path.join(__dirname, '..', 'dist')),
);
const PORT = Number(arg2IsPort ? arg2 : (arg3 || process.env.PORT || 8000));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/' || urlPath === '/pendant') urlPath = '/pendant/';

  let rel = urlPath.replace(/^\/pendant\/?/, '');
  if (rel === '') rel = 'index.html';
  const file = path.join(DIST, rel);
  if (!file.startsWith(DIST)) {
    res.writeHead(403); return res.end('forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found: ' + rel); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const io = socketIO(server);

io.on('connection', (socket) => {
  console.log('[mock] Client verbunden. query=', JSON.stringify(socket.handshake.query));

  socket.on('open', (port, opts) => {
    console.log('[mock] open', port, JSON.stringify(opts || {}));
    socket.emit('serialport:open', { port: port || '/dev/mock', baudrate: (opts || {}).baudrate || 115200 });
    socket.emit('grbl:connected');

    // Job-Status der Simulation. Wird über die G-Code-Commands gesteuert, damit
    // die "MDI nur ohne laufendes Programm"-Sperrung im Demo sichtbar ist:
    //   gcode:start / gcode:resume -> 'run'
    //   gcode:pause                -> 'pause'
    //   gcode:stop  / gcode:unload -> 'idle'
    let jobStatus = 'idle';

    let t = 0;
    const timer = setInterval(() => {
      t += 1;
      const x = Math.round(t * 0.1 * 1000) / 1000;
      const y = Math.round(t * 0.05 * 1000) / 1000;
      socket.emit('grbl:status', {
        status: jobStatus,
        wpos: { x, y, z: 0 },
        pos: { x: x + 10, y: y + 5, z: 0 },
        target: { x: 15, y: 8, z: 0 },
        modal: { g: 0, t: 1, n: 1, m: 3, s: 10000 },
        feed: 100,
        spindle: 100,
        feedRate: 3000,
      });
      if (t % 4 === 0) socket.emit('console:log', `ok  (Sim ${t})`);
    }, 500);

    // Simuliere einen laufenden Job mit Fortschritt (aktuelle Zeile) –
    // nur, wenn tatsächlich ein Job "läuft".
    let line = 1;
    const prog = setInterval(() => {
      if (jobStatus !== 'run') return;
      line = line >= 20 ? 1 : line + 1;
      socket.emit('gcode:progress', {
        line,
        total: 20,
        percent: (line / 20) * 100,
        remaining: (20 - line) * 3,
      });
    }, 1000);

    socket.on('command', (name, ...args) => {
      console.log('[mock] command', name, JSON.stringify(args));
      switch (name) {
        case 'gcode:start':
        case 'gcode:resume':
          jobStatus = 'run';
          break;
        case 'gcode:pause':
          jobStatus = 'pause';
          break;
        case 'gcode:stop':
        case 'gcode:unload':
          jobStatus = 'idle';
          line = 1;
          break;
        default:
          break;
      }
    });
    socket.on('writeln', (line2) => console.log('[mock] writeln', JSON.stringify(line2)));

    socket.on('disconnect', () => {
      clearInterval(timer);
      clearInterval(prog);
      console.log('[mock] Client getrennt.');
    });
  });
});

server.listen(PORT, () => {
  console.log(`[mock] cncjs-Mock läuft: http://localhost:${PORT}/pendant/`);
  console.log(`[mock] dist: ${DIST}`);
});
