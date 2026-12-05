#!/usr/bin/env node
// Writes public/sw.js from scripts/sw.template.js: VERSION = hash of every shell file,
// APP_SHELL = the files themselves. Run by `npm run deploy` and checked by the tests.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');

export function shellFiles() {
  const out = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else {
        const rel = '/' + path.relative(pub, full).split(path.sep).join('/');
        // App files, plus vendored libraries (Leaflet js/png) so maps open offline too.
        if (/\.(mjs|css|html|svg|webmanifest)$/.test(name) || (rel.startsWith('/vendor/') && /\.(js|png)$/.test(name))) out.push(rel);
      }
    }
  };
  walk(pub);
  return out;
}

export function buildSw() {
  const files = shellFiles();
  const hash = crypto.createHash('sha256');
  for (const f of files) hash.update(f).update(fs.readFileSync(path.join(pub, f)));
  const version = hash.digest('hex').slice(0, 12);
  const shell = ['/', ...files.filter((f) => f !== '/index.html')];
  const tpl = fs.readFileSync(path.join(root, 'scripts', 'sw.template.js'), 'utf8');
  return tpl.replace("'__VERSION__'", JSON.stringify(version)).replace("['__SHELL__']", JSON.stringify(shell, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(pub, 'sw.js'), buildSw());
  console.log('✓ Stamped public/sw.js');
}
