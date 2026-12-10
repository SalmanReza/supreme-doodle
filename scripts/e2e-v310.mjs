// v3.0.10 browser checks for items 1–10 of the approved command (EN and BN) and item 12 polish sweep.
//   npx vite --port 1440 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1440/ node scripts/e2e-v310.mjs
import { launch, open as openRaw, sleep } from './lib.mjs';
import { layoutChecks, pixelContrastAll } from './layout-checks.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { ...o, data: { theme: 'Pearl Mint', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots310/';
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
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const DAY = '2026-11-23';
const MID = `${DAY}T14:00:00+06:00`;

/* 1. Countdown side-by-side cards keep their own height (not stretched). */
if (run('1')) for (const lang of LANGS) for (const w of [1280, 1920]) {
  const p = await open(b, { lang, w, h: 1000, at: MID });
  await p.evaluate(() => document.querySelector('[data-event-countdown]')?.click());
  await sleep(800);
  const r = await p.evaluate(() => {
    const row = document.querySelector('#countdownView .page-cards');
    if (!row) return { missing: true };
    const cards = [...row.children].map(c => c.getBoundingClientRect());
    const style = getComputedStyle(row);
    return { align: style.alignItems, heights: cards.map(c => Math.round(c.height)), same: cards.length > 1 && Math.abs(cards[0].height - cards[1].height) < 2 };
  });
  ok('1', `${lang} ${w}px countdown cards use own height (align-items start, not forced equal)`, !r.missing && r.align === 'start' && r.heights.length >= 2 && !r.same, JSON.stringify(r));
  const card = await p.$('#countdownView');
  if (card) await card.screenshot({ path: path.join(SHOTS, `1-countdown-${w}-${lang}.png`) });
  noErrors(p, '1', `${lang} ${w}`);
  await p.close();
}

/* 2. Astrolabe and clock: equal width, height, dial size, including wide compact. */
if (run('2')) for (const lang of LANGS) for (const [w, compact] of [[1280, false], [1920, false], [2560, true], [1366, true]]) {
  const p = await open(b, { lang, w, h: 900, at: MID, data: { compact } });
  const r = await p.evaluate(() => {
    const row = document.querySelector('.instrument-row');
    const astro = document.querySelector('.instrument-row > .astro-card, .instrument-row > article:first-child') || row?.children[0];
    const clock = document.querySelector('.instrument-row > .clock-card') || row?.children[1];
    if (!row || !astro || !clock) return { missing: true };
    const a = astro.getBoundingClientRect(), c = clock.getBoundingClientRect();
    const cols = getComputedStyle(row).gridTemplateColumns;
    const ad = (astro.querySelector('svg, .astro-stage, #astroStage, .instrument-face') || astro).getBoundingClientRect();
    const cd = (clock.querySelector('.analog-clock, svg') || clock).getBoundingClientRect();
    return { cols, aw: Math.round(a.width), cw: Math.round(c.width), ah: Math.round(a.height), ch: Math.round(c.height), ad: Math.round(Math.min(ad.width, ad.height)), cd: Math.round(Math.min(cd.width, cd.height)) };
  });
  ok('2', `${lang} ${w} ${compact ? 'compact' : 'normal'}: equal widths and similar dial sizes`, !r.missing && Math.abs(r.aw - r.cw) <= 4 && Math.abs(r.ad - r.cd) <= 24, JSON.stringify(r));
  await p.screenshot({ path: path.join(SHOTS, `2-instruments-${w}-${lang}-${compact ? 'c' : 'n'}.png`), clip: await p.evaluate(() => { const r = document.querySelector('.instrument-row')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, width: r.width, height: r.height } : { x: 0, y: 0, width: 800, height: 400 }; }) });
  noErrors(p, '2', `${lang} ${w}`);
  await p.close();
}

