#!/usr/bin/env node
// Registriert das Pendant als Mount-Point im BESTEhenden cncjs (~/.cncrc).
// Es werden KEINE cncjs-Kerndateien angefasst – das ist der Update-Charakter.
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'pendant', 'dist');
const route = '/pendant';

function fail(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

if (!fs.existsSync(dist)) {
  fail(
    'Build nicht gefunden: ' + dist +
    '\nBitte zuerst bauen:\n' +
    '  cd pendant\n' +
    '  npm install\n' +
    '  npm run build:mount'
  );
}

const cncrcPath = path.join(os.homedir(), '.cncrc');
let config = {};
if (fs.existsSync(cncrcPath)) {
  try {
    config = JSON.parse(fs.readFileSync(cncrcPath, 'utf8'));
  } catch (e) {
    fail('~/.cncrc ist kein gültiges JSON: ' + e.message);
  }
}
if (typeof config !== 'object' || config == null) config = {};
if (!Array.isArray(config.mountPoints)) config.mountPoints = [];

// Bestehenden Eintrag für dieselbe Route entfernen, dann neu setzen.
config.mountPoints = config.mountPoints.filter((m) => m && m.route !== route);
config.mountPoints.push({ route, target: dist });

fs.writeFileSync(cncrcPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

console.log('✓ Mount-Point registriert: ' + route + ' -> ' + dist);
console.log('  ~/.cncrc wurde aktualisiert.');
console.log('\nNächste Schritte:');
console.log('  1. cncjs neu starten (z. B. "sudo systemctl restart cncjs" oder App neu starten).');
console.log('  2. Verbindung prüfen/anpassen: ' + path.join(dist, 'config.json'));
console.log('  3. Im Browser öffnen: http://<cncjs-host>:8000' + route + '/');
console.log('\nDeinstallieren: node scripts/uninstall.js');
