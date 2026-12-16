import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = process.env.OUT_DIR || '/Users/sionspaeth/Desktop/physik-lab-screenshots';

const MAIN_VIEWS = [
  { name: '01_startseite', nav: 'home' },
  { name: '02_themen', nav: 'topics' },
  { name: '03_formeln', nav: 'formula' },
  { name: '04_lernzettel', nav: 'notes' },
  { name: '05_mindmap', nav: 'mindmap' },
  { name: '06_klausur', nav: 'abi' },
];

const LABS = [
  'em-braun',
  'em-fadenstrahl',
  'em-millikan',
  'ef-throw',
  'aero-airfoil',
  'cap-highspeed-train',
  'aero-turbofan',
  'wave-ripple',
  'fluid-archimedes',
  'q-bragg',
  'nuc-fusion',
  'cap-reentry',
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(BASE_URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);

for (const v of MAIN_VIEWS) {
  await page.click(`[data-nav="${v.nav}"]`);
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT_DIR, `${v.name}.png`), fullPage: false });
  console.log(`Captured ${v.name}.png`);
}

for (let i = 0; i < LABS.length; i++) {
  const id = LABS[i];
  const num = String(i + 7).padStart(2, '0');
  await page.goto(`${BASE_URL}/#exp=${id}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, `${num}_${id}.png`), fullPage: false });
  console.log(`Captured ${num}_${id}.png`);
}

await browser.close();
console.log(`Done! Saved ${MAIN_VIEWS.length + LABS.length} screenshots to ${OUT_DIR}`);