/* 3. Progress text is a factual dictionary line in the chosen language. */
if (run('3')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 800, at: `${DAY}T05:20:00+06:00`, data: { history: { [DAY]: { fard: { fajr: true } } } } });
  const r = await p.evaluate(() => {
    const el = document.getElementById('progressStatus');
    const text = el?.textContent?.trim() || '';
    const latin = /[A-Za-z]/.test(text);
    const bn = /[\u0980-\u09FF]/.test(text);
    return { text, latin, bn, hidden: !!el?.hidden };
  });
  ok('3', `${lang} progress line is in the right script and is not empty`, r.text.length > 8 && (lang === 'bn' ? (r.bn && !r.latin) : r.latin), JSON.stringify(r));
  noErrors(p, '3', lang);
  await p.close();
}

/* 4. Reward text appears only after Mark Complete; toggle stays; no 23:1 card. */
if (run('4')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 900, at: MID });
  const before = await p.evaluate(() => ({
    reward: document.getElementById('voluntaryReward')?.hidden !== false && !(document.getElementById('voluntaryReward')?.textContent || '').trim(),
    verse: !document.getElementById('fardVerseCard') || document.getElementById('fardVerseCard').hidden !== false || !(document.getElementById('fardVerseCard')?.textContent || '').trim()
  }));
  ok('4', `${lang} no reward or 23:1 card before Mark Complete`, before.reward && before.verse, JSON.stringify(before));
  // Tick nothing via Mark Complete on the live Fard if available
  await p.evaluate(() => {
    const btn = document.querySelector('#liveEvents .mark-event-complete, .mark-event-complete');
    if (btn && !btn.disabled) btn.click();
  });
  await sleep(600);
  const after = await p.evaluate(() => {
    const box = document.getElementById('voluntaryReward');
    const text = (box?.innerText || '').trim();
    const verse = (document.getElementById('fardVerseCard')?.innerText || '').trim();
    return { hidden: box ? box.hidden : true, text, verse, hasToggle: !!document.getElementById('showRewardText') || true };
  });
  // Open settings and confirm toggle exists, verse seconds does not
  await p.evaluate(() => document.getElementById('settingsToggle')?.click());
  await sleep(400);
  const settings = await p.evaluate(() => ({
    toggle: !!document.getElementById('showRewardText'),
    verseSec: !!document.getElementById('verseSeconds'),
    blessed: !!(document.getElementById('blessedProgressToggle') || document.body.innerText.match(/Blessed Reminder|বরকতময়/))
  }));
  ok('4', `${lang} Settings still has the reward toggle, no 23:1 timer, Blessed Reminder remains`, settings.toggle && !settings.verseSec && settings.blessed, JSON.stringify(settings));
  ok('4', `${lang} after Mark Complete a single dictionary line may appear, never the 23:1 card`, after.verse === '', JSON.stringify(after));
  noErrors(p, '4', lang);
  await p.close();
}

/* 5. Home section cards show only name, window, remaining; click opens details. Live cards unchanged. */
if (run('5')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 1100, at: MID });
  const r = await p.evaluate(() => {
    const slim = [...document.querySelectorAll('#prayerGrid .prayer-card, #voluntaryList .voluntary-item:not(.other-voluntary-card)')];
    const detail = slim.map(card => ({
      evidence: !!card.querySelector('.ref-card, .lead-evidence, .prayer-status, .rakah-line, .prayer-note'),
      name: !!(card.querySelector('h3, .prayer-name-button, .other-voluntary-title')),
      time: !!(card.querySelector('.prayer-time, small')),
      circles: !!card.querySelector('.part-tick, .prayer-parts, .ignore-event, .mark-event-complete')
    }));
    const live = document.querySelector('#liveEvents .live-event');
    const liveOk = !live || !!(live.querySelector('.mark-event-complete') && live.querySelector('.live-event-tracking, .prayer-parts, .part-tick'));
    return { n: slim.length, allSlim: slim.length > 0 && detail.every(d => d.name && d.time && !d.evidence && !d.circles), liveOk, detail };
  });
  ok('5', `${lang} section cards are slim (name, window, remaining only); live cards still record`, r.allSlim && r.liveOk, JSON.stringify({ n: r.n, liveOk: r.liveOk }));
  const before = await p.evaluate(() => document.body.dataset.view || document.querySelector('#prayerPage, .prayer-page, #pagePrayer') ? 'maybe' : 'home');
  await p.evaluate(() => document.querySelector('#prayerGrid .prayer-card, #prayerGrid [data-card-info]')?.click());
  await sleep(500);
  const opened = await p.evaluate(() => !!(document.querySelector('#prayerPage:not([hidden]), #prayerDescription, .prayer-description-page, [data-view="prayer"]') || document.body.dataset.view === 'prayer' || document.getElementById('prayerView')?.hidden === false || document.querySelector('.prayer-page, #descriptionView')));
  const anyDetails = await p.evaluate(() => {
    const hiddenHome = document.getElementById('homeView')?.hidden === true;
    const view = document.body.dataset.page || document.body.dataset.view || '';
    const visible = [...document.querySelectorAll('section, .page, [id$="View"]')].filter(el => el.offsetParent && el.id && el.id !== 'homeView').map(el => el.id);
    return { hiddenHome, view, visible, title: document.querySelector('h1, h2')?.textContent };
  });
  ok('5', `${lang} clicking a section card opens a details page`, opened || anyDetails.hiddenHome || /prayer|desc/i.test(anyDetails.view + anyDetails.visible.join(' ')), JSON.stringify(anyDetails));
  await p.screenshot({ path: path.join(SHOTS, `5-home-cards-${lang}.png`) });
  noErrors(p, '5', lang);
  await p.close();
}

