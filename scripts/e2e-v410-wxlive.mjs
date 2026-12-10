// v4.1.0 weather live behaviour in the running app (EN and BN): the "Updated N min ago" line ticks without a new request,
// and a new request is made at once on wake (the minute tick sees a long gap), on window focus when the data is older than
// 2 minutes, on coming back online, and on a location change; the hourly row moves on as the hours pass.
// The weather API is answered from the saved Open-Meteo response and every request is counted.
//   PRAYER_E2E_URL=http://127.0.0.1:1490/ node scripts/e2e-v410-wxlive.mjs
import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
process.env.TZ = 'Asia/Dhaka';
const FIXTURE = fs.readFileSync(new URL('../tests/fixtures/open-meteo-dhaka-2026-12-06.json', import.meta.url), 'utf8');
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => { (cond ? pass++ : fail++); console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 400) : ''}`); };
// move the page clock forward by ms (on top of the fixed start time)
const shift = (p, ms) => p.evaluate(ms => { window.__wxShift = (window.__wxShift || 0) + ms; }, ms); // read by the Date installed in setup
for (const lang of ['en', 'bn']) {
  let n = 0;
  const setup = async p => { await p.evaluateOnNewDocument(() => { const RD = Date; window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + (window.__wxShift || 0)); } static now() { return RD.now() + (window.__wxShift || 0); } }; }); await p.setRequestInterception(true); p.on('request', r => { if (r.url().startsWith('https://api.open-meteo.com/')) { n++; r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }); } else r.continue(); }); };
  const p = await open(b, { lang, w: 1280, h: 800, at: '2026-12-06T13:20:00+06:00', data: { theme: 'Obsidian' }, setup });
  await sleep(1500);
  const read = () => p.evaluate(() => ({ upd: document.querySelector('#weatherPane .wx-updated')?.textContent || '', first: document.querySelector('#weatherPane .wx-hour-at')?.textContent || '' }));
  const r0 = await read();
  ok('L', `${lang}: one request at start, "${r0.upd}"`, n === 1 && r0.upd.length > 0, `n=${n}`);
  await sleep(122000); // two real minute ticks, no shift (the line shows whole minutes, refreshed on each minute tick)
  const r1 = await read();
  ok('L', `${lang}: after two minutes the line moves on ("${r0.upd}" → "${r1.upd}") with no new request`, r1.upd !== r0.upd && /[12]/.test(r1.upd.replace(/১/g, '1').replace(/২/g, '2')) && n === 1, `n=${n}`);
  // focus: data older than 2 minutes -> fetch at once
  await shift(p, 3 * 60000);
  await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(800);
  ok('L', `${lang}: window focus with 3-minute-old data fetches at once (1 → ${n})`, n === 2);
  // wake: the page clock jumps 40 minutes between two ticks
  await shift(p, 40 * 60000); await sleep(61000);
  const r2 = await read();
  ok('L', `${lang}: wake (40-minute gap) fetches at once (2 → ${n})`, n === 3);
  ok('L', `${lang}: the hourly row moved on (${r0.first} → ${r2.first})`, r2.first && r2.first !== r0.first, '');
  // online
  await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(800);
  ok('L', `${lang}: coming back online fetches at once (3 → ${n})`, n === 4);
  // location change through Settings
  await p.evaluate(() => document.getElementById('settingsToggle').click()); await sleep(600);
  await p.evaluate(() => { document.getElementById('latitude').value = '22.3569'; document.getElementById('longitude').value = '91.7832'; document.getElementById('saveLocation').click(); });
  await sleep(1500);
  ok('L', `${lang}: saving a new location fetches at once for the new coordinates (4 → ${n})`, n === 5);
  ok('L', `${lang}: no page errors`, p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
  await p.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
