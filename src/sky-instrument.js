/* v4.1.0 astrolabe: “Sky display” plate inside design 2's four outer rings, with four round corner readouts.
   Pure markup builders (no DOM). Same 400-unit drawing and the same plate geometry (AV) as before, so the live sun,
   moon, trails, rotation, flip and star pointers keep working. Colours come from CSS variables (--si-*) set per theme. */
import { AV, digitsFor } from './astrolabe-view.js';
import { platePoint, plateRadiusOf, altitudeSamples, azimuthSamples, samplesToPath, eclipticBandSamples, BRIGHT_STARS, equatorialFromAltAz } from './astrolabe.js';

const RAD = Math.PI / 180;
const f = n => (Math.round(n * 100) / 100).toString();
const pol = (r, deg, cx = AV.cx, cy = AV.cy) => ({ x: cx + r * Math.sin(deg * RAD), y: cy - r * Math.cos(deg * RAD) });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const line = (a, b) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`;
const arcD = (r, a0, a1, cx = AV.cx, cy = AV.cy) => { const A = pol(r, a0, cx, cy), B = pol(r, a1, cx, cy); return `M${f(A.x)} ${f(A.y)}A${f(r)} ${f(r)} 0 ${(a1 - a0) > 180 ? 1 : 0} 1 ${f(B.x)} ${f(B.y)}`; };

/** Radii of the rings, outside the plate (plate = AV.plateR = 126). */
export const SI = Object.freeze({
  plate: AV.plateR,
  ecl0: 128, ecl1: 139,           // ring 4: ecliptic (ticks, no month names)
  hour0: 141, hourNum: 155,       // ring 3: 24-hour
  comp0: 162, compNum: 175,       // ring 2: 0–360° compass
  live: 184, liveW: 3.4,          // ring 1: live arc ring (sun, twilight, moon)
  rim: 189,
  corner: Object.freeze({ r: 33, at: Object.freeze({ sun: [36, 36], moon: [364, 36], twilight: [36, 364], age: [364, 364] }) })
});
/** Live ring quadrants, drawn on the same centre as the mater so they turn with the dial:
    sun altitude, moon lit, moon age, twilight. */
export const LIVE_ARCS = Object.freeze({ sun: [-86, -4], moon: [4, 86], age: [94, 176], twilight: [184, 266] });

const W = (lang, en, bn) => (lang === 'bn' ? bn : en);
export const WORDS = Object.freeze({
  noon: ['NOON', 'দুপুর'], midnight: ['MIDNIGHT', 'মধ্যরাত'], sun: ['SUN', 'সূর্য'], moon: ['MOON', 'চাঁদ'],
  twilight: ['TWILIGHT', 'গোধূলি'], age: ['MOON AGE', 'চাঁদের বয়স'],
  N: ['N', 'উ'], E: ['E', 'পূ'], S: ['S', 'দ'], W: ['W', 'প']
});
const word = (k, lang) => WORDS[k][lang === 'bn' ? 1 : 0];
const tip = (kind, key = '') => ` data-tip="${esc(kind)}"${key ? ` data-tip-key="${esc(key)}"` : ''}`;

/* constellation figures (J2000 RA/Dec of the stars used) */
export const CON_STARS = Object.freeze({
  Betelgeuse: [88.793, 7.407], Bellatrix: [81.283, 6.350], Alnitak: [85.190, -1.943], Alnilam: [84.053, -1.202], Mintaka: [83.002, -0.299], Saiph: [86.939, -9.670], Rigel: [78.634, -8.202], Meissa: [83.784, 9.934],
  Aldebaran: [68.980, 16.509], Elnath: [81.573, 28.608], ZetaTau: [84.411, 21.143], ThetaTau: [67.166, 15.871], GammaTau: [64.948, 15.628], EpsilonTau: [67.154, 19.180],
  Castor: [113.650, 31.888], Pollux: [116.329, 28.026], Alhena: [99.428, 16.399], Mebsuta: [100.983, 25.131], Tejat: [95.740, 22.514], Propus: [93.719, 22.507], Wasat: [110.031, 21.982], Mekbuda: [106.027, 20.570],
  Sirius: [101.287, -16.716], Mirzam: [95.675, -17.956], Wezen: [107.098, -26.393], Adhara: [104.656, -28.972], Aludra: [111.024, -29.303],
  Dubhe: [165.932, 61.751], Merak: [165.460, 56.382], Phecda: [178.458, 53.695], Megrez: [183.857, 57.033], Alioth: [193.507, 55.960], Mizar: [200.981, 54.925], Alkaid: [206.886, 49.313],
  Caph: [2.295, 59.150], Schedar: [10.127, 56.537], GammaCas: [14.177, 60.717], Ruchbah: [21.454, 60.235], Segin: [28.599, 63.670],
  Deneb: [310.358, 45.280], Sadr: [305.557, 40.257], Albireo: [292.680, 27.960], Gienah: [311.553, 33.970], DeltaCyg: [296.244, 45.131],
  Regulus: [152.093, 11.967], Algieba: [154.993, 19.842], Denebola: [177.265, 14.572], Zosma: [168.527, 20.524], Chertan: [168.560, 15.430], Adhafera: [154.173, 23.417], RasElased: [148.191, 23.774],
  Antares: [247.351, -26.432], Dschubba: [240.083, -22.622], Acrab: [241.359, -19.805], Shaula: [263.402, -37.104], Sargas: [264.330, -42.998], Larawag: [252.541, -34.293],
  Altair: [297.696, 8.868], Tarazed: [296.565, 10.613], Alshain: [298.828, 6.407],
  Vega: [279.234, 38.784], Sheliak: [282.520, 33.363], Sulafat: [284.736, 32.690]
});
export const CONSTELLATIONS = Object.freeze({
  Orion: { bn: 'কালপুরুষ', segs: [['Meissa', 'Betelgeuse'], ['Meissa', 'Bellatrix'], ['Betelgeuse', 'Alnitak'], ['Bellatrix', 'Mintaka'], ['Alnitak', 'Alnilam'], ['Alnilam', 'Mintaka'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel']] },
  Taurus: { bn: 'বৃষ', segs: [['EpsilonTau', 'GammaTau'], ['GammaTau', 'ThetaTau'], ['ThetaTau', 'Aldebaran'], ['Aldebaran', 'ZetaTau'], ['EpsilonTau', 'Elnath']] },
  Gemini: { bn: 'মিথুন', segs: [['Castor', 'Mebsuta'], ['Mebsuta', 'Tejat'], ['Tejat', 'Propus'], ['Pollux', 'Wasat'], ['Wasat', 'Mebsuta'], ['Wasat', 'Mekbuda'], ['Mekbuda', 'Alhena']] },
  'Canis Major': { bn: 'বৃহৎ কুকুর', segs: [['Mirzam', 'Sirius'], ['Sirius', 'Wezen'], ['Wezen', 'Adhara'], ['Wezen', 'Aludra']] },
  'Ursa Major': { bn: 'সপ্তর্ষি', segs: [['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid']] },
  Cassiopeia: { bn: 'ক্যাসিওপিয়া', segs: [['Caph', 'Schedar'], ['Schedar', 'GammaCas'], ['GammaCas', 'Ruchbah'], ['Ruchbah', 'Segin']] },
  Cygnus: { bn: 'বক', segs: [['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['DeltaCyg', 'Sadr'], ['Sadr', 'Gienah']] },
  Leo: { bn: 'সিংহ', segs: [['Regulus', 'Algieba'], ['Algieba', 'Adhafera'], ['Adhafera', 'RasElased'], ['Algieba', 'Zosma'], ['Zosma', 'Denebola'], ['Denebola', 'Chertan'], ['Chertan', 'Regulus'], ['Chertan', 'Zosma']] },
  Scorpius: { bn: 'বৃশ্চিক', segs: [['Acrab', 'Dschubba'], ['Dschubba', 'Antares'], ['Antares', 'Larawag'], ['Larawag', 'Shaula'], ['Shaula', 'Sargas']] },
  Aquila: { bn: 'ঈগল', segs: [['Tarazed', 'Altair'], ['Altair', 'Alshain']] },
  Lyra: { bn: 'বীণা', segs: [['Vega', 'Sheliak'], ['Sheliak', 'Sulafat'], ['Sulafat', 'Vega']] }
});

export function siDefs() {
  const { cx, cy, plateR } = AV;
  return `<clipPath id="avPlateClip"><circle cx="${cx}" cy="${cy}" r="${SI.ecl1 + 0.6}"/></clipPath>` +
    `<clipPath id="siInnerClip"><circle cx="${cx}" cy="${cy}" r="${plateR}"/></clipPath>` +
    `<linearGradient id="siSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="si-sky-top"/><stop offset="1" class="si-sky-bottom"/></linearGradient>` +
    `<radialGradient id="siSunGlow"><stop offset="0" class="si-sun-glow-0"/><stop offset="1" class="si-sun-glow-1"/></radialGradient>` +
    `<filter id="avSoftGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.6"/></filter>` +
    `<clipPath id="avMoonClip"><path id="avMoonClipPath" d=""/></clipPath>`;
}

