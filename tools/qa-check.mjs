#!/usr/bin/env node
/**
 * QA smoke test for tur-vkazan local site.
 * Run: node tools/qa-check.mjs [baseUrl]
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const BASE = process.argv[2] || 'http://127.0.0.1:8000';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const errors = [];
const warnings = [];

function fail(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

async function fetchOk(url, opts) {
  try {
    const r = await fetch(url, opts);
    return { ok: r.ok, status: r.status, r };
  } catch (e) {
    return { ok: false, status: 0, error: e.message };
  }
}

function collectHtmlPages(dir, base = '') {
  const pages = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    if (statSync(p).isDirectory()) {
      if (['node_modules', '.git', 'admin', 'data', 'tools', '.deploy'].includes(name)) continue;
      pages.push(...collectHtmlPages(p, rel.replace(/\/index\.html$/, '')));
    } else if (name === 'index.html') {
      pages.push(base || '/');
    }
  }
  return pages;
}

function pageUrl(path) {
  if (path === '/') return `${BASE}/`;
  return `${BASE}/${path}/`;
}

async function testPages() {
  const pages = collectHtmlPages(ROOT);
  pages.push('/'); // ensure root
  const unique = [...new Set(pages.map(p => p === '' ? '/' : p))];
  for (const p of unique) {
    const url = pageUrl(p === '/' ? '' : p);
    const { ok, status } = await fetchOk(url);
    if (!ok) fail(`Page ${url} → HTTP ${status}`);
  }
  console.log(`✓ Pages: ${unique.length} checked`);
}

async function testAssets() {
  const assets = ['main.js', 'styles.css', 'styles-additions.css', 'js/site-config.js', 'js/analytics.js', 'data/tours.json'];
  for (const a of assets) {
    const { ok, status } = await fetchOk(`${BASE}/${a}`);
    if (!ok) fail(`Asset /${a} → HTTP ${status}`);
  }
  console.log(`✓ Assets: ${assets.length} checked`);
}

async function testApi() {
  const dates = await fetchOk(`${BASE}/api/available-dates?year=2026&month=6`);
  if (!dates.ok) fail(`API available-dates → HTTP ${dates.status}`);
  else {
    const j = await dates.r.json();
    if (!j.ok) fail('API available-dates ok=false');
  }

  const canBook = await fetchOk(`${BASE}/api/can-book?date=2099-01-15&tour=Обзорная%20Казань`);
  if (!canBook.ok) fail(`API can-book → HTTP ${canBook.status}`);

  // Validation errors
  const bad = await fetchOk(`${BASE}/api/booking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '', date: '', consent: false }),
  });
  if (bad.status !== 400) warn(`API booking empty → expected 400, got ${bad.status}`);

  console.log('✓ API endpoints respond');
}

async function findAvailableDate(tour) {
  const now = new Date();
  for (let m = 0; m < 4; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() + m, 1);
    const r = await fetchOk(`${BASE}/api/available-dates?year=${d.getFullYear()}&month=${d.getMonth() + 1}&tour=${encodeURIComponent(tour)}`);
    if (!r.ok) continue;
    const j = await r.r.json();
    const booked = j.schedule || j.booked || {};
    for (const [dateStr, info] of Object.entries(booked)) {
      const cell = new Date(dateStr);
      if (cell < new Date(now.toDateString())) continue;
      if (info.blocked || info.full) continue;
      const cb = await fetchOk(`${BASE}/api/can-book?date=${dateStr}&tour=${encodeURIComponent(tour)}`);
      if (cb.ok) {
        const cj = await cb.r.json();
        if (cj.ok && cj.can_book !== false) return dateStr;
      }
    }
    // Also try dates not in booked map (open slots)
    const year = d.getFullYear();
    const month = d.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const cell = new Date(ds);
      if (cell < new Date(now.toDateString())) continue;
      if (booked[ds]) continue;
      const cb = await fetchOk(`${BASE}/api/can-book?date=${ds}&tour=${encodeURIComponent(tour)}`);
      if (cb.ok) {
        const cj = await cb.r.json();
        if (cj.ok && cj.can_book !== false) return ds;
      }
    }
  }
  return null;
}

async function testBookingSubmit() {
  const date = await findAvailableDate('Обзорная Казань');
  if (!date) {
    warn('No available date found for test booking — skipping submit test');
    return;
  }
  const payload = {
    name: 'QA Test ' + Date.now(),
    phone: '+7 (965) 000-00-01',
    date,
    tour: 'Обзорная Казань',
    guests: 2,
    consent: true,
    telegram: '@qatest',
  };
  const r = await fetchOk(`${BASE}/api/booking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) {
    const body = r.r ? await r.r.text() : r.error;
    fail(`Booking submit failed: HTTP ${r.status} — ${body}`);
    return;
  }
  const j = await r.r.json();
  if (!j.ok) fail(`Booking submit ok=false: ${j.error}`);
  else console.log(`✓ Test booking created for ${date}`);
}

function testHtmlIntegrity() {
  const index = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const checks = [
    ['bookingForm', 'id="bookingForm"'],
    ['bookingSheet', 'id="bookingSheet"'],
    ['main.js', 'main.js'],
    ['styles-additions.css', 'styles-additions.css'],
    ['bookingConsent', 'bookingConsent'],
  ];
  for (const [label, needle] of checks) {
    if (!index.includes(needle)) fail(`index.html missing ${label}`);
  }
  if (index.includes('href="/blog"') && index.includes('nav')) {
    warn('Blog link may still appear in navigation on homepage');
  }
  console.log('✓ HTML integrity checks');
}

async function main() {
  console.log(`QA check → ${BASE}\n`);
  testHtmlIntegrity();
  await testPages();
  await testAssets();
  await testApi();
  await testBookingSubmit();

  if (warnings.length) {
    console.log('\nWarnings:');
    warnings.forEach(w => console.log('  ⚠', w));
  }
  if (errors.length) {
    console.log('\nErrors:');
    errors.forEach(e => console.log('  ✗', e));
    process.exit(1);
  }
  console.log('\nAll checks passed.');
}

main().catch(e => { console.error(e); process.exit(1); });
