// v4.0.0 browser checks (EN and BN): dictionary progress/reward lines from live state, lazy gazetteer boot, version.
//   npx vite --port 1440 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1440/ node scripts/e2e-v400.mjs
//   Boot order and bundle checks also run against a built dist when DIST_URL (vite preview / static server) is set.
import { launch, open as openRaw, sleep, URL0 } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { measureAstro } from './astro-contrast.mjs';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { ...o, data: { theme: 'Pearl Mint', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots400/';
fs.mkdirSync(SHOTS, { recursive: true });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = id => !ONLY.length || ONLY.includes(id);
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => {
  (cond ? pass++ : fail++);
  console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 500) : ''}`);
};
const noErrors = (p, id, tag) => ok(id, `${tag}: no page errors`, p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
const LANGS = ['en', 'bn'];
const DAY = '2026-11-23'; // a Monday, not Ramadan, not Eid
const NAME = { en: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, bn: { fajr: 'ফজর', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা' } };
const status = p => p.evaluate(() => (document.getElementById('progressStatus')?.textContent || '').trim());
const reward = p => p.evaluate(() => { const box = document.getElementById('voluntaryReward'); return { hidden: !box || box.hidden, text: (box?.innerText || '').trim() }; });
const scriptOk = (lang, t) => (lang === 'bn' ? /[\u0980-\u09FF]/.test(t) && !/[A-Za-z0-9]/.test(t) : /[A-Za-z]/.test(t));
const CAL = /\bEid\b|ঈদ|Tarawih|Ramadan|তারাবি|রমজান|Jumu|Friday|জুমা|শুক্রবার/;

/* A. version label */
if (run('A')) for (const lang of LANGS) {
  const p = await open(b, { lang, at: `${DAY}T10:00:00+06:00` });
  const label = await p.evaluate(() => document.getElementById('appVersionLabel')?.textContent.trim());
  ok('A', `${lang} version label`, label === (lang === 'bn' ? 'v৪.১.০' : 'v4.1.0'), label); // [changed in v4.1.0]
  noErrors(p, 'A', lang);
  await p.close();
}

/* B. progress text follows live state: done, next prayer, open window; Bangla is fully Bangla */
if (run('B')) for (const lang of LANGS) {
  const cases = [
    { at: '05:20', hist: { fajr: true }, must: 'fajr', what: 'right after Fajr is marked' },
    { at: '12:30', hist: { fajr: true }, must: 'dhuhr', what: 'Dhuhr window open' },
    { at: '21:30', hist: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, must: null, what: 'all five done' }
  ];
  for (const c of cases) {
    const p = await open(b, { lang, w: 1280, h: 800, at: `${DAY}T${c.at}:00+06:00`, data: { history: { [DAY]: { fard: c.hist } } } });
    const t = await status(p);
    const named = c.must ? t.includes(NAME[lang][c.must]) : true;
    ok('B', `${lang} ${c.what}: a dictionary line in the right script${c.must ? ` naming ${c.must}` : ''}`, t.length > 8 && scriptOk(lang, t) && named && !CAL.test(t) && /[.।!?]$/.test(t) && !/ {2}|[{}[\]|]/.test(t), t);
    // the same state gives the same line after a reload (locked per situation)
    await p.reload({ waitUntil: 'networkidle0' }); await sleep(900);
    const t2 = await status(p);
    ok('B', `${lang} ${c.what}: same line after reload`, t2 === t, `${t} || ${t2}`);
    noErrors(p, 'B', `${lang} ${c.at}`);
    await p.close();
  }
  // past day: shows the real date only there
  const p = await open(b, { lang, w: 1280, h: 800, at: `${DAY}T10:00:00+06:00` });
  ok('B', `${lang} today's line carries no date tag`, !/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b|নভেম্বর|ডিসেম্বর/.test(await status(p)), await status(p));
  await p.close();
}