/** The four outer rings that do not turn with the sky: rim, live ring track, compass and 24-hour scales. */
export function siRingsMarkup(lang = 'en') {
  const { cx, cy } = AV;
  let o = `<circle class="si-face" cx="${cx}" cy="${cy}" r="${SI.rim + 1.5}"${tip('face')}/>`;
  o += `<circle class="si-band" cx="${cx}" cy="${cy}" r="${(SI.hour0 + SI.comp0) / 2}" stroke-width="${SI.comp0 - SI.hour0}" fill="none"/>`;
  // ring 1: live arc ring — tracks (the live arcs are drawn by siLiveMarkup)
  o += `<g class="si-live-ring"${tip('live')}>`;
  for (const [k, [a0, a1]] of Object.entries(LIVE_ARCS)) o += `<path class="si-gauge-track" d="${arcD(SI.live, a0, a1)}" stroke-width="${SI.liveW}"${tip('live', k)}/>`;
  o += '</g>';
  o += `<circle class="si-rim" cx="${cx}" cy="${cy}" r="${SI.rim}" fill="none" stroke-width=".9"/>`;
  // ring 2: compass degrees 0–360
  let major = '', mid = '', fine = '';
  for (let d = 0; d < 360; d++) {
    const len = d % 10 === 0 ? 7 : d % 5 === 0 ? 5 : 2.8;
    const seg = line(pol(SI.comp0, d), pol(SI.comp0 + len, d));
    if (d % 10 === 0) major += seg; else if (d % 5 === 0) mid += seg; else fine += seg;
  }
  o += `<g class="si-compass"${tip('compass')}><circle class="si-tick" cx="${cx}" cy="${cy}" r="${SI.comp0}" fill="none" stroke-width=".7"/>` +
    `<path class="si-tick" d="${major}" stroke-width=".8"/><path class="si-tick" d="${mid}" stroke-width=".55"/><path class="si-tick-minor av-detail" d="${fine}" stroke-width=".4"/>`;
  for (let d = 0; d < 360; d += 10) {
    const q = pol(SI.compNum, d);
    o += `<text class="si-cnum${d % 30 ? ' av-detail' : ''}" x="${f(q.x)}" y="${f(q.y)}" dominant-baseline="central" text-anchor="middle">${digitsFor(d, lang)}</text>`;
  }
  o += '</g>';
  // ring 3: 24-hour (local solar hour angle: noon at the top, midnight at the bottom)
  let hMaj = '', hQ = '', hFine = '';
  for (let i = 0; i < 288; i++) {
    const th = i * 1.25;
    const len = i % 12 === 0 ? 8 : i % 3 === 0 ? 5 : 2.6;
    const seg = line(pol(SI.hour0, th), pol(SI.hour0 + len, th));
    if (i % 12 === 0) hMaj += seg; else if (i % 3 === 0) hQ += seg; else hFine += seg;
  }
  o += `<g class="si-hours"${tip('hours')}><circle class="si-tick" cx="${cx}" cy="${cy}" r="${SI.hour0}" fill="none" stroke-width=".7"/>` +
    `<path class="si-tick" d="${hMaj}" stroke-width=".9"/><path class="si-tick" d="${hQ}" stroke-width=".55"/><path class="si-tick-minor av-detail" d="${hFine}" stroke-width=".4"/>`;
  for (let h = 0; h < 24; h++) {
    const q = pol(SI.hourNum, ((h - 12) * 15 + 360) % 360);
    o += `<text class="si-hnum${h % 6 === 0 ? ' is-major' : ''}" x="${f(q.x)}" y="${f(q.y)}" dominant-baseline="central" text-anchor="middle">${digitsFor(String(h).padStart(2, '0'), lang)}</text>`;
  }
  o += '</g>';
  // ring 4 frame (its ticks turn with the sky, see siReteMarkup)
  o += `<circle class="si-tick" cx="${cx}" cy="${cy}" r="${SI.ecl1}" fill="none" stroke-width=".7"/>`;
  return o;
}

