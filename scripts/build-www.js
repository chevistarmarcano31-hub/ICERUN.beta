'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');

function copyTree(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else fs.copyFileSync(from, to);
  }
}

fs.rmSync(target, { recursive: true, force: true });
copyTree(path.join(root, 'html'), path.join(target, 'html'));
fs.copyFileSync(path.join(root, 'index.html'), path.join(target, 'index.html'));
console.log('Assets listos en www/');