/* C. reward only after Mark Complete, naming exactly the marked prayer; same row after a language switch */
if (run('C')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 900, at: `${DAY}T14:00:00+06:00`, data: { showRewardText: true, history: { [DAY]: { fard: { fajr: true } } } } });
  const before = await reward(p);
  ok('C', `${lang} no reward before Mark Complete`, before.hidden || !before.text, JSON.stringify(before));
  const clicked = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('#liveEvents .mark-event-complete, .mark-event-complete')].filter(x => !x.disabled);
    const btn = btns.find(x => /dhuhr/i.test(x.closest('[data-event-key]')?.dataset.eventKey || x.dataset.key || x.dataset.eventKey || '')) || btns[0];
    if (!btn) return null;
    const key = btn.closest('[data-event-key]')?.dataset.eventKey || btn.dataset.key || btn.dataset.eventKey || '';
    btn.click();
    return key || 'unknown';
  });
  await sleep(700);
  const after = await reward(p);
  ok('C', `${lang} Mark Complete (${clicked}) shows one reward line naming Dhuhr`, !!clicked && !after.hidden && after.text.includes(NAME[lang].dhuhr) && scriptOk(lang, after.text) && !CAL.test(after.text), JSON.stringify(after));
  const others = Object.entries(NAME[lang]).filter(([k]) => k !== 'dhuhr').map(([, n]) => n);
  ok('C', `${lang} the reward names no other prayer`, !others.some(n => after.text.includes(n)), after.text);
  ok('C', `${lang} no dhikr / 23:1 / voluntary quote`, !/23:1|২৩:১|SubhanAllah|সুবহানাল্লাহ/.test(after.text), after.text); // [changed in v4.1.0] the approved reward grammar names a Qur’an virtue ("as the Qur’an says"), so the word Qur’an/কুরআন may appear; the dhikr and the 23:1 card still may not
  await p.screenshot({ path: path.join(SHOTS, `C-reward-${lang}.png`) });
  // switch language: the same row, now in the other language, still naming Dhuhr
  const other = lang === 'en' ? 'bn' : 'en';
  await p.evaluate(l => { const s = document.getElementById('language') || document.getElementById('languageSelect'); if (s) { s.value = l; s.dispatchEvent(new Event('change', { bubbles: true })); } }, other);
  await sleep(600);
  const switched = await reward(p);
  if (!switched.hidden && switched.text) ok('C', `${lang}→${other} the reward follows the language and still names Dhuhr`, switched.text.includes(NAME[other].dhuhr) && scriptOk(other, switched.text), switched.text);
  noErrors(p, 'C', lang);
  await p.close();
  // with the Settings toggle off, nothing appears
  const q = await open(b, { lang, w: 1280, h: 900, at: `${DAY}T14:00:00+06:00`, data: { showRewardText: false } });
  ok('C', `${lang} Settings still has the reward toggle and the Blessed Reminder`, await q.evaluate(() => !!document.getElementById('showRewardText') && /Blessed|বরকত|ব্লেসড/i.test(document.body.innerHTML)));
  await q.evaluate(() => { const btn = [...document.querySelectorAll('.mark-event-complete')].find(x => !x.disabled); if (btn) btn.click(); });
  await sleep(700);
  const off = await reward(q);
  ok('C', `${lang} reward toggle off: no reward after Mark Complete`, off.hidden || !off.text, JSON.stringify(off));
  await q.close();
}