/** The plate: ground, sky above the horizon, altitude/azimuth grid, tropics, twilight lines, horizon, cardinals. */
export function siPlateMarkup(lat, lang = 'en') {
  const { cx, cy, plateR: R } = AV;
  const path = (s, closed) => samplesToPath(s, cx, cy, R, { closed, clip: false });
  const hz = path(altitudeSamples(lat, 0, 180), true);
  let o = `<circle class="si-ground" cx="${cx}" cy="${cy}" r="${R + 1}"${tip('ground')}/>`;
  o += `<path class="si-sky" d="${hz}" fill="url(#siSky)"${tip('sky')}/>`;
  o += `<g clip-path="url(#siInnerClip)" fill="none">`;
  let fineAlt = '', fineAz = '', alt = '', az = '';
  for (let a = 5; a < 90; a += 10) fineAlt += path(altitudeSamples(lat, a, 120), true);
  for (let z = 7.5; z < 360; z += 15) fineAz += path(azimuthSamples(lat, z, 0, 88, 22));
  for (let a = 10; a < 90; a += 10) alt += path(altitudeSamples(lat, a, 120), true);
  for (let z = 0; z < 360; z += 15) az += path(azimuthSamples(lat, z, 0, 88, 22));
  o += `<path class="si-grid-fine av-detail" d="${fineAlt}${fineAz}" stroke-width=".3"/>`;
  o += `<path class="si-grid" d="${alt}"${tip('altitude')} stroke-width=".45"/><path class="si-grid" d="${az}"${tip('azimuth')} stroke-width=".4"/>`;
  for (const [dec, k] of [[23.44, 'cancer'], [0, 'equator'], [-23.44, 'capricorn']]) o += `<circle class="si-grid${k === 'cancer' ? ' is-dashed' : ''}" cx="${cx}" cy="${cy}" r="${f(plateRadiusOf(dec) * R)}" stroke-width=".55"${tip('circle', k)}/>`;
  for (const a of [-6, -12, -18]) o += `<path class="si-twilight" d="${path(altitudeSamples(lat, a, 144), true)}" stroke-width=".7" stroke-dasharray="1.2 2.6" stroke-linecap="round"${tip('twilightLine', String(-a))}/>`;
  o += `<path class="si-grid" d="M${cx} ${cy - R}V${cy + R}" stroke-width=".5"${tip('meridian')}/>`;
  o += `<path class="si-horizon" d="${hz}" stroke-width="1.4" stroke-linejoin="round"${tip('horizon')}/>`;
  o += '</g>';
  // twilight degree labels (large sizes)
  for (const a of [-6, -12, -18]) {
    const q = equatorialFromAltAz(a, 235, lat); const p = platePoint(q.declination, q.hourAngle, cx, cy, R);
    if (Math.hypot(p.x - cx, p.y - cy) < R - 6) o += `<text class="si-twl av-detail" x="${f(p.x + 2.5)}" y="${f(p.y + 2)}">${digitsFor(String(a), lang).replace('-', '−')}°</text>`;
  }
  // cardinals on the horizon
  for (const [a, k] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) {
    const q = equatorialFromAltAz(0, a, lat); const p = platePoint(q.declination, q.hourAngle, cx, cy, R);
    if (Math.hypot(p.x - cx, p.y - cy) > R - 3) continue;
    o += `<g class="si-cardinal"${tip('cardinal', k)}><circle cx="${f(p.x)}" cy="${f(p.y)}" r="5.6" stroke-width=".8"/><text x="${f(p.x)}" y="${f(p.y)}" dominant-baseline="central" text-anchor="middle">${word(k, lang)}</text></g>`;
  }
  o += `<text class="si-word" x="${cx}" y="${cy - R + 11}" text-anchor="middle"${tip('noon')}>${word('noon', lang)}</text>`;
  o += `<text class="si-word" x="${cx}" y="${cy + R - 7}" text-anchor="middle"${tip('midnight')}>${word('midnight', lang)}</text>`;
  o += `<circle class="si-plate-edge" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke-width="1"/>`;
  return o;
}

