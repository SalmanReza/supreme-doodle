// v4.1.0 browser checks (EN and BN, themes, widths). Sections: R reward accent line (more sections are added per stage).
//   npx vite --host 127.0.0.1 --port 1490 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1490/ node scripts/e2e-v410.mjs
import { launch, open as openRaw, sleep } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
// the weather request is answered from the saved Open-Meteo response, so page loads never wait on the real network
const WX_FIXTURE = fs.readFileSync(new URL('../tests/fixtures/open-meteo-dhaka-2026-12-06.json', import.meta.url), 'utf8');
const wxSetup = async p => { await p.setRequestInterception(true); p.on('request', r => { if (r.url().startsWith('https://api.open-meteo.com/')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: WX_FIXTURE }); else r.continue(); }); };
const open = (b, o = {}) => openRaw(b, { setup: wxSetup, ...o, data: { theme: 'Obsidian', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots410/';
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
export const THEMES = ['Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac'];
const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
const cr = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* resolves any CSS colour (color-mix, var) to rgb by painting it on a canvas */
const RESOLVE = `window.__rgb = c => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = '#000'; k.fillStyle = c; k.fillRect(0,0,1,1); const d = k.getImageData(0,0,1,1).data; return 'rgb(' + d[0] + ', ' + d[1] + ', ' + d[2] + ')'; };
window.__bg = el => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage && s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) {} const c = s.backgroundColor; if (c && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)) { const a = c.match(/[\\d.]+/g); if (a.length < 4 || Number(a[3]) > 0.95) return __rgb(c); } } return __rgb(getComputedStyle(document.body).backgroundColor); };`;

async function markDhuhr(p) {
  return p.evaluate(() => {
    const btns = [...document.querySelectorAll('.mark-event-complete')].filter(x => !x.disabled);
    const btn = btns.find(x => /dhuhr/i.test(x.closest('[data-event-key]')?.dataset.eventKey || x.dataset.key || x.dataset.eventKey || '')) || btns[0];
    if (!btn) return null;
    btn.click();
    return btn.closest('[data-event-key]')?.dataset.eventKey || btn.dataset.key || 'unknown';
  });
}
const readReward = p => p.evaluate(() => {
  const box = document.getElementById('voluntaryReward');
  const txt = box?.querySelector('.reward-line-text');
  const bar = box?.querySelector('.reward-line-bar');
  const icon = box?.querySelector('.reward-line-icon');
  const status = document.getElementById('progressStatus');
  const st = e => e && getComputedStyle(e);
  const lh = txt ? parseFloat(st(txt).lineHeight) : 0;
  const r = box && !box.hidden ? box.getBoundingClientRect() : null;
  const sr = status?.getBoundingClientRect();
  const card = box?.closest('.panel, .card, section');
  const cardR = card?.getBoundingClientRect();
  return {
    hidden: !box || box.hidden, leaving: !!box?.classList.contains('is-leaving'),
    text: (txt?.innerText || '').trim(), status: (status?.innerText || '').trim(),
    lines: txt && lh ? Math.round(txt.getBoundingClientRect().height / lh) : 0,
    clamped: txt ? txt.scrollHeight > txt.clientHeight + 1 : false,
    below: r && sr ? r.top >= sr.bottom - 1 : false,
    inside: r && cardR ? r.left >= cardR.left && r.right <= cardR.right + 0.5 && r.bottom <= cardR.bottom + 0.5 : true,
    barBg: bar ? st(bar).backgroundColor : null, barW: bar ? bar.getBoundingClientRect().width : 0,
    good: bar ? __rgb(getComputedStyle(document.body).getPropertyValue('--good').trim()) : null,
    accent: __rgb(getComputedStyle(document.body).getPropertyValue('--accent').trim()),
    iconFill: icon ? __rgb(st(icon).fill) : null,
    border: box ? st(box).borderTopWidth + ' ' + st(box).borderLeftWidth : '', bgImg: box ? st(box).backgroundImage + st(box).backgroundColor : '',
    color: txt ? __rgb(st(txt).color) : null, bg: txt ? __bg(txt) : null, gutter: box?.closest('#progressCard, .progress-card') ? 'card' : 'other'
  };
});

/* R. reward accent line */
if (run('R')) {
  if (!process.env.FADE_ONLY) for (const lang of LANGS) for (const [w, h] of [[1280, 800], [1000, 800], [800, 800], [640, 600], [1920, 1080]]) for (const theme of THEMES) {
    const p = await open(b, { lang, w, h, at: `${DAY}T14:00:00+06:00`, data: { theme, showRewardText: true, history: { [DAY]: { fard: { fajr: true } } } } });
    await p.evaluate(RESOLVE);
    const before = await readReward(p);
    const tag = `${lang} ${w}px ${theme}`;
    if (theme === 'Obsidian' || theme === 'Porcelain') ok('R', `${tag} nothing before Mark Complete`, before.hidden || !before.text, JSON.stringify(before));
    const key = await markDhuhr(p);
    await sleep(650);
    const r = await readReward(p);
    const ratio = r.color && r.bg ? cr(r.color, r.bg) : 0;
    const okLine = !r.hidden && r.text.includes(NAME[lang].dhuhr) && r.below && r.inside && r.lines >= 1 && r.lines <= 2 && !r.clamped;
    ok('R', `${tag} one accent line under the progress line naming Dhuhr, ≤2 lines, not clipped (${r.lines} line${r.lines === 1 ? '' : 's'})`, !!key && okLine, JSON.stringify({ key, ...r }));
    ok('R', `${tag} green bar = theme --good, crescent = theme accent, no border or gradient`, r.barBg === r.good && r.barW <= 3 && r.iconFill === r.accent && /^0px 0px$/.test(r.border) && !/gradient/.test(r.bgImg), JSON.stringify({ bar: r.barBg, good: r.good, icon: r.iconFill, accent: r.accent, border: r.border, bg: r.bgImg }));
    ok('R', `${tag} text readable ${ratio.toFixed(2)}:1 ≥ 4.5`, ratio >= 4.5, `${r.color} on ${r.bg}`);
    const stem = s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
    ok('R', `${tag} the reward does not restate the progress line`, stem(r.text) !== stem(r.status) && !stem(r.status).includes(stem(r.text).slice(0, 40)), `${r.status} || ${r.text}`);
    ok('R', `${tag} no reference or verse number on screen`, !/Bukhari|Muslim \d|বুখারি|\d+:\d+|[০-৯]+:[০-৯]+/.test(r.text), r.text);
    if (theme === 'Obsidian' || theme === 'Pearl Mint') { const el = await p.$('.progress-panel'); await el.scrollIntoView(); await el.screenshot({ path: path.join(SHOTS, `R-reward-${lang}-${w}-${theme.replace(/ /g, '')}.png`) }); }
    noErrors(p, 'R', tag);
    await p.close();
  }
  // fade in and out for the Reward seconds, space closing smoothly
  for (const lang of LANGS) {
    const p = await open(b, { lang, w: 1280, h: 900, at: `${DAY}T14:00:00+06:00`, data: { showRewardText: true, recognitionPace: { voluntary: 3 }, history: { [DAY]: { fard: { fajr: true } } } } });
    await p.evaluate(RESOLVE);
    const geo = () => p.evaluate(() => { const pan = document.querySelector('.progress-panel'); const row = pan.closest('.hero-row'); const below = row?.nextElementSibling; const a = pan.getBoundingClientRect(); return { h: Math.round(a.height), gap: below ? Math.round(below.getBoundingClientRect().top - a.top) : null }; });
    const g0 = await geo();
    await markDhuhr(p);
    const anim = await p.evaluate(() => { const box = document.getElementById('voluntaryReward'); return getComputedStyle(box).animationName; });
    await sleep(700);
    const g1 = await geo();
    // (marking may change the progress line itself; the reward must add no height of its own)
    ok('R', `${lang} fades in (${anim})`, anim === 'reward-line-in', anim);
    await sleep(1100);
    const mid = await readReward(p);
    ok('R', `${lang} still shown inside its Reward seconds`, !mid.hidden && !mid.leaving && !!mid.text, JSON.stringify(mid));
    await sleep(1300); // 3.1 s: fading out
    const leaving = await p.evaluate(() => { const box = document.getElementById('voluntaryReward'); return { hidden: box.hidden, leaving: box.classList.contains('is-leaving'), anim: getComputedStyle(box).animationName }; });
    ok('R', `${lang} fades out after the Reward seconds`, !leaving.hidden && leaving.leaving && leaving.anim === 'reward-line-out', JSON.stringify(leaving));
    await sleep(900);
    const gone = await readReward(p);
    ok('R', `${lang} then gone`, gone.hidden, JSON.stringify(gone));
    const g2 = await geo();
    ok('R', `${lang} space reserved: the card is the same height with the line (${g1.h} px) and after it (${g2.h} px), nothing below moves`, Math.abs(g2.h - g1.h) <= 1 && Math.abs((g2.gap - g2.h) - (g1.gap - g1.h)) <= 1, JSON.stringify({ g0, g1, g2 }));
    noErrors(p, 'R', `${lang} fade`);
    await p.close();
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