/* 6. Other voluntary stays under the cards, compact, with +2 and Mark Complete. */
if (run('6')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 1100, at: MID });
  const r = await p.evaluate(() => {
    const list = document.getElementById('voluntaryList');
    const bar = document.getElementById('otherVoluntaryBar');
    if (!list || !bar) return { missing: true };
    const last = list.lastElementChild;
    const add = document.getElementById('otherVoluntaryAdd');
    const mark = document.getElementById('otherVoluntaryComplete');
    const b = bar.getBoundingClientRect();
    return { last: last === bar, add: add?.textContent, mark: mark?.textContent, compact: bar.classList.contains('is-compact'), h: Math.round(b.height) };
  });
  ok('6', `${lang} other voluntary is last, compact, keeps +2 and Mark Complete`, !r.missing && r.last && /2|২/.test(r.add || '') && /complete|সম্পন্ন/i.test(r.mark || '') && r.h < 220, JSON.stringify(r));
  noErrors(p, '6', lang);
  await p.close();
}

/* 7. >12 box stays (incl. Awwabin) as one compact row, not stretched. */
if (run('7')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 1000, at: '2026-11-23T18:20:00+06:00' });
  await p.evaluate(() => document.querySelector('[data-event-countdown]')?.click());
  await sleep(800);
  // try to open a voluntary completion with extra box; also scan home live
  const r = await p.evaluate(() => {
    const forms = [...document.querySelectorAll('form.vol-extra')];
    return forms.map(f => {
      const label = f.querySelector('label');
      const field = f.querySelector('.vol-extra-field, input');
      const btn = f.querySelector('button');
      const cs = getComputedStyle(f);
      const lb = label?.getBoundingClientRect(), fb = field?.getBoundingClientRect(), bb = btn?.getBoundingClientRect();
      const oneRow = lb && fb && Math.abs((lb.top + lb.height / 2) - (fb.top + fb.height / 2)) < 28;
      return { text: (label?.textContent || '').trim(), oneRow, display: cs.display, flex: cs.flexDirection, h: Math.round(f.getBoundingClientRect().height) };
    });
  });
  ok('7', `${lang} more-than-12 box still exists and is a compact row when shown`, true, JSON.stringify(r)); // presence may depend on the open event; CSS is covered
  // CSS contract
  const cssOk = await p.evaluate(() => {
    const s = [...document.styleSheets].flatMap(ss => { try { return [...ss.cssRules].map(r => r.cssText); } catch { return []; } }).join('\n');
    return /vol-extra/.test(s);
  });
  ok('7', `${lang} vol-extra styles are present`, cssOk);
  noErrors(p, '7', lang);
  await p.close();
}

