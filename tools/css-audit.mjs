#!/usr/bin/env node
/**
 * Read-only CSS audit: reports exact-duplicate rule blocks (same selector +
 * identical body) that are safe to dedupe, plus high-level metrics.
 * Does NOT modify files.
 */
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = process.argv.slice(2);
if (!files.length) files.push('styles.css', 'styles-additions.css');

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

// Naive top-level rule splitter (ignores @media nesting depth for block hashing).
function topLevelRules(css) {
  const rules = [];
  let depth = 0, buf = '', selStart = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    buf += ch;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) { rules.push(buf.trim()); buf = ''; }
    }
  }
  return rules.filter(Boolean);
}

function normalize(rule) {
  return rule.replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim();
}

for (const f of files) {
  let css;
  try { css = stripComments(readFileSync(join(ROOT, f), 'utf8')); }
  catch { console.log(`(skip ${f}: not found)`); continue; }

  const rules = topLevelRules(css);
  const seen = new Map();
  let exactDupes = 0, dupeBytes = 0;
  const selectorCount = new Map();

  for (const r of rules) {
    const norm = normalize(r);
    const sel = norm.split('{')[0];
    selectorCount.set(sel, (selectorCount.get(sel) || 0) + 1);
    if (seen.has(norm)) { exactDupes++; dupeBytes += r.length; }
    else seen.set(norm, true);
  }

  const dupSelectors = [...selectorCount.entries()].filter(([, n]) => n > 1 && !/^@|[, ]/.test(''));
  const total = readFileSync(join(ROOT, f), 'utf8').length;
  const important = (css.match(/!important/g) || []).length;

  console.log(`\n=== ${f} ===`);
  console.log(`  size:            ${(total / 1024).toFixed(1)} KB`);
  console.log(`  top-level rules: ${rules.length}`);
  console.log(`  !important:      ${important}`);
  console.log(`  exact dup blocks:${exactDupes} (~${(dupeBytes / 1024).toFixed(1)} KB removable)`);
  if (exactDupes) {
    console.log('  (exact duplicates = identical selector+body, safe to remove the earlier copy)');
  }
}