/** Turns with the sky (rotated by local sidereal time): ecliptic line and ring ticks, constellation lines, stars. */
export function siReteMarkup() {
  const { cx, cy, plateR: R } = AV;
  const P = (dec, ra) => platePoint(dec, -ra, cx, cy, R);
  const pts = eclipticBandSamples(0, 180).map(s => P(s.declination, s.rightAscension));
  let o = `<g clip-path="url(#siInnerClip)"><path class="si-ecliptic" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join('')}Z" fill="none" stroke-width=".8" stroke-dasharray="4 1.6"${tip('ecliptic')}/>`;
  // constellation lines and their stars
  for (const [name, c] of Object.entries(CONSTELLATIONS)) {
    let d = '';
    for (const [a, b] of c.segs) { const A = CON_STARS[a], B = CON_STARS[b]; d += line(P(A[1], A[0]), P(B[1], B[0])); }
    o += `<path class="si-con" d="${d}" fill="none" stroke-width=".55" stroke-dasharray="1 1.6" stroke-linecap="round"${tip('constellation', name)}/>`;
  }
  const named = new Set(BRIGHT_STARS.map(s => s.name));
  for (const [name, [ra, dec]] of Object.entries(CON_STARS)) {
    if (named.has(name)) continue;
    const p = P(dec, ra);
    o += `<circle class="si-star-dim" cx="${f(p.x)}" cy="${f(p.y)}" r=".9"${tip('star', name)}/>`;
  }
  for (const s of BRIGHT_STARS) { const p = P(s.dec, s.ra); o += `<circle class="si-star" cx="${f(p.x)}" cy="${f(p.y)}" r="1.5"${tip('star', s.name)}/>`; }
  o += '</g>';
  // ring 4: ecliptic ticks every 2° of longitude (5 steps = 10°, 15 steps = 30°); no month names
  let big = '', mid = '', fine = '';
  for (let i = 0; i < 180; i++) {
    const lon = i * 2, e = 23.4393 * RAD;
    const ra = (Math.atan2(Math.cos(e) * Math.sin(lon * RAD), Math.cos(lon * RAD)) / RAD + 360) % 360;
    const th = -ra;
    const len = i % 15 === 0 ? 8 : i % 5 === 0 ? 5.5 : 3;
    const seg = line(pol(SI.ecl0, th), pol(SI.ecl0 + len, th));
    if (i % 15 === 0) big += seg; else if (i % 5 === 0) mid += seg; else fine += seg;
  }
  o += `<g class="si-ecl-ring"${tip('eclipticRing')}><circle class="si-ecl-band" cx="${cx}" cy="${cy}" r="${(SI.ecl0 + SI.ecl1) / 2}" stroke-width="${SI.ecl1 - SI.ecl0}" fill="none"/><path class="si-tick" d="${big}" stroke-width=".9"/><path class="si-tick" d="${mid}" stroke-width=".6"/><path class="si-tick-minor" d="${fine}" stroke-width=".4"/></g>`;
  return o;
}