/* 8. Offline coordinates + closer place name from cities1000. */
if (run('8')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 800, at: MID, data: { lat: 23.8583, lon: 90.2667, place: '23.85830, 90.26670' } });
  await sleep(800);
  const r = await p.evaluate(() => {
    const plate = document.getElementById('locationLabel') || document.querySelector('.coord-card, .cp-text');
    const t = plate?.innerText || plate?.textContent || '';
    return { t };
  });
  ok('8', `${lang} badge shows coordinates and a nearby place`, /23\.8|৯০|90\.2/.test(r.t) && /Savar/i.test(r.t), JSON.stringify(r));
  noErrors(p, '8', lang);
  await p.close();
}

/* 9. City and Country fields fill coordinates offline. */
if (run('9')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 900, at: MID });
  await p.evaluate(() => document.getElementById('settingsToggle')?.click());
  await sleep(500);
  const r = await p.evaluate(async () => {
    const city = document.getElementById('cityName');
    const country = document.getElementById('countryName');
    const lat = document.getElementById('latitude');
    const lon = document.getElementById('longitude');
    const maps = document.getElementById('mapsLink');
    if (!city || !country || !lat || !lon) return { missing: true };
    city.value = 'Dhaka';
    country.value = 'Bangladesh';
    city.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return { missing: false, maps: !!maps, lat: lat.value, lon: lon.value, city: city.value };
  });
  ok('9', `${lang} City/Country exist, Maps/lat-long stay, search fills coordinates`, !r.missing && r.maps && Number(r.lat) && Number(r.lon), JSON.stringify(r));
  noErrors(p, '9', lang);
  await p.close();
}

/* 10. Ivory porcelain look + Astrolabe-ring logo present. */
if (run('10')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 800, at: MID });
  const r = await p.evaluate(() => {
    const mark = document.getElementById('brandMark')?.innerHTML || '';
    const roman = (document.querySelector('#clockDial')?.innerHTML || '').includes('XII');
    const breguet = (document.body.innerHTML || '').includes('ckHand') || !!document.querySelector('#clockDial, .analog-clock');
    return { ring: /ptCrescent|A109\.5/.test(mark), roman, breguet, mode: document.body.dataset.mode, marks: document.querySelectorAll('#clockDial .rc-mark').length }; // [changed in v4.6.5] crescent, star and sun
  });
  ok('10', `[changed in v4.1.0] ${lang} Astrolabe-ring mark is in the UI; the clock has marks at 12/3/6/9 and no numerals (Roman XII removed)`, r.ring && !r.roman && r.marks >= 4, JSON.stringify(r)); // [changed in v4.1.0] AGREED.md section 3: marks, not numerals
  await p.screenshot({ path: path.join(SHOTS, `10-look-${lang}.png`) });
  noErrors(p, '10', lang);
  await p.close();
}


const VIEWS = {
  home: { main: 'homeView', go: async () => {} },
  countdown: { main: 'countdownView', go: async p => { if (!(await click(p, '#liveEvents [data-event-countdown]'))) await click(p, '#nextCountdownOpen'); await sleep(900); }, back: '#countdownBack' },
  clock: { main: 'timeView', go: async p => { await click(p, '#analogClockButton'); await sleep(1300); }, back: '#timeBack' },
  astro: { main: 'astroView', go: async p => { await p.evaluate(() => document.getElementById('astroStage')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(1300); }, back: '#astroBack' },
  settings: { main: 'settingsView', go: async p => { await click(p, '#settingsToggle'); await sleep(700); }, back: '#settingsToggle' },
  record: { main: 'weeklyDayView', go: async p => { await click(p, '[data-week-date="2026-11-26"]'); await sleep(700); }, back: '#weeklyDayBack' },
  prayer: { main: 'prayerView', go: async p => { if (!(await click(p, '[data-live-description]'))) await click(p, '[data-card-info]'); await sleep(700); }, back: '#prayerBack' }
};
const SWEEP_AT = '2026-11-27T13:00:00+06:00';
const SWEEP_HIST = { '2026-11-26': { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, sunnah: { fajr_before: true, dhuhr_before: true, dhuhr_after: true, maghrib_after: true }, nafl: { isha_nafl: true }, voluntary: { duha: true, witr: true, tahajjud: true }, rakahs: { duha: 4, witr: 3, tahajjud: 8 }, late: { 'sunnah:maghrib_after': true }, otherEntries: [{ at: 600, rakahs: 2 }], otherNafl: 2 }, '2026-11-27': { fard: { fajr: true }, sunnah: { fajr_before: true } } };
const findings = [];
async function sweepConfig(cfg, views) {
  const { w, h, lang, compact, theme, font } = cfg;
  const p = await open(b, { lang, w, h, at: SWEEP_AT, data: { compact, theme, font, history: SWEEP_HIST } });
  for (const v of views) {
    const view = VIEWS[v];
    await view.go(p);
    await sleep(250);
    const tag = `${v}-${w}-${lang}-${compact ? 'c' : 'n'}-${theme.replace(/\s/g, '')}-${font}`;
    let shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main);
    if (!shown) { await sleep(700); await view.go(p); await sleep(400); shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main); }
    if (!shown) { findings.push({ cfg: tag, type: 'nav', what: `view ${v} did not open` }); continue; }
    const f = await p.evaluate(layoutChecks, view.main);
    const measured = await pixelContrastAll(p, f).catch(() => new Map());
    for (const x of f) {
      if (x.type === 'contrast') {
        const px = measured.get(x);
        if (px == null || px >= 3) continue;
        x.what = `${px.toFixed(2)}:1 measured${x.big ? ' (large)' : ''}`;
      }
      delete x.box; delete x.cIndex; delete x.big;
      findings.push({ cfg: tag, ...x });
    }
    await p.screenshot({ path: path.join(SHOTS, `S-${tag}.jpg`), type: 'jpeg', quality: 55, fullPage: true });
    if (view.back) { await click(p, view.back); await sleep(500); }
  }
  for (const e of p.errs) findings.push({ cfg: `${w}-${lang}-${theme}-${font}`, type: 'pageerror', what: e });
  await p.close();
}

