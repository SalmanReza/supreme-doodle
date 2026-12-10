/* v4.2.0: Venus, Mars, Jupiter and Saturn for the astrolabe.
   When the bundled JPL DE442S kernel is loaded, positions come from that file
   (geometric, no light-time, same frame as the sun and moon). Otherwise the
   JPL Keplerian elements (Standish, valid 1800–2050) are used, so unit tests
   and the screen before the kernel finishes stay exact. Prayer times are not
   taken from this file. */
import { julianDay } from './sky.js';
import { getKernel, NAIF_IDS, computeTimeScales, jdTTtoET } from './vendor/moon-sighting.js';

const RAD = Math.PI / 180;
const norm = d => ((d % 360) + 360) % 360;
const AU_KM = 149597870.7;
export const PLANETS = Object.freeze(['venus', 'mars', 'jupiter', 'saturn']);
const NAIF_PLANET = { venus: NAIF_IDS.VENUS_BARYCENTER, mars: NAIF_IDS.MARS_BARYCENTER, jupiter: NAIF_IDS.JUPITER_BARYCENTER, saturn: NAIF_IDS.SATURN_BARYCENTER };
const EL = {
  earth: [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  venus: [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  mars: [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn: [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794]
};
function helio(name, T) {
  const e = EL[name];
  const a = e[0] + e[1] * T, ec = e[2] + e[3] * T, I = (e[4] + e[5] * T) * RAD, L = e[6] + e[7] * T, w = e[8] + e[9] * T, O = (e[10] + e[11] * T) * RAD;
  const wp = w * RAD - O;
  let M = norm(L - w) * RAD; if (M > Math.PI) M -= 2 * Math.PI;
  let E = M + ec * Math.sin(M);
  for (let i = 0; i < 10; i++) E -= (E - ec * Math.sin(E) - M) / (1 - ec * Math.cos(E));
  const xp = a * (Math.cos(E) - ec), yp = a * Math.sqrt(1 - ec * ec) * Math.sin(E);
  const cw = Math.cos(wp), sw = Math.sin(wp), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp];
}
function keplerEquatorial(name, date) {
  const T = (julianDay(date) - 2451545) / 36525;
  const E0 = helio('earth', T), p = helio(name, T);
  const g = [p[0] - E0[0], p[1] - E0[1], p[2] - E0[2]];
  const eps = 23.43928 * RAD;
  const x = g[0], y = g[1] * Math.cos(eps) - g[2] * Math.sin(eps), z = g[1] * Math.sin(eps) + g[2] * Math.cos(eps);
  return { ra: norm(Math.atan2(y, x) / RAD), dec: Math.atan2(z, Math.hypot(x, y)) / RAD, dist: Math.hypot(...g) };
}
/** Geocentric equatorial position from DE442S, or null when the kernel is not loaded. */
function ephemerisPlanetEquatorial(name, date) {
  const kernel = getKernel();
  const id = NAIF_PLANET[name];
  if (!kernel || !id) return null;
  try {
    const et = jdTTtoET(computeTimeScales(date).jdTT);
    const emb = kernel.getState(NAIF_IDS.EMB, NAIF_IDS.SSB, et).position;
    const earth = kernel.getState(NAIF_IDS.EARTH, NAIF_IDS.EMB, et).position;
    const bary = kernel.getState(id, NAIF_IDS.SSB, et).position;
    let x = bary[0], y = bary[1], z = bary[2];
    if (name === 'venus') {
      try {
        const off = kernel.getState(299, NAIF_IDS.VENUS_BARYCENTER, et).position;
        x += off[0]; y += off[1]; z += off[2];
      } catch { /* the barycenter is already far closer than the plate can show */ }
    }
    x -= emb[0] + earth[0]; y -= emb[1] + earth[1]; z -= emb[2] + earth[2];
    return { ra: norm(Math.atan2(y, x) / RAD), dec: Math.atan2(z, Math.hypot(x, y)) / RAD, dist: Math.hypot(x, y, z) / AU_KM };
  } catch { return null; }
}
/** Geocentric right ascension / declination (degrees) and distance (AU) of a planet at `date`. */
export function planetEquatorial(name, date) {
  return ephemerisPlanetEquatorial(name, date) || keplerEquatorial(name, date);
}
/** Altitude and azimuth (degrees, azimuth from north through east) for a given local sidereal angle. */
export function altAzOf(ra, dec, lst, lat) {
  const H = norm(lst - ra) * RAD, phi = lat * RAD, d = dec * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(H)) / RAD;
  const az = norm(Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(phi) - Math.sin(phi) * Math.cos(H)) / RAD);
  return { alt, az, hourAngle: norm(lst - ra) };
}
/** Next time (ms) after `fromMs` within `spanMs` that altitudeAt crosses `threshold` going up (rising=true) or down. */
export function nextCrossing(altitudeAt, fromMs, spanMs, threshold, rising, stepMs = 600000) {
  let t0 = fromMs, a0 = altitudeAt(t0) - threshold;
  for (let t1 = fromMs + stepMs; t1 <= fromMs + spanMs; t1 += stepMs) {
    const a1 = altitudeAt(t1) - threshold;
    if ((a0 < 0) !== (a1 < 0) && (a1 > a0) === rising) {
      let lo = t0, hi = t1, flo = a0;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2, fm = altitudeAt(m) - threshold; if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m; }
      return Math.round((lo + hi) / 2);
    }
    t0 = t1; a0 = a1;
  }
  return null;
}