/** The hour ring carries the solar time. There is no arrow on the sun: the photosphere is the sun. */
export function siRuleMarkup() {
  return '';
}
export function siPivotMarkup() { return `<circle class="si-pivot" cx="${AV.cx}" cy="${AV.cy}" r="1.6"/>`; }

/* label sides chosen so neighbours (Mars and Jupiter often travel together) do not collide */
const PLANET_LABEL_AT = { venus: [4.4, -2.6, 'start'], mars: [-4.4, -4.2, 'end'], jupiter: [4.4, 6.4, 'start'], saturn: [5.6, -2.6, 'start'] };
/** Planets: drawn at their live positions by the app (siPlanetMarkup gives one planet's mark at 0,0). */
export function siPlanetMarkup(name, label = '') {
  const ring = name === 'saturn' ? `<ellipse class="si-planet-ring" cx="0" cy="0" rx="4.4" ry="1.3" transform="rotate(-18)" fill="none" stroke-width=".7"/>` : '';
  return `<g class="si-planet si-${name}"${tip('planet', name)}><circle class="si-planet-halo" r="3.6"/><circle class="si-planet-dot" r="2.3"/>${ring}<text class="si-planet-name av-detail" x="${PLANET_LABEL_AT[name][0]}" y="${PLANET_LABEL_AT[name][1]}" text-anchor="${PLANET_LABEL_AT[name][2]}">${esc(label)}</text></g>`;
}