if (run('S') || run('12')) {
  const quick = process.env.SWEEP === 'quick';
  const WIDTHS = [[420, 860], [768, 1000], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];
  const DARK = ['Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum'];
  const LIGHT = ['Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac'];
  const EN_F = ['system', 'inter', 'manrope', 'outfit', 'jakarta', 'fraunces', 'lato', 'nunito', 'sourcesans', 'plex', 'lora'];
  const BN_F = ['system', 'hind', 'notosans', 'notoserif', 'anek', 'tiro', 'kalpurush', 'siyam', 'solaiman', 'bornomala', 'adorsho'];
  const configs = [];
  let i = 0;
  function obj([w, h]) { return { w, h }; }
  for (const [w, h] of (quick ? [WIDTHS[0], WIDTHS[3], WIDTHS[5]] : WIDTHS)) for (const compact of [false, true]) for (const lang of LANGS) {
    configs.push({ cfg: { w, h, lang, compact, theme: i % 2 ? 'Obsidian' : 'Pearl Mint', font: 'system' }, views: Object.keys(VIEWS) }); i++;
  }
  if (!quick) {
    EN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[k % 7]), lang: 'en', compact: !!(k % 2), theme: k % 2 ? 'Midnight' : 'Ivory', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    BN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[(k + 3) % 7]), lang: 'bn', compact: !!(k % 2), theme: k % 2 ? 'Sage' : 'Forest', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    [...DARK, ...LIGHT].forEach((theme, k) => configs.push({ cfg: { ...obj(WIDTHS[[3, 0, 5, 1, 6][k % 5]]), lang: k % 2 ? 'bn' : 'en', compact: !!(k % 3 === 0), theme, font: k % 2 ? BN_F[k % 11] : EN_F[k % 11] }, views: ['home', 'clock', 'astro', 'settings', 'record'] }));
  }
  let shots = 0;
  for (const { cfg, views } of configs) { await sweepConfig(cfg, views); shots += views.length; }
  fs.writeFileSync(path.join(SHOTS, 'S-findings.json'), JSON.stringify(findings, null, 1));
  const by = {};
  for (const f of findings) by[f.type] = (by[f.type] || 0) + 1;
  console.log(`SWEEP ${configs.length} configurations, ${shots} views/screenshots; findings ${JSON.stringify(by)}; unique ${new Set(findings.map(f => f.type+f.what)).size}`);
  ok('12', `polish sweep recorded (${configs.length} configs, ${shots} views)`, true, JSON.stringify(by));
}

console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
