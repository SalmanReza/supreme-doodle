// v4.1.0 layout and border sweep (AGREED.md section 8): every screen in English and Bangla, every font, every theme and
// several window sizes, with the v3.0.8 automatic checks (overflow, clip, midword, outside, contrast) plus the v4.1.0
// border check (no text within 3px of, or across, a card border). Weather answers from a saved Open-Meteo response,
// and some configurations run offline with no saved forecast.
//   PRAYER_E2E_URL=http://127.0.0.1:1490/ node scripts/e2e-v410-sweep.mjs     (SWEEP=quick for a smaller run)
import { launch, open, sleep } from './lib.mjs';
import { layoutChecks, pixelContrastAll, borderTouch } from './layout-checks.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots410/';
fs.mkdirSync(SHOTS, { recursive: true });
const FIXTURE = fs.readFileSync(new URL('../tests/fixtures/open-meteo-dhaka-2026-12-06.json', import.meta.url), 'utf8');
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => { (cond ? pass++ : fail++); console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info && !cond ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 900) : ''}`); };
const LANGS = ['en', 'bn'];
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const VIEWS = {
  home: { main: 'homeView', go: async () => {} },
  countdown: { main: 'countdownView', go: async p => { if (!(await click(p, '#liveEvents [data-event-countdown]'))) await click(p, '#nextCountdownOpen'); await sleep(900); }, back: '#countdownBack' },
  clock: { main: 'timeView', go: async p => { await click(p, '#analogClockButton'); await sleep(1400); }, back: '#timeBack' },
  astro: { main: 'astroView', go: async p => { await p.evaluate(() => document.getElementById('astroStage').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(1400); }, back: '#astroBack' },
  settings: { main: 'settingsView', go: async p => { await click(p, '#settingsToggle'); await sleep(700); }, back: '#settingsToggle' },
  record: { main: 'weeklyDayView', go: async p => { await click(p, '[data-week-date="2026-12-05"]'); await sleep(700); }, back: '#weeklyDayBack' },
  prayer: { main: 'prayerView', go: async p => { if (!(await click(p, '[data-live-description]'))) await click(p, '[data-card-info]'); await sleep(700); }, back: '#prayerBack' }
};
const TIMES = ['2026-12-06T13:00:00+06:00', '2026-12-06T19:30:00+06:00', '2026-12-06T05:20:00+06:00']; // Dhuhr, Isha (preferred window), Fajr
const HIST = { '2026-12-05': { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, sunnah: { fajr_before: true, dhuhr_before: true, dhuhr_after: true, maghrib_after: true }, nafl: { isha_nafl: true }, voluntary: { duha: true, witr: true, tahajjud: true }, rakahs: { duha: 4, witr: 3, tahajjud: 8 }, late: { 'sunnah:maghrib_after': true }, otherEntries: [{ at: 600, rakahs: 2 }], otherNafl: 2 }, '2026-12-06': { fard: { fajr: true }, sunnah: { fajr_before: true } } };
const findings = [];
async function sweepConfig(cfg, views) {
  const { w, h, lang, compact, theme, font, at, offline } = cfg;
  const setup = async p => { await p.setRequestInterception(true); p.on('request', r => { if (r.url().startsWith('https://api.open-meteo.com/')) { if (offline) r.abort('internetdisconnected'); else r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }); } else r.continue(); }); };
  const p = await open(b, { lang, w, h, at, data: { compact, theme, font, history: HIST }, setup });
  await sleep(1200);
  for (const v of views) {
    const view = VIEWS[v];
    await view.go(p);
    await sleep(300);
    const tag = `${v}-${w}-${lang}-${compact ? 'c' : 'n'}-${theme.replace(/\s/g, '')}-${font}-${at.slice(11, 16).replace(':', '')}${offline ? '-off' : ''}`;
    let shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main);
    if (!shown) { await sleep(700); await view.go(p); await sleep(400); shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main); }
    if (!shown) { findings.push({ cfg: tag, type: 'nav', what: `view ${v} did not open` }); continue; }
    const f = [...await p.evaluate(layoutChecks, view.main), ...await p.evaluate(borderTouch, view.main)];
    const measured = await pixelContrastAll(p, f).catch(e => { console.log('pixelContrast error', e.message); return new Map(); });
    for (const x of f) {
      if (x.type === 'contrast') { const px = measured.get(x); if (px == null || px >= 3) continue; x.what = `${px.toFixed(2)}:1 measured${x.big ? ' (large)' : ''}`; }
      delete x.box; delete x.cIndex; delete x.big;
      findings.push({ cfg: tag, ...x });
    }
    await p.screenshot({ path: path.join(SHOTS, `S-${tag}.jpg`), type: 'jpeg', quality: 55, fullPage: true });
    if (view.back) { await click(p, view.back); await sleep(500); }
  }
  for (const e of p.errs) if (!/open-meteo|ERR_INTERNET_DISCONNECTED|Failed to fetch|Failed to load resource/.test(e)) findings.push({ cfg: `${w}-${lang}-${theme}-${font}`, type: 'pageerror', what: e });
  await p.close();
}
const quick = process.env.SWEEP === 'quick';
const WIDTHS = [[420, 860], [640, 800], [800, 800], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];
const DARK = ['Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum'];
const LIGHT = ['Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac'];
const EN_F = ['system', 'inter', 'manrope', 'outfit', 'jakarta', 'fraunces', 'lato', 'nunito', 'sourcesans', 'plex', 'lora'];
const BN_F = ['system', 'hind', 'notosans', 'notoserif', 'anek', 'tiro', 'kalpurush', 'siyam', 'solaiman', 'bornomala', 'adorsho'];
const configs = [];
const ONLYW = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : null;
// A: every view × every width × compact on/off × EN/BN × three times of day (dark and light alternate)
let i = 0;
for (const [w, h] of (quick ? [WIDTHS[0], WIDTHS[2], WIDTHS[4]] : WIDTHS)) for (const compact of [false, true]) for (const lang of LANGS) {
  if (ONLYW && !ONLYW.includes(w)) continue;
  configs.push({ cfg: { w, h, lang, compact, theme: i % 2 ? 'Obsidian' : 'Pearl Mint', font: 'system', at: TIMES[i % 3] }, views: Object.keys(VIEWS) }); i++;
}
if (!quick && !ONLYW) {
  // B: every font, in its own language and the other one, on the busiest views at rotating widths
  EN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[k % 8]), lang: 'en', compact: !!(k % 2), theme: k % 2 ? 'Midnight' : 'Ivory', font, at: TIMES[k % 3] }, views: ['home', 'countdown', 'clock', 'astro', 'record', 'settings'] }));
  BN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[(k + 3) % 8]), lang: 'bn', compact: !!(k % 2), theme: k % 2 ? 'Sage' : 'Forest', font, at: TIMES[(k + 1) % 3] }, views: ['home', 'countdown', 'clock', 'astro', 'record', 'settings'] }));
  [['en', 'kalpurush'], ['bn', 'lora'], ['bn', 'inter']].forEach(([lang, font], k) => configs.push({ cfg: { ...obj(WIDTHS[k * 2]), lang, compact: false, theme: 'Graphite', font, at: TIMES[k % 3] }, views: ['home', 'clock', 'countdown'] }));
  // C: every theme, home + clock + astro + countdown + settings + record
  [...DARK, ...LIGHT].forEach((theme, k) => configs.push({ cfg: { ...obj(WIDTHS[[4, 0, 6, 2, 7, 1, 3, 5][k % 8]]), lang: k % 2 ? 'bn' : 'en', compact: !!(k % 3 === 0), theme, font: k % 2 ? BN_F[k % 11] : EN_F[k % 11], at: TIMES[k % 3] }, views: ['home', 'clock', 'astro', 'countdown', 'settings', 'record'] }));
  // D: offline with no saved forecast (honest empty state), both languages, three widths
  for (const lang of LANGS) for (const [w, h] of [WIDTHS[0], WIDTHS[2], WIDTHS[4]]) configs.push({ cfg: { w, h, lang, compact: false, theme: lang === 'en' ? 'Porcelain' : 'Desert Night', font: 'system', at: TIMES[1], offline: true }, views: ['home', 'clock'] });
}
// RECHECK=1: only the countdown page in every light theme with the thin fonts at 420 px, both languages, three times (re-check of the contrast finding)
if (process.env.RECHECK) { configs.length = 0; LIGHT.forEach((theme, k) => { for (const at of TIMES) configs.push({ cfg: { w: 420, h: 860, lang: k % 2 ? 'bn' : 'en', compact: false, theme, font: k % 2 ? 'kalpurush' : 'plex', at }, views: ['countdown', 'prayer'] }); }); }
function obj([w, h]) { return { w, h }; }
let shots = 0;
for (const { cfg, views } of configs) { await sweepConfig(cfg, views); shots += views.length; process.stdout.write('.'); }
console.log('');
fs.writeFileSync(path.join(SHOTS, 'S-findings.json'), JSON.stringify(findings, null, 1));
const by = {}; for (const f of findings) by[f.type] = (by[f.type] || 0) + 1;
const uniq = new Map(); for (const f of findings) { const k = `${f.type}|${f.sel}|${f.what.replace(/\d+(\.\d+)?/g, '#')}|${f.text || ''}`; if (!uniq.has(k)) uniq.set(k, { ...f, n: 0 }); uniq.get(k).n++; }
fs.writeFileSync(path.join(SHOTS, 'S-unique.txt'), [...uniq.values()].map(f => `${f.type}\t×${f.n}\t${f.sel}\t${f.what}\t${f.text || ''}\t(e.g. ${f.cfg})`).join('\n'));
console.log(`SWEEP ${configs.length} configurations, ${shots} views/screenshots; findings ${JSON.stringify(by)}; unique ${uniq.size}`);
for (const type of ['overflow', 'clip', 'touch', 'midword', 'outside', 'contrast', 'nav', 'pageerror']) {
  const list = findings.filter(f => f.type === type);
  ok('S', `sweep: no ${type} findings in ${shots} views`, list.length === 0, [...new Set(list.map(f => `${f.sel} ${f.what} "${f.text || ''}" @${f.cfg}`))].slice(0, 8).join(' | '));
}
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
