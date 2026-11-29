#!/usr/bin/env node
// Erzeugt eine portable Update-Datei (Tarball) mit fertig gebautem Pendant,
// Installer und README. Diese Datei kann auf die cncjs-Maschine kopiert und
// dort entpackt werden; "node scripts/install.js" richtet sie ein.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'pendant', 'dist');
const outDir = path.join(root, 'update');
const tarName = 'cncjs-pro-update.tar.gz';

function fail(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

if (!fs.existsSync(dist)) {
  fail(
    'Build nicht gefunden: ' + dist +
    '\nBitte zuerst bauen: npm run build   (im Projektroot)'
  );
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'pendant'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'scripts'), { recursive: true });

fs.cpSync(dist, path.join(outDir, 'pendant', 'dist'), { recursive: true });
fs.cpSync(path.join(root, 'scripts'), path.join(outDir, 'scripts'), { recursive: true });
fs.cpSync(path.join(root, 'README.md'), path.join(outDir, 'README.md'));

execSync('tar -czf ' + JSON.stringify(path.join(root, tarName)) + ' -C ' + JSON.stringify(outDir) + ' .', {
  stdio: 'inherit',
});

console.log('✓ Update-Datei: ' + path.join(root, tarName));
console.log('  Auf der cncjs-Maschine entpacken und "node scripts/install.js" ausführen.');
