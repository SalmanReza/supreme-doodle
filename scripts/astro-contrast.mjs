// v4.0.0 item 4: measured contrast of the astrolabe marks and words in a page (computed styles, opacity blended
// over the surface each mark sits on; the worst stop of that surface's gradient is used).
export const PLATE_LIGHT = ['#fff8ea', '#f3e6c8', '#e4d4b0'];
export function measureAstro() {
  const hex = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(',').map(Number); return { r, g, b, a }; };
  const parse = h => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), a: 1 });
  const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const blend = (c, alpha, bg) => ({ r: c.r * alpha + bg.r * (1 - alpha), g: c.g * alpha + bg.g * (1 - alpha), b: c.b * alpha + bg.b * (1 - alpha) });
  const svg = document.querySelector('.instrument-row #skySvg') || document.getElementById('skySvg');
  const light = document.body.dataset.mode === 'light';
  const cs = getComputedStyle(document.body);
  const stops = names => names.map(n => cs.getPropertyValue(n).trim()).filter(Boolean).map(parse);
  const plate = stops(['--av-plate-0', '--av-plate-1', '--av-plate-2']);
  const bezel = stops(['--ck-bezel-hi', '--ck-bezel', '--ck-bezel-lo']);
  const band = [parse('#0f1317')];
  const blue = [parse('#3a6bc0'), parse('#1d3f86'), parse('#2a54a3')];
  const alphaOf = el => { let a = 1; for (let e = el; e && e !== svg; e = e.parentElement) { if (e.classList && e.classList.contains('av-detail')) continue; a *= Number(getComputedStyle(e).opacity || 1); } return a; }; // the detail layers are measured as shown (they fade in on the enlarged instrument)
  const one = (label, sel, prop, bgs, kind, opacityProp) => {
    const el = typeof sel === 'function' ? sel() : svg.querySelector(sel);
    if (!el) return { label, missing: true };
    const st = getComputedStyle(el);
    const c = hex(st[prop]);
    if (!c) return { label, missing: true, value: st[prop] };
    const a = (opacityProp ? Number(st[opacityProp] || 1) : 1) * alphaOf(el) * (c.a ?? 1);
    const worst = Math.min(...bgs.map(bg => ratio(blend(c, a, bg), bg)));
    return { label, kind, ratio: Math.round(worst * 100) / 100, need: kind === 'text' ? 4.5 : 3 };
  };
  const rows = [
    one('hour numerals (hour band)', '#skyMater .av-num', 'fill', band, 'text'),
    one('hour ticks (hour band)', '#skyMater path[stroke="#f1f4f6"]', 'stroke', band, 'mark', 'strokeOpacity'),
    one('NOON / MIDNIGHT words (plate)', '#skyPlate .av-word', 'fill', plate, 'text'),
    one('horizon ring (plate)', '#skyPlate path[stroke="#e3c071"]', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('tropic / equator circles (plate)', '#skyPlate circle[stroke="#c7cfd6"]:nth-of-type(4)', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('altitude circles (plate)', '#skyPlate path[stroke="#cfd7de"]', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('meridian cross (plate)', '#skyPlate path[stroke="#e9eef2"]', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('twilight lines (plate)', '#skyPlate path[stroke="#9fb4cb"]', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('star pointers (rete, on plate)', '#skyReteBody path[stroke="#7d8890"]', 'fill', plate, 'mark'),
    one('ecliptic ring (rete, on plate)', () => [...svg.querySelectorAll('#skyReteBody path')].find(e => e.getAttribute('fill-rule') === 'evenodd'), 'stroke', plate, 'mark'),
    one('ecliptic numerals (on the blue band)', '#skyReteBody .av-ecl', 'fill', blue, 'text'),
    one('rule / pointer hand (on plate)', '#skyRule path', 'stroke', plate, 'mark', 'strokeOpacity'),
    one('sun path today (plate)', '#avTrails .av-sun-trail', 'stroke', plate, 'mark'),
    one('moon path today (plate)', '#avTrails .av-moon-trail', 'stroke', plate, 'mark'),
    one('moon rim (plate)', '#skyMoon .av-moon-turn > circle', 'fill', plate, 'mark'),
    one('detail degree limb ticks (bezel)', '#avDetailFixed .av-d-limb path:nth-child(3)', 'stroke', bezel, 'mark'),
    one('detail degree numerals (bezel)', '#avDetailFixed .av-dnum', 'fill', bezel, 'text'),
    one('detail altitude numerals (plate)', '#avDetailFixed .av-dnum2', 'fill', plate, 'text'),
    one('detail cardinal points (plate)', '#avDetailFixed .av-dcard', 'fill', plate, 'text'),
    one('star names (plate)', '#avStarLabels .av-star-label', 'fill', plate, 'text')
  ];
  // the rule is drawn with a blued fill: measure its fill gradient's darkest/lightest stop against the plate
  const rule = rows.find(r => r.label.startsWith('rule'));
  if (rule) { rule.ratio = Math.round(Math.min(...blue.flatMap(c => plate.map(bg => ratio(c, bg)))) * 100) / 100; }
  const eclRing = rows.find(r => r.label.startsWith('ecliptic ring'));
  if (eclRing) { eclRing.ratio = Math.round(Math.min(...blue.flatMap(c => plate.map(bg => ratio(blend(c, .92, bg), bg)))) * 100) / 100; }
  return { light, rows };
}