/* D. boot: the clock is filled before the place list (gazetteer chunk) is requested; town line still appears */
if (run('D')) for (const lang of LANGS) {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 800 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  let townsAt = null; let clockAtTowns = null;
  p.on('request', async r => { if (/towns[.-]tsv|cities1000-part\d\/towns/.test(r.url()) && townsAt === null) { townsAt = Date.now(); clockAtTowns = await p.evaluate(() => document.getElementById('liveClock')?.textContent || '').catch(() => '?'); } });
  await p.evaluateOnNewDocument(l => localStorage.setItem('prayer-times-data', JSON.stringify({ lat: 23.8583, lon: 90.2667, place: '23.85830, 90.26670', language: l })), lang);
  const t0 = Date.now();
  await p.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => { const c = document.getElementById('liveClock')?.textContent || ''; return c && c !== '00:00:00'; }, { timeout: 30000 });
  const filled = Date.now() - t0;
  await p.waitForFunction(() => !!document.querySelector('.cp-town'), { timeout: 30000 }).catch(() => {});
  const town = await p.evaluate(() => document.querySelector('.cp-town')?.textContent || '');
  ok('D', `${lang} the clock leaves 00:00:00 before the gazetteer chunk is requested`, townsAt !== null && townsAt - t0 >= filled - 5 && clockAtTowns !== '00:00:00' && clockAtTowns !== '', `filled ${filled} ms, towns requested ${townsAt === null ? 'never' : townsAt - t0} ms, clock then "${clockAtTowns}"`);
  ok('D', `${lang} the town line still appears from the lazy list (Savar)`, /Savar/.test(town), town);
  ok('D', `${lang} boot has no page errors`, errs.length === 0, errs.join(' | '));
  await p.close();
}

/* E. City/Country search awaits the same lazy list */
if (run('E')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 900, at: `${DAY}T10:00:00+06:00` });
  await p.evaluate(() => document.getElementById('settingsToggle')?.click());
  await sleep(400);
  await p.evaluate(() => { const c = document.getElementById('cityName'); const k = document.getElementById('countryName'); if (k) k.value = 'Bangladesh'; if (c) { c.value = 'Savar'; c.dispatchEvent(new Event('change', { bubbles: true })); } });
  await sleep(1500);
  const r = await p.evaluate(() => ({ lat: document.getElementById('latitude')?.value, lon: document.getElementById('longitude')?.value, hits: document.querySelectorAll('[data-place-hit]').length, note: document.getElementById('placeSearchNote')?.textContent || '' }));
  ok('E', `${lang} City/Country search finds Savar from the lazy list`, (Number(r.lat) > 23.8 && Number(r.lat) < 23.9) || r.hits > 0, JSON.stringify(r));
  noErrors(p, 'E', lang);
  await p.close();
}

/* F. built bundle: main index JS about 0.65 MB, holds no TSV; the two place-list parts are their own chunks */
if (run('F')) {
  const dir = new URL('../dist/assets/', import.meta.url);
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir);
    const main = files.filter(f => /^index-.*\.js$/.test(f));
    const size = main.length ? fs.statSync(new URL(main[0], dir)).size : 0;
    const body = main.length ? fs.readFileSync(new URL(main[0], dir), 'utf8') : '';
    ok('F', `main index JS (${(size / 1e6).toFixed(3)} MB) under 0.80 MB`, main.length === 1 && size < 800000, main.join()); // [changed in v4.1.0] was "about 0.65 MB, under 0.75 MB"; v4.1.0 adds the reward grammar and virtues, the ring clock, weather, planets and the Sky display (boot timing still checked in D)
    ok('F', 'main index JS contains no place-list TSV', !/Savar\t|\tSavar|\\tSavar|Savar\\t/.test(body) && body.length > 0);
    ok('F', 'two separate place-list chunks exist, each under 25 MB', files.filter(f => /^towns\.tsv-.*\.js$/.test(f)).length === 2 && files.filter(f => /^towns\.tsv-/.test(f)).every(f => fs.statSync(new URL(f, dir)).size < 25e6));
  } else ok('F', 'dist built (run npm run web:build first)', false);
}

/* G. item 4: astrolabe readable in every light theme (measured), dark themes untouched, clock dial and settings button checked
   [changed in v4.1.0] the brass astrolabe and the numeral clock dial were replaced (AGREED.md sections 2–3: new Sky display and
   ring clock, fully themed in every theme, text >=4.5:1 and marks >=3:1). The check now measures the new instrument in all 20
   themes: every visible word against every sky/face/band colour it can sit on, every scale mark against the ring faces, the clock
   centre text against the clock face, and the settings icon. Dark themes are themed too now, so "keeps its v3.0.10 colours" is gone. */
