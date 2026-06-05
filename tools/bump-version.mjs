#!/usr/bin/env node
/**
 * Unify cache-busting across all HTML pages.
 * Sets a single ?v=<version> on styles.css, styles-additions.css and main.js
 * everywhere, so a CSS/JS change reaches returning visitors.
 *
 * Usage:
 *   node tools/bump-version.mjs            # auto version YYYYMMDDHH
 *   node tools/bump-version.mjs 20260605   # explicit version
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function defaultVersion() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}`;
}

const VERSION = process.argv[2] || defaultVersion();

const ASSETS = ['styles.css', 'styles-additions.css', 'main.js'];

function collectHtml(dir, depth = 0) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (['node_modules', '.git', 'favicon_io', 'images', 'data', '.deploy'].includes(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory() && depth < 1) out.push(...collectHtml(p, depth + 1));
    else if (st.isFile() && name.endsWith('.html')) out.push(p);
  }
  return out;
}

function bumpFile(path) {
  let html = readFileSync(path, 'utf8');
  let changed = 0;
  for (const asset of ASSETS) {
    // Match optional relative prefix (../, ./) + asset + optional ?v=NNN
    const re = new RegExp(`((?:\\.\\.?/)?)${asset.replace('.', '\\.')}(\\?v=[0-9]+)?`, 'g');
    html = html.replace(re, (full, prefix) => {
      changed += 1;
      return `${prefix}${asset}?v=${VERSION}`;
    });
  }
  if (changed) writeFileSync(path, html);
  return changed;
}

const files = collectHtml(ROOT);
let total = 0;
for (const f of files) {
  const n = bumpFile(f);
  if (n) {
    total += 1;
    console.log(`  ${f.replace(ROOT + '/', '')}: ${n} refs → v=${VERSION}`);
  }
}
console.log(`\nDone: ${total} files updated to ?v=${VERSION}`);
console.log('Reminder: also keep tools/tour-page-template.mjs ASSET_VERSION in sync for future regeneration.');
