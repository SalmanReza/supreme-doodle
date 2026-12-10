// v4.1.0 browser checks, part 2: C ring clock, W weather, X expanded clock + weather, A astrolabe (EN and BN, themes, widths).
// Weather requests are answered from a saved real Open-Meteo response (tests/fixtures), so no network is used.
//   PRAYER_E2E_URL=http://127.0.0.1:1490/ ONLY=C,W,X node scripts/e2e-v410-cwx.mjs
import { launch, open as openRaw, sleep } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { ...o, data: { theme: 'Obsidian', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots410/';
fs.mkdirSync(SHOTS, { recursive: true });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = id => !ONLY.length || ONLY.includes(id);
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => { (cond ? pass++ : fail++); console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info && !cond ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 500) : ''}`); };
const noErrors = (p, id, tag) => ok(id, `${tag}: no page errors`, p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
const LANGS = ['en', 'bn'];
const THEMES = ['Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac'];
const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
const cr = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const RESOLVE = `window.__rgb = c => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = '#000'; k.fillStyle = c; k.fillRect(0,0,1,1); const d = k.getImageData(0,0,1,1).data; return 'rgb(' + d[0] + ', ' + d[1] + ', ' + d[2] + ')'; };`;

const FIXTURE = fs.readFileSync(new URL('../tests/fixtures/open-meteo-dhaka-2026-12-06.json', import.meta.url), 'utf8');
const WX_AT = '2026-12-06T19:30:10+06:00';
const wxSetup = ({ mode = 'fixture', offline = false, cache = null } = {}) => async p => {
  await p.setRequestInterception(true);
  p.wxRequests = 0;
  p.on('request', r => {
    if (!r.url().startsWith('https://api.open-meteo.com/')) return r.continue();
    p.wxRequests++;
    if (mode === 'fixture') r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE });
    else r.abort('internetdisconnected');
  });
  await p.evaluateOnNewDocument((offline, cache) => {
    if (offline) Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true });
    if (!sessionStorage.getItem('wxinit')) { sessionStorage.setItem('wxinit', '1'); if (cache) localStorage.setItem('prayer-times-weather', cache); else localStorage.removeItem('prayer-times-weather'); }
  }, offline, cache);
};
const readClock = p => p.evaluate(() => {
  const btn = document.getElementById('analogClockButton'); const svg = document.getElementById('analogSvg');
  const face = svg.querySelector('.rc-face');
  const hourR = svg.querySelector('.rc-track:not(.rc-prayer-track)');
  let inner = null;
  if (hourR) { const r = hourR.getBoundingClientRect(); const k = r.width / (2 * (parseFloat(hourR.getAttribute('r')) + parseFloat(hourR.getAttribute('stroke-width')) / 2)); inner = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: (parseFloat(hourR.getAttribute('r')) - parseFloat(hourR.getAttribute('stroke-width')) / 2) * k }; }
  const box = t => { const r = t.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
  const centre = [...document.querySelectorAll('#clockCentre text')].filter(t => t.textContent.trim()).map(t => ({ cls: t.getAttribute('class'), text: t.textContent, ...box(t) }));
  const outside = inner ? centre.filter(c => [[c.l, c.t], [c.r, c.t], [c.l, c.b], [c.r, c.b]].some(([x, y]) => Math.hypot(x - inner.cx, y - inner.cy) > inner.r + 1)) : [];
  const labels = [...document.querySelectorAll('#clockPrayerRing .rc-label')].map(t => ({ text: t.textContent, fill: __rgb(getComputedStyle(t).fill), ...box(t) }));
  let overlap = 0; for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) { const a = labels[i], c = labels[j]; if (!(a.r <= c.l + 0.5 || c.r <= a.l + 0.5 || a.b <= c.t + 0.5 || c.b <= a.t + 0.5)) overlap++; }
  const host = btn.closest('.clock-card, .clock-weather-slot, .panel, section') || document.body; const hr = host.getBoundingClientRect();
  const escape = labels.filter(l => l.l < hr.left - 0.5 || l.r > hr.right + 0.5 || l.t < hr.top - 0.5 || l.b > hr.bottom + 0.5).map(l => l.text);
  const arcs = ['hour', 'minute', 'second'].map(k => svg.querySelector(`.rc-${k} .rc-arc`)?.getAttribute('d') || '');
  const fill = sel => { const e = svg.querySelector(sel); return e ? __rgb(getComputedStyle(e).fill) : null; };
  return { face: face ? face.getBoundingClientRect().width : 0, centre, outside, labels, overlap, escape, arcs, faceFill: fill('.rc-face'), timeFill: fill('.rc-time'),
    dots: document.querySelectorAll('#clockPrayerRing .rc-dot').length, titles: [...document.querySelectorAll('#clockPrayerRing .rc-dot > title')].map(t => t.textContent),
    omitted: document.getElementById('clockPrayerRing').dataset.omitted || '', readout: document.getElementById('liveClock')?.textContent || '',
    time: svg.querySelector('.rc-time')?.textContent || '', sec: svg.querySelector('.rc-sec')?.textContent || '' };
});
const paneFits = p => p.evaluate(() => {
  const pane = document.getElementById('weatherPane'); if (!pane) return { ok: false, bad: ['no pane'], text: '', tag: '' };
  const pr = pane.getBoundingClientRect(); const bad = [];
  for (const e of pane.querySelectorAll('*')) {
    if (!e.getClientRects().length) continue;
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < pr.left - 0.5 || r.right > pr.right + 0.5 || r.bottom > pr.bottom + 0.5) bad.push('out:' + (e.className?.baseVal ?? e.className) + ':' + (e.textContent || '').trim().slice(0, 20));
    const par = e.parentElement; if (par && par !== pane && par.clientWidth && getComputedStyle(par).display !== 'contents' && (r.width > par.getBoundingClientRect().width + 0.5)) bad.push('wider-than-box:' + (e.className?.baseVal ?? e.className) + ':' + (e.textContent || '').trim().slice(0, 20));
    if (e.children.length === 0 && e.clientWidth && e.scrollWidth > e.clientWidth + 1) bad.push('clip:' + (e.className?.baseVal ?? e.className) + ':' + e.textContent.trim().slice(0, 20));
  }
  return { ok: bad.length === 0, bad: bad.slice(0, 6), text: pane.innerText.replace(/\s+/g, ' ').slice(0, 240), tag: pane.querySelector('.wx-tag')?.textContent || '' };
});

/* C. ring clock in the card */
if (run('C')) {
  const WIDTHS = process.env.QUICK ? [[1280, 800]] : [[1280, 800], [1000, 800], [800, 800], [640, 700], [1920, 1080]];
  for (const lang of LANGS) for (const [w, h] of WIDTHS) for (const theme of THEMES) {
    const clock = (theme === 'Midnight' || theme === 'Ivory' || theme === 'Sage') ? '12h' : '24h';
    const p = await open(b, { lang, w, h, at: WX_AT, data: { theme, clock }, setup: wxSetup() });
    await p.evaluate(RESOLVE);
    const c = await readClock(p);
    const tag = `${lang} ${w}px ${theme} ${clock}`;
    ok('C', `${tag} three live rings drawn, face ${Math.round(c.face)} px`, c.arcs.every(Boolean) && c.face >= 120, JSON.stringify({ arcs: c.arcs.map(a => a.length), face: c.face }));
    ok('C', `${tag} centre text inside the hour ring`, c.outside.length === 0 && c.centre.length >= 3, JSON.stringify(c.outside.map(o => o.cls + ':' + o.text)));
    ok('C', `${tag} ${c.labels.length} labels: none overlap, all inside the card`, c.overlap === 0 && c.escape.length === 0 && c.labels.length >= 1, JSON.stringify({ overlap: c.overlap, escape: c.escape, omitted: c.omitted }));
    ok('C', `${tag} every dot (${c.dots}) has hover text`, c.dots > 0 && c.titles.length === c.dots && c.titles.every(Boolean), c.titles.join(' | '));
    const minLabel = Math.min(...c.labels.map(l => cr(l.fill, c.faceFill)));
    const timeRatio = cr(c.timeFill, c.faceFill);
    ok('C', `${tag} readable: time ${timeRatio.toFixed(2)}:1, weakest label ${minLabel.toFixed(2)}:1`, timeRatio >= 4.5 && minLabel >= 4.5, JSON.stringify({ face: c.faceFill, time: c.timeFill, labels: c.labels.map(l => l.text + ' ' + l.fill) }));
    const want = clock === '12h' ? (lang === 'bn' ? /^সন্ধ্যা ৭:৩০$/ : /^7:30/) : (lang === 'bn' ? /^১৯:৩০/ : /^19:30/);
    ok('C', `${tag} time in chosen format (${c.time} ${c.sec})`, want.test(c.time), c.time + ' | readout ' + c.readout);
    if (lang === 'bn') { const all = c.centre.map(x => x.text).join(' ') + ' ' + c.labels.map(x => x.text).join(' ') + ' ' + c.titles.join(' '); ok('C', `${tag} no Latin letters or digits`, !/[A-Za-z0-9]/.test(all), all); }
    if (['Obsidian', 'Pearl Mint', 'Ivory'].includes(theme)) { const el = await p.$('#clockCard'); await el.screenshot({ path: path.join(SHOTS, `C-clock-${lang}-${w}-${theme.replace(/ /g, '')}.png`) }); }
    noErrors(p, 'C', tag);
    await p.close();
  }
  for (const lang of LANGS) {
    const p = await open(b, { lang, w: 1280, h: 800, at: WX_AT, setup: wxSetup() });
    const read = () => p.evaluate(() => [document.querySelector('.rc-second .rc-arc').getAttribute('d'), document.querySelector('.rc-sec')?.textContent]);
    const a = await read(); await sleep(1600); const z = await read();
    ok('C', `${lang} second ring and seconds move (${a[1]} → ${z[1]})`, a[0] !== z[0] && a[1] !== z[1], JSON.stringify({ a, z }));
    const red = await p.evaluate(() => [...document.querySelectorAll('#clockPrayerRing .rc-dot-forbidden > title')].map(t => t.textContent));
    ok('C', `${lang} forbidden time ahead marked red with hover text (${red.length})`, red.length >= 1, red.join(' | '));
    noErrors(p, 'C', `${lang} motion`);
    await p.close();
  }
  {
    const p = await open(b, { lang: 'en', w: 1280, h: 800, at: WX_AT, setup: async q => { await wxSetup()(q); await q.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); } });
    const t = await p.evaluate(() => document.querySelector('.rc-time')?.textContent);
    ok('C', `reduced motion: clock still reads ${t}`, /^19:30/.test(t || ''), t);
    noErrors(p, 'C', 'reduced motion');
    await p.close();
  }
}

/* W. weather half of the card */
if (run('W')) {
  const WIDTHS = process.env.QUICK ? [[1280, 800]] : [[1280, 800], [1000, 800], [800, 800], [640, 700], [1920, 1080]];
  for (const lang of LANGS) for (const [w, h] of WIDTHS) for (const theme of ['Obsidian', 'Porcelain', 'Pearl Mint', 'Sandstone']) {
    const tag = `${lang} ${w}px ${theme}`;
    const p = await open(b, { lang, w, h, at: WX_AT, data: { theme }, setup: wxSetup() });
    await sleep(800);
    const f = await paneFits(p);
    ok('W', `${tag} live: tag "${f.tag}", temperature shown`, (lang === 'bn' ? /লাইভ/ : /LIVE/).test(f.tag) && (lang === 'bn' ? /২২°/ : /22°/).test(f.text), f.text);
    ok('W', `${tag} nothing spills out or is clipped`, f.ok, JSON.stringify(f.bad));
    const cache = await p.evaluate(() => localStorage.getItem('prayer-times-weather'));
    ok('W', `${tag} 7-day forecast saved for offline`, !!cache && JSON.parse(cache).daily.length === 7, String(cache).slice(0, 80));
    if (lang === 'bn') { const latin = await p.evaluate(() => { const c = document.getElementById('weatherPane').cloneNode(true); c.querySelector('.wx-place')?.remove(); return c.textContent.match(/[A-Za-z0-9]+/g); }); ok('W', `${tag} Bangla: no Latin letters or digits (the saved place name is shown as stored)`, !latin, JSON.stringify(latin)); }
    if (theme === 'Obsidian' || theme === 'Pearl Mint') { const el = await p.$('#clockCard'); await el.screenshot({ path: path.join(SHOTS, `W-live-${lang}-${w}-${theme.replace(/ /g, '')}.png`) }); }
    noErrors(p, 'W', `${tag} live`);
    await p.close();
    if (w !== 1280 && w !== 640) continue;
    const q = await open(b, { lang, w, h, at: '2026-12-07T00:30:10+06:00', data: { theme }, setup: wxSetup({ mode: 'abort', offline: true, cache }) });
    await sleep(500);
    const g = await paneFits(q);
    ok('W', `${tag} offline: saved forecast shown, tag "${g.tag}", no request made`, (lang === 'bn' ? /পূর্বাভাস/ : /FORECAST/).test(g.tag) && /°/.test(g.text) && q.wxRequests === 0, g.text + ' req ' + q.wxRequests);
    ok('W', `${tag} offline: fits`, g.ok, JSON.stringify(g.bad));
    if (theme === 'Obsidian') { const el = await q.$('#clockCard'); await el.screenshot({ path: path.join(SHOTS, `W-offline-${lang}-${w}.png`) }); }
    noErrors(q, 'W', `${tag} offline`);
    await q.close();
    const r = await open(b, { lang, w, h, at: WX_AT, data: { theme }, setup: wxSetup({ mode: 'abort', offline: true }) });
    await sleep(500);
    const n = await paneFits(r);
    ok('W', `${tag} nothing saved: honest message, no invented numbers`, (lang === 'bn' ? /এখনো কোনো পূর্বাভাস সংরক্ষিত নেই/ : /No forecast saved yet/).test(n.text) && !/°/.test(n.text), n.text);
    ok('W', `${tag} nothing saved: fits`, n.ok, JSON.stringify(n.bad));
    noErrors(r, 'W', `${tag} none`);
    await r.close();
  }
  {
    const p = await open(b, { lang: 'en', w: 1280, h: 800, at: WX_AT, setup: wxSetup({ mode: 'abort' }) });
    await sleep(800);
    const f = await paneFits(p);
    ok('W', `request fails, nothing saved: no numbers invented ("${f.text.slice(0, 60)}")`, !/°/.test(f.text), f.text);
    ok('W', 'request fails: no script errors', p.errs.filter(e => !/net::ERR|Failed to load resource/.test(e)).length === 0, p.errs.join(' | '));
    await p.close();
  }
  {
    const p = await open(b, { lang: 'en', w: 1280, h: 800, at: WX_AT, setup: wxSetup() });
    await sleep(600);
    const n0 = p.wxRequests;
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await sleep(800);
    ok('W', `coming back online fetches at once (${n0} → ${p.wxRequests})`, p.wxRequests > n0, '');
    await p.close();
  }
}

/* X. expanded clock + weather */
if (run('X')) {
  const WIDTHS = process.env.QUICK ? [[1280, 800]] : [[1280, 800], [1000, 800], [800, 800], [1920, 1080]];
  for (const lang of LANGS) for (const [w, h] of WIDTHS) for (const theme of ['Obsidian', 'Porcelain', 'Pearl Mint', 'Deep Plum']) {
    const tag = `${lang} ${w}px ${theme}`;
    const p = await open(b, { lang, w, h, at: WX_AT, data: { theme }, setup: wxSetup() });
    await p.evaluate(RESOLVE);
    await sleep(600);
    await p.click('#weatherPane');
    await sleep(1400);
    const st = await p.evaluate(() => ({ page: !document.getElementById('timeView').hidden, paneIn: !!document.querySelector('#clockWeatherSlot #weatherPane'), hours: document.querySelectorAll('#clockWeatherSlot .wx-hours-24 > *').length, days: document.querySelectorAll('#clockWeatherSlot .wx-day').length }));
    ok('X', `${tag} click opens big clock + weather details, 24 hours, 7 days`, st.page && st.paneIn && st.hours >= 24 && st.days === 7, JSON.stringify(st));
    const c = await readClock(p);
    ok('X', `${tag} big clock: all ${c.labels.length} labels placed, no overlap, inside`, c.overlap === 0 && c.escape.length === 0 && !c.omitted && c.outside.length === 0, JSON.stringify({ omitted: c.omitted, overlap: c.overlap, escape: c.escape, outside: c.outside.map(o => o.text) }));
    const f = await paneFits(p);
    ok('X', `${tag} expanded weather fits`, f.ok, JSON.stringify(f.bad));
    ok('X', `${tag} no sideways scrolling`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '');
    if (theme === 'Obsidian' || theme === 'Pearl Mint') await p.screenshot({ path: path.join(SHOTS, `X-expanded-${lang}-${w}-${theme.replace(/ /g, '')}.png`), fullPage: true });
    await p.keyboard.press('Escape'); await sleep(1200);
    const back = await p.evaluate(() => ({ home: !document.getElementById('homeView').hidden, pane: !!document.querySelector('#clockCard #weatherPane'), clock: !!document.querySelector('#clockCard #analogClockButton') }));
    ok('X', `${tag} Esc returns home, clock and weather back in the card`, back.home && back.pane && back.clock, JSON.stringify(back));
    noErrors(p, 'X', tag);
    await p.close();
  }
}

/* A. astrolabe: Sky display + four outer rings, corner readouts, planets, hover tips, flip and rotate */
const readAstro = p => p.evaluate(() => {
  const svg = document.getElementById('skySvg');
  const ro = [...svg.querySelectorAll('.si-readout')].map(g => { const c = g.querySelector('.si-readout-face').getBoundingClientRect(); const cx = c.left + c.width / 2, cy = c.top + c.height / 2, r = c.width / 2;
    const texts = [...g.querySelectorAll('text')].filter(t => t.getClientRects().length && t.textContent.trim()).map(t => { const b = t.getBoundingClientRect(); return { t: t.textContent, out: [[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]].some(([x, y]) => Math.hypot(x - cx, y - cy) > r + 0.5), fill: __rgb(getComputedStyle(t).fill) }; });
    return { k: g.className.baseVal, texts, face: __rgb(getComputedStyle(g.querySelector('.si-readout-face')).fill) }; });
  const visibleText = [...svg.querySelectorAll('text')].filter(t => t.getClientRects().length && getComputedStyle(t).display !== 'none' && Number(getComputedStyle(t).opacity) > 0.05 && !t.closest('.av-detail:not(.is-shown)') ).map(t => t.textContent).join(' ');
  return { ro, planets: svg.querySelectorAll('#avPlanets [data-planet]').length, text: visibleText, size: document.getElementById('astroStage').offsetWidth,
    hnum: [...svg.querySelectorAll('.si-hnum')].filter(t => getComputedStyle(t).display !== 'none').map(t => ({ fill: __rgb(getComputedStyle(t).fill) })), face: __rgb(getComputedStyle(svg.querySelector('.si-face')).fill) };
});
if (run('A')) {
  const WIDTHS = process.env.QUICK ? [[1280, 800]] : [[1280, 800], [1000, 800], [800, 800], [640, 700], [1920, 1080]];
  for (const lang of LANGS) for (const [w, h] of WIDTHS) for (const theme of THEMES) {
    const tag = `${lang} ${w}px ${theme}`;
    const p = await open(b, { lang, w, h, at: WX_AT, data: { theme }, setup: wxSetup() });
    await p.evaluate(RESOLVE);
    await sleep(1300);
    const a = await readAstro(p);
    ok('A', `${tag} four readouts filled, all text inside its round face`, a.ro.length === 4 && a.ro.every(r => r.texts.length >= 1 && r.texts.every(t => !t.out)), JSON.stringify(a.ro.map(r => r.texts.filter(t => t.out).map(t => t.t))));
    const weakest = Math.min(...a.ro.flatMap(r => r.texts.map(t => cr(t.fill, r.face))), ...a.hnum.map(n => cr(n.fill, a.face)));
    ok('A', `${tag} readable: weakest text ${weakest.toFixed(2)}:1`, weakest >= 4.5, '');
    ok('A', `${tag} Venus, Mars, Jupiter and Saturn drawn`, a.planets === 4, a.planets);
    ok('A', `${tag} no month names`, !/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/.test(a.text), '');
    if (lang === 'bn') ok('A', `${tag} Bangla: no Latin letters or digits in the instrument`, !/[A-Za-z0-9]/.test(a.text), (a.text.match(/[A-Za-z0-9]+/g) || []).slice(0, 8).join(' '));
    if (['Obsidian', 'Pearl Mint', 'Ivory'].includes(theme)) { const el = await p.$('#skyPanel'); await el.screenshot({ path: path.join(SHOTS, `A-home-${lang}-${w}-${theme.replace(/ /g, '')}.png`) }); }
    noErrors(p, 'A', tag);
    await p.close();
  }
  // the large page: hover tips, flip, rotate, close
  for (const lang of LANGS) for (const [w, h] of (process.env.QUICK ? [[1280, 800]] : [[1280, 800], [800, 800], [1920, 1080]])) for (const theme of ['Obsidian', 'Porcelain', 'Pearl Mint', 'Deep Plum']) {
    const tag = `${lang} ${w}px ${theme} page`;
    const p = await open(b, { lang, w, h, at: WX_AT, data: { theme }, setup: wxSetup() });
    await p.evaluate(RESOLVE);
    await sleep(800);
    await p.click('#astroStage'); await sleep(1500);
    const opened = await p.evaluate(() => document.body.classList.contains('astro-expanded') || !!document.querySelector('.astro-big-slot #astroStage'));
    ok('A', `${tag} click opens the large astrolabe`, opened, '');
    const tips = {};
    for (const [k, sel] of [['pointer', '#skyRule [data-tip]'], ['planet', '[data-planet="saturn"] .si-planet-dot'], ['sun', '#skySun .si-sun-disc'], ['moon', '#skyMoon .si-moon-dark'], ['readout', '.si-readout-age .si-readout-face'], ['compass', '.si-compass .si-cnum'], ['star', '.si-star']]) {
      const pt = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
      if (!pt) { tips[k] = 'missing'; continue; }
      await p.mouse.move(pt.x, pt.y); await sleep(150);
      tips[k] = await p.evaluate(() => { const t = document.getElementById('siTip'); if (!t || t.hidden) return ''; const r = t.getBoundingClientRect(); const inView = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; return (inView ? '' : 'OUTSIDE ') + t.innerText.replace(/\s+/g, ' '); });
    }
    const tipOk = Object.values(tips).every(t => t && !t.startsWith('OUTSIDE') && (lang !== 'bn' || !/[A-Za-z0-9]/.test(t)));
    ok('A', `${tag} hover tips (planet, sun, moon, readout, ring, star) shown in view${lang === 'bn' ? ', in Bangla' : ''}`, tipOk, JSON.stringify(tips));
    // flip
    await p.mouse.move(5, 5);
    await p.click('#astroFlipBtn'); await sleep(900);
    const flipped = await p.evaluate(() => document.getElementById('astroStage').dataset.flipped);
    await p.click('#astroFlipBtn'); await sleep(900);
    const unflipped = await p.evaluate(() => document.getElementById('astroStage').dataset.flipped);
    ok('A', `${tag} Flip turns the instrument over and back`, flipped === '1' && unflipped === '0', `${flipped}/${unflipped}`);
    // rotate
    await p.click('#astroRotateBtn'); await sleep(200);
    const box = await (await p.$('#skySvg')).boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await p.mouse.move(cx + box.width * 0.35, cy); await p.mouse.down(); await p.mouse.move(cx, cy + box.width * 0.35, { steps: 8 }); await p.mouse.up(); await sleep(400);
    const ang = await p.evaluate(() => Number(document.getElementById('astroStage').dataset.angle));
    ok('A', `${tag} Rotate on: dragging turns it (${ang}°)`, Math.abs(ang) > 20, ang);
    await p.click('#astroRotateBtn'); await sleep(100);
    if (theme === 'Obsidian' || theme === 'Pearl Mint') await p.screenshot({ path: path.join(SHOTS, `A-page-${lang}-${w}-${theme.replace(/ /g, '')}.png`) });
    await p.keyboard.press('Escape'); await sleep(1200);
    ok('A', `${tag} Esc returns home`, await p.evaluate(() => !document.getElementById('homeView').hidden), '');
    noErrors(p, 'A', tag);
    await p.close();
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
