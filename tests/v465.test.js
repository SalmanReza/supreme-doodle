/* v4.6.5: clock status is sentences, the five daily cards share one size, progress is nested stars. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { figureSvg, starVertices, starPaint, starBandPath, starSegmentSpan, CENTER } from '../src/progress-figure.js';
import { RC, rollingRing, layoutLabels } from '../src/ring-clock.js';
import { readText } from './helpers/read-text.js';

const app = readText('../src/app.js', import.meta.url);
const css = readText('../src/styles.css', import.meta.url);

test('v4.6.5 the progress figure is nested five-point stars, not circles', () => {
  const pts = starVertices(80);
  assert.equal(pts.length, 10);
  assert.equal(pts[0][0], CENTER);
  assert.ok(pts[0][1] < CENTER, 'a tip points at 12 o’clock');
  const svg = figureSvg({
    fard: [true, false, false, false, false],
    sunnah: [true, true, true, true, true],
    nafl: [false, false, false, false, false],
    voluntary: [true, false]
  });
  assert.match(svg, /<g class="pf-ring sunnah closed"[^>]*><path class="pf-seg sunnah done" d="M[^"]*Z"/);
  assert.doesNotMatch(svg, /<circle/);
  assert.match(svg, /class="pf-seg fard done"/);
  assert.match(svg, /class="pf-track fard"/);
  const paint = starPaint(false);
  const outer = paint.bands.voluntary;
  assert.ok(outer.r + outer.w / 2 >= 140, 'the star fills the square reserved for it');
  const order = ['fard', 'sunnah', 'nafl', 'voluntary'];
  for (let i = 1; i < order.length; i++) {
    const a = paint.bands[order[i - 1]];
    const b = paint.bands[order[i]];
    assert.ok((b.r - b.w / 2) - (a.r + a.w / 2) > 0, 'nested bands stay separate');
  }
  const five = starPaint(true);
  const saffron = five.bands.seasonal;
  assert.ok(Math.abs((saffron.r + saffron.w / 2) - (outer.r + outer.w / 2)) < 1, 'a fifth star does not change the outer size');
  const w = paint.bands.fard.w;
  for (const layer of order) assert.equal(paint.bands[layer].w, w, 'every layer has the same width');
  assert.equal(five.bands.seasonal.w, five.bands.fard.w, 'the saffron star is the same width');
  const r = paint.bands.fard.r;
  const one = starBandPath(r, 0, 5, w);
  const two = starBandPath(r, 1, 5, w);
  const tips = starVertices(r).filter((_, i) => i % 2 === 0);
  const farthest = (path, tip) => {
    const nums = [...path.matchAll(/-?\d+\.?\d*/g)].map(Number);
    let best = null;
    let bestD = -1;
    for (let i = 0; i < nums.length; i += 2) {
      const p = [nums[i], nums[i + 1]];
      const along = (p[0] - CENTER) * (tip[0] - CENTER) + (p[1] - CENTER) * (tip[1] - CENTER);
      if (along <= 0) continue;
      const d = Math.hypot(p[0] - CENTER, p[1] - CENTER);
      if (d > bestD) { bestD = d; best = p; }
    }
    return best;
  };
  const mid = farthest(one, tips[1]);
  const mid2 = farthest(two, tips[1]);
  assert.ok(Math.hypot(mid[0] - mid2[0], mid[1] - mid2[1]) < 0.05, 'the fill meets at the middle of the next point');
  assert.ok(Math.hypot(farthest(one, tips[0])[0] - tips[0][0], farthest(one, tips[0])[1] - tips[0][1]) > w * 0.4, 'the point stays sharp');
  const [a0, b0] = starSegmentSpan(0, 5);
  const [a1] = starSegmentSpan(1, 5);
  assert.equal(a0, 0);
  assert.equal(b0, a1);
});

