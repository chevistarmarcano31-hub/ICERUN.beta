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
const source = path.join(root, 'html');
const target = path.join(root, 'www');

function copyDirectory(sourceDirectory, targetDirectory) {
  fs.mkdirSync(targetDirectory, { recursive: true });
  for (const entry of fs.readdirSync(sourceDirectory, { withFileTypes: true })) {
    const sourcePath = path.join(sourceDirectory, entry.name);
    const targetPath = path.join(targetDirectory, entry.name);
    if (entry.isDirectory()) copyDirectory(sourcePath, targetPath);
    else fs.copyFileSync(sourcePath, targetPath);
  }
}

fs.rmSync(target, { recursive: true, force: true });
copyTree(path.join(root, 'html'), path.join(target, 'html'));
fs.copyFileSync(path.join(root, 'index.html'), path.join(target, 'index.html'));
console.log('Assets listos en www/');
copyDirectory(source, target);
fs.copyFileSync(path.join(root, 'index.html'), path.join(target, 'index.html'));
fs.copyFileSync(path.join(root, 'sw.js'), path.join(target, 'sw.js'));
const resourcesTarget = path.join(target, 'resources');
copyDirectory(path.join(root, 'resources'), resourcesTarget);
const manifest = path.join(target, 'manifest.webmanifest');
if (fs.existsSync(manifest)) {
  const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  data.start_url = './index.html';
  data.scope = './';
  fs.writeFileSync(manifest, JSON.stringify(data, null, 2));
}

console.log('Assets web preparados en www/');
