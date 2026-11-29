#!/usr/bin/env node
// Entfernt den Pendant-Mount-Point wieder aus ~/.cncrc.
const fs = require('fs');
const os = require('os');
const path = require('path');

const route = '/pendant';
const cncrcPath = path.join(os.homedir(), '.cncrc');

if (!fs.existsSync(cncrcPath)) {
  console.log('Keine ~/.cncrc gefunden – nichts zu tun.');
  process.exit(0);
}

let config;
try {
  config = JSON.parse(fs.readFileSync(cncrcPath, 'utf8'));
} catch (e) {
  console.error('✗ ~/.cncrc ist kein gültiges JSON: ' + e.message);
  process.exit(1);
}

if (!Array.isArray(config.mountPoints)) {
  console.log('Kein Mount-Point vorhanden – nichts zu tun.');
  process.exit(0);
}

const before = config.mountPoints.length;
config.mountPoints = config.mountPoints.filter((m) => m && m.route !== route);
const after = config.mountPoints.length;

fs.writeFileSync(cncrcPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
console.log('✓ Mount-Point "' + route + '" entfernt (' + (before - after) + ' Eintrag/Einträge).');
console.log('  cncjs neu starten, damit es wirksam wird.');