test('v4.6.5 an unfinished star is the opposite colour of a finished one', () => {
  assert.match(css, /--star-open-fard: #4C82E6;/);
  assert.match(css, /--star-open-sunnah: #F2D5DC;/);
  assert.match(css, /--star-open-nafl: #C5CDD4;/);
  assert.match(css, /--star-open-vol: #D5D0C8;/);
  assert.match(css, /--star-open-seasonal: #345888;/);
  assert.match(css, /body\[data-mode="light"\] \{[^}]*--star-open-fard: #161A22;[^}]*--star-open-sunnah: #2A1218;[^}]*--star-open-nafl: #8E8A82;[^}]*--star-open-vol: #AEB8C0;[^}]*--star-open-seasonal: #1E3348;/);
  assert.match(css, /\.pf\.pf-v307 \.pf-track\.fard \{[^}]*fill: var\(--star-open-fard\)/);
  assert.match(css, /\.pf\.pf-v307 \.pf-track\.sunnah \{[^}]*fill: var\(--star-open-sunnah\)/);
  assert.match(css, /\.pf\.pf-v307 \.pf-track\.nafl \{[^}]*fill: var\(--star-open-nafl\)/);
  assert.match(css, /\.pf\.pf-v307 \.pf-track\.voluntary \{[^}]*fill: var\(--star-open-vol\)/);
  assert.match(css, /\.pf\.pf-v307 \.pf-track\.seasonal \{[^}]*fill: var\(--star-open-seasonal\)/);
  assert.match(css, /\.pf\.pf-v307 \.pf-seg\.fard \{[^}]*fill: var\(--ring-fard\)/);
  assert.doesNotMatch(css, /\.pf\.pf-v307 \.pf-track\.fard \{[^}]*color-mix/);
});

test('v4.6.5 astrolabe readings and the weather summary are cards, and the clock shows air quality', () => {
  assert.match(css, /\.sky-pos-line \{[^}]*border: 1px solid var\(--line\)/);
  assert.match(css, /\.weather-pane \.wx-summary \{[^}]*border: 1px solid/);
  assert.match(app, /class="wx-summary"/);
  assert.match(app, /wx-aqi-card/);
  assert.match(app, /factCard/);
});

test('v4.6.5 the clock matches the astrolabe, the next prayer stays labelled, and the seconds dot glides', () => {
  assert.match(css, /v4\.6\.5: the clock and the astrolabe are the same square/);
  assert.match(css, /body \.instrument-row > \.sky-panel\.astro-card \.astro-stage,\s*body \.instrument-row > \.clockweather-card > \.analog-clock\.ring-clock \{[^}]*width: var\(--pair-dial, 14rem\) !important;[^}]*height: var\(--pair-dial, 14rem\) !important/s);
  assert.match(css, /body\.clock-expanded \.clock-big-slot \.analog-clock\.ring-clock,\s*body\.astro-expanded \.astro-big-slot \.astro-stage \{[^}]*width: var\(--instrument-big\) !important;[^}]*height: var\(--instrument-big\) !important/s);
  assert.match(css, /width: var\(--strip-dial\) !important;\s*height: var\(--strip-dial\) !important/);
  assert.match(css, /--strip-dial: min\(11\.5rem, 42vw\)/);
  assert.match(css, /\.rc-label-next \{ display: block; \}/);
  assert.match(app, /const limb = \(raw > 48 \? raw : short\) \* \(381 \/ 400\)/);
  assert.match(app, /Math\.min\(box, short\) \* \(381 \/ 400\)/);
  assert.match(app, /short \* \(381 \/ 400\)/);
  assert.match(app, /frame\.second\.angle\.toFixed\(3\)/);
  assert.match(app, /clearR = RC\.RIM \+ 6/);
  assert.match(app, /outsideOnly: true/);
  assert.match(app, /if \(!out\.some\(x => !x\.openUntil && x\.kind === next\.kind && x\.key === next\.key\)\) out\.push\(next\)/);
  assert.match(app, /const must = labelDots\.filter\(d => d\.open \|\| d\.next\)/);
  assert.match(app, /chooseLines\(d, px\)/);
});

test('v4.6.5 an open prayer is marked on the ring and can share one line', () => {
  const ringSrc = readText('../src/ring-clock.js', import.meta.url);
  assert.match(ringSrc, /open: group\.some\(d => d\.open\)/);
  assert.match(ringSrc, /Array\.isArray\(d\.lines\) && d\.lines\.length \? d\.lines/);
  assert.match(ringSrc, /rc-dot-now/);
  assert.match(css, /\.rc-now-core \{ fill: var\(--rc-text\)/);
  const now = new Date(2026, 11, 11, 2, 43, 0);
  const stamp = new Date(now.getTime() + 45000);
  const fajr = new Date(2026, 11, 11, 5, 12, 0);
  const names = { qiyam: 'Qiyam al-Layl', tahajjud: 'Tahajjud', witr: 'Witr', fajr: 'Fajr' };
  const events = [
    { key: 'qiyam', kind: 'voluntary', start: stamp, openUntil: fajr },
    { key: 'tahajjud', kind: 'voluntary', start: stamp, openUntil: fajr },
    { key: 'witr', kind: 'voluntary', start: stamp, openUntil: fajr },
    { key: 'fajr', kind: 'fard', start: fajr }
  ];
  const ring = rollingRing({ now, events, forbidden: [], sun: [], nextKey: 'fajr', nextKind: 'fard', names });
  const open = ring.dots.find(d => d.open);
  assert.ok(open, 'the prayers that are open now share a dot');
  assert.match(open.label, /Qiyam al-Layl/);
  assert.match(open.label, /Tahajjud/);
  assert.match(open.label, /Witr/);
  assert.equal(open.next, false);
  const next = ring.dots.find(d => d.next);
  assert.equal(next.key, 'fajr');
  for (const d of ring.dots) d.lines = [d.label];
  const u = 4.52;
  const halfW = 506, halfH = 608;
  const bounds = { x0: RC.C - halfW, y0: RC.C - halfH, x1: RC.C + halfW, y1: RC.C + halfH };
  const pockets = [
    { x0: bounds.x0 + 5, x1: bounds.x1 - 5, y0: bounds.y0 + 2, y1: RC.C - RC.RIM - 8 },
    { x0: bounds.x0 + 5, x1: bounds.x1 - 5, y0: RC.C + RC.RIM + 8, y1: bounds.y1 - 2 }
  ];
  const px = 11;
  const labels = layoutLabels(ring.dots, {
    measure: t => (t.length * px * 0.56 + 8) * u,
    lineH: px * 1.35 * u,
    bounds, clearR: RC.RIM + 6, pockets,
    nudges: [0, 8, -8, 16, -16, 28, -28],
    outs: [18, 32, 48, 66, 86],
    outsideOnly: true
  });
  assert.ok(labels.placed.some(l => l.open), 'the open prayer is labelled');
  assert.ok(labels.placed.some(l => l.next), 'the next prayer is labelled');
  for (const l of labels.placed) {
    const nx = Math.max(l.box.x0, Math.min(RC.C, l.box.x1));
    const ny = Math.max(l.box.y0, Math.min(RC.C, l.box.y1));
    assert.ok(Math.hypot(nx - RC.C, ny - RC.C) >= RC.RIM + 5, `${l.label} stays outside the rim`);
  }
});

test('v4.6.5 current status is not a second countdown', () => {
  const body = app.slice(app.indexOf('function renderTimeView('), app.indexOf('function openSettings('));
  assert.doesNotMatch(body, /clockStatusCount/);
  assert.doesNotMatch(body, /Time left in this prayer/);
  assert.match(body, /id="timePreferred"/);
  assert.match(app, /function paintPreferred\(now = new Date\(\)\)/);
  assert.match(app, /The preferred part has passed\. The window is still open\./);
  assert.match(app, /উত্তম অংশ পার হয়েছে। ওয়াক্ত এখনো খোলা।/);
  assert.match(app, /Still to record:/);
  assert.doesNotMatch(app.slice(app.indexOf('function preferredCopy('), app.indexOf('function paintPreferred(')), /countdown\(/);
  assert.match(body, /clock-status-rakahs/);
  assert.match(body, /clock-fact-card/);
  assert.match(app, /function timeAware\(now = new Date\(\), bn = false\)/);
  assert.match(app, /Almost midnight/);
  assert.match(app, /প্রায় মধ্যরাত/);
  assert.match(app, /Late night/);
  assert.match(app, /গভীর রাত/);
  assert.doesNotMatch(app, /সূর্য ডুবে গেছে।/);
  assert.doesNotMatch(body, /The sun has set\./);
  assert.match(app, /const plainTitle = timeAware\(new Date\(\), bn\)\.word;/);
  assert.match(app, /: \(line\?\.text \|\| ''\)/);
  assert.doesNotMatch(body, /RAK'AH/);
});

test('v4.6.5 the five daily cards share one size and one arrangement', () => {
  assert.match(css, /grid-template-areas: "title title" "when remaining"/);
  assert.match(css, /body #prayerGrid \.prayer-card,\s*\nbody #voluntaryList \.voluntary-item:not\(\.other-voluntary-card\) \{[^}]*min-height: 5\.65rem/s);
  assert.match(css, /body #voluntaryList \.other-voluntary-card \{[^}]*min-height: 5\.65rem/s);
});

test('v4.6.5 a recorded other voluntary prayer has one undo and no circles or total box', () => {
  const html = app.slice(app.indexOf('function otherEntryHtml'), app.indexOf('function bindOtherEntries'));
  assert.doesNotMatch(html, /data-other-extra|Enter the total|vol-extra|data-other-tick|part-tick/);
  const undo = app.slice(app.indexOf('function undoNewestOther'), app.indexOf('function otherUndoButton'));
  assert.match(undo, /newestOtherIndex/);
  assert.match(undo, /lowerOtherEntry\(dateText, index, 0\)/);
  assert.match(undo, /playUndoSound\('voluntary'\)/);
  assert.match(app, /\$\{otherUndoButton\(date, entries\)\}/);
});

test('v4.6.5 undo prayer plays the mark-complete click in reverse on every recorded card', () => {
  const sound = readText('../src/sound.js', import.meta.url);
  assert.match(sound, /export function playReversedCompletion/);
  assert.match(sound, /playReversedCues\(soundCues\(\{ layer: voice, ticked: true, step: 1 \}\)/);
  assert.match(app, /function playUndoSound\(layer\)/);
  assert.match(app, /if \(!state\.sound \|\| state\.tickSound === false\) return;\s*playReversedCompletion\(layer, state\.tickStyle, window\)/);
  const weekly = app.slice(app.indexOf('function undoWeeklyRecord'), app.indexOf('function recordedRakahTotal'));
  assert.match(weekly, /playUndoSound\('fard'\)/);
  assert.match(weekly, /playUndoSound\(layerOf\(layer, key\)\)/);
});

test('v4.6.5 the progress key is a small smooth disc and the tally line is hidden', () => {
  assert.match(css, /\.legend-dot \{[^}]*width: 0\.75rem/);
  assert.match(css, /\.legend-dot \{[^}]*mask: var\(--legend-disc\)/);
  assert.match(css, /\.legend-dot\.voluntary \{[^}]*data:image\/png/);
  assert.match(css, /\.legend-dot\.nafl \{[^}]*data:image\/png/);
  assert.doesNotMatch(css, /\.legend-dot\.voluntary \{ background: var\(--layer-hillah\)/);
  assert.match(css, /body \.progress-caption,\s*body \.home-board \.progress-caption \{ display: none !important; \}/);
});