/** Live arc ring only. The corner readouts were removed: the live ring already shows those facts. */
export function siOverlayMarkup() {
  return '<g id="siLive" class="si-live"></g>';
}
/** Live arc and gauge geometry for a 0..1 fraction. */
export function gaugePath(r, a0, a1, frac, cx = AV.cx, cy = AV.cy) {
  const t = Math.max(0.02, Math.min(1, Number(frac) || 0));
  return arcD(r, a0, a0 + (a1 - a0) * t, cx, cy);
}
export function liveRingMarkup(fr) {
  let o = '';
  for (const [k, [a0, a1]] of Object.entries(LIVE_ARCS)) o += `<path class="si-live-arc si-live-${k}" d="${gaugePath(SI.live, a0, a1, fr[k])}" stroke-width="${SI.liveW}" fill="none" stroke-linecap="round"${tip('live', k)}/>`;
  return o;
}
export function cornerGaugePath(k, frac) { const [x, y] = SI.corner.at[k]; return gaugePath(SI.corner.r - 3.4, -140, 140, frac, x, y); }

/** 16-point compass word for an azimuth. */
const POINTS_EN = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const POINTS_BN = ['উ', 'উউপূ', 'উপূ', 'পূউপূ', 'পূ', 'পূদপূ', 'দপূ', 'দদপূ', 'দ', 'দদপ', 'দপ', 'পদপ', 'প', 'পউপ', 'উপ', 'উউপ'];
export const compassPoint = (az, lang = 'en') => (lang === 'bn' ? POINTS_BN : POINTS_EN)[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
export const signedDeg = (v, lang = 'en', dp = 1) => digitsFor(`${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(dp)}°`, lang);

/** Engraved setting, drawn inside the limb so the disc is not larger than its angular size. */
function jewelSetting(radius, kind) {
  const R = Number(radius);
  const sw = Math.min(0.22, R * 0.018);
  const outer = R - sw * 0.5 - 0.04;
  const mid = R * 0.9;
  let ticks = '';
  const n = 48;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const innerR = i % 4 === 0 ? R * 0.938 : R * 0.966;
    const outerR = outer - 0.02;
    ticks += `M${f(Math.sin(a) * innerR)} ${f(-Math.cos(a) * innerR)}L${f(Math.sin(a) * outerR)} ${f(-Math.cos(a) * outerR)}`;
  }
  return `<g class="si-jewel si-${kind}-jewel" aria-hidden="true"><circle class="si-tick" r="${f(outer)}" fill="none" stroke-width="${f(sw)}"/><circle class="si-tick-minor" r="${f(mid)}" fill="none" stroke-width="${f(sw * 0.65)}"/><path class="si-tick" d="${ticks}" fill="none" stroke-width="${f(sw * 0.8)}" stroke-linecap="butt"/></g>`;
}
/** Sun and moon discs. The photosphere and the lunar surface are NASA images
    (SDO/HMI continuum, SVS LRO colour map), at 4K, drawn as spheres. The disc
    radius 10.7 is the scale the app multiplies by the real angular size.
    .av-sun-rays stays so that group can still turn. .av-moon-turn faces the sun;
    the surface itself does not spin. The lit limb is a path in that group.
    An engraved ring sits inside the limb, in the same language as the plate. */
export function siSunMarkup() {
  /* Disc r 10.7 is the scale the app multiplies by the real angular size. No glow and no rays:
     anything outside that radius would make the sun look larger than the moon. */
  return `<g${tip('sun')}><g class="av-sun-rays"></g><image class="si-sun-photo" href="sky/sun.png" x="-10.7" y="-10.7" width="21.4" height="21.4" preserveAspectRatio="xMidYMid slice"/><circle class="si-sun-disc" r="10.7" fill="none" stroke="none"/>${jewelSetting(10.7, 'sun')}</g>`;
}
export function siMoonMarkup(radius) {
  const r = f(radius);
  const d = f(radius * 2);
  return `<g${tip('moon')}><circle class="si-moon-dark" r="${r}"/><image class="si-moon-photo" href="sky/moon.png" x="-${r}" y="-${r}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid slice"/><g class="av-moon-turn"><path class="si-moon-shade" fill-rule="evenodd" d=""/><path class="si-moon-lit" d=""/></g>${jewelSetting(radius, 'moon')}<circle class="si-moon-edge" r="${r}" fill="none"/></g>`;
}
/** Small phase disc for the moon-age readout (lit part drawn with the app's moonLitPath). */
export function siMiniMoon(litPath, r = 6) {
  return `<circle class="si-moon-dark" r="${r}"/><path class="si-moon-lit" d="${litPath}"/><circle class="si-moon-ring" r="${r}" fill="none" stroke-width=".6"/>`;
}