if (run('G')) {
  const THEMES = ['Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac', 'Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum'];
  for (const theme of THEMES) {
    const p = await open(b, { lang: 'en', w: 1440, h: 900, at: `${DAY}T14:00:00+06:00`, data: { theme } });
    await sleep(600);
    const measure = () => p.evaluate(() => {
      const rgb = v => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = v; const h = c.fillStyle; if (h.startsWith('#')) return [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)); return h.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); };
      const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const root = getComputedStyle(document.body);
      const v = n => root.getPropertyValue(n).trim() || getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      const bgs = ['--si-face', '--si-band', '--si-sky-night-zen', '--si-sky-night-hor', '--si-sky-day-zen', '--si-sky-day-hor', '--si-ground'].map(v).filter(Boolean).map(rgb);
      const rings = ['--si-face', '--si-band'].map(v).filter(Boolean).map(rgb);
      const svg = document.getElementById('skySvg');
      const vis = e => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && e.getClientRects().length; };
      const words = [...svg.querySelectorAll('text')].filter(vis).filter(t => t.textContent.trim() && !t.closest('#avPlanets, #avStarLabels'));
      const wordMin = Math.min(...words.map(t => Math.min(...(t.closest('.si-readout, .si-band-text, [class*="si-ring"], .si-hours, .si-compass, .si-ecliptic') ? rings : bgs).map(b => cr(rgb(getComputedStyle(t).fill), b)))));
      const marks = [...svg.querySelectorAll('[class*="si-tick"], [class*="si-hour-tick"], [class*="si-ctick"], [class*="si-etick"]')].filter(vis);
      const markMin = Math.min(...marks.map(e => Math.min(...rings.map(b => cr(rgb(getComputedStyle(e).stroke), b)))));
      const face = v('--rc-face') || v('--rc-dial');
      const centre = [...document.querySelectorAll('#clockCentre text')].filter(vis);
      const clockMin = face ? Math.min(...centre.map(t => cr(rgb(getComputedStyle(t).fill), rgb(face)))) : null;
      const gear = rgb(getComputedStyle(document.getElementById('settingsToggle')).color);
      const top = rgb(getComputedStyle(document.querySelector('.topbar')).backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.body).backgroundColor : getComputedStyle(document.querySelector('.topbar')).backgroundColor);
      return { words: words.length, wordMin, marks: marks.length, markMin, centre: centre.length, clockMin, gearRatio: cr(gear, top), bgs: bgs.length };
    });
    const home = await measure();
    await p.evaluate(() => document.getElementById('astroStage').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(1400);
    const page = await measure(); // the large page shows every label
    const m = { ...home, words: `${home.words}/${page.words}`, marks: `${home.marks}/${page.marks}`, wordMin: Math.min(home.wordMin, page.wordMin), markMin: Math.min(home.markMin, page.markMin), more: page.words > home.words };
    ok('G', `[changed in v4.1.0] ${theme}: astrolabe words ≥4.5:1 (${m.words}, min ${m.wordMin.toFixed(2)}) and marks ≥3:1 (${m.marks}, min ${m.markMin.toFixed(2)})`, m.bgs === 7 && home.words >= 10 && m.more && m.wordMin >= 4.5 && home.marks >= 8 && m.markMin >= 3, JSON.stringify(m));
    ok('G', `[changed in v4.1.0] ${theme}: clock centre text ≥4.5:1 (min ${home.clockMin?.toFixed(2)}) and settings icon ≥3:1 (${home.gearRatio.toFixed(2)})`, home.centre >= 3 && home.clockMin >= 4.5 && home.gearRatio >= 3, JSON.stringify(m));
    noErrors(p, 'G', theme);
    await p.close();
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
